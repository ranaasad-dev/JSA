'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const details = require('../assets/js/property-details.js');
const search = require('../assets/js/property-search.js');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.max(1, Math.abs(expected)) * 1e-12, `${actual} != ${expected}`);
const ids = values => Array.from(values, value => value.id);

function listing(overrides = {}) {
  return {
    id: 'JEA-001', category: 'agricultural', status: 'available',
    caption: { en: 'Farm land in Kotli', ur: 'کوٹلی میں زرعی زمین' },
    area: { en: 'Kotli, Nankana Sahib', ur: 'کوٹلی، ننکانہ صاحب' },
    photos: ['https://example.test/poster.webp'], ...overrides
  };
}

test('helper runs in the browser and normalization clones without changing legacy facts', () => {
  const context = { window: {} };
  vm.runInNewContext(read('assets/js/property-details.js'), context);
  assert.equal(typeof context.window.JSA_PROPERTY_DETAILS.priceFor, 'function');
  const original = listing({ pricePkr: 1234567, landArea: 7.5, landUnit: 'marla', demand: { en: 'verified old text' }, extra: { kept: true } });
  const before = copy(original), result = details.normalizeProperty(original);
  assert.deepEqual(original, before);
  assert.notEqual(result, original);
  assert.notEqual(result.extra, original.extra);
  assert.equal(result.uid, undefined, 'Normalizing must not migrate old references.');
  assert.equal(result.transaction, 'sale');
  assert.equal(result.priceBasis, 'total');
  assert.equal(result.pricePkr, original.pricePkr);
  assert.equal(result.landArea, original.landArea);
  assert.equal(result.marlaSqft, null);
  assert.equal(details.stableKey(result), 'JEA-001');
  assert.equal(details.stableKey({ ...result, uid: 'd48f09cf-b99f-46fa-a4a5-891243fd261f' }), 'd48f09cf-b99f-46fa-a4a5-891243fd261f');
});

test('a sale rate derives an unsaved total only from compatible measured area', () => {
  const property = listing({ transaction: 'sale', landArea: 72, landUnit: 'acre', priceBasis: 'acre', ratePkr: 7000000, pricePkr: null });
  const before = copy(property);
  assert.equal(details.priceFor(property, 'total'), 504000000);
  assert.equal(details.priceFor(property, 'acre'), 7000000);
  assert.equal(property.pricePkr, null);
  assert.deepEqual(property, before);
  assert.equal(details.priceFor({ ...property, landArea: null }, 'total'), null);
  assert.equal(details.priceFor({ ...property, landArea: null }, 'acre'), 7000000);
  assert.equal(details.priceFor({ ...property, pricePkr: 500000000 }, 'total'), 500000000, 'Never overwrite a confirmed negotiated total.');
});

test('sale unit rates can derive from explicit total with recorded area, never poster text', () => {
  const property = listing({ pricePkr: 32000000, landArea: 2, landUnit: 'acre', marlaSqft: 272.25 });
  assert.equal(details.priceFor(property, 'acre'), 16000000);
  assert.equal(details.priceFor(property, 'kanal'), 2000000);
  assert.equal(details.priceFor(property, 'marla'), 100000);
  assert.equal(details.priceFor({ ...property, marlaSqft: null }, 'marla'), null);
  assert.equal(details.priceFor(listing({ demand: { en: '70 lakh per acre' }, size: { en: '72 acres' } }), 'total'), null);
});

test('monthly and yearly amounts remain distinct and never count as sale totals', () => {
  const rent = listing({ transaction: 'rent', priceBasis: 'month', ratePkr: 50000, pricePkr: 2500000 });
  assert.equal(details.priceFor(rent, 'month'), 50000);
  assert.equal(details.priceFor(rent, 'year'), null);
  assert.equal(details.priceFor(rent, 'total'), null, 'A stale total must not relabel a monthly rental.');
  const annual = { ...rent, transaction: 'lease', priceBasis: 'year', ratePkr: 600000 };
  assert.equal(details.priceFor(annual, 'year'), 600000);
  assert.equal(details.priceFor(annual, 'month'), null);
  assert.equal(details.priceFor({ ...rent, transaction: 'sale' }, 'month'), null);
  assert.equal(details.priceFor({ ...rent, transaction: 'sale' }, 'total'), null);
  assert.equal(details.priceFor({ ...rent, transaction: 'lease', priceBasis: 'total' }, 'total'), 2500000);
});

test('nonfinite, string, negative and zero numbers never become computed prices', () => {
  for (const value of [0, -1, '500', NaN, Infinity, null, undefined]) {
    assert.equal(details.priceFor({ ratePkr: value, priceBasis: 'total' }), null);
    assert.equal(details.priceFor({ pricePkr: value }), null);
  }
  assert.equal(details.priceFor({ ratePkr: Number.MAX_VALUE, priceBasis: 'acre', landArea: 2, landUnit: 'acre' }), null);
});

test('fixed international area units convert independently of a Marla convention', () => {
  assert.equal(details.areaSqft({ landArea: 1, landUnit: 'acre' }), 43560);
  close(details.areaIn({ landArea: 1, landUnit: 'acre' }, 'sqm'), 4046.8564224);
  close(details.areaIn({ landArea: 4046.8564224, landUnit: 'sqm' }, 'acre'), 1);
  close(details.areaIn({ landArea: 1, landUnit: 'sqft' }, 'sqm'), 0.09290304);
});

test('Marla and Kanal use only the explicit convention saved on that listing', () => {
  for (const marlaSqft of [225, 250, 272.25]) {
    const property = { landArea: 5, landUnit: 'marla', marlaSqft };
    assert.equal(details.areaSqft(property), 5 * marlaSqft);
    assert.equal(details.areaIn(property, 'kanal'), 0.25);
    assert.equal(details.areaIn({ landArea: 1, landUnit: 'kanal', marlaSqft }, 'marla'), 20);
  }
  const old = { landArea: 5, landUnit: 'marla' };
  assert.equal(details.areaIn(old, 'marla'), 5);
  assert.equal(details.areaIn(old, 'kanal'), null);
  assert.equal(details.areaSqft(old), null);
  assert.equal(details.areaIn({ landArea: 1, landUnit: 'acre' }, 'marla'), null);
  assert.equal(details.areaSqft({ ...old, marlaSqft: 100 }), null);
});

test('location display preserves legacy text and avoids repeating a city/district', () => {
  const legacy = listing();
  assert.equal(details.locationText(legacy, 'en'), 'Kotli, Nankana Sahib');
  assert.equal(details.locationText({ ...legacy, location: { province: 'Punjab' } }, 'ur'), legacy.area.ur);
  const current = listing({ location: { locality: { en: 'Kotli', ur: 'کوٹلی' }, city: 'Nankana Sahib', district: 'Nankana Sahib', province: 'Punjab' } });
  assert.equal(details.locationText(current), 'Kotli, Nankana Sahib, Punjab');
});

test('draft completeness is distinct from preserving old published data', () => {
  const old = listing({ caption: { en: '', ur: '' }, area: { en: '', ur: '' } });
  assert.deepEqual(details.validateListing(old), []);
  const issues = details.validateListing(old, { requireReady: true });
  assert.ok(issues.some(issue => issue.field === 'caption'));
  assert.ok(issues.some(issue => issue.field === 'location'));
  assert.deepEqual(details.validateListing(listing(), { requireReady: true }), []);
  const empty = { id: 'JEA-002', category: 'plots', caption: { en: 'New property', ur: 'نئی پراپرٹی' }, location: { province: 'Punjab' }, photos: [] };
  assert.deepEqual(new Set(details.validateListing(empty, { requireReady: true }).map(issue => issue.field)), new Set(['caption', 'location', 'photos']));
});

test('validation protects number pairs, IDs, enum choices and thumbnail URLs', () => {
  for (const [patch, field] of [
    [{ landArea: 2 }, 'landArea'], [{ landUnit: 'acre' }, 'landArea'],
    [{ marlaSqft: '272.25' }, 'marlaSqft'], [{ transaction: 'auction' }, 'transaction'],
    [{ transaction: 'sale', priceBasis: 'month' }, 'priceBasis'], [{ uid: 'JEA-001' }, 'uid'],
    [{ keywords: ['valid', 42] }, 'keywords'], [{ visualType: 'realish' }, 'visualType'],
    [{ photos: [{ src: 'https://example.test/a.webp', thumbnail: 'javascript:alert(1)' }] }, 'photos.0.thumbnail'],
    [{ details: { bedrooms: NaN } }, 'details.bedrooms']
  ]) {
    assert.ok(details.validateListing(listing(patch)).some(issue => issue.field === field), field);
  }
  const valid = listing({ photos: [{ src: 'https://example.test/a.webp', thumbnail: 'https://example.test/a-small.webp', width: 1200, height: 1600, alt: { en: 'Poster', ur: 'پوسٹر' } }] });
  assert.deepEqual(details.validateListing(valid), []);
});

test('search compares converted areas but retains same-unit old records', () => {
  const rows = [
    listing({ id: 'acre', landArea: 1, landUnit: 'acre', marlaSqft: 272.25 }),
    listing({ id: 'marla', landArea: 160, landUnit: 'marla', marlaSqft: 272.25 }),
    listing({ id: 'legacy', landArea: 160, landUnit: 'marla' })
  ];
  assert.deepEqual(ids(search.filter(rows, { minArea: 1, maxArea: 1, landUnit: 'acre', sort: 'default' })), ['acre', 'marla']);
  assert.deepEqual(ids(search.filter(rows, { minArea: 160, maxArea: 160, landUnit: 'marla', sort: 'default' })), ['acre', 'marla', 'legacy']);
  assert.deepEqual(ids(search.filter(rows, { landUnit: 'acre', sort: 'area_asc' })), ['acre', 'marla']);
});

test('search and sorting use selected total/rate basis without mixing rents', () => {
  const rows = [
    listing({ id: 'large', landArea: 72, landUnit: 'acre', ratePkr: 7000000, priceBasis: 'acre' }),
    listing({ id: 'small', landArea: 1, landUnit: 'acre', pricePkr: 8000000 }),
    listing({ id: 'rent', transaction: 'rent', ratePkr: 50000, priceBasis: 'month' }),
    listing({ id: 'annual', transaction: 'lease', ratePkr: 50000, priceBasis: 'year' })
  ];
  assert.deepEqual(ids(search.filter(rows, { minPrice: 1, maxPrice: 10000000, sort: 'price_asc' })), ['small']);
  assert.deepEqual(ids(search.filter(rows, { priceBasis: 'acre', maxPrice: 7500000 })), ['large']);
  assert.deepEqual(ids(search.filter(rows, { transaction: 'rent', priceBasis: 'month', maxPrice: 60000 })), ['rent']);
  assert.deepEqual(ids(search.filter(rows, { priceBasis: 'month' })), ['rent']);
  assert.deepEqual(ids(search.filter(rows, { transaction: 'sale', priceBasis: 'acre', sort: 'price_asc' })), ['large', 'small']);
  assert.ok(search.normalizeCriteria({ priceBasis: 'weekly' }).errors.includes('priceBasis'));
  assert.ok(search.normalizeCriteria({ transaction: 'auction' }).errors.includes('transaction'));
});

test('English/Urdu/Roman Urdu aliases find existing categories without guessing numbers', () => {
  const property = listing({ caption: { en: 'Commercial shop', ur: 'کمرشل دکان' }, category: 'shops', area: { en: 'Kasur', ur: 'قصور' }, transaction: 'rent' });
  for (const query of ['dukaan kasur', 'dukan kiraya', 'دکان کرایہ', 'كمرشل دكان', 'shop rent']) assert.equal(search.matches(property, { query }), true, query);
  assert.equal(search.matches(listing(), { query: 'zameen kotli' }), true);
  assert.equal(search.matches(listing(), { query: 'zarai' }), true);
  assert.equal(search.matches(property, { query: 'zameen' }), false);
  const custom = listing({ category: 'custom-001', caption: { en: 'Investment unit' } });
  assert.equal(search.matches(custom, { query: 'dukan' }, { categories: [{ id: 'custom-001', name: { en: 'Shops', ur: 'دکانیں' } }] }), true);
});

test('structured city/locality and legacy location fallback use the same search controls', () => {
  const current = listing({ location: { cityId: 'kot-radha-kishan', city: 'Kot Radha Kishan', locality: { en: 'Gandhian Chowk', ur: 'گندھیاں چوک' } } });
  assert.equal(search.matches(current, { city: 'kot-radha-kishan', locality: 'gandhian' }), true);
  assert.equal(search.matches(current, { cityId: 'kot-radha-kishan', city: 'Kot Radha Kishan', locality: 'گندھیاں' }), true);
  assert.equal(search.matches(current, { city: 'Nankana Sahib' }), false, 'An old area field must not override a different structured city.');
  assert.equal(search.matches(listing(), { cityId: 'nankana-sahib', city: 'Nankana Sahib', locality: 'kotli' }), true);
});

test('selected city IDs resolve Urdu-only legacy locations through the optional catalogue', () => {
  const context = { window: { JSA_LOCATIONS: { find: id => id === 'nankana-sahib' ? { id, name: { en: 'Nankana Sahib', ur: 'ننکانہ صاحب' }, aliases: ['Nankana'] } : null } } };
  vm.runInNewContext(read('assets/js/property-details.js'), context);
  vm.runInNewContext(read('assets/js/property-search.js'), context);
  const row = listing({ area: { ur: 'کوٹلی، ضلع ننکانہ صاحب' } });
  assert.equal(context.window.JSA_PROPERTY_SEARCH.matches(row, { cityId: 'nankana-sahib' }), true);
});

test('private drafts are excluded and sorting/filtering never mutates input objects', () => {
  const rows = [listing(), listing({ id: 'draft', draft: true }), listing({ id: 'private', publicationStatus: 'draft' })];
  const before = copy(rows);
  assert.deepEqual(ids(search.filter(rows)), ['JEA-001']);
  assert.deepEqual(rows, before);
});
