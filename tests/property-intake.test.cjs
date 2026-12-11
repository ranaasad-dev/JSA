'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const intake = require('../admin/property-intake.js');
const catalogue = require('../assets/js/category-model.js');
const cities = require('../assets/data/punjab-places.json').places;
const content = { categories: catalogue.normalizeCategories(catalogue.defaults), gallery: [], propertySettings: {} };
const parse = (text, options = {}) => intake.parse(text, { content, cities, ...options });
const values = result => Object.assign({}, ...result.suggestions.map(item => item.values));
const warnings = result => result.warnings.map(item => item.code);

test('real petrol pump source suggests searchable values without assuming fuel units or availability', () => {
  const result = parse('Petrol Pump FOR SALE\nBrand: Vital\nLocation: Patoki\nDemand: 6 Cr\nLand: 62 Marls\nDaily Sale\nPetrol: 1800\nDiesel: 600\nTyre Shop\nTuck Shop\nContact: Rana Irfan 0300-0970707\nOffice address: Kot Radha Kishan');
  const v = values(result);
  assert.equal(v.category, 'petrol-pump'); assert.equal(v.transaction, 'sale');
  assert.equal(v.pricePkr, 60000000); assert.equal(v.priceBasis, 'total'); assert.equal(v.ratePkr, null);
  assert.equal(v.landArea, 62); assert.equal(v.landUnit, 'marla');
  assert.equal(v['location.city'].en, 'Pattoki'); assert.equal(v['location.district'], 'Kasur');
  assert.equal(v['details.brand'], 'Vital'); assert.equal(v['details.tyreShop'], true); assert.equal(v['details.tuckShop'], true);
  assert.equal(v['details.dailyPetrol'], undefined); assert.equal(v['details.dailyDiesel'], undefined);
  assert.ok(warnings(result).includes('field-dailyPetrol')); assert.ok(warnings(result).includes('field-dailyDiesel'));
  assert.equal(v.status, undefined); assert.equal(v.marlaSqft, undefined); assert.equal(v.id, undefined); assert.equal(v.contact, undefined);
});

test('Urdu farmhouse text preserves unknown prices and room/shed counts', () => {
  const result = parse('۸۰ مرلہ فارم ہاؤس برائے فروخت\nمکمل چار دیواری\nشیڈز تیار ہیں\nکمرے تیار ہیں\nعلاقہ: کپور چوک کے ساتھ\nرابطہ: 0300-0970707');
  const v = values(result); assert.equal(v.category, 'farmhouse'); assert.equal(v.landArea, 80); assert.equal(v.landUnit, 'marla');
  assert.equal(v['details.boundaryWall'], true); assert.equal(v['details.bedrooms'], undefined); assert.equal(v['details.sheds'], undefined);
  assert.equal(v.pricePkr, undefined); assert.equal(v['location.locality.ur'], 'کپور چوک کے ساتھ'); assert.equal(v.transaction, 'sale');
});

test('Urdu digits, currencies and exact catalog city names work', () => {
  const result = parse('قسم: گھر\nعنوان: پتوکی میں گھر\nشہر: پتوکی\nقیمت: ۶ کروڑ\nرقبہ: ۶۲ مرلہ\nبیڈ روم: ۳');
  const v = values(result); assert.equal(v.category, 'houses'); assert.equal(v.pricePkr, 60000000); assert.equal(v.landArea, 62);
  assert.equal(v['location.city'].en, 'Pattoki'); assert.equal(v['caption.ur'], 'پتوکی میں گھر'); assert.equal(v['details.bedrooms'], 3);
});

test('per acre pricing is a rate, not an invented total', () => {
  const v = values(parse('Category: Agricultural land\nFor sale\nPrice: 25 lakh per acre\nLand: 10 acres'));
  assert.equal(v.ratePkr, 2500000); assert.equal(v.priceBasis, 'acre'); assert.equal(v.pricePkr, null); assert.equal(v.landArea, 10);
});

test('monthly rent needs an explicit period', () => {
  const good = values(parse('House for rent\nMonthly rent: PKR 50,000\nSize: 5 marla'));
  assert.equal(good.transaction, 'rent'); assert.equal(good.ratePkr, 50000); assert.equal(good.priceBasis, 'month');
  const missing = parse('House for rent\nDemand: 50,000 PKR'); assert.equal(values(missing).pricePkr, undefined); assert.ok(warnings(missing).includes('price-ambiguous'));
});

test('Urdu price basis and Urdu decimal separator do not require conversion guesses', () => {
  const v = values(parse('قسم: زرعی زمین\nقیمت: ۲٫۵ کروڑ فی ایکڑ\nرقبہ: ۱۰ ایکڑ'));
  assert.equal(v.ratePkr, 25000000); assert.equal(v.priceBasis, 'acre'); assert.equal(v.landArea, 10);
});

test('unknown numeric price units and unknown area units remain empty', () => {
  const result = parse('House\nPrice: 6\nLand: 62'); assert.equal(values(result).pricePkr, undefined); assert.equal(values(result).landArea, undefined);
  assert.ok(warnings(result).includes('price-ambiguous')); assert.ok(warnings(result).includes('area-ambiguous'));
});

test('sales revenue, deposits and fees do not become the asking price', () => {
  for (const source of ['Petrol pump for sale\nDaily sales: 500000 PKR', 'House for rent\nSecurity deposit: 2 lakh', 'House for sale\nTransfer fee: 1 lakh', 'Price per month: 2 lakh deposit']) {
    const result = parse(source); assert.equal(values(result).pricePkr, undefined, source); assert.equal(values(result).ratePkr, undefined, source);
  }
  const v = values(parse('Petrol pump for sale\nDaily sales: 500000 PKR\nDemand: 6 crore'));
  assert.equal(v.pricePkr, 60000000);
});

test('covered and built-up size are not imported as land area', () => {
  for (const source of ['House for sale\nCovered area: 1500 sq ft', 'House for sale\nCovered area 1500 sq ft', 'House\nBuilt up: 900 sqft', 'House\nFloor area: 1000 square feet', 'Rate: 6 lakh / 5 marla']) {
    const result = parse(source); assert.equal(values(result).landArea, undefined, source);
  }
  assert.equal(values(parse('House\nLand: 5 marla\nCovered area: 1500 sq ft')).landArea, 5);
});

test('spaced and Unicode negative signs and foreign currencies never become positive PKR values', () => {
  for (const source of ['Demand: - 6 Cr', 'Demand: −6 Cr', 'Price: 6 crore USD', 'Demand: $6 crore', 'Price: 6 million euros']) {
    assert.equal(values(parse(source)).pricePkr, undefined, source);
  }
  for (const source of ['Land: −6 marla', 'Land: - 6 marla']) assert.equal(values(parse(source)).landArea, undefined, source);
});

test('both international and South Asian comma groupings are handled, malformed numbers are withheld', () => {
  assert.equal(values(parse('Price: PKR 6,00,00,000')).pricePkr, 60000000);
  assert.equal(values(parse('Price: 60,000,000 PKR')).pricePkr, 60000000);
  for (const source of ['Price: 6,00 PKR', 'Price: 1.2.3 crore', 'Price: 9007199254740992 PKR', 'Price: -6 crore', 'Price: 0 PKR']) assert.equal(values(parse(source)).pricePkr, undefined, source);
});

test('multiple sizes, ranges and dimensions cannot become an incorrect single land area', () => {
  for (const source of ['Plots 3/4/5/10 Marla', 'Plots 5 marla and 10 marla', 'Area: 5 to 10 marla', 'Area: 5 marla to 10 marla', 'Area: 10 x 20 sq ft', 'Area: -5 marla', 'Area: 1 kanal 5 marla']) {
    const result = parse(source); assert.equal(values(result).landArea, undefined, source); assert.ok(warnings(result).includes('area-ambiguous'), source);
  }
});

test('multiple or composite price figures and price ranges need manual confirmation', () => {
  for (const source of ['Price: 6 to 7 crore', 'Price: 6 crore or 7 crore', 'Price: 1 crore 50 lakh', 'Price: 6 crore\nPrice: 7 crore', 'Price: 6 crore per acre per kanal']) {
    const result = parse(source); assert.equal(values(result).pricePkr, undefined, source); assert.equal(values(result).ratePkr, undefined, source); assert.ok(warnings(result).includes('price-ambiguous'), source);
  }
});

test('repeating an identical confirmed price or area does not create false ambiguity', () => {
  const v = values(parse('Price: 60 lakh\nDemand: PKR 6,000,000\nLand: 5 marla\nArea: 5 marla'));
  assert.equal(v.pricePkr, 6000000); assert.equal(v.landArea, 5);
});

test('specific categories win over generic words within the same phrase', () => {
  assert.equal(values(parse('Commercial plot for sale')).category, 'commercial-plots');
  assert.equal(values(parse('Farm house for sale')).category, 'farmhouse');
  assert.equal(values(parse('House portion for rent')).category, 'portions');
});

test('mixed categories and transactions produce no fabricated single choice', () => {
  const result = parse('House and agricultural land for sale\nFor rent'); const v = values(result);
  assert.equal(v.category, undefined); assert.equal(v.transaction, undefined); assert.ok(warnings(result).includes('category-ambiguous'));
});

test('disabled categories are not imported', () => {
  const disabled = JSON.parse(JSON.stringify(content)); disabled.categories.find(item => item.id === 'petrol-pump').enabled = false;
  const result = parse('Category: Petrol pump\nBrand: Vital', { content: disabled });
  assert.equal(values(result).category, undefined); assert.equal(values(result)['details.brand'], undefined); assert.ok(warnings(result).includes('category-unknown'));
});

test('only explicit property location is used; footer offices and unlabeled places are ignored', () => {
  const result = parse('House for sale\nPattoki\nOffice address: Kot Radha Kishan\nContact: Lahore 0300-0970707');
  assert.equal(values(result)['location.city'], undefined);
  assert.equal(values(parse('City: Pattoki\nOffice location: Lahore'))['location.city'].en, 'Pattoki');
});

test('full addresses and conflicting cities stay available for manual selection', () => {
  for (const source of ['Location: Lahore Road near Pattoki', 'City: Pattoki\nCity: Lahore', 'City: Atlantis']) {
    const result = parse(source); assert.equal(values(result)['location.city'], undefined); assert.ok(warnings(result).includes('city-unmatched'));
  }
});

test('exact custom cities are supported without mutating the original catalogue', () => {
  const custom = { id: 'custom-1', name: { en: 'My Village', ur: 'میرا گاؤں' }, city: 'My Village', province: 'Punjab', district: 'Kasur', aliases: ['Mera Gaon'] };
  const v = values(parse('City: Mera Gaon', { cities: [custom] })); assert.equal(v['location.cityId'], 'custom-1');
  v['location.city'].en = 'Changed'; assert.equal(custom.name.en, 'My Village');
});

test('same-name cities in different districts are not silently resolved', () => {
  const places = [{ id: 'one', name: { en: 'Sample' }, district: 'A' }, { id: 'two', name: { en: 'Sample' }, district: 'B' }];
  assert.equal(values(parse('City: Sample', { cities: places }))['location.cityId'], undefined);
});

test('fuel quantities require explicit daily unit and support zero', () => {
  const result = parse('Petrol pump\nDaily petrol: 1800 litres\nDiesel: 0 litres/day'); const v = values(result);
  assert.deepEqual(v['details.dailyPetrol'], { value: 1800, unit: 'litre' }); assert.deepEqual(v['details.dailyDiesel'], { value: 0, unit: 'litre' });
  assert.equal(values(parse('Petrol pump\nPetrol: 1800 litres'))['details.dailyPetrol'], undefined);
});

test('explicit yes/no facilities are imported while planned or unclear facilities are withheld', () => {
  const v = values(parse('Farmhouse\nBoundary wall: No\nTube well: Yes\nCanal water: planned\nBedrooms: 0'));
  assert.equal(v['details.boundaryWall'], false); assert.equal(v['details.tubeWell'], true); assert.equal(v['details.canalWater'], undefined); assert.equal(v['details.bedrooms'], 0);
});

test('category-specific fields only belong to the detected category', () => {
  const v = values(parse('House for sale\nBrand: Vital\nPetrol: 2000 litres/day\nBedrooms: 3'));
  assert.equal(v['details.brand'], undefined); assert.equal(v['details.dailyPetrol'], undefined); assert.equal(v['details.bedrooms'], 3);
});

test('custom categories and exact configured text/number/options/checkbox fields work', () => {
  const custom = { categories: [{ id: 'hotel', enabled: true, name: { en: 'Hotel', ur: 'ہوٹل' }, fields: [
    { id: 'rooms', label: { en: 'Rooms' }, type: 'number' }, { id: 'name', label: { en: 'Hotel name' }, type: 'text' },
    { id: 'pool', label: { en: 'Pool' }, type: 'checkbox' }, { id: 'grade', label: { en: 'Grade' }, type: 'select', options: [{ id: 'three', label: { en: 'Three stars' } }] },
    { id: 'access', label: { en: 'Access' }, type: 'multiselect', options: [{ id: 'road', label: { en: 'Road' } }, { id: 'rail', label: { en: 'Rail' } }] }
  ] }] };
  const v = values(parse('Category: Hotel\nRooms: 20\nHotel name: Sunset Hotel\nPool: yes\nGrade: Three stars\nAccess: Road, Rail', { content: custom }));
  assert.equal(v.category, 'hotel'); assert.equal(v['details.rooms'], 20); assert.equal(v['details.name'], 'Sunset Hotel'); assert.equal(v['details.pool'], true);
  assert.equal(v['details.grade'], 'three'); assert.deepEqual(v['details.access'], ['road', 'rail']);
});

test('prototype-like category/field IDs and unconfigured text do not become executable field paths', () => {
  const custom = { categories: [{ id: 'hotel', enabled: true, name: { en: 'Hotel' }, fields: [{ id: '__proto__', label: { en: 'Hack' }, type: 'text' }, { id: 'constructor', label: { en: 'Hack' }, type: 'text' }] }] };
  const result = parse('Category: Hotel\nHack: yes\nTitle: <img src=x onerror=alert(1)>\nContact: 123\nJEA-999', { content: custom });
  assert.deepEqual(Object.keys(values(result)).sort(), ['caption.en', 'category']); assert.equal({}.polluted, undefined);
  assert.equal(values(result)['caption.en'], '<img src=x onerror=alert(1)>'); // plain string; UI uses textContent.
});

test('input limits reject the whole overlong input and parsing is deterministic and nonmutating', () => {
  assert.equal(intake.maxTextLength, 12000); assert.ok(warnings(parse('a'.repeat(12001))).includes('too-long')); assert.equal(parse('a'.repeat(12001)).suggestions.length, 0);
  assert.ok(warnings(parse('  ')).includes('empty'));
  assert.ok(warnings(parse('x\n'.repeat(301))).includes('too-many-lines'));
  const before = JSON.stringify(content), cityBefore = JSON.stringify(cities);
  assert.deepEqual(parse('House for sale\nLand: 5 marla'), parse('House for sale\nLand: 5 marla'));
  assert.equal(JSON.stringify(content), before); assert.equal(JSON.stringify(cities), cityBefore);
});
