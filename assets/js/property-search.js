/*
 * Search uses recorded numbers and the explicit property-details conversion rules.
 * Legacy text is searchable but never guessed into a numeric price or area.
 * Unknown Marla conventions and periodic rent amounts never become sale totals.
 */
(function (root, factory) {
  'use strict';
  const nodeDetails = typeof module === 'object' && module.exports ? require('./property-details.js') : null;
  const api = factory(() => nodeDetails || root?.JSA_PROPERTY_DETAILS, () => root?.JSA_LOCATIONS);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_PROPERTY_SEARCH = api;
})(typeof window !== 'undefined' ? window : null, function (getDetails, getLocations) {
  'use strict';

  const units = ['acre', 'kanal', 'marla', 'sqft', 'sqm'];
  const sorts = ['default', 'updated_desc', 'price_asc', 'price_desc', 'area_asc', 'area_desc'];
  const bounds = ['minPrice', 'maxPrice', 'minArea', 'maxArea'];
  const priceBases = ['total', 'acre', 'kanal', 'marla', 'month', 'year'];
  const transactions = ['sale', 'rent', 'lease'];
  const numericText = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  const groupedNumericText = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;

  function text(value) {
    return typeof value === 'string'
      ? value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
      : '';
  }

  function choice(value) {
    const normalized = text(value);
    return normalized === 'all' ? '' : normalized;
  }

  function searchText(value) {
    return getDetails()?.normalizeText(value) ?? text(value);
  }

  // Search and duplicate checks use the same reference spelling rules. A
  // dedicated reference filter is exact; ordinary keywords remain a broad search.
  function referenceKey(value) {
    return getDetails()?.referenceKey(value) ?? searchText(value).replace(/[\s-]/g, '').toUpperCase();
  }

  function bound(value) {
    if (value === null || value === undefined || (typeof value === 'string' && !value.trim())) {
      return null;
    }
    if (typeof value === 'string') {
      value = value.trim()
        .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
        .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
        .replace(/٬/g, ',')
        .replace(/٫/g, '.');
      // Validate grouping before removing separators: 1,000 is valid; 1,00 is not.
      if (!numericText.test(value) && !groupedNumericText.test(value)) return NaN;
      value = value.replace(/,/g, '');
    } else if (typeof value !== 'number') {
      return NaN;
    }
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : NaN;
  }

  /*
   * errors is an array of stable keys for the English/Urdu interface:
   * minPrice, maxPrice, priceRange, minArea, maxArea, areaRange,
   * landUnit, status, sort, areaSortUnit, transaction, priceBasis.
   * Invalid numeric bounds stay NaN so ignoring errors cannot broaden a search.
   */
  function normalizeCriteria(raw) {
    raw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const criteria = {
      query: searchText(raw.query),
      reference: raw.reference != null && (typeof raw.reference !== 'string' || raw.reference.length > 100) ? raw.reference : referenceKey(raw.reference),
      category: choice(raw.category),
      status: choice(raw.status),
      transaction: choice(raw.transaction),
      priceBasis: choice(raw.priceBasis) || 'total',
      cityId: choice(raw.cityId),
      city: choice(raw.city),
      locality: searchText(raw.locality),
      minPrice: bound(raw.minPrice),
      maxPrice: bound(raw.maxPrice),
      minArea: bound(raw.minArea),
      maxArea: bound(raw.maxArea),
      landUnit: text(raw.landUnit),
      sort: text(raw.sort) || 'updated_desc'
    };
    const errors = [];
    if (raw.reference !== undefined && raw.reference !== null && (typeof raw.reference !== 'string' || raw.reference.length > 100)) errors.push('reference');
    for (const key of bounds) {
      if (criteria[key] !== null && !Number.isFinite(criteria[key])) errors.push(key);
    }
    if (criteria.minPrice !== null && criteria.maxPrice !== null && criteria.minPrice > criteria.maxPrice) {
      errors.push('priceRange');
    }
    if (criteria.minArea !== null && criteria.maxArea !== null && criteria.minArea > criteria.maxArea) {
      errors.push('areaRange');
    }
    const hasAreaBounds = criteria.minArea !== null || criteria.maxArea !== null;
    if ((criteria.landUnit || hasAreaBounds) && !units.includes(criteria.landUnit)) errors.push('landUnit');
    if (criteria.status && !['available', 'sold'].includes(criteria.status)) errors.push('status');
    if (criteria.transaction && !transactions.includes(criteria.transaction)) errors.push('transaction');
    if (!priceBases.includes(criteria.priceBasis)) errors.push('priceBasis');
    if (!sorts.includes(criteria.sort)) errors.push('sort');
    if ((criteria.sort === 'area_asc' || criteria.sort === 'area_desc') && !units.includes(criteria.landUnit)) {
      errors.push('areaSortUnit');
    }
    return { criteria, errors };
  }

  function positiveNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
  }

  function inRange(value, minimum, maximum) {
    const tolerance = bound => Number.EPSILON * 8 * Math.max(1, Math.abs(value), Math.abs(bound || 0));
    return value !== null &&
      (minimum === null || value >= minimum - tolerance(minimum)) &&
      (maximum === null || value <= maximum + tolerance(maximum));
  }

  function bilingual(value) {
    if (typeof value === 'string') return value;
    if (!value || typeof value !== 'object') return '';
    return [value.en, value.ur].filter(part => typeof part === 'string').join(' ');
  }

  function searchableText(property, options) {
    if (getDetails()) return getDetails().propertyText(property, options) + ' ' + searchText(referenceKey(property.id));
    return searchText([
      property.id,
      referenceKey(property.id),
      bilingual(property.caption),
      bilingual(property.area),
      bilingual(property.type),
      bilingual(property.size),
      bilingual(property.demand),
      bilingual(property.alt),
      positiveNumber(property.pricePkr),
      positiveNumber(property.landArea),
      property.landUnit
    ].filter(value => value !== null && value !== undefined).join(' '));
  }

  function priceValue(property, basis) {
    if (getDetails()) return getDetails().priceFor(property, basis);
    // A legacy standalone script can still display/search saved totals safely.
    return basis === 'total' && !['month', 'year'].includes(property.priceBasis) ? positiveNumber(property.pricePkr) : null;
  }

  function areaValue(property, unit) {
    return getDetails() ? getDetails().areaIn(property, unit) : property.landUnit === unit ? positiveNumber(property.landArea) : null;
  }

  function containsWords(haystack, needle, aliases = false) {
    return searchText(needle).split(' ').filter(Boolean).every(word => {
      const variants = aliases && getDetails() ? getDetails().keywordVariants(word) : [word];
      return variants.some(variant => haystack.includes(variant));
    });
  }

  function cityMatches(property, criteria, options) {
    if (!criteria.cityId && !criteria.city) return true;
    const selected = criteria.cityId || criteria.city;
    const location = property.location && typeof property.location === 'object' ? property.location : {};
    const savedId = searchText(location.cityId);
    const known = getLocations()?.find?.(selected, options?.content || {});
    const names = value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? [value.en, value.ur] : [];
    const candidates = [selected, criteria.city, known?.id, ...names(known?.city), ...names(known?.name), ...(Array.isArray(known?.aliases) ? known.aliases : [])]
      .map(searchText).filter(Boolean);
    if (savedId && candidates.includes(savedId)) return true;
    const savedCity = names(location.city).map(searchText).filter(Boolean);
    if (savedCity.some(city => candidates.includes(city))) return true;
    // A known different structured city must not match a stray word in a description.
    if (savedId || savedCity.length) return false;
    const legacyLocation = searchText(bilingual(property.area));
    return candidates.some(candidate => containsWords(legacyLocation, candidate));
  }

  function matchNormalized(property, criteria, options = {}) {
    if (!property || typeof property !== 'object' || Array.isArray(property)) return false;
    if (property.draft === true || property.isDraft === true || property.publicationStatus === 'draft' || property.visibility === 'draft' || property.status === 'draft') return false;
    if (property.visible === false || property.visibility === 'hidden') return false;
    if (criteria.reference && referenceKey(property.id) !== criteria.reference) return false;
    if (criteria.category && text(property.category) !== criteria.category) return false;
    if (criteria.status && text(property.status) !== criteria.status) return false;
    if (criteria.transaction && (property.transaction === undefined ? 'sale' : property.transaction) !== criteria.transaction) return false;
    if (!cityMatches(property, criteria, options)) return false;
    if (criteria.locality && !containsWords(searchText([bilingual(property.location?.locality), bilingual(property.area)].join(' ')), criteria.locality)) return false;
    if (criteria.landUnit && text(property.landUnit) !== criteria.landUnit && areaValue(property, criteria.landUnit) === null) return false;
    if (criteria.priceBasis !== 'total' && priceValue(property, criteria.priceBasis) === null) return false;
    if (criteria.minPrice !== null || criteria.maxPrice !== null) {
      if (!inRange(priceValue(property, criteria.priceBasis), criteria.minPrice, criteria.maxPrice)) return false;
    }
    if (criteria.minArea !== null || criteria.maxArea !== null) {
      if (!inRange(areaValue(property, criteria.landUnit), criteria.minArea, criteria.maxArea)) return false;
    }
    if (criteria.query) {
      if (!containsWords(searchableText(property, options), criteria.query, true)) return false;
    }
    return true;
  }

  function matches(property, rawCriteria, options = {}) {
    const normalized = normalizeCriteria(rawCriteria);
    return normalized.errors.length === 0 && matchNormalized(property, normalized.criteria, options);
  }

  function updatedDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const stamp = Date.parse(value);
    if (!Number.isFinite(stamp)) return null;
    // Date.parse can roll invalid dates such as February 30 into the next month.
    return new Date(stamp).toISOString().slice(0, 10) === value ? stamp : null;
  }

  function sortProperties(properties, criteria) {
    const sort = criteria.sort;
    if (sort === 'default') return properties.slice();
    const descending = sort === 'updated_desc' || sort.endsWith('_desc');
    const key = sort === 'updated_desc'
      ? property => updatedDate(property.updated)
      : sort.startsWith('price_')
        ? property => priceValue(property, criteria.priceBasis)
        : property => areaValue(property, criteria.landUnit);
    return properties.map((property, index) => ({ property, index, value: key(property) }))
      .sort((left, right) => {
        if (left.value === null && right.value !== null) return 1;
        if (left.value !== null && right.value === null) return -1;
        if (left.value === null && right.value === null) return left.index - right.index;
        const difference = descending ? right.value - left.value : left.value - right.value;
        return difference || left.index - right.index;
      })
      .map(entry => entry.property);
  }

  function filter(properties, rawCriteria, options = {}) {
    if (!Array.isArray(properties)) return [];
    const normalized = normalizeCriteria(rawCriteria);
    if (normalized.errors.length) return [];
    return sortProperties(
      properties.filter(property => matchNormalized(property, normalized.criteria, options)),
      normalized.criteria
    );
  }

  return Object.freeze({ normalizeCriteria, matches, filter });
});
