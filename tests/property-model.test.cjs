'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));

function fixture() {
  const context = { window: {}, URL };
  for (const file of ['property-details.js', 'feature-controls.js', 'site-content.js', 'content-model.js']) vm.runInNewContext(read('assets/js/' + file), context);
  const content = copy(context.window.SITE_CONTENT);
  content.gallery = [{ id: 'JEA-019', category: 'plots', status: 'available', photos: ['https://example.test/poster.webp'], pricePkr: 3000000, landArea: 5, landUnit: 'marla' }];
  return { ...context.window, content };
}

test('old published listings remain valid and a new default convention does not rewrite them', () => {
  const { JSA_MODEL: model, JSA_PROPERTY_DETAILS: details, content } = fixture();
  content.propertySettings = { defaultMarlaSqft: 272.25 };
  const before = copy(content);
  const result = model.validate(model.normalize(content));
  assert.deepEqual(content, before);
  assert.equal(result.gallery[0].uid, undefined);
  assert.equal(result.gallery[0].marlaSqft, null);
  assert.equal(details.areaSqft(result.gallery[0]), null);
  assert.equal(result.gallery[0].pricePkr, 3000000);
  assert.equal(result.gallery[0].transaction, 'sale');
  assert.equal(result.propertySettings.nextReference, 20);
  assert.deepEqual(copy(result.propertySettings.serviceCities), []);
});

test('reference highwater survives deletion and never changes existing references', () => {
  const { JSA_MODEL: model, content } = fixture();
  content.propertySettings = { nextReference: 150 };
  assert.equal(model.normalize(content).propertySettings.nextReference, 150);
  content.gallery = [];
  assert.equal(model.normalize(content).propertySettings.nextReference, 150);
  content.gallery = [{ id: 'JEA-170' }];
  assert.equal(model.normalize(content).propertySettings.nextReference, 171);
  assert.equal(content.gallery[0].id, 'JEA-170');
});

test('new numeric and choice errors fail before JSON cloning can erase them', () => {
  for (const [field, value] of [['ratePkr', NaN], ['ratePkr', Infinity], ['ratePkr', '50000'], ['marlaSqft', 100], ['transaction', 'auction'], ['priceBasis', 'weekly']]) {
    const { JSA_MODEL: model, content } = fixture();
    content.gallery[0][field] = value;
    assert.throws(() => model.normalize(content), undefined, field);
  }
  const { JSA_MODEL: model, content } = fixture();
  content.gallery[0].details = { bedrooms: NaN };
  assert.throws(() => model.normalize(content), /finite/);
});

test('structured photo metadata and location settings preserve their content', () => {
  const { JSA_MODEL: model, content } = fixture();
  content.gallery[0].photos = [{ src: 'https://example.test/large.webp', thumbnail: 'https://example.test/small.webp', width: 1200, height: 1600, alt: { ur: 'پوسٹر' } }];
  content.propertySettings = {
    serviceCities: ['kot-radha-kishan', 'Kasur'],
    customLocations: [{ id: 'custom-town', city: 'Custom town', name: { en: 'Custom town', ur: 'اپنا شہر' }, localities: ['Market', { name: { en: 'Model Town' } }] }, { kind: 'locality', cityId: 'kasur', name: 'New market' }]
  };
  const result = model.validate(model.normalize(content));
  assert.deepEqual(copy(result.gallery[0].photos), content.gallery[0].photos);
  assert.deepEqual(copy(result.propertySettings.customLocations), content.propertySettings.customLocations);
  content.gallery[0].photos[0].thumbnail = 'javascript:alert(1)';
  assert.throws(() => model.normalize(content), /thumbnail/);
});

test('private drafts and duplicate permanent IDs cannot enter published content', () => {
  for (const patch of [{ draft: true }, { isDraft: true }, { publicationStatus: 'draft' }, { visibility: 'draft' }, { status: 'draft' }]) {
    const { JSA_MODEL: model, content } = fixture();
    Object.assign(content.gallery[0], patch);
    assert.throws(() => model.normalize(content), /draft/i);
  }
  const { JSA_MODEL: model, content } = fixture();
  content.propertyDrafts = [];
  assert.throws(() => model.validate(model.normalize(content)), /Private property drafts/);
  delete content.propertyDrafts;
  content.gallery[0].uid = 'd48f09cf-b99f-46fa-a4a5-891243fd261f';
  content.gallery.push({ ...content.gallery[0], id: 'JEA-020' });
  assert.throws(() => model.validate(model.normalize(content)), /unique UUID/);
});
