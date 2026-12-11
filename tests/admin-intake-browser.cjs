/* Property text intake with real admin UI and local-only auth/data fixtures.
   No requests reach a production database, storage bucket or admin account. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', {
  paths: [__dirname, path.resolve(__dirname, '..'), process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || '']
}));
const root = path.resolve(__dirname, '..'), origin = 'https://admin-intake.test';
const image = fs.readFileSync(path.join(root, 'assets/images/gallery/property-1.png'));
const copy = value => JSON.parse(JSON.stringify(value));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const sample = [
  'Title: Verified Pattoki petrol pump', 'Category: Petrol pump', 'For sale',
  'Location: Patoki', 'Demand: 6 Cr', 'Land: 62 Marla',
  'Brand: Vital', 'Petrol: 1800', 'Diesel: 600',
  'Tyre shop: Yes', 'Tuck shop: Yes', 'Contact: 0300-0970707'
].join('\n');
const sdk = `(() => {
  function table(name) {
    let action = 'select', payload, single = false; const filters = {}, q = {};
    for (const method of ['select', 'order', 'limit', 'range', 'gte', 'lte', 'in']) q[method] = () => q;
    q.eq = (key, value) => { filters[key] = value; return q; };
    q.update = value => { action = 'update'; payload = value; return q; };
    q.insert = value => { action = 'insert'; payload = value; return q; };
    q.delete = () => { action = 'delete'; return q; };
    q.maybeSingle = q.single = () => { single = true; return q; };
    q.then = (resolve, reject) => window.__intakeDatabase({ name, action, payload, filters, single, seed: window.SITE_CONTENT }).then(resolve, reject);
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
      upload: async () => ({ error: null }), remove: async () => ({ error: null }),
      list: async () => ({ data: [], error: null }),
      getPublicUrl: name => ({ data: { publicUrl: window.JSA_CONFIG.url + '/storage/v1/object/public/' + bucket + '/' + name } })
    }) }
  }) };
})();`;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || process.env.JSA_CHROMIUM || undefined, headless: true, args: ['--no-sandbox'] });
  const pages = [], errors = [];
  const output = process.env.JSA_SCREENSHOT_DIR || path.resolve(root, '../intake-verification');
  fs.mkdirSync(output, { recursive: true });
  async function fixture(viewport, language, theme) {
    const page = await browser.newPage({ viewport, acceptDownloads: true });
    page.setDefaultTimeout(15000); pages.push(page);
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    const state = { record: null, writes: [] };
    await page.exposeBinding('__intakeDatabase', async (_, request) => {
      if (!state.record) {
        const content = copy(request.seed); content.gallery = []; content.advertisements = [];
        content.propertySettings = { ...(content.propertySettings || {}), nextReference: 1 };
        if (content.profileGallery) content.profileGallery.posts = [];
        state.record = { content, updated_at: '2026-12-11T10:00:00.000Z' };
      }
      if (request.name !== 'jsa_content') return { data: [], error: null };
      if (request.action === 'select') return { data: copy(request.single ? state.record : [state.record]), error: null };
      assert.ok(['insert', 'update'].includes(request.action), 'Intake never deletes published content');
      state.writes.push(copy(request));
      state.record = { content: copy(request.payload.content), updated_at: '2026-12-11T11:00:00.000Z' };
      return { data: [{ updated_at: state.record.updated_at }], error: null };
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
    await page.goto(origin + '/admin/index.html');
    await page.waitForFunction(() => !document.documentElement.hasAttribute('data-admin-boot'));
    await page.locator('#workspace:not([hidden])').waitFor();
    if (language === 'ur') await page.locator('#admin-language').click();
    if (theme === 'dark') await page.locator('#admin-theme').click();
    if (viewport.width <= 850) await page.locator('#admin-menu-toggle').click();
    const link = page.locator('[data-section="properties"]');
    await link.evaluate(el => { el.closest('details').open = true; }); await link.click();
    await page.waitForFunction(() => history.state?.jsaAdminNavigation?.section === 'properties');
    await page.waitForFunction(() => !document.body.classList.contains('menu-open'));
    await page.locator('.property-toolbar .primary').click();
    await page.locator('[data-property-field="caption.en"]').waitFor();
    return { page, state };
  }
  async function recovery(page) {
    await page.locator('#quick-save-draft').click();
    return page.evaluate(() => {
      const key = Object.keys(localStorage).find(name => name.startsWith('jsa-editor-recovery:v1:'));
      return key ? JSON.parse(localStorage.getItem(key)) : null;
    });
  }
  async function draft(page) {
    const saved = await recovery(page); assert.ok(saved, 'Draft recovery saved');
    return { saved, draft: saved.properties.drafts.find(item => item.key === saved.properties.selectedKey) };
  }
  async function bounds(page, label) {
    const result = await page.evaluate(() => {
      const controls = ['#admin-back', '#quick-save-draft', '#quick-apply-draft', '#publish'];
      return { width: innerWidth, height: innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1,
        controls: controls.map(selector => {
          const el = document.querySelector(selector), r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { selector, x: r.x, y: r.y, w: r.width, h: r.height, hit: el === hit || el.contains(hit) };
        }) };
    });
    assert.equal(result.overflow, false, label + ': no horizontal overflow');
    for (const r of result.controls) {
      assert.ok(r.w > 0 && r.h > 0 && r.x >= -1 && r.x + r.w <= result.width + 1 && r.y >= -1 && r.y + r.h <= result.height + 1, label + ': visible ' + JSON.stringify(r));
      assert.ok(r.hit, label + ': actionable ' + r.selector);
    }
  }
  async function analyze(page, text) {
    const panel = page.locator('.property-intake');
    if (!(await panel.evaluate(el => el.open))) await panel.locator(':scope > summary').click();
    await page.locator('[data-intake-source]').fill(text);
    await page.locator('[data-intake-analyze]').click();
    await page.locator('[data-intake-choice="price"]').waitFor();
    await page.waitForFunction(() => !document.querySelector('[data-intake-analyze]').disabled);
  }
  try {
    for (const options of [
      { viewport: { width: 1366, height: 900 }, language: 'en', theme: 'light' },
      { viewport: { width: 390, height: 844 }, language: 'en', theme: 'dark' },
      { viewport: { width: 390, height: 844 }, language: 'ur', theme: 'light' },
      { viewport: { width: 360, height: 640 }, language: 'ur', theme: 'dark' }
    ]) {
      const { page, state } = await fixture(options.viewport, options.language, options.theme);
      const label = options.viewport.width + 'x' + options.viewport.height + '-' + options.language + '-' + options.theme;
      assert.equal(await page.locator('.property-intake').evaluate(el => el.open), false, 'Intake starts compact');
      const before = await draft(page), key = before.draft.key;
      const globalPhone = state.record.content.phone;
      await analyze(page, sample);
      await bounds(page, label + ' preview');
      assert.equal(await page.locator('[data-intake-choice="category"]').isChecked(), false, 'Changing the existing category requires selection');
      await page.locator('[data-intake-choice="category"]').check();
      // Read suggestions in the actual review UI before merging into the draft.
      assert.match(await page.locator('[data-intake-results]').textContent(), /60,000,000|60000000/);
      const beforeMerge = await draft(page);
      assert.equal(beforeMerge.draft.property.pricePkr, null, 'Preview does not change the form');
      assert.equal(beforeMerge.saved.content.propertySettings.nextReference, 1);
      await page.locator('[data-intake-merge]').click();
      const merged = await draft(page), p = merged.draft.property;
      assert.equal(merged.saved.properties.drafts.length, 1, 'Text intake creates no duplicate drafts');
      assert.equal(merged.draft.key, key); assert.equal(p.id, '', 'No public reference is consumed');
      assert.equal(merged.saved.content.propertySettings.nextReference, 1);
      assert.equal(p.category, 'petrol-pump'); assert.equal(p.pricePkr, 60000000);
      assert.equal(p.landArea, 62); assert.equal(p.landUnit, 'marla');
      assert.equal(p.details.dailyPetrol?.value ?? null, null, 'Missing fuel unit is not guessed');
      assert.equal(p.details.dailyDiesel?.value ?? null, null);
      assert.equal(merged.draft.intake.source, sample, 'Source remains in local recovery');
      assert.equal('intake' in p, false, 'Private intake state stays outside property payload');
      assert.equal(state.record.content.phone, globalPhone); assert.equal(state.writes.length, 0);

      // An existing price is not silently replaced; explicitly select the row.
      await analyze(page, 'Demand: 8 Cr');
      assert.equal(await page.locator('[data-intake-choice="price"]').isChecked(), false);
      await page.locator('[data-intake-choice="price"]').check();
      await page.locator('[data-intake-merge]').click();
      const changed = await draft(page); assert.equal(changed.draft.property.pricePkr, 80000000); assert.equal(changed.draft.key, key);
      assert.equal(changed.saved.content.gallery.length, 0); assert.equal(changed.saved.content.propertySettings.nextReference, 1);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await bounds(page, label + ' bottom');
      await analyze(page, sample);
      await page.locator('[data-intake-results]').scrollIntoViewIfNeeded();
      await bounds(page, label + ' reopened preview');
      await page.screenshot({ path: path.join(output, 'intake-' + label + '.png'), fullPage: false });
      assert.equal(state.writes.length, 0, 'Draft preparation cannot publish content');
      await page.close();
      console.log('PASS:', label, 'compact intake, preview/review, same draft, explicit replacement, references, sticky actions, no overflow or public writes.');
    }
    assert.deepEqual(errors, [], 'No uncaught browser errors');
  } catch (error) {
    const page = pages.filter(item => !item.isClosed()).at(-1);
    if (page) {
      console.error('Admin message:', await page.locator('#message').textContent().catch(() => ''));
      await page.screenshot({ path: path.join(output, 'intake-failure.png'), fullPage: false });
    }
    console.error('Browser errors:', errors); throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
