'use strict';

// Exercise the shipped loader with a fake clock, DOM, and fetch. No requests leave this process.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const loaderSource = read('assets/js/remote-content.js');
const modelSource = read('assets/js/content-model.js');
const themeSource = read('assets/js/public-theme.js');
const fixtureContext = { window: {} };
vm.runInNewContext(read('assets/js/site-content.js'), fixtureContext);
const copy = value => JSON.parse(JSON.stringify(value));
const flush = () => new Promise(resolve => setImmediate(resolve));

function currentContent() {
  const content = copy(fixtureContext.window.SITE_CONTENT);
  content.brand = { en: 'Current published brand', ur: 'موجودہ برانڈ' };
  content.logo = 'https://example.test/current-logo.webp';
  content.gallery = [{
    id: 'CURRENT-1', category: 'plots', status: 'available',
    caption: { en: 'Current poster', ur: 'موجودہ پوسٹر' },
    photos: ['https://example.test/current-poster.webp'],
    pricePkr: 1000000, landArea: 1, landUnit: 'acre'
  }];
  return content;
}

function published(content = currentContent()) {
  return { ok: true, json: async () => [{ content: copy(content), updated_at: '2026-12-05T12:00:00Z' }] };
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

class Events {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, handler, options = {}) {
    const list = this.listeners.get(type) || [];
    list.push({ handler, once: Boolean(options.once) });
    this.listeners.set(type, list);
  }
  dispatchEvent(event) {
    for (const entry of [...(this.listeners.get(event.type) || [])]) {
      if (entry.once) this.listeners.set(event.type, this.listeners.get(event.type).filter(item => item !== entry));
      entry.handler(event);
    }
    return true;
  }
  emit(type, fields = {}) { return this.dispatchEvent({ type, ...fields }); }
}

class Element extends Events {
  constructor(hidden = false) { super(); this.hidden = hidden; this.attributes = {}; }
  setAttribute(key, value) { this.attributes[key] = value; }
}

function harness(plans, options = {}) {
  let now = 1000000, nextTimer = 1, reloads = 0;
  const timers = new Map(), calls = [], updates = [];
  const loading = new Element(), error = new Element(true), retry = new Element(true), panel = new Element();
  panel.querySelector = selector => ({ '[data-state-loading]': loading, '[data-state-error]': error, '[data-state-retry]': retry })[selector];
  const styles = new Map();
  const root = { dataset: { contentState: 'loading' }, lang: 'en', dir: 'ltr',
    setAttribute(name, value) { if (name.startsWith('data-')) this.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = String(value); }, style: {
    setProperty(key, value) { styles.set(key, String(value)); },
    getPropertyValue(key) { return styles.get(key) || ''; }
  } };
  const document = new Events();
  Object.assign(document, {
    documentElement: root, body: new Element(), visibilityState: 'visible',
    readyState: options.readyState || 'complete',
    querySelector: selector => ({ '#site-content-state': panel, '[data-state-retry]': retry })[selector] || null
  });
  const window = new Events();
  window.JSA_CONFIG = { url: 'https://project.example.test', key: 'public-test-key' };
  window.location = { reload() { reloads++; } };
  if (options.bundled) window.SITE_CONTENT = options.bundled;
  const context = vm.createContext({
    window, document, URL, Event, AbortController,
    Date: class extends Date { static now() { return now; } },
    localStorage: { getItem: key => options.preferences?.[key] || null },
    setTimeout(fn, delay) { const id = nextTimer++; timers.set(id, { at: now + delay, fn }); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, init) {
      const index = calls.length;
      const call = { url, init };
      calls.push(call);
      const plan = plans[index];
      if (!plan) return Promise.reject(new Error('Unexpected extra request'));
      try { return Promise.resolve(typeof plan === 'function' ? plan(call) : plan); }
      catch (error) { return Promise.reject(error); }
    }
  });
  vm.runInContext(read('assets/js/preferences.js'), context, { filename: 'preferences.js' });
  vm.runInContext(read('assets/js/feature-controls.js'), context, { filename: 'feature-controls.js' });
  if (!options.missingTheme) vm.runInContext(themeSource, context, { filename: 'public-theme.js' });
  vm.runInContext(modelSource, context, { filename: 'content-model.js' });
  document.addEventListener('jsa:content-updated', () => updates.push(copy(window.SITE_CONTENT)));
  vm.runInContext(loaderSource, context, { filename: 'remote-content.js' });
  return {
    window, document, root, loading, error, retry, panel, calls, updates,
    get reloads() { return reloads; },
    async advance(milliseconds) {
      const end = now + milliseconds;
      while (true) {
        const next = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [id, timer] = next; now = timer.at; timers.delete(id); timer.fn(); await flush();
      }
      now = end; await flush();
    },
    reveal() { window.JSA_PUBLIC_CONTENT.rendered(); }
  };
}

test('a delayed fresh response never resolves to bundled data and is revealed only after rendering', async () => {
  const wait = deferred();
  const bundled = { brand: { en: 'OUTDATED BRAND' }, obsolete: true };
  const h = harness([() => wait.promise], { bundled });
  let settled = false;
  h.window.JSA_CONTENT_READY.then(() => { settled = true; });
  await flush();
  assert.equal(settled, false);
  assert.equal(h.root.dataset.contentState, 'loading');
  assert.equal(h.document.body.attributes['aria-busy'], 'true');
  assert.equal(h.panel.hidden, false);
  assert.equal(h.updates.length, 0);
  wait.resolve(published());
  const result = await h.window.JSA_CONTENT_READY;
  assert.equal(result.brand.en, 'Current published brand');
  assert.equal(result.obsolete, undefined);
  assert.equal(h.window.SITE_CONTENT, result);
  assert.equal(h.root.dataset.contentState, 'loading');
  h.reveal();
  assert.equal(h.root.dataset.contentState, 'ready');
  assert.equal(h.panel.hidden, true);
  assert.equal(h.document.body.attributes['aria-busy'], 'false');
});

test('published reads bypass caches and do not send an admin session', async () => {
  const h = harness([published()]);
  await h.window.JSA_CONTENT_READY;
  const { url, init } = h.calls[0];
  assert.equal(new URL(url).pathname, '/rest/v1/jsa_content');
  assert.equal(new URL(url).searchParams.get('id'), 'eq.website');
  assert.equal(init.cache, 'no-store');
  assert.equal(init.credentials, 'omit');
  assert.equal(init.headers.Authorization, undefined);
  assert.equal(init.headers.apikey, 'public-test-key');
});

const failures = {
  'network failure': () => { throw new Error('offline'); },
  'HTTP failure': { ok: false, json: async () => { throw new Error('must not parse an error response'); } },
  'malformed JSON': { ok: true, json: async () => { throw new SyntaxError('broken response'); } },
  'non-array response': { ok: true, json: async () => ({ content: currentContent() }) },
  'missing published row': { ok: true, json: async () => [] },
  'missing content': { ok: true, json: async () => [{ content: null }] },
  'invalid published data': () => {
    const content = currentContent(); content.gallery[0].pricePkr = 'not a numeric price'; return published(content);
  }
};
for (const [name, plan] of Object.entries(failures)) {
  test(`${name} offers retry without exposing an older record`, async () => {
    const h = harness([plan]);
    assert.equal(await h.window.JSA_CONTENT_READY, null);
    assert.equal(h.window.SITE_CONTENT, undefined);
    assert.equal(h.updates.length, 0);
    assert.equal(h.root.dataset.contentState, 'error');
    assert.equal(h.panel.hidden, false);
    assert.equal(h.loading.hidden, true);
    assert.equal(h.error.hidden, false);
    assert.equal(h.retry.hidden, false);
  });
}

test('the request deadline aborts a stalled response body after headers have arrived', async () => {
  let bodyStarted = false, aborted = false;
  const h = harness([({ init }) => ({
    ok: true,
    json: () => {
      bodyStarted = true;
      return new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => { aborted = true; reject(new Error('body aborted')); }, { once: true });
      });
    }
  })]);
  await flush();
  assert.equal(bodyStarted, true);
  await h.advance(14999);
  assert.equal(aborted, false);
  assert.equal(h.root.dataset.contentState, 'loading');
  await h.advance(1);
  assert.equal(aborted, true);
  assert.equal(await h.window.JSA_CONTENT_READY, null);
  assert.equal(h.root.dataset.contentState, 'error');
  assert.equal(h.window.SITE_CONTENT, undefined);
});

test('retry after a failed first load reloads once to initialize the application cleanly', async () => {
  const h = harness([failures['network failure']]);
  await h.window.JSA_CONTENT_READY;
  h.retry.emit('click');
  assert.equal(h.reloads, 1);
  assert.equal(h.calls.length, 1);
});

test('a failed background refresh keeps confirmed content with a freshness notice and retries without reloading', async () => {
  const newest = currentContent(); newest.brand.en = 'Newest brand';
  const h = harness([published(), failures['network failure'], published(newest)]);
  const original = await h.window.JSA_CONTENT_READY; h.reveal();
  assert.equal(await h.window.JSA_PUBLIC_CONTENT.refresh(), null);
  assert.equal(h.root.dataset.contentState, 'ready');
  assert.equal(h.root.dataset.contentRefresh, 'error');
  assert.equal(h.updates.length, 0);
  assert.equal(h.panel.hidden, true);
  h.retry.emit('click'); await flush();
  assert.equal(h.reloads, 0);
  assert.equal(h.calls.length, 3);
  assert.equal(h.window.SITE_CONTENT, original);
  assert.equal(original.brand.en, 'Newest brand');
  assert.equal(h.updates.length, 1);
  assert.equal(h.root.dataset.contentState, 'ready');
  h.reveal(); assert.equal(h.root.dataset.contentState, 'ready');
});

test('refresh replaces deleted fields and listings instead of merging them back', async () => {
  const first = currentContent(); first.retiredSetting = 'remove this';
  const second = currentContent(); second.gallery = []; second.logo = 'https://example.test/replacement.webp';
  const h = harness([published(first), published(second)]);
  const original = await h.window.JSA_CONTENT_READY; h.reveal();
  const updated = await h.window.JSA_PUBLIC_CONTENT.refresh();
  assert.equal(updated, original, 'consumers keep their shared object reference');
  assert.equal(Object.hasOwn(updated, 'retiredSetting'), false);
  assert.equal(updated.gallery.length, 0);
  assert.equal(updated.logo, 'https://example.test/replacement.webp');
  assert.equal(h.updates.length, 1);
  assert.equal(h.updates[0].gallery.length, 0);
  assert.equal(Object.hasOwn(h.updates[0], 'retiredSetting'), false);
});

test('focus and visibility refreshes are age-gated, skipped while hidden, and deduplicated', async () => {
  const wait = deferred();
  const h = harness([published(), () => wait.promise]);
  await h.window.JSA_CONTENT_READY; h.reveal();
  h.window.emit('focus'); assert.equal(h.calls.length, 1);
  h.document.visibilityState = 'hidden'; await h.advance(60000);
  h.window.emit('focus'); h.document.emit('visibilitychange'); assert.equal(h.calls.length, 1);
  h.document.visibilityState = 'visible'; h.document.emit('visibilitychange');
  h.window.emit('focus'); h.window.emit('online'); h.document.emit('visibilitychange');
  assert.equal(h.calls.length, 2);
  const a = h.window.JSA_PUBLIC_CONTENT.refresh(), b = h.window.JSA_PUBLIC_CONTENT.refresh();
  assert.equal(a, b, 'overlapping refresh callers await the same request');
  wait.resolve(published()); await a;
  assert.equal(new URL(h.calls[1].url).searchParams.get('select'), 'updated_at');
  assert.equal(h.updates.length, 0);
});

test('pagehide masks the page before caching and persisted pageshow forces a fresh read', async () => {
  const wait = deferred();
  const h = harness([published(), () => wait.promise]);
  await h.window.JSA_CONTENT_READY; h.reveal();
  h.window.emit('pageshow', { persisted: false }); assert.equal(h.calls.length, 1);
  h.window.emit('pagehide');
  assert.equal(h.root.dataset.contentState, 'loading');
  assert.equal(h.panel.hidden, false);
  h.window.emit('pageshow', { persisted: true });
  assert.equal(h.calls.length, 2);
  assert.equal(h.root.dataset.contentState, 'loading');
  wait.resolve(published()); await flush();
  assert.equal(h.updates.length, 0);
  h.reveal(); assert.equal(h.root.dataset.contentState, 'ready');
});

test('unchanged back-forward restore verifies only the version before unmasking existing rendered content', async () => {
  const wait = deferred();
  const h = harness([published(), () => wait.promise]);
  await h.window.JSA_CONTENT_READY; h.reveal();
  h.window.emit('pagehide'); h.window.emit('pageshow', { persisted: true });
  assert.equal(h.root.dataset.contentState, 'loading');
  assert.equal(new URL(h.calls[1].url).searchParams.get('select'), 'updated_at');
  wait.resolve({ ok: true, json: async () => [{ updated_at: '2026-12-05T12:00:00Z' }] });
  await flush();
  assert.equal(h.root.dataset.contentState, 'ready');
  assert.equal(h.calls.length, 2);
  assert.equal(h.updates.length, 0, 'An unchanged verified version must preserve controls and scroll.');
});

test('a changed back-forward version stays masked until the new record is fetched and rendered', async () => {
  const wait = deferred(), next = currentContent(); next.brand.en = 'New after leaving'; next.gallery = [];
  const h = harness([published(), { ok: true, json: async () => [{ updated_at: '2026-12-08T12:00:00Z' }] }, () => wait.promise]);
  await h.window.JSA_CONTENT_READY; h.reveal();
  h.window.emit('pagehide'); h.window.emit('pageshow', { persisted: true }); await flush();
  assert.equal(h.root.dataset.contentState, 'loading');
  assert.equal(h.calls.length, 3);
  wait.resolve(published(next)); await flush();
  assert.equal(h.window.SITE_CONTENT.brand.en, 'New after leaving');
  assert.equal(h.window.SITE_CONTENT.gallery.length, 0);
  assert.equal(h.root.dataset.contentState, 'loading');
  h.reveal(); assert.equal(h.root.dataset.contentState, 'ready');
});

test('leaving aborts in-flight reads and stale completions cannot clear or replace a restore request', async () => {
  const old = deferred(), returning = deferred();
  const h = harness([published(), () => old.promise, () => returning.promise]);
  await h.window.JSA_CONTENT_READY; h.reveal();
  const staleRequest = h.window.JSA_PUBLIC_CONTENT.refresh();
  h.window.emit('pagehide'); assert.equal(h.calls[1].init.signal.aborted, true);
  h.window.emit('pageshow', { persisted: true }); assert.equal(h.calls.length, 3);
  const bad = currentContent(); bad.brand.en = 'Stale completion';
  old.resolve(published(bad)); await staleRequest;
  assert.equal(h.window.SITE_CONTENT.brand.en, 'Current published brand');
  assert.equal(h.root.dataset.contentState, 'loading');
  returning.resolve({ ok: true, json: async () => [{ updated_at: '2026-12-05T12:00:00Z' }] }); await flush();
  assert.equal(h.root.dataset.contentState, 'ready');
});

test('failed back-forward verification offers retry without revealing the cached record', async () => {
  const h = harness([published(), () => Promise.reject(Error('offline'))]);
  await h.window.JSA_CONTENT_READY; h.reveal();
  h.window.emit('pagehide'); h.window.emit('pageshow', { persisted: true }); await flush();
  assert.equal(h.root.dataset.contentState, 'error');
  assert.equal(h.panel.hidden, false);
  assert.equal(h.retry.hidden, false);
});

test('online recovery refreshes confirmed content even when its age limit has not elapsed', async () => {
  const h = harness([published(), published()]);
  await h.window.JSA_CONTENT_READY; h.reveal();
  h.window.emit('online'); await flush();
  assert.equal(h.calls.length, 2);
  assert.equal(h.updates.length, 0);
});

test('an application rendering failure becomes a retry state instead of an endless spinner', async () => {
  const h = harness([published()]);
  await h.window.JSA_CONTENT_READY;
  await h.advance(10000);
  assert.equal(h.root.dataset.contentState, 'error');
  assert.equal(h.retry.hidden, false);
});

test('retry reloads when data arrived but the application never initialized successfully', async () => {
  const h = harness([published(), published()]);
  await h.window.JSA_CONTENT_READY;
  // For example, app.js failed to download; no content-updated handler exists to render a refetch.
  await h.advance(10000);
  h.retry.emit('click');
  assert.equal(h.reloads, 1, 'retry must initialize the application, not just refetch its record');
  assert.equal(h.calls.length, 1);
});

test('retry binding also works when the loader executes before DOMContentLoaded', async () => {
  const h = harness([failures['network failure']], { readyState: 'loading' });
  await h.window.JSA_CONTENT_READY;
  h.document.emit('DOMContentLoaded'); h.document.emit('DOMContentLoaded');
  h.retry.emit('click'); assert.equal(h.reloads, 1);
});

test('current appearance uses administrator defaults while respecting saved visitor preferences', async () => {
  const content = currentContent();
  content.appearance = { defaultLanguage: 'ur', defaultTheme: 'dark', accent: '#123456', brandColor: '#234567' };
  const h = harness([published(content)]);
  await h.window.JSA_CONTENT_READY;
  assert.equal(h.root.lang, 'ur'); assert.equal(h.root.dir, 'rtl'); assert.equal(h.root.dataset.theme, 'dark');
  const preferred = harness([published(content)], { preferences: { 'joyia-language': 'en', 'joyia-theme': 'light' } });
  preferred.root.dataset.theme = 'light';
  await preferred.window.JSA_CONTENT_READY;
  assert.equal(preferred.root.lang, 'en'); assert.equal(preferred.root.dataset.theme, 'light');
});

test('the published palette is applied before revealing content and visitors cannot override its colours', async () => {
  const content = currentContent();
  content.appearance = { palette: 'classic-estate', defaultLanguage: 'en', defaultTheme: 'light', brandColor: '#164d3b', accent: '#aa8137' };
  const h = harness([published(content)], { preferences: { 'joyia-theme': 'dark', 'joyia-palette': 'burgundy-gold' } });
  await h.window.JSA_CONTENT_READY;
  assert.equal(h.root.dataset.contentState, 'loading');
  assert.equal(h.root.dataset.theme, 'dark');
  assert.equal(h.root.dataset.palette, 'classic-estate');
  assert.equal(h.root.style.getPropertyValue('--navy'), '#164d3b');
  const expected = h.window.JSA_THEME.tokens(h.window.SITE_CONTENT.appearance, 'dark');
  for (const key of ['--bg', '--card', '--text', '--muted', '--on-brand']) {
    assert.equal(h.root.style.getPropertyValue(key), expected[key], key);
  }
  h.reveal();
  assert.equal(h.root.dataset.contentState, 'ready');
});

test('publishing a different palette replaces colours and the disabled mode switch enforces the admin default', async () => {
  const first = currentContent();
  first.appearance = { palette: 'classic-estate', defaultLanguage: 'en', defaultTheme: 'light', brandColor: '#164d3b', accent: '#aa8137' };
  const next = copy(first);
  next.appearance = { ...first.appearance, palette: 'burgundy-gold', brandColor: '#641e36', accent: '#dab871' };
  next.featureControls = { themeSwitch: false };
  const h = harness([published(first), published(next)], { preferences: { 'joyia-theme': 'dark' } });
  await h.window.JSA_CONTENT_READY;
  h.reveal();
  const previousBackground = h.root.style.getPropertyValue('--bg');
  await h.window.JSA_PUBLIC_CONTENT.refresh();
  assert.equal(h.root.dataset.theme, 'light');
  assert.equal(h.root.dataset.palette, 'burgundy-gold');
  assert.equal(h.root.style.getPropertyValue('--navy'), '#641e36');
  assert.notEqual(h.root.style.getPropertyValue('--bg'), previousBackground);
  const expected = h.window.JSA_THEME.tokens(h.window.SITE_CONTENT.appearance, 'light');
  for (const [key, value] of Object.entries(expected)) assert.equal(h.root.style.getPropertyValue(key), value, key);
});

test('a missing palette module offers retry instead of revealing a partially coloured page', async () => {
  const h = harness([published()], { missingTheme: true });
  assert.equal(await h.window.JSA_CONTENT_READY, null);
  assert.equal(h.root.dataset.contentState, 'error');
  assert.equal(h.retry.hidden, false);
  assert.equal(h.calls.length, 0);
});

test('an active visible page fetches only the version until a publish changes it',async()=>{
 const next=currentContent();next.gallery=[];
 const h=harness([published(),{ok:true,json:async()=>[{updated_at:'2026-12-05T12:00:00Z'}]},{ok:true,json:async()=>[{updated_at:'2026-12-08T10:00:00Z'}]},published(next)]);
 await h.window.JSA_CONTENT_READY;h.reveal();
 await h.advance(60000);
 assert.equal(h.calls.length,2);
 assert.equal(new URL(h.calls[1].url).searchParams.get('select'),'updated_at');
 assert.equal(h.updates.length,0);
 assert.equal(h.root.dataset.contentState,'ready');
 await h.advance(60000);
 assert.equal(h.calls.length,4);
 assert.equal(new URL(h.calls[2].url).searchParams.get('select'),'updated_at');
 assert.equal(new URL(h.calls[3].url).searchParams.get('select'),'content,updated_at');
 assert.equal(h.updates.length,1);
 assert.equal(h.window.SITE_CONTENT.gallery.length,0);
 assert.equal(h.root.dataset.contentState,'ready');
});
