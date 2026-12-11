'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const details = require('../assets/js/property-details.js');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));
const uidA = 'f94912f1-891f-40d2-ae93-88410e0acbea';
const uidB = '945e9915-4131-4654-aadf-2957a06fc621';
const listing = (id, overrides = {}) => ({ id, category: 'plots', status: 'available', photos: ['https://example.test/poster.webp'], ...overrides });

function fixture(withHelper = true) {
  const context = { window: {}, URL };
  const files = [...(withHelper ? ['property-details.js'] : []), 'feature-controls.js', 'site-content.js', 'content-model.js'];
  for (const file of files) vm.runInNewContext(read('assets/js/' + file), context);
  const content = copy(context.window.SITE_CONTENT);
  content.gallery = [];
  content.propertySettings = { nextReference: 6 };
  return { model: context.window.JSA_MODEL, content };
}

test('manual references preserve leading zeros and produce a useful canonical value', () => {
  for (const [input, expected] of [['001', '001'], [' jea ۰۰۱ ', 'JEA-001'], ['pump\u2014٠٢٥', 'PUMP-025'], ['  LHR  --  025  ', 'LHR-025'], ['ＪＥＡ－００１', 'JEA-001']]) {
    assert.deepEqual(details.validateReference(input), { valid: true, value: expected });
    assert.equal(details.normalizeReference(input), expected);
  }
  assert.notEqual(details.referenceKey('001'), details.referenceKey('1'), 'Leading zeros are deliberate parts of a manual code.');
});

test('reference keys unify case, whitespace, dash styles and Urdu digits', () => {
  const variants = ['JEA-001', 'jea001', 'JEA 001', ' jea\u2011001 ', 'JEA\u2212۰۰۱', 'ＪＥＡ　٠٠١'];
  assert.deepEqual([...new Set(variants.map(details.referenceKey))], ['JEA001']);
  assert.equal(details.referenceKey(null), '');
  assert.equal(details.referenceKey(1), '', 'A number cannot preserve the intended leading zeros.');
});

test('new reference validation rejects invalid code text without silently stripping it', () => {
  for (const input of ['', '   ', null, 1, '-ABC', 'ABC-', 'A/B', 'A_B', '<script>', 'AB\u200B001', 'AB\u202E001', 'AB\u0000001', 'پلاٹ-001']) {
    const result = details.validateReference(input);
    assert.equal(result.valid, false, String(input));
    assert.equal(typeof result.error, 'string');
    assert.ok(result.error.length > 0);
  }
  assert.equal(details.validateReference('A'.repeat(40)).valid, true);
  assert.equal(details.validateReference('A'.repeat(41)).valid, false);
});

test('UUID-like references and reserved object names cannot become manual display references', () => {
  for (const input of [uidA, uidA.toUpperCase(), uidA.replace(/-/g, ''), '00000000-0000-0000-0000-000000000000', 'prototype', 'constructor', '__proto__']) {
    assert.equal(details.validateReference(input).valid, false, input);
  }
});

test('legacy property normalization retains exact display references and UUIDs', () => {
  const before = listing(' Legacy / ۰۰۷ ', { uid: uidA, extra: { marker: 'keep' } });
  const result = details.normalizeProperty(before);
  assert.equal(result.id, before.id);
  assert.equal(result.uid, before.uid);
  assert.notEqual(result.extra, before.extra);
  assert.equal(before.id, ' Legacy / ۰۰۷ ');
  assert.deepEqual(details.validateListing(result).filter(issue => issue.field === 'id'), []);
  assert.deepEqual(details.validateListing(listing('JEA-PENDING'), { requireReady: true }).filter(issue => issue.field === 'id'), []);
});

test('content validation blocks references that differ only by case, hyphens or localized digits', () => {
  for (const duplicate of ['jea-001', 'JEA001', 'JEA 001', 'JEA\u2013۰۰۱']) {
    const { model, content } = fixture();
    content.gallery = [listing('JEA-001', { uid: uidA }), listing(duplicate, { uid: uidB })];
    assert.throws(() => model.validate(model.normalize(content)), /unique reference/i, duplicate);
  }
});

test('cross-property reference and UUID collisions are blocked in either gallery order', () => {
  for (const rawId of [uidA, uidA.toUpperCase(), uidA.replace(/-/g, '')]) {
    for (const reverse of [false, true]) {
      const { model, content } = fixture();
      content.gallery = [listing('PLOT-001', { uid: uidA }), listing(rawId, { uid: uidB })];
      if (reverse) content.gallery.reverse();
      assert.throws(() => model.validate(model.normalize(content)), /unique reference/i);
    }
  }
});

test('same-property legacy reference and UID equality is preserved without allowing duplicate UUIDs', () => {
  const { model, content } = fixture();
  content.gallery = [listing(uidA, { uid: uidA })];
  assert.equal(model.validate(model.normalize(content)).gallery[0].id, uidA);
  content.gallery.push(listing('NEW-001', { uid: uidA.toUpperCase() }));
  assert.throws(() => model.validate(model.normalize(content)), /unique UUID/i);
});

test('nonstring and blank stored references cannot enter published content', () => {
  for (const id of [undefined, null, '', ' \t ', 1, [], {}]) {
    const { model, content } = fixture();
    content.gallery = [listing(id)];
    assert.throws(() => model.validate(model.normalize(content)), /unique reference/i, JSON.stringify(id));
  }
});

test('legacy IDs, UIDs and unrelated facts remain unchanged and automatic highwater survives', () => {
  const { model, content } = fixture();
  content.gallery = [listing(' Legacy / ۰۰۷ ', { uid: uidA, pricePkr: 2000000 }), listing('001', { uid: uidB })];
  const before = copy(content);
  const result = model.validate(model.normalize(content));
  assert.equal(result.gallery[0].id, before.gallery[0].id);
  assert.equal(result.gallery[0].uid, uidA);
  assert.equal(result.gallery[0].pricePkr, 2000000);
  assert.equal(result.gallery[1].id, '001');
  assert.equal(result.propertySettings.nextReference, 6);
  assert.deepEqual(content, before);
  content.gallery.push(listing('JEA-170'));
  assert.equal(model.normalize(content).propertySettings.nextReference, 171);
  content.propertySettings.nextReference = 200;
  content.gallery = [];
  assert.equal(model.normalize(content).propertySettings.nextReference, 200);
});

test('content-model fallback protects cached callers without the new helper', () => {
  const { model, content } = fixture(false);
  content.gallery = [listing('PUMP-001'), listing('pump ۰۰۱')];
  assert.throws(() => model.validate(model.normalize(content)), /unique reference/i);
  content.gallery = [listing('PUMP-001', { uid: uidA }), listing(uidA.replace(/-/g, ''), { uid: uidB })];
  assert.throws(() => model.validate(model.normalize(content)), /unique reference/i);
});

test('normalization seeds active references without changing case, legacy IDs or the input snapshot', () => {
  const { model, content } = fixture();
  content.gallery = [listing('pump-۰۲۵', { uid: uidA }), listing('Legacy / 7')];
  const before = copy(content);
  const result = model.normalize(content);
  assert.deepEqual(copy(result.propertySettings.referenceReservations), [
    { reference: 'pump-۰۲۵', propertyKey: uidA },
    { reference: 'Legacy / 7', propertyKey: 'Legacy / 7' }
  ]);
  assert.deepEqual(content, before);
  assert.deepEqual(copy(model.normalize(result).propertySettings.referenceReservations), copy(result.propertySettings.referenceReservations));
});

test('deleting a listing retains its reference reservation and blocks a different property from reusing it', () => {
  const { model, content } = fixture();
  content.gallery = [listing('PUMP-001', { uid: uidA })];
  const removed = model.normalize(content);
  removed.gallery = [];
  const publishedEmpty = model.validate(model.normalize(removed));
  assert.deepEqual(copy(publishedEmpty.propertySettings.referenceReservations), [{ reference: 'PUMP-001', propertyKey: uidA }]);
  const attempted = copy(publishedEmpty);
  attempted.gallery.push(listing('pump ۰۰۱', { uid: uidB }));
  const before = copy(attempted);
  assert.throws(() => model.normalize(attempted), /unique reference/i);
  assert.throws(() => model.validate(attempted), /unique reference/i);
  assert.deepEqual(attempted, before);
});

test('an intentionally restored draft with the same permanent UID retains ownership of its reference', () => {
  const { model, content } = fixture();
  content.propertySettings.referenceReservations = [{ reference: 'PUMP-001', propertyKey: uidA }];
  content.gallery = [listing('PUMP-001', { uid: uidA })];
  assert.equal(model.validate(model.normalize(content)).gallery[0].uid, uidA);
  assert.equal(model.normalize(content).propertySettings.referenceReservations.length, 1);
});

test('a present reservation ledger must own every active listing, even in direct publish validation', () => {
  const { model, content } = fixture();
  const normalized = model.normalize(content);
  normalized.gallery = [listing('OWN-001', { uid: uidA })];
  assert.throws(() => model.validate(normalized), /unique reference reservation/i);
  normalized.propertySettings.referenceReservations = [{ reference: 'OWN-001', propertyKey: uidB }];
  assert.throws(() => model.validate(normalized), /unique reference reservation/i);
});

test('malformed or conflicting reservation ledgers fail before mutation', () => {
  for (const entries of [null, {}, [null], ['JEA-001'], [{ reference: '', propertyKey: uidA }], [{ reference: 'A-1', propertyKey: 1 }], [{ reference: '---', propertyKey: uidA }], [{ reference: 'A-1', propertyKey: uidA }, { reference: 'a ۱', propertyKey: uidB }]]) {
    const { model, content } = fixture();
    content.propertySettings.referenceReservations = entries;
    const before = copy(content);
    assert.throws(() => model.normalize(content), /reference/i);
    assert.deepEqual(content, before);
  }
});

test('old same-owner reservations are preserved, with no duplicate created by seeding', () => {
  const { model, content } = fixture();
  const original = [{ reference: 'PUMP-001', propertyKey: uidA }, { reference: 'pump ۰۰۱', propertyKey: uidA.toUpperCase() }];
  content.propertySettings.referenceReservations = copy(original);
  content.gallery = [listing('PUMP-001', { uid: uidA })];
  const result = model.validate(model.normalize(content));
  assert.deepEqual(copy(result.propertySettings.referenceReservations), original);
});

test('reservation storage has an explicit limit and never silently prunes deleted references', () => {
  const { model, content } = fixture();
  const entries = Array.from({ length: 10000 }, (_, i) => ({ reference: 'OLD-' + i, propertyKey: 'old-property-' + i }));
  content.propertySettings.referenceReservations = entries;
  const accepted = model.validate(model.normalize(content));
  assert.equal(accepted.propertySettings.referenceReservations.length, 10000);
  content.gallery = [listing('NEW-001', { uid: uidA })];
  assert.throws(() => model.normalize(content), /reservation limit/i);
  assert.equal(entries.length, 10000);
  content.gallery = [];
  content.propertySettings.referenceReservations = [...entries, { reference: 'EXTRA', propertyKey: uidA }];
  assert.throws(() => model.normalize(content), /10000/);
});

test('reference reservations preserve older long legacy values without applying new-entry format restrictions', () => {
  const { model, content } = fixture();
  const legacy = 'Legacy / ' + 'x'.repeat(140);
  content.gallery = [listing(legacy)];
  const result = model.validate(model.normalize(content));
  assert.equal(result.gallery[0].id, legacy);
  assert.equal(result.propertySettings.referenceReservations[0].reference, legacy);
});

test('restoring an old backup retains current deleted-reference reservations and highwater', () => {
  const { model, content } = fixture();
  const current = model.normalize(content);
  current.propertySettings.nextReference = 15;
  current.propertySettings.referenceReservations = [{ reference: 'PUMP-001', propertyKey: uidA }];
  current.brand.en = 'Current brand';
  const backup = copy(content);
  backup.brand.en = 'Requested backup brand';
  backup.propertySettings.nextReference = 1;
  const beforeCurrent = copy(current), beforeBackup = copy(backup);
  const restored = model.preserveReferenceReservations(backup, current, null, { gallery: [] });
  assert.deepEqual(copy(restored.propertySettings.referenceReservations), [{ reference: 'PUMP-001', propertyKey: uidA }]);
  assert.equal(restored.propertySettings.nextReference, 15);
  assert.equal(restored.brand.en, 'Requested backup brand');
  assert.deepEqual(copy(current), beforeCurrent);
  assert.deepEqual(backup, beforeBackup);
  assert.doesNotThrow(() => model.validate(restored));
});

test('backup merge permits same-UID restoration, deduplicates ownership and refuses reused refs', () => {
  const { model, content } = fixture();
  const source = { gallery: [], propertySettings: { referenceReservations: [{ reference: 'PUMP-001', propertyKey: uidA }] } };
  content.gallery = [listing('PUMP-001', { uid: uidA })];
  const restored = model.preserveReferenceReservations(content, source, source);
  assert.equal(restored.propertySettings.referenceReservations.length, 1);
  assert.equal(restored.gallery[0].uid, uidA);
  content.gallery[0].uid = uidB;
  const before = copy(content);
  assert.throws(() => model.preserveReferenceReservations(content, source), /unique reference/i);
  assert.deepEqual(content, before);
});

test('backup merge seeds current source properties even when an older source lacks a ledger', () => {
  const { model, content } = fixture();
  const source = { gallery: [listing('JEA-025', { uid: uidA })] };
  const result = model.preserveReferenceReservations(content, source);
  assert.equal(result.gallery.length, 0, 'Source listings must not replace the requested snapshot.');
  assert.equal(result.propertySettings.nextReference, 26);
  assert.deepEqual(copy(result.propertySettings.referenceReservations), [{ reference: 'JEA-025', propertyKey: uidA }]);
});

test('draft recovery can merge reservations without demanding that unrelated pending settings publish yet', () => {
  const { model, content } = fixture();
  const pending = model.normalize(content);
  pending.whatsappButton.shape = 'unfinished-setting';
  const result = model.preserveReferenceReservations(pending, { gallery: [] });
  assert.equal(result.whatsappButton.shape, 'unfinished-setting');
  assert.throws(() => model.validate(result), /WhatsApp button/);
});
