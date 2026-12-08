'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const media = require('../assets/js/media-tools.js');

const local = name => 'assets/images/' + name;
const remote = name => 'https://storage.example.test/storage/v1/object/public/media/images/' + name;

test('collects each real content image field once per file without treating prose or audio as an image', () => {
  const shared = local('shared.webp');
  const content = {
    logo: shared, portrait: local('owner.jpg'), poster: local('poster.png'), heroImage: shared,
    shareImage: local('top-share.jpg'), seo: {shareImage: local('share.jpg')},
    remembrance: {image: local('memorial.jpg'), icon: local('icon.png'), tracks: [{src: local('ignored-audio.jpg')}]},
    developer: {card: {image: local('developer.webp')}, portfolio: shared},
    office: {photos: [{image: local('office.webp'), alt: shared}]},
    gallery: [{src: shared, photos: [shared, {src: local('gallery/second.png'), alt: shared}], caption: {en: shared}}],
    labels: {home: shared}, services: [{icon: shared}], whatsappButton: {icon: shared}
  };
  const before = JSON.stringify(content);
  const entries = media.collectBundledImages(content);
  assert.equal(entries.length, 10);
  assert.deepEqual(entries.find(entry => entry.src === shared), {
    src: shared,
    fields: [['logo'], ['heroImage'], ['gallery', 0, 'src'], ['gallery', 0, 'photos', 0]],
    preset: 'poster'
  });
  assert.deepEqual(entries.find(entry => entry.src.endsWith('second.png')).fields, [['gallery', 0, 'photos', 1, 'src']]);
  assert.ok(!entries.some(entry => entry.src.includes('ignored-audio')));
  assert.equal(JSON.stringify(content), before, 'collection must not change content');
});

test('rejects traversal, remote addresses, unsupported types, queries and encoded separators before collection', () => {
  for (const value of [
    '../assets/images/a.png', '/assets/images/a.png', 'https://other.test/assets/images/a.png',
    local('../secrets.png'), local('gallery/../../secrets.png'), local('%2e%2e/secret.png'),
    local('%252e%252e/secret.png'), local('gallery%2fa.png'), local('gallery%5ca.png'),
    local('a.png?token=1'), local('a.png#x'), local('a.svg'), local('a.gif'),
    local('a\u0000.png'), local('a%00.png'), local('a\\b.png'), local('gallery//a.png'),
    'javascript:alert(1)', local('a.png\n')
  ]) {
    assert.equal(media.localImagePath(value), null, value);
    assert.deepEqual(media.collectBundledImages({logo: value}), [], value);
  }
  assert.equal(media.localImagePath(local('gallery/Plot-1.JPG')), local('gallery/Plot-1.JPG'));
  assert.equal(media.localImagePath(local('a%20b.webp')), local('a%20b.webp'));
});

test('dedupes safe equivalent encoded file names, preserving all field paths and strongest size', () => {
  const content = {logo: local('%6cogo.png'), poster: local('logo.png')};
  assert.deepEqual(media.collectBundledImages(content), [{src: local('logo.png'), fields: [['logo'], ['poster']], preset: 'poster'}]);
  assert.equal(media.replaceBundledImages(content, {[local('logo.png')]: remote('logo.webp')}), 2);
  assert.equal(content.logo, content.poster);
});

test('replacement rescans current edits, including reordered or newly shared fields; deleted fields stay deleted', () => {
  const first = local('first.png'), second = local('second.png');
  const content = {logo: first, portrait: second, gallery: [{id: 'one', src: first}, {id: 'two', photos: [{src: second}]}], labels: {home: first}};
  media.collectBundledImages(content); // Snapshot made before an asynchronous upload.
  content.logo = remote('new-owner-choice.webp');
  delete content.portrait;
  content.gallery.reverse();
  content.gallery[1].src = remote('edited-listing.webp');
  content.gallery.push({id: 'new', photos: [first]});
  const changed = media.replaceBundledImages(content, new Map([[first, remote('first.webp')], [second, remote('second.webp')]]));
  assert.equal(changed, 2);
  assert.equal(content.logo, remote('new-owner-choice.webp'));
  assert.ok(!('portrait' in content));
  assert.equal(content.gallery[0].photos[0].src, remote('second.webp'));
  assert.equal(content.gallery[1].src, remote('edited-listing.webp'));
  assert.equal(content.gallery[2].photos[0], remote('first.webp'));
  assert.equal(content.labels.home, first);
});

test('replacement validates the whole mapping before any mutation and only accepts safe HTTPS targets', () => {
  const source = local('logo.webp');
  for (const target of ['http://example.test/a.webp', 'javascript:alert(1)', 'https://u:p@example.test/a.webp', 'https://example.test/a.webp#x', 'https://example.test/a\\b.webp', 'https://example.test/a.webp\n']) {
    const content = {logo: source, portrait: local('owner.webp')};
    const before = JSON.stringify(content);
    assert.throws(() => media.replaceBundledImages(content, new Map([[source, remote('good.webp')], [local('owner.webp'), target]])));
    assert.equal(JSON.stringify(content), before);
  }
  const content = {logo: source};
  assert.throws(() => media.replaceBundledImages(content, {[local('../secret.webp')]: remote('bad.webp')}));
  assert.equal(content.logo, source);
  assert.equal(media.replaceBundledImages(content, {}), 0, 'failed uploads can leave an empty mapping without changing the editor');
});

test('replacement and collection ignore inherited properties and unsupported content structures', () => {
  const content = Object.create({logo: local('inherited.webp')});
  content.gallery = [{photos: [local('real.webp')], arbitraryImage: local('not-a-field.webp')}];
  assert.deepEqual(media.collectBundledImages(content).map(entry => entry.src), [local('real.webp')]);
  assert.equal(media.replaceBundledImages(content, {[local('inherited.webp')]: remote('new.webp')}), 0);
  assert.ok(!Object.hasOwn(content, 'logo'));
  assert.deepEqual(media.collectBundledImages(null), []);
});

test('role presets preserve poster resolution and cannot be changed by callers', () => {
  assert.equal(media.presetForPath(['logo']), 'logo');
  assert.equal(media.presetForPath(['remembrance', 'icon']), 'icon');
  assert.equal(media.presetForPath(['remembrance', 'image']), 'portrait');
  assert.equal(media.presetForPath(['developer', 'card', 'image']), 'portrait');
  assert.equal(media.presetForPath(['gallery', 1, 'photos', 0]), 'poster');
  assert.equal(media.presets.poster.maxEdge, 2000);
  assert.equal(media.presets.poster.quality, .88);
  assert.throws(() => { media.presets.logo.maxEdge = 20; }, TypeError);
});

async function withImages(options, action) {
  const oldBitmap = Object.getOwnPropertyDescriptor(globalThis, 'createImageBitmap');
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const calls = {decoded: 0, closed: 0, drawn: [], encoded: [], contexts: []};
  const bitmap = {width: options.width ?? 1000, height: options.height ?? 800, close() { calls.closed++; }};
  const canvas = {width: 0, height: 0,
    getContext(type, settings) {
      calls.contexts.push({type, settings});
      if (options.noContext) return null;
      return {drawImage(...args) { calls.drawn.push(args); if (options.drawError) throw new Error('drawing failed'); }};
    },
    toBlob(callback, type, quality) {
      calls.encoded.push({type, quality, width: this.width, height: this.height});
      if (options.encodeError) throw new Error('encoding failed');
      callback(options.nullBlob ? null : {type: options.outputType ?? 'image/webp', size: options.outputSize ?? 50000});
    }
  };
  globalThis.createImageBitmap = async () => { calls.decoded++; return bitmap; };
  globalThis.document = {createElement(tag) { assert.equal(tag, 'canvas'); return canvas; }};
  try { await action(calls, canvas); }
  finally {
    if (oldBitmap) Object.defineProperty(globalThis, 'createImageBitmap', oldBitmap); else delete globalThis.createImageBitmap;
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument); else delete globalThis.document;
  }
}

test('file type and byte limit are checked before decoding', async () => {
  await withImages({}, async calls => {
    for (const file of [{type: 'image/svg+xml', size: 100}, {type: 'image/png', size: 21 * 1024 * 1024}, {type: 'image/webp', size: 0}]) await assert.rejects(media.prepareImage(file));
    await assert.rejects(media.prepareImage({type: 'image/png', size: 100}, 'unknown'));
    assert.equal(calls.decoded, 0);
  });
});

test('oversized decoded images are rejected and their bitmap is always released', async () => {
  await withImages({width: 8000, height: 5000}, async calls => {
    await assert.rejects(media.prepareImage({type: 'image/png', size: 100000}), /32 million pixels/);
    assert.equal(calls.closed, 1);
    assert.equal(calls.drawn.length, 0);
  });
});

test('logo, icon, portrait and hero sizes apply without stretching or losing transparent output', async () => {
  for (const [preset, edge] of [['logo', 512], ['icon', 160], ['portrait', 1200], ['hero', 2000]]) {
    await withImages({width: 2400, height: 1200, outputSize: 50000}, async (calls, canvas) => {
      const prepared = await media.prepareImage({type: 'image/png', size: 200000}, preset);
      assert.equal(prepared.width, edge);
      assert.equal(prepared.height, edge / 2);
      assert.equal(prepared.extension, 'webp');
      assert.equal(prepared.processed, true);
      assert.deepEqual(calls.contexts, [{type: '2d', settings: {alpha: true}}]);
      assert.deepEqual(calls.encoded, [{type: 'image/webp', quality: .88, width: edge, height: edge / 2}]);
      assert.equal(calls.closed, 1);
      assert.equal(canvas.width, 1, 'temporary canvas memory should be released');
    });
  }
});

test('poster conversion retains the existing 2000px limit and readable quality; source is never enlarged', async () => {
  await withImages({width: 3000, height: 4500}, async calls => {
    const prepared = await media.prepareImage({type: 'image/jpeg', size: 500000}, 'poster');
    assert.deepEqual([prepared.width, prepared.height], [1333, 2000]);
    assert.equal(calls.encoded[0].quality, .88);
  });
  await withImages({width: 360, height: 240, outputSize: 10000}, async calls => {
    const prepared = await media.prepareImage({type: 'image/png', size: 50000}, 'poster');
    assert.deepEqual([prepared.width, prepared.height], [360, 240]);
    assert.deepEqual(calls.drawn[0].slice(1), [0, 0, 360, 240]);
  });
});

test('already optimized images are kept when conversion is larger or offers negligible saving', async () => {
  for (const outputSize of [110000, 99000]) {
    await withImages({width: 480, height: 480, outputSize}, async calls => {
      const source = {type: 'image/jpeg', size: 100000};
      const prepared = await media.prepareImage(source, 'logo');
      assert.equal(prepared.blob, source);
      assert.equal(prepared.extension, 'jpg');
      assert.equal(prepared.processed, false);
      assert.equal(prepared.originalBytes, 100000);
      assert.equal(calls.closed, 1);
    });
  }
});

test('required dimensions still apply when resized output is larger, and unsupported WebP falls back to transparent PNG', async () => {
  await withImages({width: 1024, height: 1024, outputSize: 110000, outputType: 'image/png'}, async () => {
    const prepared = await media.prepareImage({type: 'image/png', size: 100000}, 'logo');
    assert.equal(prepared.extension, 'png');
    assert.equal(prepared.processed, true);
    assert.equal(prepared.width, 512);
  });
});

test('decoding buffers are closed on draw, canvas and encoder failures without mutating source data', async () => {
  for (const options of [{drawError: true}, {noContext: true}, {encodeError: true}, {nullBlob: true}]) {
    await withImages(options, async calls => {
      const source = {type: 'image/png', size: 100000};
      await assert.rejects(media.prepareImage(source));
      assert.equal(calls.closed, 1);
      assert.deepEqual(source, {type: 'image/png', size: 100000});
    });
  }
});

test('processed image exceeding the existing 5MiB storage guard is rejected', async () => {
  await withImages({width: 3000, height: 3000, outputSize: 6 * 1024 * 1024}, async calls => {
    await assert.rejects(media.prepareImage({type: 'image/png', size: 10 * 1024 * 1024}), /too large after compression/);
    assert.equal(calls.closed, 1);
  });
});

test('browser global exposes the same helper without requiring CommonJS', () => {
  const sandbox = {window: {}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/media-tools.js'), 'utf8'), sandbox);
  assert.equal(typeof sandbox.window.JSA_MEDIA.prepareImage, 'function');
  assert.equal(sandbox.window.JSA_MEDIA.presets.icon.maxEdge, 160);
});

test('all poster collections share reference-aware media export and replacement',()=>{
 const shared='https://example.test/shared.webp',thumb='https://example.test/thumb.webp';
 const content={gallery:[{photos:[{src:shared,thumbnail:thumb}]}],advertisements:[{photos:[shared]}],profileGallery:{posts:[{photos:[{src:shared,thumbnail:thumb}]}]},description:shared};
 const refs=media.collectImages(content);assert.equal(refs.length,2);
 assert.equal(refs.find(x=>x.src===shared).fields.length,3);
 assert.equal(refs.find(x=>x.src===thumb).fields.length,2);
 assert.equal(media.replaceImages(content,{[shared]:'https://example.test/new.webp'}),3);
 assert.equal(content.description,shared);
 assert.equal(content.profileGallery.posts[0].photos[0].src,'https://example.test/new.webp');
});
