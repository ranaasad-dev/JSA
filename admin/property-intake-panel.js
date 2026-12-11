/* Reviewed text suggestions belong to one local draft, never to live content. */
(function (root) {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const empty = value => value == null || value === '' || (typeof value === 'object' && Object.values(value).every(empty));
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
  const safePath = path => /^(?:category|transaction|caption\.(?:en|ur)|pricePkr|ratePkr|priceBasis|landArea|landUnit|location\.(?:cityId|city|district|province|locality)(?:\.(?:en|ur))?|details\.[a-zA-Z][a-zA-Z0-9-]{0,79})$/.test(path) && !path.split('.').some(part => ['__proto__', 'prototype', 'constructor'].includes(part));
  function get(object, path) { return path.split('.').reduce((item, part) => own(item, part) ? item[part] : undefined, object); }
  function set(object, path, value) {
    const parts = path.split('.'); let target = object;
    for (const part of parts.slice(0, -1)) { if (!target[part] || typeof target[part] !== 'object' || Array.isArray(target[part])) target[part] = {}; target = target[part]; }
    target[parts.at(-1)] = copy(value);
  }
  function mount(parent, ctx) {
    if (!root.JSA_PROPERTY_INTAKE) return;
    const draft = ctx.draft, property = draft.property;
    if (!draft.intake || typeof draft.intake !== 'object' || Array.isArray(draft.intake)) draft.intake = { source: '', open: false };
    const memory = draft.intake;
    const lang = () => ctx.getLanguage() === 'ur' ? 'ur' : 'en';
    const words = (en, ur) => lang() === 'ur' ? ur : en;
    const tr = value => typeof value === 'string' ? value : value?.[lang()] || value?.en || value?.ur || '';
    function el(tag, text = '', css = '') { const node = document.createElement(tag); node.textContent = text; if (css) node.className = css; return node; }
    function button(text, action, hook) { const node = el('button', text); node.type = 'button'; if (hook) node.dataset[hook] = ''; node.addEventListener('click', action); return node; }
    function format(value) {
      if (empty(value)) return words('Empty', 'خالی');
      if (typeof value === 'boolean') return value ? words('Yes', 'ہاں') : words('No', 'نہیں');
      if (typeof value === 'number') return value.toLocaleString('en-PK', { maximumFractionDigits: 4 });
      if (typeof value === 'object') return tr(value) || (Array.isArray(value) ? value.map(format).join(', ') : Object.values(value).filter(item => !empty(item)).map(format).join(' · '));
      return String(value);
    }
    const panel = el('details', '', 'property-intake'); panel.open = memory.open === true;
    const summary = el('summary', words('Paste property details', 'پراپرٹی کی تفصیلات پیسٹ کریں'));
    panel.append(summary, el('p', words('Paste the original text used for one property poster. Review the suggestions, then choose what to add to this draft.', 'ایک پراپرٹی کے پوسٹر کا اصل متن یہاں پیسٹ کریں۔ تجاویز دیکھ کر منتخب تفصیلات اسی مسودے میں شامل کریں۔'), 'note'));
    const label = el('label', words('Original property details', 'پراپرٹی کی اصل تفصیلات'));
    const source = el('textarea'); source.dataset.intakeSource = ''; source.rows = 6; source.dir = 'auto'; source.maxLength = root.JSA_PROPERTY_INTAKE.maxTextLength;
    source.value = typeof memory.source === 'string' ? memory.source : '';
    source.placeholder = words('Category: Petrol pump\nLocation: Pattoki\nDemand: 6 Cr\nLand: 62 Marla', 'قسم: پٹرول پمپ\nشہر: پتوکی\nقیمت: 6 کروڑ\nرقبہ: 62 مرلہ');
    label.append(source); panel.append(label);
    const hint = el('p', words('Text only: this does not read the image. The source stays in this browser’s local draft and is not copied to the public description.', 'یہ سہولت صرف لکھا ہوا متن پڑھتی ہے، تصویر نہیں۔ اصل متن اسی براؤزر کے مقامی مسودے میں رہے گا؛ پبلک تفصیل میں خود شامل نہیں ہوگا۔'), 'note'); panel.append(hint);
    const count = el('small', '', 'property-intake-count'); panel.append(count);
    const actions = el('div', '', 'property-intake-actions'), results = el('div'); results.dataset.intakeResults = '';
    const status = el('p', '', 'property-intake-status'); status.dataset.intakeStatus = ''; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    let epoch = 0, parsing = false;
    function updateCount() { count.textContent = `${source.value.length.toLocaleString('en-PK')} / ${source.maxLength.toLocaleString('en-PK')}`; analyze.disabled = parsing || !source.value.trim() || source.value.length > source.maxLength; }
    const analyze = button(words('Find details', 'تفصیلات تلاش کریں'), findDetails, 'intakeAnalyze'); analyze.className = 'primary';
    const example = button(words('Show text format', 'متن کا نمونہ دیکھیں'), () => { sample.hidden = !sample.hidden; example.setAttribute('aria-expanded', String(!sample.hidden)); }); example.setAttribute('aria-expanded', 'false');
    const sample = el('pre', words('Category: Petrol pump\nLocation: Pattoki\nDemand: 6 Cr\nLand: 62 Marla\nBrand: Vital\nPetrol: 1800 litres/day\nDiesel: 600 litres/day\nTyre shop: yes\nTuck shop: yes', 'قسم: پٹرول پمپ\nشہر: پتوکی\nقیمت: 6 کروڑ\nرقبہ: 62 مرلہ\nبرانڈ: Vital\nPetrol: 1800 litres/day\nDiesel: 600 litres/day\nTyre shop: yes\nTuck shop: yes'), 'property-intake-example'); sample.hidden = true; sample.dir = 'auto';
    const sampleNote = el('p', words('Format example only. Use your verified figures and units; omit anything unknown.', 'یہ صرف لکھنے کا نمونہ ہے۔ اپنی تصدیق شدہ تفصیلات اور اکائیاں لکھیں؛ نامعلوم بات چھوڑ دیں۔'), 'note');
    const sampleWrap = el('div'); sampleWrap.append(sample, sampleNote); sampleNote.hidden = true; example.addEventListener('click', () => { sampleNote.hidden = sample.hidden; });
    actions.append(analyze, example); panel.append(actions, sampleWrap, status, results); parent.append(panel);
    panel.addEventListener('toggle', () => { if (memory.open !== panel.open) { memory.open = panel.open; ctx.onChange(draft); } });
    source.addEventListener('input', () => { epoch++; parsing = false; memory.source = source.value; results.replaceChildren(); status.textContent = ''; ctx.onChange(draft); updateCount(); });
    updateCount();
    async function findDetails() {
      if (ctx.isBusy?.()) { status.textContent = words('Wait for the current upload to finish.', 'موجودہ اپ لوڈ مکمل ہونے دیں۔'); return; }
      if (!source.value.trim() || source.value.length > source.maxLength) return;
      const token = ++epoch, text = source.value; memory.source = text; ctx.onChange(draft); parsing = true; updateCount(); results.replaceChildren();
      status.textContent = words('Checking the text…', 'متن کی جانچ ہو رہی ہے…');
      let timer, cities = [];
      try {
        cities = await Promise.race([Promise.resolve(root.JSA_LOCATIONS?.cities('', ctx.getContent()) || []), new Promise(resolve => { timer = setTimeout(() => resolve([]), 2500); })]);
      } catch (_) { /* Text suggestions still work when the city catalogue is unavailable. */ }
      finally { clearTimeout(timer); }
      if (token !== epoch || !panel.isConnected || source.value !== text) return;
      try {
        const parsed = root.JSA_PROPERTY_INTAKE.parse(text, { content: ctx.getContent(), cities });
        showPreview(parsed);
      } catch (_) { status.textContent = words('The text could not be read. Shorten it to one property or fill the fields below.', 'متن پڑھا نہیں جا سکا۔ صرف ایک پراپرٹی کا متن لکھیں یا نیچے خانے خود بھریں۔'); }
      finally { parsing = false; updateCount(); }
    }
    function showPreview(parsed) {
      results.replaceChildren(); const baseline = JSON.stringify(property);
      const categoryId = (parsed.suggestions || []).find(item => item.values?.category)?.values.category || property.category;
      const fieldIds = new Set((root.JSA_CATEGORIES?.fieldsFor(ctx.getContent(), categoryId) || []).map(field => field.id));
      const suggestions = (parsed.suggestions || []).filter(item => item.values && Object.keys(item.values).length && Object.keys(item.values).every(path => safePath(path) && (!path.startsWith('details.') || fieldIds.has(path.slice(8)))));
      status.textContent = suggestions.length ? words(`${suggestions.length} suggestions found. Review the selected details below.`, `${suggestions.length} تجاویز ملیں۔ نیچے منتخب تفصیلات کا جائزہ لیں۔`) : words('No clear fields found. Try one detail per line using the text format, or fill the form normally.', 'واضح تفصیل نہیں ملی۔ نمونے کے مطابق ہر تفصیل الگ سطر میں لکھیں یا فارم خود بھریں۔');
      const warnings = (parsed.warnings || []).filter(warning => warning.code !== 'verify');
      if (warnings.length) {
        const notices = el('ul', '', 'property-intake-warnings');
        for (const warning of warnings) notices.append(el('li', tr(warning.message)));
        results.append(notices);
      }
      results.append(el('p', words('Confirm today’s availability and the marla measurement separately. “For sale” does not confirm current availability.', 'موجودہ دستیابی اور مرلے کی پیمائش الگ تصدیق کریں۔ پوسٹر پر ”برائے فروخت“ لکھا ہونا آج کی دستیابی کی تصدیق نہیں۔'), 'note'));
      if (!suggestions.length) return;
      const list = el('div', '', 'property-intake-list'); list.setAttribute('role', 'group'); list.setAttribute('aria-label', words('Suggested details', 'تجویز کردہ تفصیلات')); results.append(list);
      const rows = [];
      for (const suggestion of suggestions) {
        const paths = Object.keys(suggestion.values), changed = paths.filter(path => !equal(get(property, path), suggestion.values[path]));
        let conflict = changed.some(path => !empty(get(property, path)));
        if (paths.some(path => ['pricePkr', 'ratePkr'].includes(path))) conflict = !empty(property.pricePkr) || !empty(property.ratePkr);
        if (paths.includes('landArea')) conflict = !empty(property.landArea) || !empty(property.landUnit);
        if (paths.includes('location.city')) conflict = !empty(property.location?.city) || !empty(property.location?.locality) || !empty(property.area);
        const row = el('label', '', 'property-intake-row'), input = el('input'); input.type = 'checkbox'; input.dataset.intakeChoice = suggestion.id; input.checked = !conflict || !changed.length;
        const body = el('span', '', 'property-intake-copy'); body.append(el('strong', tr(suggestion.label)), el('span', tr(suggestion.display), 'property-intake-value'));
        const quote = el('small', words('From text: ', 'متن سے: ') + String(suggestion.source || '').slice(0, 300)); quote.dir = 'auto'; body.append(quote);
        if (conflict && changed.length) {
          const current = paths.filter(path => !empty(get(property, path))).map(path => {
            const value = get(property, path);
            return path === 'category' ? tr(root.JSA_CATEGORIES?.getCategory(ctx.getContent(), value)?.name) || String(value) : format(value);
          });
          body.append(el('small', words('Current: ', 'موجودہ: ') + [...new Set(current)].join(' · '), 'property-intake-current'));
          body.append(el('small', words('Select to replace this value.', 'یہ قدر بدلنے کے لیے منتخب کریں۔'), 'property-intake-replace'));
        }
        const dependency = el('small', '', 'property-intake-dependency'); dependency.hidden = true; body.append(dependency);
        row.append(input, body); list.append(row); rows.push({ suggestion, input, row, dependency });
      }
      const categoryRow = rows.find(row => own(row.suggestion.values, 'category'));
      const transactionRow = rows.find(row => own(row.suggestion.values, 'transaction'));
      const proposedCategory = categoryRow?.suggestion.values.category || property.category;
      const cityRow = rows.find(row => own(row.suggestion.values, 'location.city'));
      const currentCityId = property.location?.cityId, suggestedCityId = cityRow?.suggestion.values['location.cityId'];
      const cityChanges = !!cityRow && (currentCityId && suggestedCityId ? currentCityId !== suggestedCityId : !equal(property.location?.city, cityRow.suggestion.values['location.city']));
      function acknowledgment(text, hook) { const wrap = el('label', '', 'property-intake-ack'), input = el('input'); input.type = 'checkbox'; input.dataset[hook] = ''; wrap.append(input, el('span', text)); wrap.hidden = true; results.append(wrap); return { wrap, input }; }
      const categoryAck = acknowledgment(words('I have reviewed the category change. Clear the previous category’s extra fields before adding the selected ones.', 'میں نے قسم کی تبدیلی دیکھ لی ہے۔ منتخب تفصیلات شامل کرنے سے پہلے پرانی قسم کے اضافی خانے صاف کر دیں۔'), 'intakeConfirmCategory');
      const cityAck = acknowledgment(words('I have reviewed the city change. Clear the previous locality and old location text; I will confirm the exact property address.', 'میں نے شہر کی تبدیلی دیکھ لی ہے۔ پچھلا علاقہ اور پرانا پتا صاف کر دیں؛ پراپرٹی کا درست پتا تصدیق کروں گا۔'), 'intakeConfirmCity');
      const merge = button(words('Use selected details in this draft', 'منتخب تفصیلات اسی مسودے میں شامل کریں'), mergeSelected, 'intakeMerge'); merge.className = 'primary'; results.append(merge);
      function sync() {
        const categoryChanges = categoryRow?.input.checked && proposedCategory !== property.category;
        const transaction = transactionRow?.input.checked ? transactionRow.suggestion.values.transaction : property.transaction || 'sale';
        categoryAck.wrap.hidden = !(categoryChanges && !empty(property.details));
        cityAck.wrap.hidden = !(cityRow?.input.checked && cityChanges && (!empty(property.location?.locality) || !empty(property.area)));
        for (const row of rows) {
          const fields = Object.keys(row.suggestion.values);
          const needsCategory = fields.some(path => path.startsWith('details.')) && proposedCategory !== property.category && !categoryRow?.input.checked;
          const needsCity = fields.some(path => path.startsWith('location.locality')) && cityChanges && !cityRow?.input.checked;
          const needsTransaction = ['month', 'year'].includes(row.suggestion.values.priceBasis) && transaction === 'sale';
          row.input.disabled = !!(needsCategory || needsCity || needsTransaction); row.row.classList.toggle('is-unavailable', row.input.disabled);
          row.dependency.hidden = !row.input.disabled;
          row.dependency.textContent = needsCategory ? words('Select the suggested category first.', 'پہلے تجویز کردہ قسم منتخب کریں۔') : needsCity ? words('Select the suggested city first.', 'پہلے تجویز کردہ شہر منتخب کریں۔') : needsTransaction ? words('Select Rent or Lease before adding a monthly or yearly rate.', 'ماہانہ یا سالانہ ریٹ شامل کرنے سے پہلے کرایہ یا لیز منتخب کریں۔') : '';
        }
        merge.disabled = !rows.some(row => row.input.checked && !row.input.disabled) || (!categoryAck.wrap.hidden && !categoryAck.input.checked) || (!cityAck.wrap.hidden && !cityAck.input.checked);
      }
      for (const row of rows) row.input.addEventListener('change', sync);
      categoryAck.input.addEventListener('change', sync); cityAck.input.addEventListener('change', sync); sync();
      function mergeSelected() {
        if (ctx.isBusy?.() || merge.disabled) return;
        if (JSON.stringify(property) !== baseline) { results.replaceChildren(); status.textContent = words('The draft changed after this preview. Find details again before merging.', 'جائزے کے بعد مسودہ بدل گیا ہے۔ شامل کرنے سے پہلے تفصیلات دوبارہ تلاش کریں۔'); return; }
        const chosen = rows.filter(row => row.input.checked && !row.input.disabled);
        if (!chosen.length) return;
        const next = copy(property), invalidNumbers = copy(draft.rawNumbers || {});
        if (categoryRow?.input.checked && proposedCategory !== property.category) {
          next.details = {};
          for (const path of Object.keys(invalidNumbers)) if (path.startsWith('details.')) delete invalidNumbers[path];
        }
        if (cityRow?.input.checked && cityChanges) {
          next.location ||= {}; next.location.locality = { en: '', ur: '' }; delete next.location.localityId; next.area = { en: '', ur: '' };
        }
        for (const { suggestion } of chosen) for (const [path, value] of Object.entries(suggestion.values)) {
          set(next, path, value);
          for (const invalid of Object.keys(invalidNumbers)) if (invalid === path || invalid.startsWith(path + '.')) delete invalidNumbers[invalid];
        }
        // Import updates local fields only. Existing validators still decide Apply.
        for (const name of Object.keys(property)) delete property[name]; Object.assign(property, next);
        draft.rawNumbers = invalidNumbers;
        if (chosen.some(row => own(row.suggestion.values, 'pricePkr') || own(row.suggestion.values, 'ratePkr'))) { draft.denominations ||= {}; delete draft.denominations.pricePkr; delete draft.denominations.ratePkr; }
        memory.open = false; epoch++; ctx.onChange(draft); ctx.refresh();
        ctx.message(words('Selected details added to this local draft. Check the form, upload the poster, then Apply and Publish when ready.', 'منتخب تفصیلات اسی مقامی مسودے میں شامل ہیں۔ فارم دیکھیں، پوسٹر اپ لوڈ کریں، پھر تیار ہونے پر شامل اور شائع کریں۔'));
        const target = parent.querySelector('.property-intake > summary'); target?.focus({ preventScroll: true });
      }
    }
  }
  root.JSA_PROPERTY_INTAKE_PANEL = Object.freeze({ mount });
})(window);
