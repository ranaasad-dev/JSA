/* Editable catalogue; in-progress definitions stay local until validated and applied. */
(() => {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  function create(ctx) {
    let selected = null, container = null, search = '', editing = false;
    const lang = () => ctx.getLanguage();
    const t = (en, ur) => lang() === 'ur' ? ur : en;
    const tr = value => value?.[lang()] || value?.en || value?.ur || '';
    const el = (tag, text = '', cls = '') => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
    const btn = (text, action, cls = '') => { const n = el('button', text, cls); n.type = 'button'; n.onclick = action; return n; };
    function touch() { if (selected) selected.touched = true; ctx.onDraftChange(); }
    function bilingual(parent, object, key, title) {
      object[key] ||= { en: '', ur: '' }; const row = el('div', '', 'property-fields-grid');
      for (const language of ['en', 'ur']) { const label = el('label', title + ' · ' + (language === 'ur' ? 'اردو' : 'English')), input = el('input'); input.dir = language === 'ur' ? 'rtl' : 'ltr'; input.lang = language; input.value = object[key][language] || ''; input.maxLength = 200; input.oninput = () => { object[key][language] = input.value; touch(); }; label.append(input); row.append(label); } parent.append(row);
    }
    function mount(target) { container = target; draw(); }
    function draw() {
      if (!container) return; container.replaceChildren();
      const bar = el('div', '', 'property-toolbar'); bar.append(btn(t('+ Add category', '+ نئی قسم'), () => { if (ctx.beforeNavigate && !ctx.beforeNavigate()) return; if (selected?.touched && !confirm(t('Replace this unfinished category draft?', 'موجودہ نامکمل قسم کا مسودہ بدل دیں؟'))) return; selected = { sourceId: '', fingerprint: '', touched: true, value: { id: 'category-' + crypto.randomUUID().slice(0, 12), name: { en: '', ur: '' }, enabled: true, fields: [] } }; editing = true; touch(); draw(); ctx.onViewChange?.('open'); }, 'primary'));
      const input = el('input'); input.type = 'search'; input.placeholder = t('Find a category…', 'قسم تلاش کریں…'); input.setAttribute('aria-label', input.placeholder); input.value = search; input.oninput = () => { search = input.value; drawList(); }; bar.append(input); container.append(bar);
      container.append(el('p', t('Rename categories without changing their IDs. Turning a category off removes it from selection lists; its existing properties remain available and no data is deleted. Hidden categories stay here for editing. Add optional specialist fields only when needed.', 'قسم کا نام بدلیں، مستقل شناخت نہیں۔ قسم آف کرنے سے وہ انتخاب کی فہرست میں چھپے گی؛ موجودہ پراپرٹیز برقرار رہیں گی اور کوئی ڈیٹا حذف نہیں ہوگا۔ پوشیدہ اقسام یہاں ترمیم کے لیے موجود رہیں گی۔ ضرورت کے مطابق اضافی خانے شامل کریں۔'), 'note'));
      const layout = el('div', '', 'catalogue-layout'), list = el('div', '', 'catalogue-list'), edit = el('div', '', 'card catalogue-editor'); layout.append(list, edit); container.append(layout);
      function drawList() {
        list.replaceChildren(); const categories = ctx.getContent().categories.filter(cat => (cat.id + ' ' + tr(cat.name)).toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()));
        if (selected?.touched && !editing) list.append(btn(t('Resume category draft', 'قسم کا مسودہ کھولیں') + ' · ' + (tr(selected.value.name) || t('Untitled', 'بغیر عنوان')), () => { if (ctx.beforeNavigate && !ctx.beforeNavigate()) return; editing = true; draw(); ctx.onViewChange?.('open'); }, 'property-summary-row'));
        for (const cat of categories) { const button = btn('', () => { if (ctx.beforeNavigate && !ctx.beforeNavigate()) return; if (selected?.value.id !== cat.id) { if (selected?.touched && !confirm(t('Replace this unfinished category draft?', 'موجودہ نامکمل قسم کا مسودہ بدل دیں؟'))) return; selected = { sourceId: cat.id, fingerprint: JSON.stringify(cat), touched: false, value: clone(cat) }; } editing = true; draw(); ctx.onViewChange?.('open'); }, 'property-summary-row'); button.setAttribute('aria-pressed', String(editing && selected?.value.id === cat.id)); const copy = el('span', '', 'property-row-copy'); copy.append(el('strong', tr(cat.name)), el('small', (ctx.getContent().gallery.filter(p => p.category === cat.id).length) + ' ' + t('properties', 'پراپرٹیز')), el('small', cat.enabled ? t('Shown in lists', 'فہرست میں موجود') : t('Hidden from lists', 'فہرست سے پوشیدہ'))); button.append(copy); list.append(button); }
        if (!categories.length) list.append(el('p', t('No matching categories.', 'کوئی قسم نہیں ملی۔')));
      }
      drawList();
      if (!selected || !editing) { edit.append(el('h2', t('Choose a category', 'قسم منتخب کریں')), el('p', t('Select a category to rename it, change its position or manage optional fields.', 'نام، ترتیب اور اضافی خانے بدلنے کے لیے قسم منتخب کریں۔'))); return; }
      edit.append(btn(t('← All categories', 'تمام اقسام'), () => { if (ctx.onBackToList) return ctx.onBackToList(); editing = false; draw(); }, 'property-editor-back'));
      const draft = selected, cat = draft.value; edit.append(el('h2', t('Category editor', 'قسم کا ایڈیٹر')), el('small', cat.id)); bilingual(edit, cat, 'name', t('Category name', 'قسم کا نام'));
      const enabled = el('label', '', 'compact-checkbox'), check = el('input'); check.type = 'checkbox'; check.checked = cat.enabled; check.onchange = () => { cat.enabled = check.checked; touch(); }; enabled.append(check, document.createTextNode(t('Show in category choices', 'قسم کی فہرست میں دکھائیں'))); edit.append(enabled);
      const fieldList = el('details', '', 'property-more-fields'); fieldList.open = draft.fieldsOpen === true; fieldList.addEventListener('toggle', () => { if (fieldList.isConnected) draft.fieldsOpen = fieldList.open; }); fieldList.append(el('summary', t('Optional fields for this category', 'اس قسم کے اختیاری خانے') + ' (' + cat.fields.length + ')'));
      for (const [index, item] of cat.fields.entries()) {
        const box = el('details', '', 'category-field'), summary = el('summary', tr(item.label) || t('New field', 'نیا خانہ')); box.open = draft.openField === item.id; box.addEventListener('toggle', () => { if (box.isConnected && box.open) draft.openField = item.id; }); box.append(summary); bilingual(box, item, 'label', t('Field name', 'خانے کا نام'));
        const label = el('label', t('Field type', 'خانے کی قسم')), select = el('select'); for (const [id, en, ur] of [['text', 'Short text', 'مختصر متن'], ['number', 'Number', 'عدد'], ['select', 'One choice', 'ایک انتخاب'], ['multiselect', 'Multiple choices', 'کئی انتخاب'], ['checkbox', 'Yes / No', 'ہاں / نہیں'], ['quantity', 'Number + unit', 'عدد اور اکائی']]) { const option = el('option', t(en, ur)); option.value = id; select.append(option); } select.value = item.type;
        const hasData = [...ctx.getContent().gallery, ...ctx.getPropertyDrafts()].some(p => p.category === cat.id && p.details?.[item.id] != null); select.disabled = hasData; if (hasData) select.title = t('Existing properties or their drafts use this type. Add a new field for a different type.', 'موجودہ پراپرٹیز یا ان کے مسودے یہ قسم استعمال کرتے ہیں؛ مختلف قسم کے لیے نیا خانہ شامل کریں۔');
        select.onchange = () => { item.type = select.value; if (['select', 'multiselect'].includes(item.type)) item.options ||= []; if (item.type === 'quantity') item.units ||= []; touch(); draw(); }; label.append(select); box.append(label);
        if (['select', 'multiselect', 'quantity'].includes(item.type)) {
          const key = item.type === 'quantity' ? 'units' : 'options'; item[key] ||= [];
          for (const [i, option] of item[key].entries()) { const row = el('div', '', 'category-option'); bilingual(row, option, 'label', t('Choice / unit', 'انتخاب / اکائی')); row.append(btn(t('Remove choice', 'انتخاب ہٹائیں'), () => { item[key].splice(i, 1); touch(); draw(); }, 'quiet-danger')); box.append(row); }
          box.append(btn(t('+ Add choice', '+ انتخاب شامل کریں'), () => { item[key].push({ id: 'choice-' + crypto.randomUUID().slice(0, 8), label: { en: '', ur: '' } }); touch(); draw(); }));
        }
        const filterLabel = el('label', '', 'compact-checkbox'), filter = el('input'); filter.type = 'checkbox'; filter.checked = item.searchable; filter.onchange = () => { item.searchable = filter.checked; touch(); }; filterLabel.append(filter, document.createTextNode(t('Offer in advanced property search', 'تفصیلی پراپرٹی سرچ میں شامل کریں'))); box.append(filterLabel);
        box.append(btn(t('Remove this field', 'یہ خانہ ہٹائیں'), () => { if (hasData && !confirm(t('Remove the field from forms? Existing saved values will be kept but not displayed by this template.', 'یہ خانہ فارم سے ہٹا دیں؟ محفوظ قدریں برقرار مگر اس نمونے میں نظر نہیں آئیں گی۔'))) return; cat.fields.splice(index, 1); touch(); draw(); }, 'quiet-danger')); fieldList.append(box);
      }
      fieldList.append(btn(t('+ Add optional field', '+ اختیاری خانہ شامل کریں'), () => { if (cat.fields.length >= 30) return ctx.message(t('Use up to 30 fields per category.', 'ہر قسم میں زیادہ سے زیادہ 30 خانے رکھیں۔'), true); const id = 'field-' + crypto.randomUUID().slice(0, 8); cat.fields.push({ id, label: { en: '', ur: '' }, type: 'text', searchable: false }); draft.fieldsOpen = true; draft.openField = id; touch(); draw(); })); edit.append(fieldList);
      const actions = el('div', '', 'property-editor-actions'); actions.append(btn(t('Apply category changes', 'قسم کی تبدیلیاں شامل کریں'), () => {
        try { const current = ctx.getContent(), index = current.categories.findIndex(x => x.id === draft.sourceId); if (draft.sourceId && (index < 0 || JSON.stringify(current.categories[index]) !== draft.fingerprint)) throw Error(t('This category changed. Reopen it before applying.', 'قسم بدل گئی ہے۔ دوبارہ کھولیں۔')); const next = clone(current); if (index < 0) next.categories.push(clone(cat)); else next.categories[index] = clone(cat); window.JSA_MODEL.validate(next); current.categories = next.categories; selected = null; editing = false; ctx.changed(); ctx.onDraftChange(); draw(); ctx.onViewClosed?.(); ctx.message(t('Category changes are ready. Publish to apply.', 'قسم کی تبدیلیاں تیار ہیں۔ شائع کریں۔')); } catch (error) { ctx.message(error.message, true); }
      }, 'primary'), btn(t('Discard draft', 'مسودہ ہٹائیں'), () => { selected = null; editing = false; ctx.onDraftChange(); draw(); ctx.onViewClosed?.(); })); edit.append(actions);
      if (draft.sourceId) {
        const ordering = el('div', '', 'actions'); for (const [delta, label] of [[-1, t('Move up', 'اوپر کریں')], [1, t('Move down', 'نیچے کریں')]]) ordering.append(btn(label, () => { const list = ctx.getContent().categories, index = list.findIndex(x => x.id === draft.sourceId); if (index + delta >= 0 && index + delta < list.length) { [list[index], list[index + delta]] = [list[index + delta], list[index]]; ctx.changed(); draw(); } }));
        ordering.append(btn(t('Delete category', 'قسم حذف کریں'), () => { const content = ctx.getContent(); if (content.gallery.some(p => p.category === cat.id) || ctx.getPropertyDrafts().some(p => p.category === cat.id)) return ctx.message(t('Move properties and their drafts to another category first. You can hide this category from choices instead.', 'پہلے پراپرٹیز اور مسودے دوسری قسم میں منتقل کریں۔ اس قسم کو فہرست سے چھپا سکتے ہیں۔'), true); if (!confirm(t('Delete this unused category?', 'یہ غیر استعمال شدہ قسم حذف کریں؟'))) return; content.categories = content.categories.filter(x => x.id !== cat.id); selected = null; editing = false; ctx.changed(); ctx.onDraftChange(); draw(); ctx.onViewClosed?.(); }, 'danger')); edit.append(ordering);
      }
    }
    function getView() { return { editorKey: editing ? selected?.value.id || '' : '', search }; }
    function setView(view = {}) { editing = !!view.editorKey && selected?.value.id === view.editorKey; if (typeof view.search === 'string') search = view.search; }
    return { mount, getView, setView, reset: () => { selected = null; editing = false; container = null; }, snapshot: () => selected?.touched ? { ...clone(selected), editing } : null, restore: value => { selected = value && value.value && typeof value.value.id === 'string' ? clone(value) : null; editing = !!selected && value.editing !== false; }, countDrafts: () => selected?.touched ? 1 : 0 };
  }
  window.JSA_CATEGORY_ADMIN = { create };
})();
