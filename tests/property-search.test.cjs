'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const search = require('../assets/js/property-search.js');

const properties = [
  {
    id: 'OLD', category: 'plots', status: 'available',
    caption: { en: 'Legacy poster', ur: 'پرانا اشتہار' },
    demand: { en: '2.5 crore', ur: 'ڈھائی کروڑ' },
    size: { en: '5 acres', ur: 'پانچ ایکڑ' }
  },
  {
    id: 'A', category: 'agricultural', status: 'available',
    caption: { en: 'Farm land', ur: 'زرعی زمین' },
    area: { en: 'Kasur', ur: 'قصور' },
    pricePkr: 1000000, landArea: 2, landUnit: 'acre', updated: '2026-11-09'
  },
  {
    id: 'B', category: 'agricultural', status: 'available',
    caption: { en: 'Orchard', ur: 'باغ کی زمین' },
    area: { en: 'Lahore', ur: 'لاہور' },
    pricePkr: 5000000, landArea: 5, landUnit: 'acre', updated: '2026-12-01'
  },
  {
    id: 'C', category: 'plots', status: 'sold',
    caption: { en: 'City plot', ur: 'شہری پلاٹ' },
    area: { en: 'Lahore', ur: 'لاہور' },
    pricePkr: 5000000, landArea: 8, landUnit: 'kanal', updated: '2026-12-01'
  },
  {
    id: 'D', category: 'houses', status: 'available',
    pricePkr: null, landArea: null, landUnit: '', updated: 'not-a-date'
  }
];
const ids = values => values.map(value => value.id);

test('the same module exposes its API as a plain browser script', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/property-search.js'), 'utf8'), context);
  assert.equal(typeof context.window.JSA_PROPERTY_SEARCH.normalizeCriteria, 'function');
  assert.equal(typeof context.window.JSA_PROPERTY_SEARCH.matches, 'function');
  assert.equal(typeof context.window.JSA_PROPERTY_SEARCH.filter, 'function');
});

test('empty criteria keep legacy listings and default to recently updated', () => {
  const result = search.normalizeCriteria({ minPrice: ' ', maxArea: null, category: 'all', status: 'all' });
  assert.deepEqual(result.errors, []);
  assert.equal(result.criteria.minPrice, null);
  assert.equal(result.criteria.maxArea, null);
  assert.equal(result.criteria.category, '');
  assert.equal(result.criteria.status, '');
  assert.equal(result.criteria.sort, 'updated_desc');
  assert.deepEqual(ids(search.filter(properties)), ['B', 'C', 'A', 'OLD', 'D']);
});

test('both price bounds are inclusive and stored poster text is not guessed', () => {
  assert.deepEqual(ids(search.filter(properties, { minPrice: '1000000', maxPrice: '5000000', sort: 'default' })), ['A', 'B', 'C']);
  assert.deepEqual(ids(search.filter(properties, { minPrice: 5000000, maxPrice: 5000000, sort: 'default' })), ['B', 'C']);
  assert.equal(search.matches(properties[0], { minPrice: 1 }), false);
  assert.equal(search.matches(properties[0], { query: '2.5 crore' }), true);
});

test('one-sided bounds work and an explicit zero minimum is not an empty filter', () => {
  assert.deepEqual(ids(search.filter(properties, { maxPrice: 1000000 })), ['A']);
  assert.deepEqual(ids(search.filter(properties, { minPrice: 5000000, sort: 'default' })), ['B', 'C']);
  assert.deepEqual(ids(search.filter(properties, { minPrice: 0, sort: 'default' })), ['A', 'B', 'C']);
});

test('missing, string, zero, negative, and nonfinite stored numbers cannot satisfy numeric filters', () => {
  for (const pricePkr of [undefined, null, '', '1000000', 0, -1, NaN, Infinity]) {
    assert.equal(search.matches({ pricePkr }, { minPrice: 0 }), false);
  }
  for (const landArea of [undefined, null, '', '2', 0, -1, NaN, Infinity]) {
    assert.equal(search.matches({ landArea, landUnit: 'acre' }, { minArea: 0, landUnit: 'acre' }), false);
  }
});

test('area filtering is inclusive and compares only the explicitly selected unit', () => {
  assert.deepEqual(ids(search.filter(properties, { minArea: 2, maxArea: 5, landUnit: 'acre', sort: 'default' })), ['A', 'B']);
  assert.deepEqual(ids(search.filter(properties, { minArea: 5, maxArea: 5, landUnit: 'acre' })), ['B']);
  assert.deepEqual(ids(search.filter(properties, { landUnit: 'kanal' })), ['C']);
  assert.deepEqual(ids(search.filter(properties, { minArea: 1, maxArea: 10, landUnit: 'marla' })), []);
});

test('price, area, category, status, and bilingual query combine using AND', () => {
  const criteria = {
    query: 'لاہور زمین', category: 'agricultural', status: 'available',
    minPrice: 4000000, maxPrice: 6000000, minArea: 4, maxArea: 6, landUnit: 'acre'
  };
  assert.deepEqual(ids(search.filter(properties, criteria)), ['B']);
  assert.deepEqual(ids(search.filter(properties, { ...criteria, status: 'sold' })), []);
  assert.deepEqual(ids(search.filter(properties, { query: 'b LAHORE' })), ['B']);
});

test('search reads both languages, reference IDs, and legacy size text without mutating them', () => {
  assert.equal(search.matches(properties[0], { query: 'پرانا اشتہار' }), true);
  assert.equal(search.matches(properties[0], { query: 'old 5 acres' }), true);
  assert.equal(search.matches(properties[1], { query: '  FARM   kasur ' }), true);
  assert.equal(search.matches(properties[1], { query: 'Lahore' }), false);
});

test('invalid numeric input is rejected instead of accidentally becoming a broad search', () => {
  for (const value of ['abc', '2 crore', '1,00', '0x10', '-1', Infinity, NaN, true, [], {}, '1e309']) {
    const result = search.normalizeCriteria({ minPrice: value });
    assert.ok(result.errors.includes('minPrice'), String(value));
    assert.deepEqual(search.filter(properties, result.criteria), []);
  }
  assert.deepEqual(search.normalizeCriteria({ minPrice: '.5', maxPrice: '1e6' }).errors, []);
  assert.equal(search.normalizeCriteria({ minArea: '0.5', landUnit: 'acre' }).criteria.minArea, 0.5);
});

test('public numeric bounds accept Urdu/Arabic digits and correctly grouped thousands', () => {
  for (const [input, expected] of [
    ['۲۵', 25], ['٢٥', 25], ['۰', 0], ['٠', 0], [' .۵ ', 0.5],
    ['1,000', 1000], ['12,345,678.5', 12345678.5],
    ['۱,۰۰۰,۰۰۰', 1000000], ['١٬٠٠٠٫٥', 1000.5]
  ]) {
    const result = search.normalizeCriteria({ minPrice: input });
    assert.deepEqual(result.errors, [], input);
    assert.equal(result.criteria.minPrice, expected, input);
  }
  assert.deepEqual(ids(search.filter(properties, {
    minPrice: '۱٬۰۰۰٬۰۰۰', maxPrice: '٥٬٠٠٠٬٠٠٠', sort: 'default'
  })), ['A', 'B', 'C']);
  assert.deepEqual(ids(search.filter(properties, {
    minArea: '۲٫۵', maxArea: '٥', landUnit: 'acre'
  })), ['B']);
});

test('localized bounds still reject malformed grouping, negative and nonfinite values', () => {
  for (const value of [
    '1,00', '12,34', '1,000,00', '1,,000', ',100', '100,', '1000,000',
    '1,23,456', '1.000,50', '1,000.1,2', '۱٬۰۰', '-۲۵', '-١٬٠٠٠',
    '١e٣٠٩', 'Infinity', 'NaN'
  ]) {
    const result = search.normalizeCriteria({ minPrice: value });
    assert.ok(result.errors.includes('minPrice'), value);
    assert.deepEqual(search.filter(properties, result.criteria), [], value);
  }
});

test('range order, required area unit, unsupported status and unsupported sorting have stable errors', () => {
  assert.ok(search.normalizeCriteria({ minPrice: 10, maxPrice: 5 }).errors.includes('priceRange'));
  assert.ok(search.normalizeCriteria({ minArea: 10, maxArea: 5, landUnit: 'acre' }).errors.includes('areaRange'));
  assert.ok(search.normalizeCriteria({ minArea: 1 }).errors.includes('landUnit'));
  assert.ok(search.normalizeCriteria({ landUnit: 'hectare' }).errors.includes('landUnit'));
  assert.ok(search.normalizeCriteria({ status: 'unknown' }).errors.includes('status'));
  assert.ok(search.normalizeCriteria({ sort: 'newest' }).errors.includes('sort'));
  assert.deepEqual(search.filter(properties, { minPrice: 10, maxPrice: 5 }), []);
});

test('price sorting puts missing prices last in both directions and keeps ties stable', () => {
  assert.deepEqual(ids(search.filter(properties, { sort: 'price_asc' })), ['A', 'B', 'C', 'OLD', 'D']);
  assert.deepEqual(ids(search.filter(properties, { sort: 'price_desc' })), ['B', 'C', 'A', 'OLD', 'D']);
  const withInvalid = [...properties, { id: 'BAD', pricePkr: '999999999' }];
  assert.equal(search.filter(withInvalid, { sort: 'price_desc' }).at(-1).id, 'BAD');
});

test('recently updated rejects invalid calendar dates and never labels them as new', () => {
  const samples = [
    { id: 'missing' },
    { id: 'bad-day', updated: '2026-02-30' },
    { id: 'first', updated: '2026-02-28' },
    { id: 'same-date', updated: '2026-02-28' },
    { id: 'latest', updated: '2026-12-05' },
    { id: 'bad-format', updated: '12/5/2026' }
  ];
  assert.deepEqual(ids(search.filter(samples)), ['latest', 'first', 'same-date', 'missing', 'bad-day', 'bad-format']);
  assert.deepEqual(ids(search.filter([{ id: 'leap', updated: '2024-02-29' }, { id: 'nonleap', updated: '2025-02-29' }])), ['leap', 'nonleap']);
});

test('area sorting requires a unit and keeps unknown areas last for either direction', () => {
  for (const sort of ['area_asc', 'area_desc']) {
    assert.ok(search.normalizeCriteria({ sort }).errors.includes('areaSortUnit'));
    assert.deepEqual(search.filter(properties, { sort }), []);
  }
  const acreRows = [...properties, { id: 'no-area', landUnit: 'acre' }, { id: 'tie', landArea: 5, landUnit: 'acre' }];
  assert.deepEqual(ids(search.filter(acreRows, { sort: 'area_asc', landUnit: 'acre' })), ['A', 'B', 'tie', 'no-area']);
  assert.deepEqual(ids(search.filter(acreRows, { sort: 'area_desc', landUnit: 'acre' })), ['B', 'tie', 'A', 'no-area']);
});

test('all sorting returns a new array and leaves source order and objects unchanged', () => {
  const snapshots = JSON.stringify(properties);
  const frozen = Object.freeze(properties.map(property => Object.freeze({ ...property })));
  for (const sort of ['default', 'updated_desc', 'price_asc', 'price_desc', 'area_asc', 'area_desc']) {
    const result = search.filter(frozen, { sort, landUnit: sort.startsWith('area_') ? 'acre' : '' });
    assert.notEqual(result, frozen);
    assert.ok(result.every(property => frozen.includes(property)));
  }
  assert.deepEqual(ids(search.filter(frozen, { sort: 'default' })), ['OLD', 'A', 'B', 'C', 'D']);
  assert.equal(JSON.stringify(properties), snapshots);
});

test('malformed collections and entries fail safely', () => {
  assert.deepEqual(search.filter(null), []);
  assert.deepEqual(search.filter({}), []);
  assert.deepEqual(search.filter([null, false, 'poster', []]), []);
  assert.equal(search.matches(null, {}), false);
});
