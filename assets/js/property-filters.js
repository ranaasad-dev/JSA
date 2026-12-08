/* Category-aware optional filters; values are compared, never calculated or inferred. */
(() => {
  'use strict';
  const norm = value => window.JSA_PROPERTY_DETAILS?.normalizeText(String(value ?? '')) || String(value ?? '').trim().toLowerCase();
  const numeric = value => {
    if (value === '' || value === null || value === undefined) return null;
    const text = String(value).trim().replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0)).replace(/٫/g, '.');
    return /^\d+(?:\.\d+)?$/.test(text) && Number.isFinite(Number(text)) ? Number(text) : NaN;
  };
  function create({ container, content, category, language }) {
    let values = {}, lastCategory = category();
    const lang = () => language() === 'ur' ? 'ur' : 'en';
    const t = (en, ur) => lang() === 'ur' ? ur : en;
    const tr = value => typeof value === 'string' ? value : value?.[lang()] || value?.en || value?.ur || '';
    const fields = () => category() && category() !== 'all' ? (window.JSA_CATEGORIES?.fieldsFor(content(), category()) || []).filter(field => field.searchable) : [];
    const hasValue = value => value && Object.values(value).some(part => part !== '' && part !== null && part !== undefined);
    function state() { return Object.fromEntries(fields().filter(field => hasValue(values[field.id])).map(field => [field.id, { ...values[field.id] }])); }
    function setState(next) {
      values = {}; lastCategory = category();
      if (!next || typeof next !== 'object' || Array.isArray(next)) return;
      for (const field of fields()) {
        const item = next[field.id]; if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const saved = {}; for (const key of ['value', 'min', 'max', 'unit']) if (typeof item[key] === 'string' && item[key].length <= 160) saved[key] = item[key];
        if (hasValue(saved)) values[field.id] = saved;
      }
    }
    function select(field, part, options, emptyText) {
      const input = document.createElement('select'); input.dataset.specialField = field.id; input.dataset.specialPart = part;
      const blank = document.createElement('option'); blank.value = ''; blank.textContent = emptyText || t('Any', 'کوئی بھی'); input.append(blank);
      for (const option of options || []) { const row = document.createElement('option'); row.value = option.id; row.textContent = tr(option.label); input.append(row); }
      input.value = values[field.id]?.[part] || '';
      input.addEventListener('change', () => { values[field.id] ||= {}; values[field.id][part] = input.value; }); return input;
    }
    function textInput(field, part, number) {
      const input = document.createElement('input'); input.type = number ? 'text' : 'search'; input.maxLength = number ? 24 : 160;
      input.dataset.specialField = field.id; input.dataset.specialPart = part;
      if (number) { input.inputMode = 'decimal'; input.dir = 'ltr'; }
      input.value = values[field.id]?.[part] || '';
      input.addEventListener('input', () => { values[field.id] ||= {}; values[field.id][part] = input.value; }); return input;
    }
    function labelled(label, input) { const wrap = document.createElement('label'), text = document.createElement('span'); text.textContent = label; wrap.append(text, input); return wrap; }
    function render() {
      if (lastCategory !== category()) { values = {}; lastCategory = category(); }
      const section = container.closest('details'); container.replaceChildren();
      const relevant = fields(); section.hidden = !relevant.length;
      const heading = section.querySelector('summary'); heading.textContent = t('Details for this category', 'اس قسم کی مزید تفصیل');
      for (const field of relevant) {
        const value = values[field.id] || {};
        const group = document.createElement('fieldset'), legend = document.createElement('legend'); legend.textContent = tr(field.label); group.append(legend);
        if (['number', 'quantity'].includes(field.type)) {
          const range = document.createElement('div'); range.className = 'property-specialist-range';
          range.append(labelled(t('Minimum', 'کم سے کم'), textInput(field, 'min', true)), labelled(t('Maximum', 'زیادہ سے زیادہ'), textInput(field, 'max', true))); group.append(range);
          if (field.type === 'quantity') group.append(labelled(t('Unit', 'اکائی'), select(field, 'unit', field.units, t('Choose unit', 'اکائی منتخب کریں'))));
        } else if (field.type === 'checkbox') group.append(labelled(t('Choose', 'منتخب کریں'), select(field, 'value', [{ id: 'yes', label: { en: 'Yes', ur: 'ہاں' } }, { id: 'no', label: { en: 'No', ur: 'نہیں' } }])));
        else if (['select', 'multiselect'].includes(field.type)) group.append(labelled(t('Choose', 'منتخب کریں'), select(field, 'value', field.options)));
        else group.append(labelled(t('Contains', 'اس لفظ کے ساتھ'), textInput(field, 'value', false)));
        container.append(group);
      }
    }
    function validate() {
      const errors = [];
      for (const field of fields()) {
        const value = values[field.id]; if (!hasValue(value)) continue;
        const add = (en, ur, part = 'value') => errors.push({ key: 'special:' + field.id + ':' + part, id: field.id, part, message: tr(field.label) + ': ' + t(en, ur) });
        if (['number', 'quantity'].includes(field.type)) {
          const minimum = numeric(value.min), maximum = numeric(value.max);
          if (Number.isNaN(minimum)) add('Enter a valid minimum.', 'درست کم از کم عدد لکھیں۔', 'min');
          if (Number.isNaN(maximum)) add('Enter a valid maximum.', 'درست زیادہ سے زیادہ عدد لکھیں۔', 'max');
          if (minimum !== null && maximum !== null && minimum > maximum) add('Minimum cannot exceed maximum.', 'کم از کم عدد زیادہ سے زیادہ سے بڑا نہیں ہو سکتا۔', 'min');
          if (field.type === 'quantity' && (minimum !== null || maximum !== null) && !(field.units || []).some(unit => unit.id === value.unit)) add('Choose the correct unit.', 'درست اکائی منتخب کریں۔', 'unit');
          if (field.type === 'quantity' && value.unit && !(field.units || []).some(unit => unit.id === value.unit)) add('Choose a valid unit.', 'درست اکائی منتخب کریں۔', 'unit');
        } else if (field.type === 'checkbox' && value.value && !['yes', 'no'].includes(value.value)) add('Choose Yes or No.', 'ہاں یا نہیں منتخب کریں۔');
        else if (['select', 'multiselect'].includes(field.type) && value.value && !(field.options || []).some(option => option.id === value.value)) add('Choose a valid option.', 'درست آپشن منتخب کریں۔');
      }
      return errors;
    }
    function matches(property) {
      if (validate().length) return false;
      for (const field of fields()) {
        const filter = values[field.id]; if (!hasValue(filter)) continue;
        const actual = property.details?.[field.id];
        if (['number', 'quantity'].includes(field.type)) {
          const amount = field.type === 'quantity' ? actual?.value : actual;
          if (typeof amount !== 'number' || !Number.isFinite(amount)) return false;
          if (field.type === 'quantity' && filter.unit && actual?.unit !== filter.unit) return false;
          const min = numeric(filter.min), max = numeric(filter.max);
          if (min !== null && amount < min || max !== null && amount > max) return false;
        } else if (field.type === 'checkbox') { if (filter.value && actual !== (filter.value === 'yes')) return false; }
        else if (field.type === 'select') { if (filter.value && actual !== filter.value) return false; }
        else if (field.type === 'multiselect') { if (filter.value && (!Array.isArray(actual) || !actual.includes(filter.value))) return false; }
        else if (filter.value) { const haystack = norm(actual); if (!norm(filter.value).split(' ').filter(Boolean).every(word => haystack.includes(word))) return false; }
      }
      return true;
    }
    function markErrors(errors) {
      for (const error of errors) for (const input of container.querySelectorAll('[data-special-field]')) if (input.dataset.specialField === error.id && input.dataset.specialPart === error.part) input.setAttribute('aria-invalid', 'true');
    }
    return { render, state, setState, validate, matches, markErrors, reset: () => { values = {}; render(); }, count: () => Object.keys(state()).length };
  }
  window.JSA_CATEGORY_FILTERS = Object.freeze({ create });
})();
