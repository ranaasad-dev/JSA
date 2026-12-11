/* Original text -> reviewable suggestions. No OCR, requests, writes or inferred facts. */
(function (root, factory) {
  'use strict'; const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_PROPERTY_INTAKE = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const maxTextLength = 12000;
  const bi = (en, ur) => ({ en, ur });
  const clone = value => JSON.parse(JSON.stringify(value));
  const text = value => typeof value === 'string' ? value : '';
  const label = value => typeof value === 'string' ? bi(value, value) : bi(text(value?.en), text(value?.ur));
  const digits = value => text(value).normalize('NFKC').replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776)).replace(/٬/g, ',').replace(/٫/g, '.');
  const normalize = value => digits(value).toLocaleLowerCase().replace(/[\u064b-\u065f\u0670]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const escaped = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const aliasesFor = value => [...new Set([text(value), text(value?.en), text(value?.ur)].map(normalize).filter(Boolean))];
  const has = (value, phrase) => (' ' + normalize(value) + ' ').includes(' ' + normalize(phrase) + ' ');
  const safeID = value => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9-]{0,79}$/.test(value) && !['__proto__', 'prototype', 'constructor'].includes(value);
  const localized = value => text(value) || text(value?.en) || text(value?.ur);
  const numericSource = '[0-9]+(?:[,.][0-9]+)*';
  const number = value => {
    const raw = digits(value).trim();
    if (!/^(?:\d+(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d+)?)$/.test(raw)) return null;
    const result = Number(raw.replace(/,/g, ''));
    return Number.isFinite(result) && result >= 0 && result <= Number.MAX_SAFE_INTEGER ? result : null;
  };
  const categoryAliases = {
    plots: ['plot', 'residential plot', 'پلاٹ', 'رہائشی پلاٹ'], houses: ['house', 'home', 'makan', 'makaan', 'مکان', 'کوٹھی'],
    shops: ['shop', 'dukan', 'dokan', 'دکان'], agricultural: ['agriculture land', 'agricultural land', 'agri land', 'زرعی زمین'],
    farmhouse: ['farm house', 'farmhouse', 'فارم ہاؤس', 'فارم ہاوس'], 'petrol-pump': ['petrol pump', 'fuel station', 'پٹرول پمپ', 'پیٹرول پمپ'],
    apartments: ['flat', 'apartment', 'فلیٹ', 'اپارٹمنٹ'], portions: ['house portion', 'portion', 'پورشن'],
    'commercial-plots': ['commercial plot', 'کمرشل پلاٹ'], offices: ['office', 'دفتر'], buildings: ['plaza', 'building', 'پلازہ', 'عمارت'],
    warehouses: ['warehouse', 'godown', 'گودام'], factories: ['factory', 'فیکٹری'], workshops: ['workshop', 'ورکشاپ'],
    'dairy-poultry': ['dairy farm', 'poultry farm', 'ڈیری فارم', 'پولٹری فارم']
  };
  const areaUnits = [
    { id: 'marla', words: ['marla', 'marlas', 'marls', 'مرلہ', 'مرلے'] },
    { id: 'kanal', words: ['kanal', 'kanals', 'کنال'] }, { id: 'acre', words: ['acre', 'acres', 'ایکڑ', 'ekar'] },
    { id: 'sqft', words: ['sq ft', 'sq. ft', 'sq.ft', 'sqft', 'square feet', 'square foot', 'sft', 'مربع فٹ'] },
    { id: 'sqm', words: ['sq m', 'sq.m', 'sqm', 'square metres', 'square meters', 'مربع میٹر'] }
  ];
  const moneyUnits = [
    { factor: 10000000, words: ['crore', 'crores', 'cr', 'karor', 'croar', 'کروڑ'] },
    { factor: 100000, words: ['lakh', 'lakhs', 'lac', 'lacs', 'لاکھ'] },
    { factor: 1000000, words: ['million', 'ملین'] }, { factor: 1000000000, words: ['billion', 'بلین'] },
    { factor: 1000, words: ['thousand', 'hazar', 'hazaar', 'ہزار'] }, { factor: 1, words: ['pkr', 'rs', 'rupees', 'روپے', 'روپیہ'] }
  ];
  const fieldAliases = {
    bedrooms: ['bedrooms', 'bedroom', 'beds', 'بیڈ روم', 'بیڈروم'], bathrooms: ['bathrooms', 'bathroom', 'باتھ روم'],
    frontageFt: ['frontage feet', 'frontage ft', 'front feet', 'فرنٹ فٹ'], sheds: ['sheds', 'number of sheds', 'شیڈز کی تعداد'],
    boundaryWall: ['boundary wall', 'چار دیواری', 'چاردیواری'], tubeWell: ['tube well', 'tubewell', 'ٹیوب ویل'],
    canalWater: ['canal water', 'نہری پانی'], drinkingWater: ['drinking water', 'پینے کا پانی'], dera: ['dera', 'ڈیرہ'],
    brand: ['brand', 'company', 'company brand', 'کمپنی', 'برانڈ'], dailyPetrol: ['petrol', 'daily petrol', 'daily petrol sales', 'پٹرول', 'پیٹرول', 'روزانہ پٹرول فروخت'],
    dailyDiesel: ['diesel', 'daily diesel', 'daily diesel sales', 'ڈیزل', 'روزانہ ڈیزل فروخت'],
    tyreShop: ['tyre shop', 'tire shop', 'ٹائر شاپ'], tuckShop: ['tuck shop', 'ٹک شاپ'],
    floors: ['floors', 'number of floors', 'منزلوں کی تعداد'], floor: ['floor', 'منزل'],
    parking: ['parking', 'پارکنگ'], electricity: ['electricity connection', 'بجلی کا کنکشن'], operation: ['operating status', 'operation', 'کاروباری حیثیت']
  };
  function startsWithLabel(line, labels) {
    const trimmed = digits(line).trim(), normalized = normalize(trimmed);
    for (const raw of [...labels].sort((a, b) => b.length - a.length)) {
      const name = normalize(raw);
      if (normalized !== name && !normalized.startsWith(name + ' ')) continue;
      // Work from source text so punctuation and original Urdu spelling are kept.
      const words = raw.trim().split(/\s+/).map(escaped).join('[\\s._/-]*');
      const match = new RegExp('^\\s*' + words + '(?:\\s*[:：=\\-–—]\\s*|\\s+)(.+)$', 'iu').exec(trimmed);
      if (match) return match[1].trim();
      const colon = trimmed.search(/[:：=]/);
      if (colon >= 0 && normalize(trimmed.slice(0, colon)) === name) return trimmed.slice(colon + 1).trim();
    }
    return null;
  }
  function isRange(line) {
    const n = normalize(line);
    return /\d\s*[-–—/×x]\s*\d/i.test(digits(line)) || ['between', 'price range', 'from', 'to', 'starting from', 'starting at', 'سے', 'تک', 'تا', 'or', 'یا'].some(word => has(n, word));
  }
  function parse(input, options = {}) {
    const suggestions = [], warnings = [], warningIDs = new Set();
    function warn(code, en, ur) { if (!warningIDs.has(code)) { warnings.push({ code, message: bi(en, ur) }); warningIDs.add(code); } }
    function suggest(id, title, display, source, values) { suggestions.push({ id, label: title, display: typeof display === 'string' ? bi(display, display) : display, source: source.slice(0, 700), values }); }
    const raw = text(input).trim();
    if (!raw) { warn('empty', 'Paste the verified details used to make one property poster.', 'ایک پراپرٹی کے پوسٹر کی تصدیق شدہ تفصیل پیسٹ کریں۔'); return { suggestions, warnings }; }
    if (raw.length > maxTextLength) { warn('too-long', `Use up to ${maxTextLength} characters for one property. Nothing was read.`, `ایک پراپرٹی کے لیے ${maxTextLength} حروف تک لکھیں۔ ابھی کوئی تفصیل نہیں پڑھی گئی۔`); return { suggestions, warnings }; }
    const content = options.content || {}, categories = (Array.isArray(content.categories) ? content.categories : []).filter(item => item && safeID(item.id) && item.enabled !== false).slice(0, 200);
    const lines = raw.split(/[\n;|]+/).map(line => line.trim()).filter(Boolean);
    if (lines.length > 300) { warn('too-many-lines', 'Use a short set of details for one property (up to 300 lines). Nothing was read.', 'ایک پراپرٹی کی مختصر تفصیل لکھیں، زیادہ سے زیادہ 300 سطریں۔ ابھی کوئی تفصیل نہیں پڑھی گئی۔'); return { suggestions, warnings }; }
    const footer = line => /^(?:contact|phone|mobile|whatsapp|office address|office location|office|address of office|رابطہ|واٹس\s*ایپ|دفتر|آفس|فون|موبائل)\s*[:：=\-–—]/iu.test(line);
    const factLines = lines.filter(line => !footer(line));
    const categoryLabel = ['Category', 'Property category', 'Property type', 'Type', 'Qisam', 'قسم', 'پراپرٹی کی قسم'];
    const explicitCategories = factLines.map(line => ({ line, value: startsWithLabel(line, categoryLabel) })).filter(item => item.value !== null);
    let category = null;
    const categoryMatches = [];
    const categorySources = explicitCategories.length ? explicitCategories.map(item => ({ source: item.line, value: item.value })) : factLines.filter(line => (!/[:：=]/.test(line) || startsWithLabel(line, ['Title', 'Property title', 'عنوان']) !== null) && !['tyre shop', 'tire shop', 'tuck shop', 'ٹائر شاپ', 'ٹک شاپ'].some(name => normalize(line) === normalize(name))).slice(0, 8).map(line => ({ source: line, value: line }));
    for (const item of categorySources) {
      const haystack = ' ' + normalize(item.value) + ' ', hits = [];
      for (const cat of categories) for (const alias of [...aliasesFor(cat.name), ...(categoryAliases[cat.id] || []).map(normalize)]) {
        if (explicitCategories.length && normalize(item.value) !== alias) continue;
        const needle = ' ' + alias + ' '; let start = haystack.indexOf(needle);
        if (start >= 0) hits.push({ cat, start, end: start + needle.length, source: item.source });
      }
      // "Commercial plot" and "farm house" must not become generic plots/houses too.
      for (const hit of hits) if (!hits.some(other => other.cat.id !== hit.cat.id && other.start <= hit.start && other.end >= hit.end && other.end - other.start > hit.end - hit.start)) categoryMatches.push(hit);
    }
    const candidateCategories = [...new Map(categoryMatches.map(item => [item.cat.id, item])).values()];
    if (candidateCategories.length === 1) { category = candidateCategories[0].cat; suggest('category', bi('Category', 'قسم'), label(category.name), candidateCategories[0].source, { category: category.id }); }
    else if (candidateCategories.length > 1) warn('category-ambiguous', 'More than one property type is mentioned. Choose one category yourself, or create separate listings.', 'ایک سے زیادہ قسمیں لکھی ہیں۔ ایک قسم خود منتخب کریں یا الگ پراپرٹیز بنائیں۔');
    else if (explicitCategories.length) warn('category-unknown', 'The written category does not exactly match an enabled category. Choose it in Details.', 'لکھی ہوئی قسم فعال فہرست سے نہیں ملی۔ تفصیلات میں قسم خود منتخب کریں۔');

    const transactionChoices = [
      { id: 'sale', label: bi('For sale', 'برائے فروخت'), words: ['for sale', 'برائے فروخت', 'فروخت کے لیے', 'baraye farokht', 'baraye farokhat'] },
      { id: 'rent', label: bi('For rent', 'برائے کرایہ'), words: ['for rent', 'برائے کرایہ', 'برائے کرایہ پر', 'کرائے کے لیے', 'monthly rent', 'ماہانہ کرایہ'] },
      { id: 'lease', label: bi('Lease / theka', 'لیز / ٹھیکہ'), words: ['for lease', 'on lease', 'lease', 'لیز', 'ٹھیکہ'] }
    ];
    const transactionHits = transactionChoices.flatMap(choice => {
      const source = factLines.find(line => choice.words.some(word => has(line, word)));
      return source ? [{ ...choice, source }] : [];
    });
    let transaction = '';
    if (transactionHits.length === 1 && !['not for', 'not available', 'نہیں', 'نہ'].some(word => has(transactionHits[0].source, word))) {
      transaction = transactionHits[0].id; suggest('transaction', bi('Transaction', 'معاملہ'), transactionHits[0].label, transactionHits[0].source, { transaction });
    } else if (transactionHits.length) warn('transaction-ambiguous', 'Sale, rent or lease is unclear. Choose the transaction yourself.', 'فروخت، کرایہ یا لیز واضح نہیں۔ معاملہ خود منتخب کریں۔');

    const titleValues = new Map();
    for (const line of factLines) {
      const value = startsWithLabel(line, ['Title', 'Property title', 'عنوان', 'سرخی']); if (value === null) continue;
      const language = /[\u0600-\u06ff]/.test(value) ? 'ur' : 'en';
      const existing = titleValues.get(language);
      if (value.length > 250 || (existing && existing.value !== value)) { titleValues.set(language, { invalid: true }); continue; }
      if (!existing?.invalid) titleValues.set(language, { value, source: line });
    }
    for (const [language, item] of titleValues) {
      if (item.invalid) warn('title-' + language, 'A title is too long or multiple titles were found. Enter the title yourself.', 'عنوان بہت طویل ہے یا ایک سے زیادہ عنوان ملے۔ عنوان خود درج کریں۔');
      else suggest('caption-' + language, bi('Title · ' + (language === 'ur' ? 'Urdu' : 'English'), 'عنوان · ' + (language === 'ur' ? 'اردو' : 'انگریزی')), item.value, item.source, { ['caption.' + language]: item.value });
    }

    const priceLabels = ['Price', 'Demand', 'Asking price', 'Total price', 'Asking demand', 'Rate', 'Rent', 'Monthly rent', 'قیمت', 'ڈیمانڈ', 'ریٹ', 'ماہانہ کرایہ', 'کرایہ'];
    const priceCandidates = [], priceProblemLines = new Set(); let hasPriceLabel = false;
    for (const line of factLines) {
      const source = digits(line), isLabeled = startsWithLabel(line, priceLabels) !== null; hasPriceLabel ||= isLabeled;
      const hits = [];
      for (const unit of moneyUnits) for (const name of unit.words) {
        const suffix = new RegExp('(^|[^\\p{L}\\p{N}.,])(' + numericSource + ')\\s*' + escaped(name) + '(?=$|[^\\p{L}\\p{N}])', 'giu');
        let match;
        while ((match = suffix.exec(source))) {
          const value = number(match[2]), offset = match.index + match[1].length;
          if (value === null || value <= 0 || value * unit.factor > Number.MAX_SAFE_INTEGER || /[-−]\s*$/u.test(source.slice(0, offset))) { priceProblemLines.add(line); continue; }
          hits.push({ amount: value * unit.factor, start: offset, end: suffix.lastIndex, source: line });
        }
      }
      const prefix = new RegExp('(?:^|[^\\p{L}\\p{N}])(?:pkr|rs\\.?|روپے)\\s*(' + numericSource + ')(?![\\p{L}\\p{N}.,])', 'giu');
      let match;
      while ((match = prefix.exec(source))) {
        const offset = match.index + match[0].indexOf(match[1]); if (hits.some(hit => hit.start === offset)) continue;
        const value = number(match[1]); if (value === null || value <= 0) { priceProblemLines.add(line); continue; }
        hits.push({ amount: value, start: offset, end: prefix.lastIndex, source: line });
      }
      if (!hits.length) { if (isLabeled) priceProblemLines.add(line); continue; }
      if (['deposit', 'security', 'advance', 'instalment', 'installment', 'commission', 'fee', 'fees', 'revenue', 'daily sales', 'turnover', 'آمدن', 'بیعانہ', 'ایڈوانس', 'قسط'].some(word => has(source, word))) {
        warn('money-context', 'A money figure is not clearly labelled as the asking price. It was not imported; check it in Price & area.', 'ایک رقم واضح طور پر پراپرٹی کی قیمت نہیں ہے، اس لیے شامل نہیں ہوئی۔ قیمت و رقبہ میں خود تصدیق کریں۔'); continue;
      }
      if (!isLabeled) {
        // A money amount may be revenue, a deposit, an instalment or a utility
        // bill. Only a labelled asking price or a standalone quote is eligible.
        let rest = source;
        for (const hit of [...hits].sort((a, b) => b.start - a.start)) rest = rest.slice(0, hit.start) + ' ' + rest.slice(hit.end);
        rest = normalize(rest);
        for (const phrase of ['pkr', 'rs', 'روپے', 'total', 'per acre', 'per kanal', 'per marla', 'acre', 'kanal', 'marla', 'per month', 'per year', 'month', 'year', 'monthly', 'yearly', 'annually', 'فی ایکڑ', 'فی کنال', 'فی مرلہ', 'فی ماہ', 'فی سال', 'ماہانہ', 'سالانہ']) rest = (' ' + rest + ' ').replaceAll(' ' + normalize(phrase) + ' ', ' ').trim();
        if (rest) { warn('money-context', 'A money figure is not clearly labelled as the asking price. It was not imported; check it in Price & area.', 'ایک رقم واضح طور پر پراپرٹی کی قیمت نہیں ہے، اس لیے شامل نہیں ہوئی۔ قیمت و رقبہ میں خود تصدیق کریں۔'); continue; }
      }
      if (/[$€£]/u.test(source) || ['usd', 'dollars', 'dollar', 'eur', 'euro', 'euros', 'aed', 'dirham', 'dirhams', 'gbp', 'pounds', 'ڈالر', 'درہم'].some(word => has(source, word))) { priceProblemLines.add(line); continue; }
      if (isRange(line) || /(?:\d\s*%|not\s+(?:price|for sale)|قیمت\s+نہیں)/iu.test(source)) { priceProblemLines.add(line); continue; }
      for (const hit of hits) {
        const bases = [];
        for (const unit of areaUnits.filter(item => ['acre', 'kanal', 'marla'].includes(item.id))) if (unit.words.some(name => new RegExp('(?:per\\s+|/\\s*|فی\\s*)' + escaped(name) + '(?=$|[^\\p{L}\\p{N}])', 'iu').test(source))) bases.push(unit.id);
        if (['per month', '/month', 'monthly', 'ماہانہ', 'فی ماہ'].some(word => has(source, word))) bases.push('month');
        if (['per year', '/year', 'yearly', 'annually', 'سالانہ', 'فی سال'].some(word => has(source, word))) bases.push('year');
        const uniqueBases = [...new Set(bases)];
        if (uniqueBases.length > 1 || (!uniqueBases.length && (transaction === 'rent' || transaction === 'lease' || startsWithLabel(line, ['Rate', 'Rent', 'کرایہ', 'ریٹ']) !== null))) { priceProblemLines.add(line); continue; }
        priceCandidates.push({ ...hit, basis: uniqueBases[0] || 'total' });
      }
    }
    const distinctPrices = [...new Map(priceCandidates.map(item => [item.amount + '|' + item.basis, item])).values()];
    if (priceProblemLines.size || distinctPrices.length > 1) warn('price-ambiguous', 'Price, amount unit or price basis needs confirmation. Use one verified total, per-area rate or rent period; enter it in Price & area.', 'قیمت، رقم کی اکائی یا ریٹ کی بنیاد تصدیق کریں۔ مکمل قیمت، فی رقبہ ریٹ یا کرائے کی مدت قیمت و رقبہ میں خود درج کریں۔');
    else if (distinctPrices.length === 1) {
      const item = distinctPrices[0], display = 'PKR ' + item.amount.toLocaleString('en-PK') + (item.basis === 'total' ? ' (total)' : ' / ' + item.basis);
      suggest('price', bi('Price & basis', 'قیمت اور بنیاد'), display, item.source, item.basis === 'total' ? { pricePkr: item.amount, ratePkr: null, priceBasis: 'total' } : { pricePkr: null, ratePkr: item.amount, priceBasis: item.basis });
    } else if (hasPriceLabel) warn('price-missing', 'No unambiguous numeric price was found. Leave the price empty if it is unknown.', 'واضح عددی قیمت نہیں ملی۔ قیمت نامعلوم ہو تو خالی چھوڑ دیں۔');

    const areaCandidates = [], areaProblemLines = new Set();
    for (const line of factLines) {
      const source = digits(line), isLabeled = startsWithLabel(line, ['Land', 'Land area', 'Plot area', 'Plot size', 'Area', 'Size', 'Raqba', 'رقبہ', 'کل رقبہ', 'زمین']) !== null;
      const wrongContext = !isLabeled && ((/[:：=]/.test(line) && startsWithLabel(line, ['Title', 'Property title', 'عنوان']) === null) || ['covered area', 'covered', 'built up', 'builtup', 'floor area', 'carpet area', 'constructed area', 'تعمیر شدہ رقبہ', 'تعمیرشدہ رقبہ'].some(word => has(line, word)));
      let found = false;
      for (const unit of areaUnits) for (const name of unit.words) {
        const pattern = new RegExp('(^|[^\\p{L}\\p{N}.,])(' + numericSource + ')\\s*' + escaped(name) + '(?=$|[^\\p{L}\\p{N}])', 'giu'); let match;
        while ((match = pattern.exec(source))) {
          if (wrongContext) { warn('area-context', 'A size is not clearly the land area (for example covered area or rate basis). It was not imported.', 'ایک سائز واضح طور پر زمین کا رقبہ نہیں ہے، مثلاً تعمیر شدہ رقبہ یا ریٹ کی بنیاد۔ وہ شامل نہیں ہوا۔'); continue; }
          found = true; const value = number(match[2]), prefix = source.slice(0, match.index + match[1].length);
          if (value === null || value <= 0 || /[-−×x]\s*$/iu.test(prefix) || isRange(line)) { areaProblemLines.add(line); continue; }
          areaCandidates.push({ value, unit: unit.id, source: line });
        }
      }
      if (isLabeled && !found) areaProblemLines.add(line);
    }
    const distinctAreas = [...new Map(areaCandidates.map(item => [item.value + '|' + item.unit, item])).values()];
    if (areaProblemLines.size || distinctAreas.length > 1) warn('area-ambiguous', 'Area or unit is unclear, or more than one size is listed. Enter this property’s exact area yourself.', 'رقبہ یا اکائی واضح نہیں، یا کئی سائز لکھے ہیں۔ اس پراپرٹی کا درست رقبہ خود درج کریں۔');
    else if (distinctAreas.length === 1) { const item = distinctAreas[0]; suggest('area', bi('Land area', 'رقبہ'), item.value + ' ' + item.unit, item.source, { landArea: item.value, landUnit: item.unit }); }

    const citySources = factLines.map(line => ({ source: line, value: startsWithLabel(line, ['Property location', 'Property city', 'Location', 'City', 'Town', 'شہر', 'لوکیشن', 'مقام', 'پراپرٹی کی لوکیشن']) })).filter(item => item.value !== null);
    const cityMatches = [], cities = (Array.isArray(options.cities) ? options.cities : []).filter(item => item && typeof item.id === 'string' && item.kind !== 'locality').slice(0, 5000);
    let cityProblem = false;
    for (const item of citySources) {
      const matches = cities.filter(city => [...aliasesFor(city.name), normalize(city.city), ...(city.aliases || []).filter(alias => typeof alias === 'string').map(normalize)].includes(normalize(item.value)));
      const unique = [...new Map(matches.map(city => [normalize(localized(city.name || city.city)) + '|' + normalize(localized(city.district)), city])).values()];
      if (unique.length !== 1) { cityProblem = true; continue; }
      cityMatches.push({ city: unique[0], source: item.source });
    }
    const distinctCities = [...new Map(cityMatches.map(item => [normalize(localized(item.city.name || item.city.city)) + '|' + normalize(localized(item.city.district)), item])).values()];
    if (cityProblem || distinctCities.length > 1) warn('city-unmatched', 'Choose the city in Location: a written place is unknown, ambiguous or includes a full address. The office address was not used.', 'لوکیشن میں شہر منتخب کریں: لکھا نام نامعلوم، غیر واضح یا مکمل پتے کے ساتھ ہے۔ دفتر کا پتہ استعمال نہیں ہوا۔');
    else if (distinctCities.length === 1) {
      const item = distinctCities[0], city = item.city;
      suggest('city', bi('Property city', 'پراپرٹی کا شہر'), label(city.name || city.city), item.source, { 'location.cityId': city.id, 'location.city': clone(city.name || city.city || ''), 'location.district': clone(city.district || ''), 'location.province': typeof city.province === 'string' ? city.province : 'Punjab' });
    }
    const localitySources = factLines.map(line => ({ source: line, value: startsWithLabel(line, ['Locality', 'Neighbourhood', 'Neighborhood', 'Mauza', 'Mohalla', 'Local area', 'محلہ', 'موضع', 'علاقہ']) })).filter(item => item.value !== null);
    const distinctLocalities = [...new Map(localitySources.map(item => [normalize(item.value), item])).values()];
    if (distinctLocalities.length > 1 || distinctLocalities.some(item => item.value.length > 250)) warn('locality-ambiguous', 'More than one locality or an overly long address was found. Enter the locality yourself.', 'ایک سے زیادہ علاقہ یا بہت طویل پتہ ملا۔ علاقہ خود درج کریں۔');
    else if (distinctLocalities.length === 1) {
      const item = distinctLocalities[0], language = /[\u0600-\u06ff]/.test(item.value) ? 'ur' : 'en';
      suggest('locality', bi('Property locality', 'پراپرٹی کا علاقہ'), item.value, item.source, { ['location.locality.' + language]: item.value });
    }

    if (category) for (const field of (category.fields || []).slice(0, 30)) {
      if (!field || !safeID(field.id)) continue;
      const aliases = [...new Set([...aliasesFor(field.label), ...(fieldAliases[field.id] || []).map(normalize)])];
      const candidates = [], bad = [];
      for (const line of factLines) {
        let value = startsWithLabel(line, aliases);
        if (value === null && field.type === 'checkbox' && aliases.includes(normalize(line))) value = 'yes';
        if (value === null && field.type === 'checkbox') {
          const normalized = normalize(line), prefixes = ['complete', 'مکمل', 'no', 'without', 'بغیر'];
          for (const prefix of prefixes) if (aliases.some(alias => normalized === prefix + ' ' + alias)) value = ['no', 'without', 'بغیر'].includes(prefix) ? 'no' : 'yes';
        }
        if (value === null && field.type === 'number') {
          const normalized = normalize(line);
          for (const alias of aliases) { const match = new RegExp('^(' + numericSource + ')\\s+' + escaped(alias) + '$', 'u').exec(normalized); if (match) value = match[1]; }
        }
        if (value === null) continue;
        // A heading "Petrol pump" is not a daily-petrol figure.
        if (field.type === 'quantity' && !/[:：=]/.test(line) && !/^[0-9]/.test(digits(value))) continue;
        let parsed;
        if (field.type === 'text') { if (value.length > 1000) bad.push(line); else parsed = value; }
        else if (field.type === 'number') { parsed = number(value); if (parsed === null) { parsed = undefined; bad.push(line); } }
        else if (field.type === 'checkbox') {
          const normalized = normalize(value);
          if (['yes', 'true', 'available', 'present', 'complete', 'ready', 'موجود', 'ہاں', 'مکمل', 'تیار ہے', 'موجود ہے', 'دستیاب', 'دستیاب ہے'].includes(normalized)) parsed = true;
          else if (['no', 'false', 'none', 'not available', 'not present', 'نہیں', 'نہیں ہے', 'موجود نہیں', 'موجود نہیں ہے'].includes(normalized)) parsed = false;
          else bad.push(line);
        } else if (['select', 'multiselect'].includes(field.type)) {
          const values = field.type === 'multiselect' ? value.split(/[,،]+/).map(part => part.trim()).filter(Boolean) : [value];
          const selected = [];
          for (const entry of values) {
            const matches = (field.options || []).filter(option => safeID(option.id) && [normalize(option.id), ...aliasesFor(option.label)].includes(normalize(entry)));
            if (matches.length !== 1) { bad.push(line); break; } selected.push(matches[0].id);
          }
          if (selected.length === values.length && values.length) parsed = field.type === 'select' ? selected[0] : [...new Set(selected)];
        } else if (field.type === 'quantity') {
          const match = new RegExp('^(' + numericSource + ')\\s+(.+)$', 'u').exec(digits(value));
          if (!match || number(match[1]) === null) { bad.push(line); continue; }
          const unitText = normalize(match[2]), daily = /daily|روزانہ/i.test(line);
          const units = (field.units || []).filter(unit => {
            if (!safeID(unit.id)) return false;
            const names = aliasesFor(unit.label);
            if (unit.id === 'litre') names.push('litres day', 'liters day', 'litres per day', 'liters per day', 'لیٹر روزانہ', 'روزانہ لیٹر');
            if (unit.id === 'kilolitre') names.push('kilolitres day', 'kiloliters day', 'kilolitres per day', 'kiloliters per day', 'کلو لیٹر روزانہ');
            if (daily && ['litre', 'kilolitre'].includes(unit.id)) names.push(...(unit.id === 'litre' ? ['litre', 'liter', 'litres', 'liters', 'لیٹر'] : ['kilolitre', 'kiloliter', 'kilolitres', 'kiloliters', 'کلو لیٹر']));
            return names.includes(unitText);
          });
          if (units.length === 1) parsed = { value: number(match[1]), unit: units[0].id }; else bad.push(line);
        }
        if (parsed !== undefined) candidates.push({ value: parsed, source: line });
      }
      const unique = [...new Map(candidates.map(item => [JSON.stringify(item.value), item])).values()];
      if (bad.length || unique.length > 1) warn('field-' + field.id, localized(field.label) + ': enter the verified value' + (field.type === 'quantity' ? ' and unit / period' : '') + ' yourself.', (text(field.label?.ur) || localized(field.label)) + ': درست قدر' + (field.type === 'quantity' ? '، اکائی اور مدت' : '') + ' خود درج کریں۔');
      else if (unique.length === 1) {
        const item = unique[0]; let display;
        if (typeof item.value === 'boolean') display = item.value ? bi('Yes', 'ہاں') : bi('No', 'نہیں');
        else if (field.type === 'quantity') { const unit = field.units.find(unit => unit.id === item.value.unit); display = bi(item.value.value + ' ' + (unit?.label?.en || unit.id), item.value.value + ' ' + (unit?.label?.ur || unit.id)); }
        else if (field.type === 'select') display = label(field.options.find(option => option.id === item.value)?.label || item.value);
        else if (field.type === 'multiselect') display = bi(item.value.map(id => localized(field.options.find(option => option.id === id)?.label)).join(', '), item.value.map(id => text(field.options.find(option => option.id === id)?.label?.ur) || id).join('، '));
        else display = String(item.value);
        suggest('details.' + field.id, label(field.label), display, item.source, { ['details.' + field.id]: clone(item.value) });
      }
    }
    warn('verify', 'Review each suggestion, current availability and missing details before Apply. Printed contact details and any JEA number are never imported.', 'شامل کرنے سے پہلے ہر تجویز، موجودہ دستیابی اور نامکمل تفصیل چیک کریں۔ لکھا ہوا رابطہ یا JEA نمبر درآمد نہیں ہوتا۔');
    return { suggestions, warnings };
  }
  return Object.freeze({ parse, maxTextLength });
});
