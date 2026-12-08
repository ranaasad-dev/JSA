/* Stable category IDs and controlled, optional specialist fields. No executable templates. */
(function (root, factory) {
  'use strict'; const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_CATEGORIES = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const bi = (en, ur = '') => ({ en, ur });
  const record = x => x && typeof x === 'object' && !Array.isArray(x);
  const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
  const idOK = id => typeof id === 'string' && /^[a-zA-Z][a-zA-Z0-9-]{0,79}$/.test(id) && !forbidden.has(id);
  const tr = (value, lang = 'en') => typeof value === 'string' ? value : value?.[lang] || value?.en || value?.ur || '';
  const field = (id, en, ur, type = 'checkbox', extra = {}) => ({ id, label: bi(en, ur), type, searchable: type === 'checkbox' || type === 'select', ...extra });
  const homes = [field('bedrooms', 'Bedrooms', 'بیڈ روم', 'number'), field('bathrooms', 'Bathrooms', 'باتھ روم', 'number'), field('frontageFt', 'Frontage (feet)', 'فرنٹ (فٹ)', 'number')];
  const land = [field('tubeWell', 'Tube well', 'ٹیوب ویل'), field('canalWater', 'Canal water', 'نہری پانی'), field('dera', 'Dera', 'ڈیرہ'), field('drinkingWater', 'Drinking water', 'پینے کا پانی'), field('frontageFt', 'Frontage (feet)', 'فرنٹ (فٹ)', 'number')];
  const fuelUnits = [{ id: 'litre', label: bi('Litres/day', 'لیٹر روزانہ') }, { id: 'kilolitre', label: bi('Kilolitres/day', 'کلو لیٹر روزانہ') }];
  const defaults = [
    { id: 'plots', name: bi('Plots', 'پلاٹس'), fields: [field('corner', 'Corner plot', 'کارنر پلاٹ'), field('frontageFt', 'Frontage (feet)', 'فرنٹ (فٹ)', 'number')] },
    { id: 'houses', name: bi('Houses', 'گھر'), fields: homes },
    { id: 'shops', name: bi('Shops', 'دکانیں'), fields: [field('frontageFt', 'Frontage (feet)', 'فرنٹ (فٹ)', 'number'), field('floor', 'Floor', 'منزل', 'text')] },
    { id: 'agricultural', name: bi('Agricultural land', 'زرعی زمین'), fields: land },
    { id: 'farmhouse', name: bi('Farmhouse', 'فارم ہاؤس'), fields: [...homes, field('sheds', 'Number of sheds', 'شیڈز کی تعداد', 'number'), field('boundaryWall', 'Boundary wall', 'چار دیواری'), ...land.filter(x => x.id !== 'frontageFt')] },
    { id: 'petrol-pump', name: bi('Petrol pump', 'پٹرول پمپ'), fields: [
      field('brand', 'Company / brand', 'کمپنی / برانڈ', 'text'),
      field('operation', 'Operating status', 'کاروباری حیثیت', 'select', { options: [{ id: 'operating', label: bi('Operating', 'چل رہا ہے') }, { id: 'closed', label: bi('Closed', 'بند') }, { id: 'under-construction', label: bi('Under construction', 'زیر تعمیر') }] }),
      field('dailyPetrol', 'Daily petrol sales — confirm unit', 'روزانہ پٹرول فروخت — اکائی تصدیق کریں', 'quantity', { units: fuelUnits, searchable: false }),
      field('dailyDiesel', 'Daily diesel sales — confirm unit', 'روزانہ ڈیزل فروخت — اکائی تصدیق کریں', 'quantity', { units: fuelUnits, searchable: false }),
      field('tyreShop', 'Tyre shop', 'ٹائر شاپ'), field('tuckShop', 'Tuck shop', 'ٹک شاپ')
    ] },
    { id: 'apartments', name: bi('Flats / apartments', 'فلیٹس / اپارٹمنٹس'), fields: [...homes, field('floor', 'Floor', 'منزل', 'text')] },
    { id: 'portions', name: bi('House portions', 'گھر کے پورشن'), fields: homes },
    { id: 'commercial-plots', name: bi('Commercial plots', 'کمرشل پلاٹس'), fields: [field('frontageFt', 'Frontage (feet)', 'فرنٹ (فٹ)', 'number')] },
    { id: 'offices', name: bi('Offices', 'دفاتر'), fields: [field('floor', 'Floor', 'منزل', 'text'), field('parking', 'Parking', 'پارکنگ')] },
    { id: 'buildings', name: bi('Plazas / buildings', 'پلازے / عمارتیں'), fields: [field('floors', 'Number of floors', 'منزلوں کی تعداد', 'number'), field('parking', 'Parking', 'پارکنگ')] },
    { id: 'warehouses', name: bi('Warehouses / godowns', 'گودام'), fields: [field('frontageFt', 'Frontage (feet)', 'فرنٹ (فٹ)', 'number')] },
    { id: 'factories', name: bi('Factories', 'فیکٹریاں'), fields: [field('electricity', 'Electricity connection', 'بجلی کا کنکشن'), field('frontageFt', 'Frontage (feet)', 'فرنٹ (فٹ)', 'number')] },
    { id: 'workshops', name: bi('Workshops', 'ورکشاپس'), fields: [] },
    { id: 'dairy-poultry', name: bi('Dairy / poultry farms', 'ڈیری / پولٹری فارم'), fields: [field('sheds', 'Number of sheds', 'شیڈز کی تعداد', 'number'), ...land] },
    { id: 'other', name: bi('Other property', 'دیگر پراپرٹی'), fields: [] }
  ];
  function normalizeCategories(categories, addDefaults = false) {
    const list = Array.isArray(categories) ? clone(categories) : [];
    if (addDefaults) for (const item of defaults) if (!list.some(cat => cat.id === item.id)) list.push(clone(item));
    for (const cat of list) { cat.enabled ??= true; cat.fields ??= clone(defaults.find(item => item.id === cat.id)?.fields || []); }
    return list;
  }
  function entries(content, { enabledOnly = false } = {}) { return (content?.categories || []).filter(cat => !enabledOnly || cat.enabled !== false); }
  function getCategory(content, id) { return entries(content).find(cat => cat.id === id) || null; }
  function fieldsFor(content, id) { return getCategory(content, id)?.fields || []; }
  function hasName(value) { return record(value) && ['en', 'ur'].every(key => value[key] === undefined || typeof value[key] === 'string') && ['en', 'ur'].some(key => value[key]?.trim()); }
  function validateCategories(categories) {
    if (!Array.isArray(categories) || categories.length > 200) throw Error('Keep a valid category list (up to 200 categories).');
    const ids = new Set();
    for (const cat of categories) {
      if (!record(cat) || !/^[a-z0-9-]+$/.test(cat.id || '') || !idOK(cat.id) || cat.id === 'all' || ids.has(cat.id)) throw Error('Categories need unique, stable IDs.'); ids.add(cat.id);
      if (!hasName(cat.name) || typeof cat.enabled !== 'boolean') throw Error('Add a category name and valid visibility setting.');
      if (!Array.isArray(cat.fields) || cat.fields.length > 30) throw Error('Keep up to 30 optional fields per category.');
      const fields = new Set();
      for (const item of cat.fields) {
        if (!record(item) || !idOK(item.id) || fields.has(item.id) || !hasName(item.label)) throw Error('Each category field needs a unique ID and label.'); fields.add(item.id);
        if (!['text', 'number', 'select', 'multiselect', 'checkbox', 'quantity'].includes(item.type) || typeof item.searchable !== 'boolean') throw Error('Unsupported category field type.');
        for (const key of ['options', 'units']) if (item[key] !== undefined) {
          if (!Array.isArray(item[key]) || item[key].length > 100) throw Error('Field choices must be a short list.');
          const values = new Set(); for (const option of item[key]) { if (!record(option) || !idOK(option.id) || values.has(option.id) || !hasName(option.label)) throw Error('Field choices need unique IDs and labels.'); values.add(option.id); }
        }
        if (['select', 'multiselect'].includes(item.type) && !item.options?.length) throw Error('Dropdown fields need at least one choice.');
        if (item.type === 'quantity' && !item.units?.length) throw Error('Number + unit fields need at least one unit.');
      }
    }
    return categories;
  }
  function validateDetails(category, details) {
    const issues = []; if (details === undefined) return issues;
    if (!record(details)) return [{ field: 'details', messageEn: 'Specialist details must be a valid object.', messageUr: 'اضافی تفصیلات درست نہیں۔' }];
    for (const item of category?.fields || []) {
      const v = details[item.id]; if (v === undefined || v === null || v === '') continue;
      let ok = true;
      if (item.type === 'text') ok = typeof v === 'string' && v.length <= 1000;
      if (item.type === 'number') ok = typeof v === 'number' && Number.isFinite(v) && v >= 0;
      if (item.type === 'checkbox') ok = typeof v === 'boolean';
      if (item.type === 'select') ok = (item.options || []).some(option => option.id === v);
      if (item.type === 'multiselect') ok = Array.isArray(v) && v.length <= 100 && new Set(v).size === v.length && v.every(id => (item.options || []).some(option => option.id === id));
      if (item.type === 'quantity') ok = record(v) && (v.value === null || (typeof v.value === 'number' && Number.isFinite(v.value) && v.value >= 0 && item.units?.some(unit => unit.id === v.unit)));
      if (!ok) issues.push({ field: 'details.' + item.id, messageEn: 'Check ' + tr(item.label) + (item.type === 'quantity' ? ' and its confirmed unit.' : '.'), messageUr: tr(item.label, 'ur') + ' کی درست قدر اور اکائی درج کریں۔' });
    }
    return issues;
  }
  function formatDetails(content, property, lang = 'en') {
    return fieldsFor(content, property.category).flatMap(item => {
      const v = property.details?.[item.id]; if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return [];
      let value = '';
      if (item.type === 'checkbox') value = v ? (lang === 'ur' ? 'ہاں' : 'Yes') : (lang === 'ur' ? 'نہیں' : 'No');
      else if (item.type === 'select') value = tr(item.options?.find(option => option.id === v)?.label, lang);
      else if (item.type === 'multiselect' && Array.isArray(v)) value = v.map(id => tr(item.options?.find(option => option.id === id)?.label, lang)).filter(Boolean).join(lang === 'ur' ? '، ' : ', ');
      else if (item.type === 'quantity') { if (v.value !== null && Number.isFinite(v.value) && v.unit) value = String(v.value) + ' ' + tr(item.units?.find(unit => unit.id === v.unit)?.label, lang); }
      else if (typeof v === 'string' || typeof v === 'number') value = String(v);
      return value ? [{ id: item.id, label: tr(item.label, lang), value }] : [];
    });
  }
  function normalizePostCollections(content) {
    content.advertisements ??= [];
    content.profileGallery ??= { albums: [{ id: 'family', name: bi('Family', 'خاندان'), visible: true }, { id: 'achievements', name: bi('Achievements', 'کامیابیاں'), visible: true }, { id: 'highlights', name: bi('Other highlights', 'دیگر جھلکیاں'), visible: true }], posts: [] };
    content.profileGallery.albums ??= []; content.profileGallery.posts ??= [];
    return content;
  }
  function validatePostCollections(content, safeImage) {
    const fail = message => { throw Error(message); };
    const galleries = [['advertisements', content.advertisements], ['profile posts', content.profileGallery?.posts]];
    const albums = content.profileGallery?.albums;
    if (!Array.isArray(albums) || albums.length > 100) fail('Profile albums must be a valid list.');
    const albumIds = new Set(); for (const album of albums) { if (!record(album) || !idOK(album.id) || albumIds.has(album.id) || !hasName(album.name) || typeof album.visible !== 'boolean') fail('Each profile album needs a unique ID and a name.'); albumIds.add(album.id); }
    for (const [kind, list] of galleries) {
      if (!Array.isArray(list) || list.length > 5000) fail('Invalid ' + kind + ' list.');
      const ids = new Set(), uids = new Set();
      for (const post of list) {
        if (!record(post) || typeof post.id !== 'string' || !post.id.trim() || post.id.length > 100 || ids.has(post.id)) fail('Each ' + kind + ' entry needs a unique reference.'); ids.add(post.id);
        if (post.uid !== undefined) { if (typeof post.uid !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(post.uid) || uids.has(post.uid)) fail('Poster permanent IDs must be unique UUIDs.'); uids.add(post.uid); }
        if (post.draft === true || post.isDraft === true || post.publicationStatus === 'draft' || post.status === 'draft' || post.visibility === 'draft' || post.published === false) fail('Keep poster drafts outside public content.');
        if (!hasName(post.title) || typeof post.visible !== 'boolean') fail('Add a poster title and visibility.');
        if (!Array.isArray(post.photos) || !post.photos.length || post.photos.length > 30) fail('Add at least one valid poster image.');
        for (const photo of post.photos) { const src = typeof photo === 'string' ? photo : photo?.src; if (!src || !safeImage(src) || (photo?.thumbnail && !safeImage(photo.thumbnail))) fail('Invalid poster image URL.'); }
        if (kind === 'advertisements') {
          if (!['none', 'whatsapp', 'property'].includes(post.cta) || typeof post.propertyRef !== 'string' || post.propertyRef.length > 100 || !Array.isArray(post.tags) || post.tags.length > 50 || post.tags.some(tag => typeof tag !== 'string' || tag.length > 100)) fail('Check advertisement link, action and tags.');
          if (post.cta === 'property' && !post.propertyRef) fail('Choose a linked property for the property action.');
        } else if (!albumIds.has(post.albumId)) fail('Choose an existing profile album.');
      }
    }
    return content;
  }
  return Object.freeze({ defaults: clone(defaults), normalizeCategories, entries, getCategory, fieldsFor, validateCategories, validateDetails, formatDetails, normalizePostCollections, validatePostCollections, idOK });
});
