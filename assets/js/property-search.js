/*
 * Property search uses explicit, owner-entered numbers only.
 * pricePkr is the total asking price in PKR. Land units are never converted.
 * Existing demand/size text remains searchable but is not parsed as a number.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_PROPERTY_SEARCH = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const units = ['acre', 'kanal', 'marla', 'sqft', 'sqm'];
  const sorts = ['default', 'updated_desc', 'price_asc', 'price_desc', 'area_asc', 'area_desc'];
  const bounds = ['minPrice', 'maxPrice', 'minArea', 'maxArea'];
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
   * landUnit, status, sort, areaSortUnit.
   * Invalid numeric bounds stay NaN so ignoring errors cannot broaden a search.
   */
  function normalizeCriteria(raw) {
    raw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const criteria = {
      query: text(raw.query),
      category: choice(raw.category),
      status: choice(raw.status),
      minPrice: bound(raw.minPrice),
      maxPrice: bound(raw.maxPrice),
      minArea: bound(raw.minArea),
      maxArea: bound(raw.maxArea),
      landUnit: text(raw.landUnit),
      sort: text(raw.sort) || 'updated_desc'
    };
    const errors = [];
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
    return value !== null &&
      (minimum === null || value >= minimum) &&
      (maximum === null || value <= maximum);
  }

  function bilingual(value) {
    if (typeof value === 'string') return value;
    if (!value || typeof value !== 'object') return '';
    return [value.en, value.ur].filter(part => typeof part === 'string').join(' ');
  }

  function searchableText(property) {
    return text([
      property.id,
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

  function matchNormalized(property, criteria) {
    if (!property || typeof property !== 'object' || Array.isArray(property)) return false;
    if (criteria.category && text(property.category) !== criteria.category) return false;
    if (criteria.status && text(property.status) !== criteria.status) return false;
    if (criteria.landUnit && text(property.landUnit) !== criteria.landUnit) return false;
    if (criteria.minPrice !== null || criteria.maxPrice !== null) {
      if (!inRange(positiveNumber(property.pricePkr), criteria.minPrice, criteria.maxPrice)) return false;
    }
    if (criteria.minArea !== null || criteria.maxArea !== null) {
      if (!inRange(positiveNumber(property.landArea), criteria.minArea, criteria.maxArea)) return false;
    }
    if (criteria.query) {
      const haystack = searchableText(property);
      if (!criteria.query.split(' ').every(word => haystack.includes(word))) return false;
    }
    return true;
  }

  function matches(property, rawCriteria) {
    const normalized = normalizeCriteria(rawCriteria);
    return normalized.errors.length === 0 && matchNormalized(property, normalized.criteria);
  }

  function updatedDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const stamp = Date.parse(value);
    if (!Number.isFinite(stamp)) return null;
    // Date.parse can roll invalid dates such as February 30 into the next month.
    return new Date(stamp).toISOString().slice(0, 10) === value ? stamp : null;
  }

  function sortProperties(properties, sort) {
    if (sort === 'default') return properties.slice();
    const descending = sort === 'updated_desc' || sort.endsWith('_desc');
    const key = sort === 'updated_desc'
      ? property => updatedDate(property.updated)
      : sort.startsWith('price_')
        ? property => positiveNumber(property.pricePkr)
        : property => positiveNumber(property.landArea);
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

  function filter(properties, rawCriteria) {
    if (!Array.isArray(properties)) return [];
    const normalized = normalizeCriteria(rawCriteria);
    if (normalized.errors.length) return [];
    return sortProperties(
      properties.filter(property => matchNormalized(property, normalized.criteria)),
      normalized.criteria.sort
    );
  }

  return Object.freeze({ normalizeCriteria, matches, filter });
});
