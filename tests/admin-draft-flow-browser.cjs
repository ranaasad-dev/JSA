/* Offline end-to-end checks for the draft/reference lifecycle.
   Authentication, database operations and media uploads are mocked. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', {
  paths: [__dirname, path.resolve(__dirname, '..'), process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || '']
}));
const root = path.resolve(__dirname, '..');
const origin = 'https://admin-draft-flow.test';
const image = fs.readFileSync(path.join(root, 'assets/images/gallery/property-1.png'));
const copy = value => JSON.parse(JSON.stringify(value));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const sdk = `(() => {
  function table(name) {
    let action = 'select', payload, single = false; const filters = {}, q = {};
    for (const method of ['select', 'order', 'limit', 'range', 'gte', 'lte', 'in']) q[method] = () => q;
    q.eq = (key, value) => { filters[key] = value; return q; };
    q.update = value => { action = 'update'; payload = value; return q; };
    q.insert = value => { action = 'insert'; payload = value; return q; };
    q.delete = () => { action = 'delete'; return q; };
    q.maybeSingle = q.single = () => { single = true; return q; };
    q.then = (resolve, reject) => window.__draftFlowDatabase({ name, action, payload, filters, single, seed: window.SITE_CONTENT }).then(resolve, reject);
    return q;
  }
  window.supabase = { createClient: () => ({
    from: table, rpc: async () => ({ data: [], error: null }),
    auth: {
      getSession: async () => ({ data: { session: { mock: true } }, error: null }),
      getUser: async () => ({ data: { user: { id: window.JSA_CONFIG.adminId } }, error: null }),
      onAuthStateChange: () => {}, signOut: async () => ({ error: null })
    },
    storage: { from: bucket => ({
      upload: async () => window.__draftFlowUpload(), remove: async () => ({ error: null }),
      list: async () => ({ data: [], error: null }),
      getPublicUrl: name => ({ data: { publicUrl: window.JSA_CONFIG.url + '/storage/v1/object/public/' + bucket + '/' + name } })
    }) }
  }) };
})();`;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || process.env.JSA_CHROMIUM || undefined, headless: true, args: ['--no-sandbox'] });
  const pages = [], errors = [];
  async function fixture(nextReference = 1) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
    page.setDefaultTimeout(15000); pages.push(page);
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    const state = { record: null, publishes: [], uploadWait: null };
    await page.exposeBinding('__draftFlowUpload', () => state.uploadWait || { error: null });
    await page.exposeBinding('__draftFlowDatabase', async (_, request) => {
      if (!state.record) {
        const content = copy(request.seed); content.gallery = []; content.advertisements = [];
        content.propertySettings = { ...(content.propertySettings || {}), nextReference };
        if (content.profileGallery) content.profileGallery.posts = [];
        state.record = { content, updated_at: '2026-12-08T10:00:00.000Z' };
      }
      if (request.name !== 'jsa_content') return { data: [], error: null };
      if (request.action === 'select') return { data: copy(request.single ? state.record : [state.record]), error: null };
      assert.ok(['insert', 'update'].includes(request.action), 'This workflow must not delete content');
      if (request.action === 'update' && request.filters.updated_at !== state.record.updated_at) return { data: [], error: null };
      const stamp = new Date(Date.UTC(2026, 11, 8, 11, 0, state.publishes.length + 1)).toISOString();
      state.record = { content: copy(request.payload.content), updated_at: stamp };
      state.publishes.push(copy(state.record.content));
      return { data: [{ updated_at: stamp }], error: null };
    });
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/assets/vendor/supabase.js')) return route.fulfill({ contentType: 'text/javascript', body: sdk });
      if (url.origin !== origin) {
        if (url.pathname.includes('/storage/')) return route.fulfill({ contentType: 'image/png', body: image });
        if (url.pathname.includes('/rest/v1/jsa_content')) return route.fulfill({ contentType: 'application/json', body: '[]' });
        return route.abort();
      }
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'Not found' });
      return route.fulfill({ contentType: mime[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await page.goto(origin + '/admin/index.html'); await ready(page);
    return { page, state };
  }
  async function ready(page) {
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-admin-boot'));
    await page.locator('#workspace:not([hidden])').waitFor();
  }
  async function section(page, id) {
    const link = page.locator('[data-section="' + id + '"]');
    await link.evaluate(el => { el.closest('details').open = true; }); await link.click();
    await page.waitForFunction(value => history.state?.jsaAdminNavigation?.section === value, id);
  }
  async function recovery(page) {
    return page.evaluate(() => {
      const key = Object.keys(localStorage).find(name => name.startsWith('jsa-editor-recovery:v1:'));
      return key ? JSON.parse(localStorage.getItem(key)) : null;
    });
  }
  async function savedDraft(page) {
    await page.locator('.property-editor-panel [data-save-draft="property"]').click();
    await page.waitForFunction(() => Object.keys(localStorage).some(name => name.startsWith('jsa-editor-recovery:v1:')));
    return recovery(page);
  }
  async function list(page) {
    await page.getByRole('button', { name: '← All properties', exact: true }).click();
    await page.waitForFunction(() => !history.state.jsaAdminNavigation.view.editorKey);
  }
  async function complete(page, title) {
    await page.getByRole('button', { name: 'Details', exact: true }).click();
    await page.locator('[data-property-field="caption.en"]').fill(title);
    await page.getByRole('button', { name: 'Location', exact: true }).click();
    await page.locator('[data-property-field="location.city"]').fill('Lahore');
    await page.getByRole('button', { name: 'Poster', exact: true }).click();
    await page.locator('[data-property-field="photos"]').setInputFiles({ name: 'poster.png', mimeType: 'image/png', buffer: image });
    await page.locator('.property-photo-card').waitFor();
    await page.waitForFunction(() => !document.querySelector('.property-editor-panel [data-apply-draft="property"]').disabled);
  }
  async function apply(page) {
    await page.locator('.property-editor-panel [data-apply-draft="property"]').click();
    await page.getByRole('heading', { name: 'Ready to publish', exact: true }).waitFor();
  }
  async function downloadRecovery(page, buttonName) {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: buttonName, exact: true }).click();
    const download = await pending;
    return JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  }
  try {
    const fresh = await fixture(); const page = fresh.page;
    await section(page, 'properties');
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: '+ Add property', exact: true }).click();
      await page.locator('[data-property-field="caption.en"]').fill('Unpublished trial ' + i);
      const draft = await savedDraft(page);
      assert.equal(draft.content.gallery.length, 0, 'Add does not apply a property');
      assert.equal(draft.content.propertySettings.nextReference, 1, 'Add does not advance the reference counter');
      assert.equal(draft.dirty, false, 'A local draft alone is not an unpublished website change');
      assert.ok(draft.properties.drafts.every(item => item.property.id === ''), 'New local drafts have no JEA reference');
      if (i < 2) await list(page);
    }
    assert.equal(fresh.state.publishes.length, 0);
    await page.locator('.property-editor-panel [data-apply-draft="property"]').click();
    await page.locator('.property-validation-summary').waitFor();
    let saved = await savedDraft(page);
    assert.equal(saved.content.propertySettings.nextReference, 1, 'Incomplete Apply does not consume a number');
    assert.equal(saved.properties.drafts.length, 3, 'Rejected Apply keeps every draft');
    await page.locator('.property-editor-panel').getByRole('button', { name: 'Discard draft', exact: true }).click();
    await page.waitForFunction(() => !history.state.jsaAdminNavigation.view.editorKey);
    await page.locator('.property-summary-row').filter({ hasText: 'Unpublished trial 0' }).click();
    // A slow upload deliberately locks Add; the sticky explanation must remain
    // usable instead of leaving an apparently active, silent button.
    let finishUpload;
    fresh.state.uploadWait = new Promise(resolve => { finishUpload = resolve; });
    const completing = complete(page, 'First publishable property');
    try {
      await page.locator('#editor-action-status:not([hidden])').waitFor();
      assert.match(await page.locator('#editor-action-reason').textContent(), /wait|upload|operation|finish/i);
      assert.equal(await page.locator('[data-add-property]').isDisabled(), true, 'Add is explicitly disabled while an upload runs');
      assert.equal(await page.locator('#review-saved-draft').isVisible(), false, 'An upload must not offer saved-recovery actions');
    } finally { finishUpload({ error: null }); }
    await completing; fresh.state.uploadWait = null;
    await page.waitForFunction(() => !document.querySelector('[data-add-property]').disabled);
    assert.equal(await page.locator('#editor-action-status').isVisible(), false, 'Completed upload releases its explanation and Add lock');
    await apply(page);
    assert.equal(fresh.state.record.content.gallery.length, 0, 'Apply is not Publish');
    const pendingRow = page.locator('.property-summary-row').filter({ hasText: 'First publishable property' });
    assert.equal(await pendingRow.locator('.property-row-status').textContent(), 'Ready to publish');
    await page.locator('#publish').click();
    await page.waitForFunction(() => document.querySelector('#change-state').dataset.state === 'saved');
    assert.equal(fresh.state.publishes.length, 1);
    assert.equal(fresh.state.record.content.gallery.length, 1);
    assert.equal(fresh.state.record.content.gallery[0].id, 'JEA-001');
    assert.equal(fresh.state.record.content.propertySettings.nextReference, 2);
    assert.equal(await pendingRow.locator('.property-row-status').textContent(), 'Published', 'A successful publish immediately refreshes the visible status');
    assert.equal(fresh.state.record.content.gallery.some(item => item.caption?.en?.startsWith('Unpublished trial')), false);
    await page.reload(); await ready(page);
    await page.locator('#draft-recovery:not([hidden])').waitFor();
    assert.equal(await page.locator('#editor').evaluate(el => el.inert), true, 'Pending recovery prevents editing before its explicit resolution');
    assert.equal(await page.locator('#publish').isDisabled(), true, 'Pending recovery cannot publish the empty/reset editor');
    assert.equal(await page.locator('[data-add-property]').isDisabled(), true, 'Pending recovery makes Add visibly disabled');
    await page.locator('#editor-action-status:not([hidden])').waitFor();
    assert.match(await page.locator('#editor-action-reason').textContent(), /draft|recovery|restore/i);
    const beforeReview = await recovery(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.locator('#review-saved-draft').click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'draft-recovery', 'The sticky review action reaches the saved-draft decision outside the inert editor');
    assert.deepEqual(await recovery(page), beforeReview, 'Reviewing recovery must not discard, restore, replace or publish it');
    await page.locator('#admin-language').click();
    assert.equal(await page.locator('[data-add-property]').isDisabled(), true, 'Changing language does not release the recovery lock');
    assert.match(await page.locator('#editor-action-reason').textContent(), /مسود|محفوظ/);
    await page.locator('#review-saved-draft').click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'draft-recovery', 'The Urdu review action remains usable');
    assert.deepEqual(await recovery(page), beforeReview, 'The Urdu review action preserves the same pending draft');
    await page.locator('#admin-language').click();
    const oldRecovery = await downloadRecovery(page, 'Download draft');
    assert.equal(oldRecovery.properties.drafts.length, 1);
    assert.equal(oldRecovery.properties.drafts[0].property.caption.en, 'Unpublished trial 1');
    assert.equal(oldRecovery.properties.drafts[0].property.id, '');
    await page.getByRole('button', { name: 'Restore draft', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('#editor').inert);
    assert.equal(await page.locator('[data-add-property]').isDisabled(), false, 'Explicit Restore re-enables Add');
    assert.equal(await page.locator('#editor-action-status').isVisible(), false, 'The recovery explanation clears after Restore');
    await section(page, 'backup');
    const backup = await downloadRecovery(page, 'Download local drafts');
    assert.deepEqual(backup.properties.drafts, oldRecovery.properties.drafts, 'Restoring and exporting preserves every recovered draft');
    await section(page, 'properties'); await page.locator('.property-drafts-button').click();
    assert.equal(await page.locator('.property-summary-row').count(), 1);
    await page.locator('.property-summary-row').filter({ hasText: 'Unpublished trial 1' }).click();
    assert.equal(await page.locator('[data-property-field="caption.en"]').inputValue(), 'Unpublished trial 1');
    assert.match(await page.locator('.property-reference-note').textContent(), /No reference assigned yet/);
    assert.equal(fresh.state.publishes.length, 1, 'Recovery does not publish');

    const legacy = await fixture(3); const oldPage = legacy.page;
    const legacyKey = '7259f26f-2406-4aac-a494-e0198becd671';
    const oldSession = await oldPage.evaluate(({ record, legacyKey }) => {
      const content = JSA_MODEL.normalize(record.content); content.propertySettings.nextReference = 10;
      const property = { uid: legacyKey, id: 'JEA-009', category: 'plots', caption: { en: 'Legacy retained plot', ur: '' }, area: { en: 'Lahore', ur: '' }, status: 'available', photos: ['assets/images/gallery/property-1.png'] };
      const draft = { key: legacyKey, sourceKey: '', sourceFingerprint: null, property, rawNumbers: {}, touched: true, savedAt: '2026-12-08T10:30:00.000Z' };
      const key = 'jsa-editor-recovery:v1:' + encodeURIComponent(JSA_CONFIG.url) + ':' + encodeURIComponent(JSA_CONFIG.adminId);
      content.phone = '0300-OLD-DRAFT';
      return { key, item: { version: 1, scope: JSA_CONFIG.url, userId: JSA_CONFIG.adminId, savedAt: draft.savedAt, baseStamp: '2026-12-08T09:00:00.000Z', dirty: true, content, properties: { version: 1, drafts: [draft], selectedKey: legacyKey, step: 'basic' }, posters: { version: 1, drafts: [] }, catalogue: null, replacedImages: [] } };
    }, { record: legacy.state.record, legacyKey });
    // Install the prior-session record before the next application starts, after
    // this fixture's empty session has run its ordinary beforeunload handler.
    await oldPage.addInitScript(({ key, item }) => {
      if (sessionStorage.getItem('draft-flow-legacy-fixture-loaded')) return;
      localStorage.setItem(key, JSON.stringify(item));
      sessionStorage.setItem('draft-flow-legacy-fixture-loaded', 'true');
    }, oldSession);
    await oldPage.reload(); await ready(oldPage);
    // Restore the earlier draft only after the user-facing recovery decision.
    await oldPage.locator('#draft-recovery:not([hidden])').waitFor();
    assert.equal(await oldPage.locator('#editor').evaluate(el => el.inert), true);
    await oldPage.getByRole('button', { name: 'Recover individual drafts only', exact: true }).click();
    await section(oldPage, 'properties'); await oldPage.locator('.property-drafts-button').click();
    await oldPage.locator('.property-summary-row').filter({ hasText: 'Legacy retained plot' }).click();
    assert.equal(await oldPage.locator('.property-edit-heading h2').textContent(), 'JEA-009');
    await apply(oldPage);
    await oldPage.getByRole('button', { name: '+ Add property', exact: true }).click();
    saved = await savedDraft(oldPage);
    assert.equal(saved.content.gallery[0].id, 'JEA-009', 'Legacy reserved ID is preserved');
    assert.equal(saved.content.propertySettings.nextReference, 10, 'Restored high-water mark is not reset');
    assert.notEqual(saved.content.phone, '0300-OLD-DRAFT', 'Stale recovery does not replace the newer published website settings');
    await complete(oldPage, 'New plot after recovery'); await apply(oldPage);
    await oldPage.locator('#publish').click();
    await oldPage.waitForFunction(() => document.querySelector('#change-state').dataset.state === 'saved');
    assert.deepEqual(legacy.state.record.content.gallery.map(item => item.id).sort(), ['JEA-009', 'JEA-010']);
    assert.equal(legacy.state.record.content.propertySettings.nextReference, 11);
    assert.equal(legacy.state.record.content.gallery.find(item => item.id === 'JEA-009').uid, legacyKey);
    assert.deepEqual(errors, []);
    console.log('PASS: repeated draft creation/discard, validation without reference consumption, Apply/Publish separation and status refresh, visible Add locks during busy/recovery states, sticky EN/UR recovery review without data changes, backup of pending recovery, matching/stale draft recovery, and preserved legacy IDs/high-water marks.');
  } catch (error) {
    for (const page of pages.filter(item => !item.isClosed())) console.error('Admin message:', await page.locator('#message').textContent().catch(() => ''));
    console.error('Page errors:', errors); throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
