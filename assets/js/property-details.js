/*
 * Shared property facts. Every calculated number is returned, never written back.
 * normalizeProperty returns a clone. Legacy references and saved prices/areas stay intact.
 * Marla/Kanal conversion requires the convention recorded on THAT property.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_PROPERTY_DETAILS = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const landUnits = Object.freeze(['acre', 'kanal', 'marla', 'sqft', 'sqm']);
  const priceBases = Object.freeze(['total', 'acre', 'kanal', 'marla', 'month', 'year']);
  const transactions = Object.freeze(['sale', 'rent', 'lease']);
  const marlaSizes = Object.freeze([225, 250, 272.25]);
  const visualTypes = Object.freeze(['unspecified', 'illustration', 'photo', 'mixed']);
  const squareFeetPerAcre = 43560;
  // The international foot is exactly 0.3048 metres; do not round this conversion.
  const squareMetresPerSquareFoot = 0.09290304;
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const positive = value => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

  function clone(value) {
    if (Array.isArray(value)) return value.map(clone);
    if (!record(value)) return value;
    const result = {};
    for (const key of Object.keys(value)) {
      Object.defineProperty(result, key, { value: clone(value[key]), enumerable: true, writable: true, configurable: true });
    }
    return result;
  }

  function normalizeText(value) {
    return typeof value === 'string' ? value.normalize('NFKC')
      .replace(/[\u064b-\u065f\u0670\u0640\u200c\u200d]/g, '')
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
      .replace(/[\u2010-\u2015_-]/g, ' ')
      .trim().replace(/\s+/g, ' ').toLocaleLowerCase() : '';
  }

  // Only normalize a reference supplied for a new draft. Loading existing
  // properties must preserve their original display references and stable UIDs.
  function normalizeReference(raw) {
    return typeof raw === 'string' ? raw.normalize('NFKC').trim()
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
      .replace(/[\p{Dash_Punctuation}\u2212\s]+/gu, '-')
      .toUpperCase() : '';
  }

  function referenceKey(raw) {
    return normalizeReference(raw).replace(/-/g, '');
  }

  function validateReference(raw) {
    const value = normalizeReference(raw);
    const invalid = error => ({ valid: false, value, error });
    if (!value) return invalid('Enter a reference, or leave the field blank for an automatic number.');
    if (value.length > 40) return invalid('Use a reference of 40 characters or fewer.');
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(value)) return invalid('Use English letters, numbers and internal hyphens only.');
    const compact = referenceKey(value);
    if (/^[A-F0-9]{32}$/.test(compact)) return invalid('Choose a short reference instead of a permanent property UUID.');
    if (['PROTO', 'PROTOTYPE', 'CONSTRUCTOR'].includes(compact)) return invalid('This reference is reserved. Choose another reference.');
    return { valid: true, value };
  }

  function bilingualText(value) {
    if (typeof value === 'string') return value;
    if (!record(value)) return '';
    return [value.en, value.ur].filter(part => typeof part === 'string').join(' ');
  }

  function localized(value, lang = 'en') {
    if (typeof value === 'string') return value.trim();
    if (!record(value)) return '';
    const result = value[lang] || value.en || value.ur;
    return typeof result === 'string' ? result.trim() : '';
  }

  function normalizeProperty(input) {
    const p = record(input) ? clone(input) : {};
    if (p.pricePkr === undefined) p.pricePkr = null;
    if (p.landArea === undefined) p.landArea = null;
    if (p.landUnit === undefined) p.landUnit = '';
    if (p.transaction === undefined) p.transaction = 'sale';
    if (p.priceBasis === undefined) p.priceBasis = 'total';
    if (p.ratePkr === undefined) p.ratePkr = null;
    if (p.marlaSqft === undefined) p.marlaSqft = null;
    if (p.keywords === undefined) p.keywords = [];
    if (p.description === undefined) p.description = { en: '', ur: '' };
    if (p.visualType === undefined) p.visualType = 'unspecified';
    return p;
  }

  function stableKey(p) {
    if (!record(p)) return '';
    return typeof p.uid === 'string' && p.uid.trim() ? p.uid.trim() : typeof p.id === 'string' ? p.id.trim() : '';
  }

  function unitSquareFeet(unit, marlaSqft) {
    if (unit === 'acre') return squareFeetPerAcre;
    if (unit === 'sqft') return 1;
    if (unit === 'sqm') return 1 / squareMetresPerSquareFoot;
    if (!marlaSizes.includes(marlaSqft)) return null;
    if (unit === 'marla') return marlaSqft;
    if (unit === 'kanal') return 20 * marlaSqft;
    return null;
  }

  function areaSqft(p) {
    if (!record(p)) return null;
    const area = positive(p.landArea), factor = unitSquareFeet(p.landUnit, p.marlaSqft);
    return area === null || factor === null ? null : positive(area * factor);
  }

  function areaIn(p, unit) {
    if (!record(p) || !landUnits.includes(unit)) return null;
    // A recorded unit can always be compared with itself, including old Marla records.
    if (p.landUnit === unit) return positive(p.landArea);
    const squareFeet = areaSqft(p), factor = unitSquareFeet(unit, p.marlaSqft);
    return squareFeet === null || factor === null ? null : positive(squareFeet / factor);
  }

  function priceFor(p, basis = 'total') {
    if (!record(p) || !priceBases.includes(basis)) return null;
    const transaction = p.transaction === undefined ? 'sale' : p.transaction;
    const savedBasis = p.priceBasis === undefined ? 'total' : p.priceBasis;
    if (!transactions.includes(transaction) || !priceBases.includes(savedBasis)) return null;
    const rate = positive(p.ratePkr), savedTotal = positive(p.pricePkr);
    const periodic = savedBasis === 'month' || savedBasis === 'year';
    // A monthly/yearly amount is never a whole-property purchase price.
    if (basis === 'month' || basis === 'year') {
      return transaction !== 'sale' && savedBasis === basis ? rate : null;
    }
    if (transaction !== 'sale') {
      if (basis === 'total') return savedBasis === 'total' ? savedTotal || rate : null;
      return savedBasis === basis ? rate : null;
    }
    if (periodic) return null;
    let total = savedTotal;
    if (total === null && savedBasis === 'total') total = rate;
    if (total === null && rate !== null && ['acre', 'kanal', 'marla'].includes(savedBasis)) {
      const measuredArea = areaIn(p, savedBasis);
      if (measuredArea !== null) total = positive(rate * measuredArea);
    }
    if (basis === 'total') return total;
    if (savedBasis === basis && rate !== null) return rate;
    const measuredArea = areaIn(p, basis);
    return total === null || measuredArea === null ? null : positive(total / measuredArea);
  }

  function locationText(p, lang = 'en') {
    if (!record(p)) return '';
    const location = record(p.location) ? p.location : {};
    const parts = [location.locality, location.city, location.district].map(value => localized(value, lang)).filter(Boolean);
    if (!parts.length) return localized(p.area, lang);
    if (location.province) parts.push(localized(location.province, lang));
    const seen = new Set();
    return parts.filter(part => { const key = normalizeText(part); if (seen.has(key)) return false; seen.add(key); return true; }).join(lang === 'ur' ? '، ' : ', ');
  }

  const aliasGroups = Object.freeze([
    ['agricultural', 'agriculture', 'farm', 'farmland', 'land', 'zameen', 'zamin', 'zarai', 'zaraai', 'زرعی', 'زراعی', 'زمین', 'اراضی'],
    ['house', 'houses', 'home', 'homes', 'makan', 'makaan', 'ghar', 'kothi', 'گھر', 'مکان', 'کوٹھی', 'کوٹھیاں'],
    ['plot', 'plots', 'پلاٹ'],
    ['shop', 'shops', 'store', 'stores', 'dukan', 'dukaan', 'dookan', 'دکان', 'دکانیں'],
    ['commercial', 'commerical', 'کمرشل', 'تجارتی'],
    ['sale', 'sell', 'selling', 'farokht', 'فروخت'],
    ['rent', 'rental', 'kiraya', 'karaya', 'کرایہ'],
    ['lease', 'theka', 'لیز', 'ٹھیکہ'],
    ['acre', 'acres', 'ekar', 'aykar', 'ایکڑ'],
    ['kanal', 'کنال'],
    ['marla', 'مرلہ'],
    ['available', 'dastiyab', 'دستیاب'],
    ['sold', 'فروخت شدہ']
  ].map(group => Object.freeze(group.map(normalizeText))));

  function keywordVariants(value) {
    const key = normalizeText(value);
    if (!key) return [];
    const group = aliasGroups.find(values => values.includes(key));
    return group ? [...group] : [key];
  }

  function categoryKeywords(category, categories = []) {
    const key = typeof category === 'string' ? category : category?.id;
    const saved = record(category) ? category : Array.isArray(categories) ? categories.find(item => item?.id === key) : null;
    const words = [key, bilingualText(saved?.name)].filter(value => typeof value === 'string');
    return [...new Set(words.flatMap(value => [normalizeText(value), ...normalizeText(value).split(' ').flatMap(keywordVariants)]))].join(' ');
  }

  function propertyText(p, options = {}) {
    if (!record(p)) return '';
    const location = record(p.location) ? p.location : {};
    return normalizeText([
      p.id, p.uid, bilingualText(p.caption), bilingualText(p.area), bilingualText(p.type),
      bilingualText(p.size), bilingualText(p.demand), bilingualText(p.alt), bilingualText(p.description),
      location.cityId, bilingualText(location.city), bilingualText(location.district), bilingualText(location.locality), location.province,
      ...(Array.isArray(p.keywords) ? p.keywords.filter(value => typeof value === 'string') : []),
      categoryKeywords(p.category, options.categories), p.transaction === undefined ? 'sale' : p.transaction,
      p.status, positive(p.pricePkr), positive(p.ratePkr), positive(p.landArea), p.landUnit
    ].filter(value => value !== null && value !== undefined).join(' '));
  }

  function safeImageUrl(value) {
    return typeof value === 'string' && !!value && !/[\u0000-\u0020\\]/.test(value) &&
      (/^https:\/\/[^/?#]+(?:[/?#].*)?$/i.test(value) || /^assets\/images\/[\w./%-]+$/i.test(value));
  }

  function validText(value) {
    return typeof value === 'string' || record(value) && ['en', 'ur'].every(key => !own(value, key) || typeof value[key] === 'string');
  }

  function validateListing(p, options = {}) {
    const issues = [];
    const issue = (field, messageEn, messageUr) => issues.push({ field, messageEn, messageUr });
    if (!record(p)) { issue('property', 'Property data must be an object.', 'پراپرٹی کی معلومات درست شکل میں دیں۔'); return issues; }
    for (const field of ['pricePkr', 'ratePkr', 'landArea']) {
      if (p[field] !== undefined && p[field] !== null && positive(p[field]) === null) {
        issue(field, 'Enter a positive number, or leave this unknown value blank.', 'درست مثبت عدد لکھیں، یا نامعلوم قیمت خالی چھوڑیں۔');
      }
    }
    const unit = p.landUnit === undefined ? '' : p.landUnit;
    if (typeof unit !== 'string' || unit && !landUnits.includes(unit)) issue('landUnit', 'Choose a supported area unit.', 'رقبے کی درست اکائی منتخب کریں۔');
    if ((p.landArea !== undefined && p.landArea !== null) !== Boolean(unit)) issue('landArea', 'Enter both area and its unit, or leave both blank.', 'رقبہ اور اکائی دونوں لکھیں یا دونوں خالی چھوڑیں۔');
    if (p.marlaSqft !== undefined && p.marlaSqft !== null && !marlaSizes.includes(p.marlaSqft)) issue('marlaSqft', 'Choose 225, 250 or 272.25 square feet per Marla, or leave the convention unknown.', 'ایک مرلہ کے لیے 225، 250 یا 272.25 مربع فٹ منتخب کریں، یا نامعلوم چھوڑیں۔');
    const transaction = p.transaction === undefined ? 'sale' : p.transaction;
    const basis = p.priceBasis === undefined ? 'total' : p.priceBasis;
    if (p.status !== undefined && !['available', 'sold'].includes(p.status)) issue('status', 'Choose Available or Sold.', 'دستیاب یا فروخت شدہ منتخب کریں۔');
    if (!transactions.includes(transaction)) issue('transaction', 'Choose Sale, Rent or Lease.', 'فروخت، کرایہ یا ٹھیکہ منتخب کریں۔');
    if (!priceBases.includes(basis)) issue('priceBasis', 'Choose a supported price basis.', 'قیمت کی درست اکائی منتخب کریں۔');
    if (transaction === 'sale' && ['month', 'year'].includes(basis)) issue('priceBasis', 'Monthly or yearly rates require Rent or Lease.', 'ماہانہ یا سالانہ ریٹ کے لیے کرایہ یا ٹھیکہ منتخب کریں۔');
    if (p.uid !== undefined && (typeof p.uid !== 'string' || !uuidPattern.test(p.uid))) issue('uid', 'The permanent property ID must be a UUID.', 'پراپرٹی کا مستقل شناختی نمبر درست نہیں۔');
    if (p.visualType !== undefined && !visualTypes.includes(p.visualType)) issue('visualType', 'Choose an illustration, photograph, mixed images or unspecified.', 'تصویری خاکہ، اصل تصویر، دونوں یا غیر متعین منتخب کریں۔');
    if (p.keywords !== undefined && (!Array.isArray(p.keywords) || p.keywords.length > 100 || p.keywords.some(word => typeof word !== 'string' || word.length > 160))) issue('keywords', 'Use up to 100 short text keywords.', 'زیادہ سے زیادہ 100 مختصر الفاظ درج کریں۔');
    for (const field of ['caption', 'area', 'type', 'description']) {
      if (p[field] !== undefined && !validText(p[field])) issue(field, 'Use text or English/Urdu text fields.', 'سادہ متن یا انگریزی اور اردو کے خانے استعمال کریں۔');
    }
    if (p.details !== undefined && !record(p.details)) issue('details', 'Property details must be an object.', 'پراپرٹی کی تفصیلات درست شکل میں دیں۔');
    if (p.location !== undefined) {
      if (!record(p.location)) issue('location', 'Location must be an object.', 'مقام کی معلومات درست شکل میں دیں۔');
      else {
        for (const key of ['cityId', 'province']) if (p.location[key] !== undefined && typeof p.location[key] !== 'string') issue('location.' + key, 'Use a location name or ID.', 'مقام کا نام یا شناختی نمبر درج کریں۔');
        for (const key of ['city', 'district', 'locality']) if (p.location[key] !== undefined && !validText(p.location[key])) issue('location.' + key, 'Use a location name in English/Urdu.', 'مقام کا نام انگریزی یا اردو میں درج کریں۔');
      }
    }
    const photos = Array.isArray(p.photos) && p.photos.length ? p.photos : p.src ? [p.src] : [];
    if (p.photos !== undefined && !Array.isArray(p.photos)) issue('photos', 'Pictures must be a list.', 'تصاویر کی فہرست درست نہیں۔');
    photos.forEach((photo, index) => {
      const src = typeof photo === 'string' ? photo : photo?.src;
      if (!safeImageUrl(src)) issue('photos.' + index, 'Use a valid HTTPS picture link or an existing assets/images file.', 'درست HTTPS تصویر کا لنک یا موجودہ تصاویر کی فائل دیں۔');
      if (record(photo)) {
        if (photo.thumbnail !== undefined && photo.thumbnail !== '' && !safeImageUrl(photo.thumbnail)) issue('photos.' + index + '.thumbnail', 'Use a valid thumbnail picture link.', 'چھوٹی تصویر کا درست لنک دیں۔');
        for (const key of ['width', 'height']) if (photo[key] !== undefined && (!Number.isInteger(photo[key]) || photo[key] <= 0)) issue('photos.' + index + '.' + key, 'Image dimensions must be positive whole numbers.', 'تصویر کا سائز درست مثبت عدد ہونا چاہیے۔');
        if (photo.alt !== undefined && !validText(photo.alt)) issue('photos.' + index + '.alt', 'Use a text image description.', 'تصویر کی وضاحت متن میں لکھیں۔');
      }
    });
    // Check before callers JSON-clone; that would silently replace NaN/Infinity with null.
    const seen = new Set();
    function inspect(value, path, depth) {
      if (typeof value === 'number' && !Number.isFinite(value)) { issue(path, 'Numbers must be finite.', 'اعداد درست اور محدود ہونے چاہییں۔'); return; }
      if (!value || typeof value !== 'object') return;
      if (seen.has(value) || depth > 30) { issue(path, 'Property data must not contain circular or excessively nested values.', 'پراپرٹی کی معلومات کی ساخت درست نہیں۔'); return; }
      seen.add(value);
      for (const key of Object.keys(value)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) issue(path ? path + '.' + key : key, 'This field name is not allowed.', 'یہ فیلڈ نام استعمال نہیں کیا جا سکتا۔');
        else inspect(value[key], path ? path + '.' + key : key, depth + 1);
      }
      seen.delete(value);
    }
    inspect(p, '', 0);
    if (options.requireReady) {
      const placeholders = new Set(['new property', 'نئی پراپرٹی', 'untitled', 'title', 'عنوان', 'property']);
      const titles = typeof p.caption === 'string' ? [p.caption] : [p.caption?.en, p.caption?.ur];
      if (!titles.some(title => { const normalized = normalizeText(title); return normalized.length >= 3 && !placeholders.has(normalized); })) issue('caption', 'Add a meaningful property title before publishing.', 'شائع کرنے سے پہلے پراپرٹی کا واضح عنوان لکھیں۔');
      const location = record(p.location) ? p.location : {};
      const locationParts = [bilingualText(p.area), bilingualText(location.city), bilingualText(location.district), bilingualText(location.locality), location.cityId];
      const locationPlaceholders = new Set(['location', 'area', 'علاقہ', 'مقام']);
      if (!locationParts.some(value => normalizeText(value).length >= 2 && !locationPlaceholders.has(normalizeText(value)))) issue('location', 'Add the city or locality before publishing.', 'شائع کرنے سے پہلے شہر یا علاقہ لکھیں۔');
      if (typeof p.category !== 'string' || !p.category.trim()) issue('category', 'Choose a property category.', 'پراپرٹی کی قسم منتخب کریں۔');
      if (typeof p.id !== 'string' || !p.id.trim()) issue('id', 'A unique reference is required.', 'منفرد حوالہ نمبر ضروری ہے۔');
      if (!photos.length) issue('photos', 'Add a poster or property photograph before publishing.', 'شائع کرنے سے پہلے پوسٹر یا پراپرٹی کی تصویر شامل کریں۔');
    }
    return issues;
  }

  return Object.freeze({
    normalizeProperty, stableKey, areaSqft, areaIn, priceFor, locationText, validateListing,
    normalizeReference, referenceKey, validateReference,
    normalizeText, bilingualText, keywordVariants, categoryKeywords, propertyText, safeImageUrl,
    landUnits, priceBases, transactions, marlaSizes, visualTypes
  });
});
