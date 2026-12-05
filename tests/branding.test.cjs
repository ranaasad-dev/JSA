'use strict';

// Exercise the shipped helper with controlled publication and image responses.
// No Supabase session, browser, or network is used by these tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../assets/js/branding.js'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
const published = logo => ({ ok: true, json: async () => [{ logo, updated_at: '2026-12-05T12:00:00Z' }] });

class Element {
  constructor(attributes = {}) { this.attributes = { ...attributes }; this.hidden = false; }
  set src(value) { this.attributes.src = value; }
  get src() { return this.attributes.src; }
  set href(value) { this.attributes.href = value; }
  get href() { return this.attributes.href; }
  removeAttribute(name) { delete this.attributes[name]; }
}

function harness(options = {}) {
  const logo = new Element({ src: '../assets/images/OLD-LOGO.webp' });
  const secondaryLogo = new Element({ src: '../assets/images/OTHER-OLD-LOGO.webp' });
  const favicon = new Element({ href: '../assets/images/OLD-ICON.webp' });
  const requests = [], images = [], timers = new Map(), listeners = new Map();
  let timerId = 0;
  const ready = deferred();
  const document = {
    currentScript: { src: options.scriptUrl || 'https://example.test/JSA/assets/js/branding.js?v=20261205-online-brand' },
    querySelectorAll(selector) {
      if (selector === '[data-brand-logo],[data-image="logo"]') return [logo, secondaryLogo];
      if (selector === 'link[rel="icon"]') return [favicon];
      throw new Error('Unexpected selector: ' + selector);
    },
    addEventListener(type, handler) { listeners.set(type, handler); }
  };
  class Image {
    constructor() { images.push(this); }
    set src(value) { this.url = value; }
    decode() { return Promise.resolve(); }
  }
  const window = {
    JSA_CONFIG: options.config === false ? null : { url: 'https://project.example.test', key: 'public-test-key' },
    SITE_CONTENT: { logo: 'https://example.test/bundled-old-logo.webp' }
  };
  if (options.public !== false) window.JSA_CONTENT_READY = ready.promise;
  const context = vm.createContext({
    window, document, URL, AbortController, Image,
    setTimeout(handler, delay) { const id = ++timerId; timers.set(id, { handler, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, init) {
      const plan = (options.plans || [])[requests.length];
      requests.push({ url, init });
      if (!plan) return Promise.reject(new Error('Unexpected network request'));
      try { return Promise.resolve(typeof plan === 'function' ? plan({ url, init }) : plan); }
      catch (error) { return Promise.reject(error); }
    }
  });
  vm.runInContext(source, context, { filename: 'branding.js' });
  return {
    window, ready, logo, secondaryLogo, favicon, requests, images, timers,
    api: window.JSA_BRANDING,
    async imageLoaded(index = images.length - 1) { await images[index].onload(); await flush(); },
    imageFailed(index = images.length - 1) { images[index].onerror(); },
    update(record) { window.SITE_CONTENT = record; listeners.get('jsa:content-updated')(); }
  };
}

function assertBlank(h) {
  assert.equal(h.logo.hidden, true);
  assert.equal(h.secondaryLogo.hidden, true);
  assert.equal(h.logo.src, undefined);
  assert.equal(h.secondaryLogo.src, undefined);
  assert.equal(h.favicon.href, 'data:,');
}
function assertShown(h, url) {
  assert.equal(h.logo.hidden, false);
  assert.equal(h.secondaryLogo.hidden, false);
  assert.equal(h.logo.src, url);
  assert.equal(h.secondaryLogo.src, url);
  assert.equal(h.favicon.href, url);
}

test('public pages stay blank until confirmed current content, and reuse their existing content request', async () => {
  const h = harness();
  assertBlank(h);
  await flush();
  assert.equal(h.requests.length, 0);
  assert.equal(h.images.length, 0);
  h.ready.resolve({ logo: 'https://example.test/current.webp' });
  await flush();
  assertBlank(h);
  assert.equal(h.images[0].url, 'https://example.test/current.webp');
  await h.imageLoaded();
  assertShown(h, 'https://example.test/current.webp');
  assert.equal(h.requests.length, 0);
});

test('admin branding reads only the published logo projection without a session or credentials', async () => {
  const h = harness({ public: false, plans: [published('https://example.test/published.webp')] });
  assertBlank(h);
  await flush();
  const { url, init } = h.requests[0];
  assert.equal(new URL(url).pathname, '/rest/v1/jsa_content');
  assert.equal(new URL(url).searchParams.get('id'), 'eq.website');
  assert.equal(new URL(url).searchParams.get('select'), 'logo:content->>logo,updated_at');
  assert.equal(init.headers.apikey, 'public-test-key');
  assert.equal(init.headers.Authorization, undefined);
  assert.equal(init.credentials, 'omit');
  assert.equal(init.cache, 'no-store');
  assert.equal(init.referrerPolicy, 'no-referrer');
  await h.imageLoaded();
  assertShown(h, 'https://example.test/published.webp');
  assert.equal(h.requests.length, 1);
});

for (const [scriptUrl, expected] of [
  ['https://example.test/assets/js/branding.js?v=1', 'https://example.test/assets/images/new.webp'],
  ['https://ranaasad-dev.github.io/JSA/assets/js/branding.js?v=1', 'https://ranaasad-dev.github.io/JSA/assets/images/new.webp']
]) {
  test('local logo paths resolve from the helper root: ' + scriptUrl, async () => {
    const h = harness({ scriptUrl });
    const result = h.api.applyPublished({ logo: 'assets/images/new.webp' });
    assert.equal(h.images[0].url, expected);
    await h.imageLoaded();
    assert.equal(await result, true);
    assertShown(h, expected);
  });
}

test('missing or blank published logos remove old images and favicon instead of falling back', async () => {
  const h = harness();
  const result = h.api.applyPublished({ logo: 'https://example.test/current.webp' });
  await h.imageLoaded();
  assert.equal(await result, true);
  for (const record of [{ logo: '' }, {}, null]) {
    assert.equal(await h.api.applyPublished(record), false);
    assertBlank(h);
  }
  assert.equal(h.images.length, 1);
});

test('an unpublished editor object cannot change the displayed business identity by mutation', async () => {
  const h = harness();
  const record = { logo: 'https://example.test/published.webp' };
  const result = h.api.applyPublished(record);
  await h.imageLoaded(); await result;
  record.logo = 'https://example.test/unsaved.webp';
  h.window.SITE_CONTENT.logo = record.logo;
  assertShown(h, 'https://example.test/published.webp');
  assert.equal(h.images.length, 1);
});

test('a late anonymous response cannot replace a newly confirmed publish', async () => {
  const wait = deferred();
  const h = harness({ public: false, plans: [wait.promise] });
  const newer = h.api.applyPublished({ logo: 'https://example.test/newly-published.webp' });
  assert.equal(h.requests[0].init.signal.aborted, true);
  await h.imageLoaded(); await newer;
  // Deliberately ignore abort in the fake fetch to exercise the generation guard.
  wait.resolve(published('https://example.test/older-response.webp'));
  await flush();
  assertShown(h, 'https://example.test/newly-published.webp');
  assert.equal(h.images.length, 1);
});

test('a late failed request does not erase a newer published logo', async () => {
  const wait = deferred();
  const h = harness({ public: false, plans: [wait.promise] });
  const newer = h.api.applyPublished({ logo: 'https://example.test/new.webp' });
  await h.imageLoaded(); await newer;
  wait.reject(new Error('old request failed'));
  await flush();
  assertShown(h, 'https://example.test/new.webp');
});

test('an old image finishing after a newer one cannot restore the old logo', async () => {
  const h = harness();
  const old = h.api.applyPublished({ logo: 'https://example.test/old.webp' });
  const current = h.api.applyPublished({ logo: 'https://example.test/new.webp' });
  await h.imageLoaded(1);
  assert.equal(await current, true);
  await h.imageLoaded(0);
  assert.equal(await old, false);
  assertShown(h, 'https://example.test/new.webp');
});

test('a delayed initial public promise cannot overwrite a subsequent confirmed update', async () => {
  const h = harness();
  h.update({ logo: 'https://example.test/new.webp' });
  await h.imageLoaded();
  h.ready.resolve({ logo: 'https://example.test/initial-old.webp' });
  await flush();
  assertShown(h, 'https://example.test/new.webp');
  assert.equal(h.images.length, 1);
});

test('public content updates switch all logo surfaces without another API request', async () => {
  const h = harness();
  h.ready.resolve({ logo: 'https://example.test/first.webp' });
  await flush(); await h.imageLoaded();
  h.update({ logo: 'https://example.test/replacement.webp' });
  assertBlank(h);
  await h.imageLoaded();
  assertShown(h, 'https://example.test/replacement.webp');
  assert.equal(h.requests.length, 0);
});

test('reconfirming the same logo uses the loaded asset without restarting its image load', async () => {
  const h = harness();
  const current = h.api.applyPublished({ logo: 'https://example.test/same.webp' });
  await h.imageLoaded(); await current;
  assert.equal(await h.api.applyPublished({ logo: 'https://example.test/same.webp' }), true);
  assert.equal(h.images.length, 1);
  assertShown(h, 'https://example.test/same.webp');
});

test('a failed new image stays blank and does not show the previously published logo', async () => {
  const h = harness();
  const old = h.api.applyPublished({ logo: 'https://example.test/old.webp' });
  await h.imageLoaded(); await old;
  const broken = h.api.applyPublished({ logo: 'https://example.test/broken.webp' });
  h.imageFailed();
  assert.equal(await broken, false);
  assertBlank(h);
});

for (const [name, plan] of [
  ['network failure', () => { throw new Error('offline'); }],
  ['HTTP failure', { ok: false }],
  ['invalid JSON', { ok: true, json: async () => { throw new SyntaxError('invalid JSON'); } }],
  ['missing row', { ok: true, json: async () => [] }],
  ['blank logo', published('')]
]) {
  test(name + ' leaves branding blank without blocking or rejecting to the login screen', async () => {
    const h = harness({ public: false, plans: [plan] });
    const loading = h.api.refresh(); // Reuses the automatic request already in flight.
    assert.equal(await loading, false);
    assertBlank(h);
    assert.equal(h.requests.length, 1);
    assert.equal(h.images.length, 0);
  });
}

test('request timeout aborts the branding read while retaining a usable page', async () => {
  const h = harness({ public: false, plans: [({ init }) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  })] });
  const loading = h.api.refresh();
  assert.equal(h.timers.size, 1);
  const timeout = [...h.timers.values()][0];
  assert.equal(timeout.delay, 10000);
  timeout.handler();
  assert.equal(await loading, false);
  assertBlank(h);
});

test('unsupported or escaping logo URLs are not fetched', async () => {
  const h = harness();
  for (const logo of ['javascript:alert(1)', 'data:image/svg+xml,example', 'http://example.test/logo.png', '../logo.png', 'assets/images/../../private.png', 'assets/images/%2e%2e/%2e%2e/private.png', 'https://name:password@example.test/logo.png']) {
    assert.equal(await h.api.applyPublished({ logo }), false, logo);
    assertBlank(h);
  }
  assert.equal(h.images.length, 0);
});

test('admin and recovery HTML never declare the bundled logo as initial chrome', () => {
  for (const name of ['admin/index.html', 'admin/reset-password.html', '404.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
    assert.match(html, /<link rel="icon" href="data:,">/, name);
    const logo = html.match(/<img\b[^>]*data-brand-logo[^>]*>/);
    assert.ok(logo, name);
    assert.match(logo[0], /\bhidden\b/, name);
    assert.doesNotMatch(logo[0], /\bsrc=/, name);
    assert.doesNotMatch(html, /(?:\.\.\/)?assets\/images\/logo\.webp/, name);
    assert.match(html, /branding\.js\?v=20261205-online-brand/, name);
  }
});
