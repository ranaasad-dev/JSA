'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const C = require('../assets/js/category-model.js');
const drafts = require('../admin/draft-store.js');
const editor = require('../admin/property-editor.js');
const root = path.resolve(__dirname, '..');
function model() {
  const box = { window: {} }; vm.createContext(box);
  for (const file of ['assets/js/site-content.js', 'assets/js/property-details.js', 'assets/js/category-model.js', 'assets/js/content-model.js']) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), box);
  return { api: box.window.JSA_MODEL, content: box.window.JSA_MODEL.normalize(box.window.SITE_CONTENT) };
}
test('extended categories migrate once, preserving existing names and later removals', () => {
  const { api, content } = model(); const old = content.categories.find(x => x.id === 'plots');
  assert.ok(content.categories.some(x => x.id === 'petrol-pump'));
  assert.ok(content.categories.some(x => x.id === 'farmhouse'));
  assert.equal(content.categories.length, 16);
  old.name.en = 'My plots'; old.enabled = false;
  content.categories = content.categories.filter(x => x.id !== 'workshops');
  const next = api.normalize(content);
  assert.equal(next.categories.find(x => x.id === 'plots').name.en, 'My plots');
  assert.equal(next.categories.find(x => x.id === 'plots').enabled, false);
  assert.equal(next.categories.some(x => x.id === 'workshops'), false);
  next.navigation = next.navigation.filter(x => x.id !== 'advertisements');
  assert.equal(api.normalize(next).navigation.some(x => x.id === 'advertisements'), false);
});
test('category field types reject executable templates and duplicate IDs', () => {
  const list = C.normalizeCategories([], true); C.validateCategories(list);
  list[0].fields.push({ id: '__proto__', label: { en: 'bad' }, type: 'text', searchable: false });
  assert.throws(() => C.validateCategories(list), /unique ID/);
  const altered = C.normalizeCategories([], true); altered[0].fields[0].type = 'eval';
  assert.throws(() => C.validateCategories(altered), /Unsupported/);
});
test('pump operational numbers require actual supplied units and accept optional unknowns', () => {
  const content = { categories: C.normalizeCategories([], true) }, category = C.getCategory(content, 'petrol-pump');
  assert.equal(C.validateDetails(category, {}).length, 0);
  assert.equal(C.validateDetails(category, { dailyPetrol: { value: 1800, unit: '' } }).length, 1);
  assert.equal(C.validateDetails(category, { dailyPetrol: { value: 1800, unit: 'litre' }, dailyDiesel: { value: null, unit: '' } }).length, 0);
  const parts = C.formatDetails(content, { category: 'petrol-pump', details: { tyreShop: false, dailyPetrol: { value: 1800, unit: 'litre' } } });
  assert.equal(parts.find(x => x.id === 'tyreShop').value, 'No');
  assert.equal(parts.find(x => x.id === 'dailyPetrol').value, '1800 Litres/day');
  assert.equal(editor.numeric('0').valid, false); assert.equal(editor.numeric('0', true).value, 0);
});
test('choice removal cannot silently invalidate existing property details', () => {
  const content = { categories: C.normalizeCategories([], true) }, cat = C.getCategory(content, 'petrol-pump');
  assert.equal(C.validateDetails(cat, { operation: 'operating' }).length, 0);
  cat.fields.find(f => f.id === 'operation').options = [{ id: 'closed', label: { en: 'Closed', ur: '' } }];
  assert.equal(C.validateDetails(cat, { operation: 'operating' }).length, 1);
});
test('public collections validate photos, albums and property links without publishing drafts', () => {
  const { api, content } = model();
  content.advertisements.push({ id: 'AD-1', uid: '1708fc86-ae6d-46f9-a2ac-b27983cef8c3', title: { en: 'Our services', ur: '' }, description: { en: '', ur: '' }, tags: [], photos: [{ src: 'assets/images/logo.png' }], propertyRef: '', visible: true, cta: 'whatsapp' });
  assert.doesNotThrow(() => api.validate(content));
  content.advertisements[0].publicationStatus = 'draft'; assert.throws(() => api.validate(content), /drafts/);
  delete content.advertisements[0].publicationStatus;
  content.advertisements[0].cta = 'property'; assert.throws(() => api.validate(content), /linked property/);
  content.advertisements[0].propertyRef = 'deleted-property'; assert.doesNotThrow(() => api.validate(content));
  content.profileGallery.posts.push({ id: 'PROFILE-1', title: { en: 'Achievement', ur: '' }, caption: { en: '', ur: '' }, visible: true, albumId: 'missing', photos: ['assets/images/logo.png'] });
  assert.throws(() => api.validate(content), /profile album/);
});
test('all editor drafts survive local recovery and are scoped to the signed-in account', () => {
  const data = new Map(), storage = { getItem: k => data.get(k) || null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
  const store = drafts.create({ storage, scope: 'site', userId: 'owner' });
  store.write({ content: { gallery: [] }, baseStamp: 'version-1', dirty: false, posters: { version: 1, drafts: [{ post: { title: 'Not published' } }] }, catalogue: { value: { id: 'new-category' } }, properties: { version: 1, drafts: [] } });
  assert.equal(store.read().posters.drafts[0].post.title, 'Not published');
  assert.equal(store.read().catalogue.value.id, 'new-category');
  assert.equal(drafts.create({ storage, scope: 'site', userId: 'someone-else' }).read(), null);
  assert.equal(store.read().content.posters, undefined);
});
