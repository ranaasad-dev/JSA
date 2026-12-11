/* A bounded listing list and one local draft editor. Drafts never enter gallery until Apply. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_PROPERTY_EDITOR = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const norm = value => String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/[\u064B-\u065F\u0670]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();
  const pageSize = 12;
  function numeric(raw, allowZero = false) {
    const value = String(raw).trim().replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x6f0)).replace(/٬/g, ',').replace(/٫/g, '.');
    if (!value) return { valid: true, value: null };
    if (!/^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/.test(value)) return { valid: false };
    const number = Number(value.replace(/,/g, ''));
    return { valid: Number.isFinite(number) && (allowZero ? number >= 0 : number > 0), value: number };
  }
  function create(ctx) {
    let state = { version: 1, drafts: [], selectedKey: '', step: 'basic', page: 1, filters: { text: '', category: '', status: '' } };
    let container = null, listBox = null, editBox = null, count = null, draftsButton = null, pager = null, controls = [], settingsControls = [], lastApplied = '';
    const details = () => root.JSA_PROPERTY_DETAILS;
    const lang = () => ctx.getLanguage() === 'ur' ? 'ur' : 'en';
    const words = (en, ur) => lang() === 'ur' ? ur : en;
    const tr = value => typeof value === 'string' ? value : value?.[lang()] || value?.en || value?.ur || '';
    const key = property => details()?.stableKey(property) || property.uid || property.id;
    const worthSaving = draft => draft.touched || !draft.sourceKey;
    const selected = () => state.drafts.find(draft => draft.key === state.selectedKey);
    const propertyContent = () => ctx.getContent();
    function el(tag, text = '', className = '') { const item = document.createElement(tag); if (text) item.textContent = text; if (className) item.className = className; return item; }
    function button(text, action, className = '') { const item = el('button', text, className); item.type = 'button'; item.addEventListener('click', action); return item; }
    function disposeEditorCombos() { for (const item of controls.splice(0)) item?.destroy?.(); }
    function disposeCombos() { disposeEditorCombos(); for (const item of settingsControls.splice(0)) item?.destroy?.(); }
    function touch(draft) { draft.touched = true; draft.savedAt = new Date().toISOString(); ctx.onDraftChange(); renderList(); updateCount(); }
    function snapshot() { return clone({ ...state, drafts: state.drafts.filter(worthSaving) }); }
    function restore(value) {
      if (!value || value.version !== 1 || !Array.isArray(value.drafts)) return;
      state.drafts = value.drafts.filter(item => item && typeof item.key === 'string' && item.property && typeof item.property === 'object' && !Array.isArray(item.property)).map(item => ({ ...clone(item), rawNumbers: item.rawNumbers || {}, touched: true }));
      state.selectedKey = state.drafts.some(item => item.key === value.selectedKey) ? value.selectedKey : '';
      state.step = ['basic', 'location', 'pricing', 'photos', 'review'].includes(value.step) ? value.step : 'basic';
      state.filters = { text: '', category: '', status: '' }; state.page = 1;
    }
    function reset() { disposeCombos(); state = { version: 1, drafts: [], selectedKey: '', step: 'basic', page: 1, filters: { text: '', category: '', status: '' } }; container = null; lastApplied = ''; }
    const referenceKey = value => details()?.referenceKey(value) || (typeof value === 'string' ? value.normalize('NFKC').trim().replace(/[\s\u2010-\u2015-]+/g, '').toUpperCase() : '');
    function referenceConflict(draft, id) {
      const wanted = referenceKey(id); if (!wanted) return false;
      const same = value => referenceKey(value) === wanted;
      if (!draft.sourceKey && same(draft.property.uid)) return true;
      if (propertyContent().gallery.some(p => (!draft.sourceKey || key(p) !== draft.sourceKey) && (same(p.uid) || same(p.id)))) return true;
      if (state.drafts.some(item => item !== draft && (same(item.property.id) || same(item.property.uid)))) return true;
      return (propertyContent().propertySettings?.referenceReservations || []).some(item => same(item.reference) && referenceKey(item.propertyKey) !== referenceKey(key(draft.property)));
    }
    function checkedReference(draft) {
      const raw = draft.property.id || '';
      if (draft.sourceKey || !draft.manualReference) return { valid: true, value: raw };
      if (!String(raw).trim()) return { valid: true, value: '' };
      return details()?.validateReference(raw) || { valid: false, value: raw };
    }
    function referenceProblem(draft) {
      const checked = checkedReference(draft);
      if (!checked.valid) return words('Use 1–40 English letters, numbers and hyphens for the reference. A permanent UUID cannot be used as a reference.', 'حوالے میں 1 سے 40 انگریزی حروف، اعداد اور ہائفن استعمال کریں۔ مستقل شناختی نمبر بطور حوالہ استعمال نہیں ہو سکتا۔');
      if (checked.value && referenceConflict(draft, checked.value)) return words('This reference already belongs to another listing or recovered draft, or was used earlier. Choose a different reference; this draft is kept.', 'یہ حوالہ نمبر کسی دوسری پراپرٹی، محفوظ مسودے یا پہلے استعمال شدہ حوالوں میں موجود ہے۔ دوسرا حوالہ لکھیں؛ یہ مسودہ محفوظ ہے۔');
      return '';
    }
    function referenceNote(draft) {
      if (draft.sourceKey) return words('This listing keeps its original reference and permanent identity. Edit its details, then Apply and Publish.', 'اس پراپرٹی کا اصل حوالہ اور مستقل شناخت برقرار رہیں گے۔ تفصیلات بدل کر شامل اور شائع کریں۔');
      if (!draft.property.id) return words('No reference assigned yet. Enter your own unique reference below, or leave it blank for an automatic JEA number after Apply.', 'ابھی حوالہ نمبر نہیں ملا۔ نیچے اپنا منفرد حوالہ لکھیں، یا شامل کرنے پر خودکار JEA نمبر کے لیے خالی چھوڑیں۔');
      return draft.manualReference ? words('Your chosen reference stays in this local draft until Apply succeeds. Publish makes the listing public.', 'آپ کا منتخب حوالہ کامیابی سے شامل کرنے تک مقامی مسودے میں ہے۔ شائع کرنے پر پراپرٹی پبلک ہوگی۔') : words('This reference was reserved by an earlier draft. It is kept unless you edit it before Apply; this draft is not published.', 'یہ حوالہ نمبر پہلے مسودے کے لیے رکھا گیا تھا۔ شامل کرنے سے پہلے آپ کے بدلنے تک برقرار ہے؛ مسودہ شائع نہیں ہوا۔');
    }
    // Plan on a copy. Add, Save draft and rejected Apply must never consume a
    // reference. Older reserved draft IDs and the high-water mark stay intact.
    function referencePlan(draft) {
      const content = propertyContent(), settings = content.propertySettings || {};
      let number = Math.max(1, Number.isSafeInteger(settings.nextReference) ? settings.nextReference : 1);
      const problem = referenceProblem(draft); if (problem) throw Error(problem);
      const id = checkedReference(draft).value;
      const reserved = (settings.referenceReservations || []).map(item => ({ id: item.reference }));
      for (const property of [...content.gallery, ...state.drafts.map(item => item.property), ...reserved]) {
        const match = /^JEA(\d+)$/i.exec(referenceKey(property.id));
        if (match && Number.isSafeInteger(Number(match[1]))) number = Math.max(number, Number(match[1]) + 1);
      }
      if (!Number.isSafeInteger(number) || (!id && !Number.isSafeInteger(number + 1))) throw Error(words('Reference limit reached. Keep this draft and contact the site administrator.', 'حوالہ نمبروں کی حد پوری ہو گئی ہے۔ مسودہ محفوظ رکھیں اور ایڈمن سے رابطہ کریں۔'));
      return { id: id || 'JEA-' + String(number).padStart(3, '0'), nextReference: id ? number : number + 1 };
    }
    function add() {
      if (ctx.beforeNavigate && !ctx.beforeNavigate()) return;
      const content = propertyContent(), uid = crypto.randomUUID();
      const property = {
        uid, id: '', category: content.categories.find(cat => cat.enabled !== false)?.id || content.categories[0]?.id || 'plots',
        caption: { en: '', ur: '' }, alt: { en: '', ur: '' }, type: { en: '', ur: '' },
        description: { en: '', ur: '' }, size: { en: '', ur: '' }, area: { en: '', ur: '' }, demand: { en: '', ur: '' },
        transaction: 'sale', pricePkr: null, ratePkr: null, priceBasis: 'total', landArea: null, landUnit: '',
        marlaSqft: content.propertySettings?.defaultMarlaSqft || null,
        location: { province: 'Punjab', cityId: '', city: '', district: '', locality: { en: '', ur: '' } },
        keywords: [], visualType: 'unspecified', details: {}, status: 'available', updated: new Date().toISOString().slice(0, 10), photos: []
      };
      const draft = { key: uid, sourceKey: '', sourceFingerprint: null, property, rawNumbers: {}, touched: true, createdAt: new Date().toISOString(), savedAt: new Date().toISOString() };
      state.drafts.unshift(draft); state.selectedKey = draft.key; state.step = 'basic'; lastApplied = '';
      state.filters = { text: '', category: '', status: '' }; state.page = 1;
      touch(draft); ctx.showProperties();
    }
    function edit(property) {
      if (ctx.beforeNavigate && !ctx.beforeNavigate()) return;
      const sourceKey = key(property); let draft = state.drafts.find(item => item.sourceKey === sourceKey || item.key === sourceKey);
      if (!draft) {
        const p = details()?.normalizeProperty(property) || clone(property);
        p.description ||= { en: '', ur: '' }; p.keywords ||= []; p.details ||= {};
        p.location ||= { province: 'Punjab', cityId: '', city: '', district: '', locality: { en: '', ur: '' } };
        p.photos = Array.isArray(p.photos) && p.photos.length ? p.photos : p.src ? [p.src] : [];
        draft = { key: p.uid || sourceKey, sourceKey, sourceFingerprint: JSON.stringify(property), property: p, rawNumbers: {}, touched: false, savedAt: new Date().toISOString() };
        state.drafts.push(draft);
      }
      state.selectedKey = draft.key; state.step = 'basic'; lastApplied = ''; renderList(); renderEditor(); ctx.onViewChange?.('open');
    }
    function issues(draft) {
      // New drafts have no public reference yet. Use a validation-only marker;
      // the real candidate is allocated and fully validated atomically in Apply.
      const candidate = !draft.sourceKey ? { ...draft.property, id: checkedReference(draft).value || 'JEA-PENDING' } : draft.property;
      const result = details()?.validateListing(candidate, { requireReady: true }) || [];
      const referenceError = referenceProblem(draft); if (referenceError) result.unshift({ field: 'id', messageEn: referenceError, messageUr: referenceError });
      for (const field of Object.keys(draft.rawNumbers || {})) result.unshift({ field, messageEn: field.startsWith('details.') ? 'Enter a non-negative number, or leave this value empty if unknown.' : 'Enter a positive number, or leave this value empty if unknown.', messageUr: 'درست عدد لکھیں، یا نامعلوم قدر خالی چھوڑ دیں۔' });
      if (!propertyContent().categories.some(item => item.id === draft.property.category)) result.push({ field: 'category', messageEn: 'Choose an existing category.', messageUr: 'موجودہ قسم منتخب کریں۔' });
      if (root.JSA_CATEGORIES) result.push(...root.JSA_CATEGORIES.validateDetails(root.JSA_CATEGORIES.getCategory(propertyContent(), draft.property.category), draft.property.details));
      return result;
    }
    function stepFor(field) {
      if (/^(location|area)/.test(field)) return 'location';
      if (/^(price|rate|land|marla|demand|size)/.test(field)) return 'pricing';
      if (/^(photos|src|alt)/.test(field)) return 'photos';
      return 'basic';
    }
    function focusField(field) {
      if (ctx.beforeNavigate && !ctx.beforeNavigate()) return;
      state.step = stepFor(field); renderEditor();
      ctx.onViewChange?.('step');
      const nodes = [...editBox.querySelectorAll('[data-property-field]')];
      const input = nodes.find(item => item.dataset.propertyField === field) || nodes.find(item => item.dataset.propertyField.startsWith(field + '.')) || nodes[0];
      for (let parent = input?.parentElement; parent && parent !== editBox; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
      input?.focus(); input?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    }
    function showIssues(draft, extra = []) {
      const existing = editBox.querySelector('.property-validation-summary'); existing?.remove();
      const found = [...extra, ...issues(draft)]; if (!found.length) return;
      const panel = el('div', '', 'property-validation-summary'); panel.setAttribute('role', 'alert'); panel.tabIndex = -1;
      panel.append(el('strong', words('Please check these details', 'یہ تفصیلات درست کریں')));
      const list = el('ul');
      for (const issue of found) { const li = el('li'); li.append(button(lang() === 'ur' ? issue.messageUr : issue.messageEn, () => focusField(issue.field))); list.append(li); }
      panel.append(list); editBox.prepend(panel); panel.focus(); panel.scrollIntoView?.({ block: 'nearest' });
    }
    function apply(draft) {
      if (ctx.isBusy?.()) { ctx.message(words('Wait for the current upload or operation to finish before applying this draft.', 'مسودہ شامل کرنے سے پہلے موجودہ اپ لوڈ یا کام مکمل ہونے دیں۔'), true); return; }
      const problems = issues(draft); if (problems.length) { showIssues(draft); return; }
      const content = propertyContent(), index = draft.sourceKey ? content.gallery.findIndex(p => key(p) === draft.sourceKey) : -1;
      if (draft.sourceKey && (index < 0 || JSON.stringify(content.gallery[index]) !== draft.sourceFingerprint)) {
        showIssues(draft, [{ field: 'caption', messageEn: 'This listing changed after the draft was started. Download your draft, discard it, and reopen the current listing before applying.', messageUr: 'مسودہ شروع ہونے کے بعد یہ پراپرٹی بدل گئی ہے۔ مسودہ ڈاؤن لوڈ کریں، اسے ہٹائیں اور موجودہ پراپرٹی دوبارہ کھولیں۔' }]); return;
      }
      if (draft.sourceKey && (draft.property.id !== content.gallery[index].id || draft.property.uid !== content.gallery[index].uid)) {
        showIssues(draft, [{ field: 'id', messageEn: 'An applied listing keeps its reference and permanent ID. Discard this edit draft and reopen the listing to edit its details.', messageUr: 'شامل پراپرٹی کا حوالہ اور مستقل شناخت تبدیل نہیں ہو سکتی۔ یہ ترمیمی مسودہ ہٹا کر پراپرٹی دوبارہ کھولیں اور تفصیلات بدلیں۔' }]); return;
      }
      let reference; try { reference = referencePlan(draft); } catch (error) { showIssues(draft, [{ field: 'id', messageEn: error.message, messageUr: error.message }]); return; }
      const candidate = { ...draft.property, id: reference.id };
      const property = details()?.normalizeProperty(candidate) || clone(candidate);
      property.updated = new Date().toISOString().slice(0, 10);
      const next = clone(content); if (index >= 0) next.gallery[index] = property; else next.gallery.unshift(property);
      next.propertySettings ||= {}; next.propertySettings.nextReference = reference.nextReference;
      next.propertySettings.referenceReservations ||= [];
      if (!next.propertySettings.referenceReservations.some(item => referenceKey(item.reference) === referenceKey(property.id) && referenceKey(item.propertyKey) === referenceKey(key(property)))) next.propertySettings.referenceReservations.push({ reference: property.id, propertyKey: key(property) });
      try { root.JSA_MODEL.validate(next); } catch (error) { showIssues(draft, [{ field: /reference/i.test(error.message) ? 'id' : 'category', messageEn: error.message, messageUr: error.message }]); return; }
      if (index >= 0) {
        const current = content.gallery[index]; const keep = new Set(photoUrls(property));
        photoUrls(current).filter(url => !keep.has(url)).forEach(url => ctx.queueRemovedImage(url));
        content.gallery[index] = property;
      } else content.gallery.unshift(property);
      content.propertySettings ||= {}; content.propertySettings.nextReference = reference.nextReference;
      content.propertySettings.referenceReservations = next.propertySettings.referenceReservations;
      state.drafts = state.drafts.filter(item => item !== draft); state.selectedKey = ''; lastApplied = property.id;
      ctx.changed(); ctx.onDraftChange(); renderList(); renderEditor();
      ctx.onViewClosed?.();
      ctx.message(words('Listing added to your changes. Use Publish changes to make it live.', 'پراپرٹی تبدیلیوں میں شامل ہے۔ ویب سائٹ پر دکھانے کے لیے شائع کریں۔'));
    }
    function photoUrls(property) { return (property.photos?.length ? property.photos : property.src ? [property.src] : []).flatMap(photo => typeof photo === 'string' ? [photo] : [photo.src, photo.thumbnail]).filter(Boolean); }
    function publicationIndex() {
      const published = ctx.getPublishedContent?.();
      return Array.isArray(published?.gallery) ? new Map(published.gallery.map(item => [key(item), JSON.stringify(item)])) : null;
    }
    function publicationState(property, index = publicationIndex()) {
      if (!index) return 'applied';
      return index.get(key(property)) === JSON.stringify(property) ? 'published' : 'ready';
    }
    function updateCount() {
      const gallery = propertyContent().gallery, drafts = state.drafts.filter(worthSaving).length, baseline = ctx.getPublishedContent?.();
      if (count) {
        const index = publicationIndex(), pending = gallery.filter(item => publicationState(item, index) === 'ready').length;
        count.textContent = Array.isArray(baseline?.gallery) ? words(`${baseline.gallery.length} published · ${pending} ready to publish · ${drafts} local drafts`, `${baseline.gallery.length} شائع شدہ · ${pending} شائع کرنے کے لیے تیار · ${drafts} مقامی مسودے`) : words(`${gallery.length} applied listings · ${drafts} local drafts`, `${gallery.length} شامل پراپرٹیز · ${drafts} مقامی مسودے`);
      }
      if (draftsButton) { draftsButton.textContent = words(`Local drafts (${drafts})`, `مقامی مسودے (${drafts})`); draftsButton.setAttribute('aria-pressed', String(state.filters.status === 'drafts' && !state.selectedKey)); }
    }
    function showDrafts() {
      if (ctx.beforeNavigate && !ctx.beforeNavigate()) return;
      state.selectedKey = ''; state.filters = { text: '', category: '', status: 'drafts' }; state.page = 1; lastApplied = '';
      if (ctx.onListChange) ctx.onListChange();
      else { const target = container; target.replaceChildren(); mount(target); }
    }
    function mount(target) {
      disposeCombos(); container = target;
      const head = el('div', '', 'property-toolbar sticky-search');
      const addButton = button(words('+ Add property', '+ پراپرٹی شامل کریں'), add, 'primary'); addButton.dataset.addProperty = 'true'; head.append(addButton);
      draftsButton = button('', showDrafts, 'property-drafts-button'); head.append(draftsButton);
      count = el('span', '', 'property-admin-count'); count.setAttribute('role', 'status'); head.append(count); target.append(head);
      const layout = el('div', '', 'property-workspace'), aside = el('section', '', 'property-list-panel'); aside.setAttribute('aria-label', words('Property listings', 'پراپرٹی فہرست'));
      const filters = el('div', '', 'property-list-filters'), search = el('input'); search.type = 'search'; search.value = state.filters.text; search.placeholder = words('Reference, title or location…', 'حوالہ، عنوان یا علاقہ…'); search.setAttribute('aria-label', search.placeholder);
      search.addEventListener('input', () => { state.filters.text = search.value; state.page = 1; renderList(); }); filters.append(search);
      const row = el('div', '', 'property-filter-row');
      row.append(selectInput(words('Category', 'قسم'), [['', words('All categories', 'تمام اقسام')], ...propertyContent().categories.map(item => [item.id, tr(item.name)])], state.filters.category, value => { state.filters.category = value; state.page = 1; renderList(); }));
      row.append(selectInput(words('Status', 'حیثیت'), [['', words('All listings', 'تمام پراپرٹیز')], ['drafts', words('Local drafts', 'مقامی مسودے')], ...(ctx.getPublishedContent ? [['ready', words('Ready to publish', 'شائع کرنے کے لیے تیار')], ['published', words('Published', 'شائع شدہ')]] : []), ['available', words('Available', 'دستیاب')], ['sold', words('Sold', 'فروخت شدہ')]], state.filters.status, value => { state.filters.status = value; state.page = 1; renderList(); }));
      filters.append(row); aside.append(filters); listBox = el('div', '', 'property-summary-list'); pager = el('div', '', 'property-pagination'); aside.append(listBox, pager);
      editBox = el('section', '', 'property-editor-panel'); editBox.setAttribute('aria-label', words('Selected property editor', 'منتخب پراپرٹی ایڈیٹر')); layout.append(aside, editBox); target.append(layout);
      renderList(); renderEditor(); renderSettings(target); updateCount();
    }
    function selectInput(label, options, value, action, field = '') {
      const wrap = el('label', label), input = el('select'); input.setAttribute('aria-label', label);
      for (const [id, text] of options) { const option = el('option', text); option.value = id; input.append(option); }
      input.value = value ?? ''; if (field) input.dataset.propertyField = field;
      input.addEventListener('change', () => action(input.value)); wrap.append(input); return wrap;
    }
    function renderList() {
      if (!listBox) return;
      listBox.replaceChildren(); pager.replaceChildren();
      const content = propertyContent(), publication = publicationIndex();
      const rows = content.gallery.map(property => ({ property, draft: state.drafts.find(d => d.sourceKey === key(property)) }));
      const localOnly = state.drafts.filter(draft => !draft.sourceKey || !content.gallery.some(property => key(property) === draft.sourceKey));
      rows.unshift(...localOnly.map(draft => ({ property: draft.property, draft })));
      const terms = norm(state.filters.text).split(/\s+/).filter(Boolean);
      const filtered = rows.filter(row => {
        const p = row.draft?.property || row.property;
        if (state.filters.category && p.category !== state.filters.category) return false;
        if (state.filters.status === 'drafts' && !row.draft?.touched && row.draft?.sourceKey !== '') return false;
        if (['ready', 'published'].includes(state.filters.status) && ((row.draft && !row.draft.sourceKey) || publicationState(row.property, publication) !== state.filters.status)) return false;
        if (['available', 'sold'].includes(state.filters.status) && p.status !== state.filters.status) return false;
        const haystack = norm([p.id, p.caption?.en, p.caption?.ur, p.area?.en, p.area?.ur, details()?.locationText(p, 'en'), details()?.locationText(p, 'ur'), ...(p.keywords || [])].join(' '));
        const ref = referenceKey(p.id);
        return terms.every(term => haystack.includes(term) || (referenceKey(term) && ref.includes(referenceKey(term))));
      });
      const pages = Math.max(1, Math.ceil(filtered.length / pageSize)); state.page = Math.min(pages, Math.max(1, state.page));
      if (!filtered.length) listBox.append(el('p', words('No matching listings. Clear the filters or add a property.', 'کوئی پراپرٹی نہیں ملی۔ فلٹر ہٹائیں یا نئی پراپرٹی شامل کریں۔'), 'property-list-empty'));
      for (const row of filtered.slice((state.page - 1) * pageSize, state.page * pageSize)) {
        const p = row.draft?.property || row.property;
        const item = button('', () => { if (row.draft) { if (ctx.beforeNavigate && !ctx.beforeNavigate()) return; state.selectedKey = row.draft.key; state.step = 'basic'; renderList(); renderEditor(); ctx.onViewChange?.('open'); } else edit(row.property); }, 'property-summary-row');
        const active = state.selectedKey && (row.draft?.key === state.selectedKey); item.setAttribute('aria-pressed', String(!!active));
        const first = p.photos?.[0] || p.src; const imageUrl = typeof first === 'string' ? first : first?.thumbnail || first?.src;
        if (imageUrl) { const image = el('img'); image.src = ctx.previewUrl(imageUrl); image.alt = ''; image.width = 50; image.height = 60; image.loading = 'lazy'; image.decoding = 'async'; item.append(image); }
        else item.append(el('span', '▧', 'property-row-placeholder'));
        const copy = el('span', '', 'property-row-copy'); copy.append(el('strong', tr(p.caption) || words('Untitled property', 'بغیر عنوان پراپرٹی')), el('small', p.id || words('Reference after Apply', 'حوالہ نمبر شامل کرنے کے بعد')), el('small', details()?.locationText(p, lang()) || tr(p.area) || words('Location not set', 'علاقہ درج نہیں')));
        const status = publicationState(row.property, publication), badge = el('span', row.draft && worthSaving(row.draft) ? words('Local draft', 'مقامی مسودہ') : status === 'ready' ? words('Ready to publish', 'شائع کرنے کے لیے تیار') : status === 'published' ? words('Published', 'شائع شدہ') : words('Applied listing', 'شامل پراپرٹی'), 'property-row-status'); copy.append(badge);
        if (row.draft?.savedAt) { const time = new Date(row.draft.savedAt); if (Number.isFinite(time.getTime())) copy.append(el('small', words('Draft updated: ', 'مسودے کی تبدیلی: ') + time.toLocaleString(lang() === 'ur' ? 'ur-PK' : 'en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))); }
        if (!row.draft || row.draft.sourceKey) copy.append(el('small', (p.visible === false ? words('Hidden', 'پوشیدہ') + ' · ' : '') + (p.status === 'sold' ? words('Sold', 'فروخت شدہ') : words('Available', 'دستیاب'))));
        item.append(copy); listBox.append(item);
      }
      const previous = button(words('← Previous', 'پچھلا'), () => { state.page--; renderList(); }); previous.disabled = state.page <= 1;
      const next = button(words('Next →', 'اگلا'), () => { state.page++; renderList(); }); next.disabled = state.page >= pages;
      pager.append(previous, el('span', `${state.page} / ${pages}`), next); updateCount();
    }
    function renderEditor() {
      disposeEditorCombos(); if (!editBox) return; editBox.replaceChildren();
      const draft = selected(); editBox.closest('.property-workspace')?.classList.toggle('is-editing', !!draft); if (!draft) {
        const applied = propertyContent().gallery.find(property => property.id === lastApplied), published = applied && publicationState(applied) === 'published';
        editBox.append(el('h2', lastApplied ? (published ? words('Published', 'شائع شدہ') : words('Ready to publish', 'شائع کرنے کے لیے تیار')) : words('Choose a property', 'پراپرٹی منتخب کریں')), el('p', lastApplied ? (published ? words(`${lastApplied} is published. Other local drafts are not published.`, `${lastApplied} شائع ہو چکی ہے۔ دوسرے مقامی مسودے شائع نہیں ہوئے۔`) : words(`${lastApplied} is in your changes. Publish when ready; other drafts stay private.`, `${lastApplied} تبدیلیوں میں شامل ہے۔ تیار ہونے پر شائع کریں؛ دوسرے مسودے نجی رہیں گے۔`)) : words('Choose a listing or open Local drafts to continue unfinished work. New drafts get a reference only after Apply succeeds.', 'پراپرٹی منتخب کریں یا نامکمل کام کے لیے مقامی مسودے کھولیں۔ نیا حوالہ نمبر کامیابی سے شامل کرنے پر ملے گا۔')));
        if (state.filters.status === 'drafts') editBox.append(el('p', words('Local drafts belong to this browser. After signing in again, use Restore draft if offered. To remove an unwanted draft, open it and choose Discard draft.', 'مقامی مسودے اسی براؤزر میں ہوتے ہیں۔ دوبارہ لاگ اِن پر بحال کرنے کا پیغام آئے تو مسودہ بحال کریں۔ غیر ضروری مسودہ کھول کر مسودہ ہٹائیں دبائیں۔'), 'note'));
        return;
      }
      editBox.append(button(words('← All properties', 'تمام پراپرٹیز'), () => { if (ctx.onBackToList) return ctx.onBackToList(); state.selectedKey = ''; renderList(); renderEditor(); }, 'property-editor-back'));
      const p = draft.property, header = el('div', '', 'property-edit-heading'); header.append(el('h2', p.id || words('New property draft', 'نئی پراپرٹی کا مسودہ')), el('span', words('Local draft', 'مقامی مسودہ'), 'badge')); editBox.append(header);
      editBox.append(el('p', referenceNote(draft), 'property-reference-note note'));
      const tabs = el('div', '', 'property-steps'); tabs.setAttribute('aria-label', words('Editor sections', 'ایڈیٹر کے حصے'));
      const steps = [['basic', 'Details', 'تفصیلات'], ['location', 'Location', 'علاقہ'], ['pricing', 'Price & area', 'قیمت و رقبہ'], ['photos', 'Poster', 'پوسٹر'], ['review', 'Review', 'جائزہ']];
      for (const [id, en, ur] of steps) { const item = button(words(en, ur), () => { if (state.step === id || (ctx.beforeNavigate && !ctx.beforeNavigate())) return; state.step = id; renderEditor(); ctx.onViewChange?.('step'); }); item.setAttribute('aria-pressed', String(state.step === id)); tabs.append(item); } editBox.append(tabs);
      const body = el('div', '', 'property-edit-body'); editBox.append(body);
      if (state.step === 'basic') basic(body, draft);
      else if (state.step === 'location') locationFields(body, draft);
      else if (state.step === 'pricing') pricing(body, draft);
      else if (state.step === 'photos') photos(body, draft);
      else review(body, draft);
      const actions = el('div', '', 'property-editor-actions');
      const applyButton = button(words('Apply to website changes', 'ویب سائٹ کی تبدیلیوں میں شامل کریں'), () => apply(draft), 'primary'); applyButton.dataset.applyDraft = 'property'; applyButton.disabled = !!ctx.isBusy?.(); actions.append(applyButton);
      const saveDraft = button(words('Save draft', 'مسودہ محفوظ کریں'), () => { touch(draft); if (ctx.saveDraftNow()) ctx.message(words('Draft saved on this browser. Find it under Local drafts. It is not public.', 'مسودہ اسی براؤزر میں محفوظ ہے۔ مقامی مسودوں میں ملے گا؛ پبلک نہیں ہے۔')); }); saveDraft.dataset.saveDraft = 'property'; actions.append(saveDraft);
      actions.append(button(words('Discard draft', 'مسودہ ہٹائیں'), () => { if (ctx.isBusy?.()) return ctx.message(words('Wait for the current operation to finish.', 'موجودہ کام مکمل ہونے دیں۔'), true); if (!confirm(words('Discard this local draft? The published listing will not change.', 'یہ مقامی مسودہ ہٹا دیں؟ شائع شدہ پراپرٹی تبدیل نہیں ہوگی۔'))) return; state.drafts = state.drafts.filter(item => item !== draft); state.selectedKey = ''; ctx.onDraftChange(); renderList(); renderEditor(); ctx.onViewClosed?.(); }, 'danger'));
      editBox.append(actions, el('p', words('Typing is backed up on this browser even before Save draft. Apply adds this listing to pending changes; Publish changes makes it live.', 'لکھتے وقت بھی مسودہ اسی براؤزر میں محفوظ ہوتا ہے۔ شامل کرنے پر زیرِ انتظار تبدیلی بنے گا؛ شائع کرنے پر پبلک ہوگا۔'), 'note'));
    }
    function textField(parent, draft, object, field, label, path, multiline = false) {
      const wrap = el('label', label), input = el(multiline ? 'textarea' : 'input'); if (!multiline) input.type = 'text'; else input.rows = 3;
      input.value = object[field] || ''; input.dataset.propertyField = path; input.addEventListener('input', () => { object[field] = input.value; touch(draft); }); wrap.append(input); parent.append(wrap); return input;
    }
    function bilingual(parent, draft, field, label, multiline = false) {
      const p = draft.property; if (typeof p[field] === 'string') p[field] = { en: p[field], ur: '' }; p[field] ||= { en: '', ur: '' };
      const grid = el('div', '', 'property-fields-grid');
      for (const language of ['en', 'ur']) { const input = textField(grid, draft, p[field], language, label + ' · ' + (language === 'en' ? 'English' : 'اردو'), field + '.' + language, multiline); input.dir = language === 'ur' ? 'rtl' : 'ltr'; input.lang = language; }
      parent.append(grid);
    }
    function basic(parent, draft) {
      referenceField(parent, draft);
      root.JSA_PROPERTY_INTAKE_PANEL?.mount(parent, { draft, getContent: propertyContent, getLanguage: lang, onChange: touch,
        refresh: () => { renderEditor(); ctx.onViewChange?.('step'); }, isBusy: ctx.isBusy, message: ctx.message });
      const p = draft.property; bilingual(parent, draft, 'caption', words('Title', 'عنوان'));
      const grid = el('div', '', 'property-fields-grid');
      grid.append(selectInput(words('Category', 'قسم'), propertyContent().categories.filter(item => item.enabled !== false || item.id === p.category).map(item => [item.id, tr(item.name)]), p.category, value => { p.category = value; touch(draft); renderEditor(); }, 'category'));
      grid.append(selectInput(words('Transaction', 'معاملہ'), [['sale', words('For sale', 'برائے فروخت')], ['rent', words('For rent', 'برائے کرایہ')], ['lease', words('Lease / theka', 'لیز / ٹھیکہ')]], p.transaction || 'sale', value => { p.transaction = value; touch(draft); }, 'transaction'));
      grid.append(selectInput(words('Availability', 'دستیابی'), [['available', words('Available', 'دستیاب')], ['sold', words('Sold', 'فروخت شدہ')]], p.status, value => { p.status = value; touch(draft); }, 'status'));
      grid.append(selectInput(words('What do the visuals show?', 'تصاویر کس نوعیت کی ہیں؟'), [['unspecified', words('Not specified', 'مقرر نہیں')], ['illustration', words('AI / illustrative visuals', 'اے آئی / نمائشی تصاویر')], ['photo', words('Actual property photos', 'پراپرٹی کی اصل تصاویر')], ['mixed', words('Photos and illustrations', 'اصل اور نمائشی تصاویر')]], p.visualType || 'unspecified', value => { p.visualType = value; touch(draft); }, 'visualType'));
      grid.append(selectInput(words('Public visibility', 'پبلک نمائش'), [['yes', words('Show listing', 'پراپرٹی دکھائیں')], ['no', words('Hide from public', 'پبلک سے چھپائیں')]], p.visible === false ? 'no' : 'yes', value => { p.visible = value === 'yes'; touch(draft); }, 'visible'));
      parent.append(grid); bilingual(parent, draft, 'description', words('Description', 'تفصیل'), true);
      const more = el('details', '', 'property-more-fields'); more.append(el('summary', words('More details & search words', 'مزید تفصیل اور تلاش کے الفاظ')));
      bilingual(more, draft, 'type', words('Specific property type', 'پراپرٹی کی مزید قسم'));
      const wrap = el('label', words('Search words, separated by commas', 'تلاش کے الفاظ، کوما سے الگ کریں')), keywords = el('input'); keywords.value = (p.keywords || []).join(', '); keywords.dataset.propertyField = 'keywords'; keywords.addEventListener('input', () => { p.keywords = keywords.value.split(/[,،]/).map(word => word.trim()).filter(Boolean); touch(draft); }); wrap.append(keywords); more.append(wrap);
      parent.append(more); specialistFields(parent, draft);
    }
    function referenceField(parent, draft) {
      const p = draft.property, locked = !!draft.sourceKey, panel = el('div', '', 'property-reference-field');
      const label = el('label', words('Property reference', 'پراپرٹی کا حوالہ نمبر'));
      const row = el('div', '', 'property-reference-controls'), input = el('input'); input.type = 'text'; input.id = 'property-reference-input'; input.dataset.propertyField = 'id'; input.value = p.id || ''; input.dir = 'ltr'; input.autocomplete = 'off'; input.spellcheck = false; input.maxLength = 80; input.readOnly = locked;
      input.placeholder = locked ? '' : words('e.g. JEA-001, PUMP-001 or 001', 'مثلاً JEA-001، PUMP-001 یا 001');
      label.htmlFor = input.id;
      const help = el('small', locked ? words('Fixed after Apply so enquiries and shared links keep the same property. Other details remain editable.', 'شامل کرنے کے بعد حوالہ مستقل ہے تاکہ رابطے اور مشترک لنکس اسی پراپرٹی کے رہیں۔ دوسری تفصیلات بدل سکتے ہیں۔') : words('Optional: 1–40 English letters, digits or hyphens. Leave blank for automatic JEA numbering. Leading zeros are kept.', 'اختیاری: 1 سے 40 انگریزی حروف، اعداد یا ہائفن۔ خودکار JEA نمبر کے لیے خالی چھوڑیں۔ شروع کے صفر برقرار رہتے ہیں۔'), 'note'); help.id = 'property-reference-help';
      const status = el('small', '', 'property-reference-status'); status.id = 'property-reference-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true'); input.setAttribute('aria-describedby', help.id + ' ' + status.id);
      const copy = button(words('Copy reference', 'حوالہ کاپی کریں'), async () => {
        const value = checkedReference(draft).value; if (!value || referenceProblem(draft)) return;
        try {
          if (!root.navigator?.clipboard?.writeText) throw Error('Clipboard unavailable');
          await root.navigator.clipboard.writeText(value); ctx.message(words('Reference copied.', 'حوالہ نمبر کاپی ہو گیا۔'));
        } catch (_) {
          input.focus(); input.select(); ctx.message(words('Automatic copy is unavailable. The reference is selected; use Copy on your device or Ctrl+C.', 'خودکار کاپی دستیاب نہیں۔ حوالہ منتخب ہے؛ اپنے آلے پر کاپی یا Ctrl+C استعمال کریں۔'), true);
        }
      }, 'property-reference-copy');
      function update() {
        const checked = checkedReference(draft), problem = referenceProblem(draft);
        input.setAttribute('aria-invalid', String(!!problem)); status.dataset.error = String(!!problem);
        status.textContent = problem || (locked ? words('Saved reference', 'محفوظ حوالہ نمبر') : !checked.value ? words('An automatic number will be assigned after a successful Apply.', 'کامیابی سے شامل کرنے کے بعد خودکار نمبر ملے گا۔') : words('Available reference: ', 'دستیاب حوالہ نمبر: ') + checked.value);
        copy.disabled = !!problem || !checked.value;
        const heading = editBox?.querySelector('.property-edit-heading h2'); if (heading) heading.textContent = p.id || words('New property draft', 'نئی پراپرٹی کا مسودہ');
        const note = editBox?.querySelector('.property-reference-note'); if (note) note.textContent = referenceNote(draft);
      }
      if (!locked) {
        input.addEventListener('input', () => { p.id = input.value; draft.manualReference = true; touch(draft); update(); });
        input.addEventListener('blur', () => {
          if (!draft.manualReference) return;
          const checked = checkedReference(draft); if (checked.valid && p.id !== checked.value) { p.id = checked.value; input.value = checked.value; touch(draft); } update();
        });
      }
      row.append(input, copy); panel.append(label, row, help, status); parent.append(panel); update();
    }
    function specialistFields(parent, draft) {
      const p = draft.property, fields = root.JSA_CATEGORIES?.fieldsFor(propertyContent(), p.category) || []; p.details ||= {};
      if (!fields.length) return;
      const panel = el('details', '', 'property-more-fields'); panel.append(el('summary', words('Category-specific details', 'اس قسم کی اضافی تفصیلات')));
      panel.append(el('p', words('Optional. Enter known facts only; leave unknown details empty. Confirm units for operating figures.', 'اختیاری: صرف معلوم تفصیل درج کریں؛ نامعلوم خانے خالی چھوڑیں۔ کاروباری اعداد کی اکائی تصدیق کریں۔'), 'note'));
      const grid = el('div', '', 'property-fields-grid');
      for (const field of fields) {
        const path = 'details.' + field.id, title = tr(field.label), current = p.details[field.id];
        if (field.type === 'text') { textField(grid, draft, p.details, field.id, title, path).maxLength = 1000; }
        else if (field.type === 'number') numberField(grid, draft, p.details, field.id, title, path);
        else if (field.type === 'checkbox') grid.append(selectInput(title, [['', words('Not specified', 'مقرر نہیں')], ['yes', words('Yes', 'ہاں')], ['no', words('No', 'نہیں')]], current === true ? 'yes' : current === false ? 'no' : '', value => { p.details[field.id] = value === '' ? null : value === 'yes'; touch(draft); }, path));
        else if (field.type === 'select') grid.append(selectInput(title, [['', words('Not specified', 'مقرر نہیں')], ...(field.options || []).map(option => [option.id, tr(option.label)])], current || '', value => { p.details[field.id] = value || null; touch(draft); }, path));
        else if (field.type === 'multiselect') {
          const box = el('fieldset', '', 'category-multiple'), legend = el('legend', title); box.append(legend);
          for (const option of field.options || []) { const label = el('label', '', 'compact-checkbox'), input = el('input'); input.type = 'checkbox'; input.dataset.propertyField = path; input.checked = Array.isArray(current) && current.includes(option.id); input.onchange = () => { const choices = new Set(p.details[field.id] || []); if (input.checked) choices.add(option.id); else choices.delete(option.id); p.details[field.id] = [...choices]; touch(draft); }; label.append(input, document.createTextNode(tr(option.label))); box.append(label); } grid.append(box);
        } else if (field.type === 'quantity') {
          if (current != null && current !== '' && (typeof current !== 'object' || Array.isArray(current))) {
            const row = el('div', '', 'property-quantity'); row.append(el('strong', title), el('p', words('The saved draft uses an older value format. Its value is preserved until you choose to replace it.', 'محفوظ مسودے کی قدر پرانے انداز میں ہے۔ آپ کے تبدیل کرنے تک یہ قدر برقرار رہے گی۔'), 'note'), el('p', typeof current === 'string' ? current : JSON.stringify(current)));
            const replace = button(words('Replace with number and unit fields', 'عدد اور اکائی کے خانے استعمال کریں'), () => { p.details[field.id] = { value: null, unit: '' }; delete draft.rawNumbers[path]; touch(draft); renderEditor(); }); replace.dataset.propertyField = path; row.append(replace); grid.append(row); continue;
          }
          if (!current || typeof current !== 'object') p.details[field.id] = { value: null, unit: '' };
          const quantity = p.details[field.id], row = el('div', '', 'property-quantity'); numberField(row, draft, quantity, 'value', title, path + '.value');
          row.append(selectInput(words('Confirmed unit', 'تصدیق شدہ اکائی'), [['', words('Choose a unit', 'اکائی منتخب کریں')], ...(field.units || []).map(unit => [unit.id, tr(unit.label)])], quantity.unit || '', value => { quantity.unit = value; touch(draft); }, path + '.unit')); grid.append(row);
        }
      }
      panel.append(grid); parent.append(panel);
    }
    function moneyField(parent, draft, field, title) {
      const p = draft.property; draft.denominations ||= {}; const denominations = [[1, 'PKR / روپے'], [100000, words('Lakh', 'لاکھ')], [10000000, words('Crore', 'کروڑ')]];
      const multiplier = draft.denominations[field] || (p[field] >= 10000000 ? 10000000 : p[field] >= 100000 ? 100000 : 1); draft.denominations[field] = multiplier;
      const box = el('div', '', 'money-field'), label = el('label', title), input = el('input'); input.type = 'text'; input.inputMode = 'decimal'; input.dir = 'ltr'; input.dataset.propertyField = field; input.value = draft.rawNumbers[field] ?? (p[field] == null ? '' : String(Number((p[field] / multiplier).toPrecision(12))));
      const error = el('small', '', 'property-field-error'), equivalent = el('small', '', 'note');
      function update() { const result = numeric(input.value); if (result.valid && (result.value === null || Number.isFinite(result.value * draft.denominations[field]))) { p[field] = result.value === null ? null : result.value * draft.denominations[field]; delete draft.rawNumbers[field]; error.textContent = ''; input.setAttribute('aria-invalid', 'false'); } else { draft.rawNumbers[field] = input.value; error.textContent = words('Enter a valid positive price.', 'درست مثبت قیمت درج کریں۔'); input.setAttribute('aria-invalid', 'true'); } equivalent.textContent = p[field] == null ? words('Unknown / on request', 'نامعلوم / رابطہ کریں') : 'PKR ' + p[field].toLocaleString('en-PK', { maximumFractionDigits: 2 }); touch(draft); }
      input.oninput = update; label.append(input); box.append(label);
      box.append(selectInput(words('Amount unit', 'رقم کی اکائی'), denominations.map(([id, name]) => [String(id), name]), String(multiplier), value => { if (field in draft.rawNumbers) { ctx.message(words('Correct or clear the amount before changing its unit.', 'اکائی بدلنے سے پہلے رقم درست کریں یا خالی کریں۔'), true); renderEditor(); return; } draft.denominations[field] = Number(value); renderEditor(); }));
      equivalent.textContent = p[field] == null ? words('Unknown / on request', 'نامعلوم / رابطہ کریں') : 'PKR ' + p[field].toLocaleString('en-PK', { maximumFractionDigits: 2 }); box.append(error, equivalent); parent.append(box);
    }
    function locationFields(parent, draft) {
      const p = draft.property; p.location ||= { province: 'Punjab', cityId: '', city: '', district: '', locality: { en: '', ur: '' } }; const loc = p.location;
      parent.append(el('p', words('Choose a Punjab city, then add the exact area. Missing places can be typed or added in location settings.', 'پنجاب کا شہر منتخب کریں، پھر درست علاقہ لکھیں۔ ناموجود جگہ خود لکھیں یا لوکیشن سیٹنگز میں شامل کریں۔'), 'note'));
      const province = el('label', words('Province', 'صوبہ')), provinceInput = el('input'); provinceInput.value = 'Punjab / پنجاب'; provinceInput.readOnly = true; province.append(provinceInput); parent.append(province);
      const cityWrap = el('label', words('City / town', 'شہر / قصبہ')), cityInput = el('input'); cityInput.value = tr(loc.city); cityInput.dataset.propertyField = 'location.city'; cityInput.placeholder = words('Search or type a city', 'شہر تلاش کریں یا لکھیں'); cityWrap.append(cityInput); parent.append(cityWrap);
      cityInput.addEventListener('input', () => { loc.city = cityInput.value; loc.cityId = ''; touch(draft); });
      if (root.JSA_LOCATIONS) controls.push(root.JSA_LOCATIONS.attachCity(cityInput, { content: propertyContent, lang, allowCustom: true, onSelect: place => { loc.cityId = place.id || ''; loc.city = place.name || place.city || cityInput.value; loc.district = place.district || ''; loc.province = 'Punjab'; loc.locality = { en: '', ur: '' }; touch(draft); queueMicrotask(renderEditor); } }));
      const districtWrap = el('label', words('District', 'ضلع')), district = el('input'); district.value = tr(loc.district); district.dataset.propertyField = 'location.district'; district.addEventListener('input', () => { loc.district = district.value; touch(draft); }); districtWrap.append(district); parent.append(districtWrap);
      if (typeof loc.locality === 'string') loc.locality = { en: loc.locality, ur: '' }; loc.locality ||= { en: '', ur: '' };
      const localGrid = el('div', '', 'property-fields-grid');
      for (const language of ['en', 'ur']) {
        const input = textField(localGrid, draft, loc.locality, language, words('Locality / mauza', 'علاقہ / موضع') + ' · ' + (language === 'en' ? 'English' : 'اردو'), 'location.locality.' + language); input.dir = language === 'ur' ? 'rtl' : 'ltr'; input.lang = language;
        if (language === lang() && root.JSA_LOCATIONS) controls.push(root.JSA_LOCATIONS.attachLocality(input, { content: propertyContent, lang, city: () => ({ id: loc.cityId, city: loc.city, name: typeof loc.city === 'object' ? loc.city : { en: loc.city, ur: loc.city }, province: 'Punjab' }), allowCustom: true, onSelect: place => { loc.locality = clone(place.name || { en: input.value, ur: '' }); touch(draft); queueMicrotask(renderEditor); } }));
      }
      parent.append(localGrid);
      const old = el('details', '', 'property-more-fields'); old.append(el('summary', words('Existing location text (kept)', 'پہلے سے محفوظ علاقے کا متن'))); bilingual(old, draft, 'area', words('Location text', 'علاقے کا متن')); parent.append(old);
    }
    function numberField(parent, draft, object, field, label, path) {
      const wrap = el('label', label), input = el('input'), error = el('small', '', 'property-field-error'); input.type = 'text'; input.inputMode = 'decimal'; input.dir = 'ltr'; input.autocomplete = 'off'; input.dataset.propertyField = path; input.value = draft.rawNumbers[path] ?? object[field] ?? '';
      input.addEventListener('input', () => { const result = numeric(input.value, path.startsWith('details.')); if (result.valid) { object[field] = result.value; delete draft.rawNumbers[path]; } else draft.rawNumbers[path] = input.value; input.setAttribute('aria-invalid', String(!result.valid)); error.textContent = result.valid ? '' : words('Use a positive number, or leave blank.', 'مثبت عدد لکھیں یا خالی چھوڑیں۔'); touch(draft); });
      if (path in draft.rawNumbers) { input.setAttribute('aria-invalid', 'true'); error.textContent = words('Use a positive number, or leave blank.', 'مثبت عدد لکھیں یا خالی چھوڑیں۔'); }
      wrap.append(input, error); parent.append(wrap); return input;
    }
    function pricing(parent, draft) {
      const p = draft.property, grid = el('div', '', 'property-fields-grid');
      grid.append(selectInput(words('Price is quoted as', 'قیمت کی بنیاد'), [['total', words('Total sale price', 'مکمل فروخت کی قیمت')], ['acre', words('Per acre', 'فی ایکڑ')], ['kanal', words('Per kanal', 'فی کنال')], ['marla', words('Per marla', 'فی مرلہ')], ['month', words('Per month', 'فی مہینہ')], ['year', words('Per year', 'فی سال')]], p.priceBasis || 'total', value => { p.priceBasis = value; p.ratePkr = null; delete draft.rawNumbers.ratePkr; touch(draft); renderEditor(); }, 'priceBasis'));
      if (p.priceBasis && p.priceBasis !== 'total') moneyField(grid, draft, 'ratePkr', words('Quoted rate', 'بتایا گیا ریٹ'));
      moneyField(grid, draft, 'pricePkr', words('Total asking price', 'مکمل قیمت'));
      numberField(grid, draft, p, 'landArea', words('Land area', 'رقبہ'), 'landArea');
      grid.append(selectInput(words('Area unit', 'رقبے کی اکائی'), [['', words('Not set', 'مقرر نہیں')], ['acre', words('Acre', 'ایکڑ')], ['kanal', words('Kanal', 'کنال')], ['marla', words('Marla', 'مرلہ')], ['sqft', words('Square feet', 'مربع فٹ')], ['sqm', words('Square metres', 'مربع میٹر')]], p.landUnit || '', value => { p.landUnit = value; touch(draft); }, 'landUnit'));
      grid.append(selectInput(words('One marla equals (sq ft)', 'ایک مرلے کے مربع فٹ'), [['', words('Unknown — no marla conversion', 'نامعلوم — مرلہ تبدیل نہیں ہوگا')], ['225', '225'], ['250', '250'], ['272.25', '272.25']], p.marlaSqft || '', value => { p.marlaSqft = value ? Number(value) : null; touch(draft); }, 'marlaSqft'));
      parent.append(grid, el('p', words('Enter verified numbers only. Unknown values may stay empty. A per-acre rate belongs in Quoted rate, not Total asking price. Confirm the marla convention for this listing.', 'صرف تصدیق شدہ اعداد لکھیں؛ نامعلوم قدر خالی رہ سکتی ہے۔ فی ایکڑ ریٹ کو ریٹ کے خانے میں لکھیں، مکمل قیمت میں نہیں۔ اس پراپرٹی کے مرلے کا سائز تصدیق کریں۔'), 'note'));
      const legacy = el('details', '', 'property-more-fields'); legacy.append(el('summary', words('Additional demand & size text', 'قیمت اور رقبے کا اضافی متن'))); bilingual(legacy, draft, 'demand', words('Demand note', 'قیمت کی وضاحت')); bilingual(legacy, draft, 'size', words('Size note', 'رقبے کی وضاحت')); parent.append(legacy);
    }
    function photos(parent, draft) {
      const p = draft.property; p.photos ||= [];
      const label = el('label', words('Upload poster or photos', 'پوسٹر یا تصاویر اپ لوڈ کریں')), upload = el('input'); upload.type = 'file'; upload.accept = 'image/jpeg,image/png,image/webp'; upload.multiple = true; upload.dataset.propertyField = 'photos'; label.append(upload); parent.append(label);
      upload.addEventListener('change', () => ctx.task(async () => { upload.disabled = true; const files = [...upload.files]; try { for (const file of files) { if (p.photos.length >= 30) throw Error(words('Use up to 30 images per listing.', 'ہر پراپرٹی میں زیادہ سے زیادہ 30 تصاویر رکھیں۔')); p.photos.push(await ctx.uploadPropertyPhoto(file)); touch(draft); } if (selected() === draft) renderEditor(); } finally { upload.disabled = false; upload.value = ''; } }));
      parent.append(el('p', words('The Cover image appears in results. A small preview is generated for fast loading; the full poster opens on demand.', 'Cover تصویر نتائج میں آئے گی۔ تیز لوڈنگ کے لیے چھوٹی کاپی بنے گی؛ مکمل پوسٹر کھولنے پر دکھے گا۔'), 'note'));
      const grid = el('div', '', 'property-photo-grid');
      p.photos.forEach((photo, index) => {
        const card = el('div', '', 'property-photo-card'), image = el('img'); image.src = ctx.previewUrl(typeof photo === 'string' ? photo : photo.thumbnail || photo.src); image.alt = tr(p.alt) || tr(p.caption); image.loading = 'lazy'; image.decoding = 'async';
        const actions = el('div', '', 'actions'), cover = button(index === 0 ? words('✓ Cover', '✓ مرکزی تصویر') : words('Set cover', 'مرکزی تصویر بنائیں'), () => { p.photos.unshift(p.photos.splice(index, 1)[0]); touch(draft); renderEditor(); }); cover.setAttribute('aria-pressed', String(index === 0));
        actions.append(cover, button(words('Remove', 'ہٹائیں'), () => { p.photos.splice(index, 1); touch(draft); renderEditor(); }, 'danger'));
        const replaceWrap = el('label', words('Replace image', 'تصویر تبدیل کریں')), replacement = el('input'); replacement.type = 'file'; replacement.accept = upload.accept;
        replacement.addEventListener('change', () => ctx.task(async () => { const file = replacement.files[0]; if (!file) return; replacement.disabled = true; try { const next = await ctx.uploadPropertyPhoto(file); if (p.photos[index] !== photo) throw Error('Image order changed; choose the image again.'); p.photos[index] = next; touch(draft); if (selected() === draft) renderEditor(); } finally { replacement.disabled = false; replacement.value = ''; } }));
        replaceWrap.append(replacement); card.append(image, actions, replaceWrap); grid.append(card);
      }); parent.append(grid); bilingual(parent, draft, 'alt', words('Image description', 'تصویر کی وضاحت'));
      const extra = el('details', '', 'property-more-fields'); extra.append(el('summary', words('Use an existing image link', 'موجودہ تصویر کا لنک استعمال کریں'))); const link = el('input'); link.type = 'url'; link.placeholder = 'https://…'; link.setAttribute('aria-label', words('Existing image URL', 'موجودہ تصویر کا لنک')); extra.append(link, button(words('Add link', 'لنک شامل کریں'), () => { const url = link.value.trim(); if (!url || !root.JSA_MODEL.safeUrl(url, 'image')) { ctx.message(words('Enter a valid image link.', 'درست تصویر کا لنک لکھیں۔'), true); return; } p.photos.push(url); touch(draft); renderEditor(); })); parent.append(extra);
    }
    function review(parent, draft) {
      const p = draft.property, problems = issues(draft); parent.append(el('h3', problems.length ? words('Complete these details before Apply', 'شامل کرنے سے پہلے یہ تفصیل مکمل کریں') : words('Ready to apply', 'شامل کرنے کے لیے تیار')));
      if (problems.length) { const list = el('ul', '', 'property-readiness'); for (const issue of problems) { const row = el('li'); row.append(button(lang() === 'ur' ? issue.messageUr : issue.messageEn, () => focusField(issue.field))); list.append(row); } parent.append(list); }
      else parent.append(el('p', words('Title, location, category and poster are ready. Check the price and actual availability once more.', 'عنوان، علاقہ، قسم اور پوسٹر مکمل ہیں۔ قیمت اور موجودہ دستیابی ایک بار پھر دیکھ لیں۔'), 'note'));
      const summary = el('dl', '', 'property-review-details');
      const values = [[words('Reference', 'حوالہ نمبر'), p.id || words('Assigned after successful Apply', 'کامیابی سے شامل کرنے کے بعد ملے گا')], [words('Title', 'عنوان'), tr(p.caption)], [words('Location', 'علاقہ'), details()?.locationText(p, lang()) || tr(p.area)], [words('Area', 'رقبہ'), p.landArea ? `${p.landArea} ${p.landUnit}` : words('Not specified', 'مقرر نہیں')], [words('Quoted rate', 'بتایا گیا ریٹ'), p.ratePkr ? `${Number(p.ratePkr).toLocaleString()} PKR / ${p.priceBasis}` : '—'], [words('Total sale price', 'مکمل فروخت کی قیمت'), details()?.priceFor(p, 'total') != null ? `${details().priceFor(p, 'total').toLocaleString()} PKR` : p.pricePkr ? `${Number(p.pricePkr).toLocaleString()} PKR` : words('Not specified', 'مقرر نہیں')]];
      for (const [label, value] of values) summary.append(el('dt', label), el('dd', value || '—')); parent.append(summary);
      if (!p.pricePkr && !p.ratePkr) parent.append(el('p', words('Price is unknown: this property will not match a price-range filter until a verified price is entered.', 'قیمت نامعلوم ہے: تصدیق شدہ قیمت درج ہونے تک یہ پراپرٹی قیمت کی حد والے فلٹر میں نہیں آئے گی۔'), 'help'));
      if (!p.landArea) parent.append(el('p', words('Area is unknown: area-range search will not match this listing yet.', 'رقبہ نامعلوم ہے: یہ پراپرٹی ابھی رقبے کی حد والی تلاش میں شامل نہیں ہوگی۔'), 'note'));
      const first = p.photos?.[0] || p.src; if (first) { const image = el('img', '', 'property-full-preview'); image.src = ctx.previewUrl(typeof first === 'string' ? first : first.src); image.alt = tr(p.alt) || tr(p.caption); parent.append(image); }
      parent.append(button(words('Download this draft', 'یہ مسودہ ڈاؤن لوڈ کریں'), () => ctx.download('JSA-property-draft-' + (p.id || draft.key) + '.json', JSON.stringify({ version: 1, draft }, null, 2))));
      if (draft.sourceKey) parent.append(button(words('Remove listing from website', 'پراپرٹی ویب سائٹ سے ہٹائیں'), () => { if (ctx.isBusy?.()) return ctx.message(words('Wait for the current operation to finish.', 'موجودہ کام مکمل ہونے دیں۔'), true); if (!confirm(words('Remove this listing? Publish changes applies removal. Its images remain in Image library until reviewed.', 'یہ پراپرٹی ہٹا دیں؟ شائع کرنے پر ہٹے گی۔ تصاویر جائزے تک تصویری لائبریری میں رہیں گی۔'))) return; const current = propertyContent(); current.gallery = current.gallery.filter(item => key(item) !== draft.sourceKey); state.drafts = state.drafts.filter(item => item !== draft); state.selectedKey = ''; ctx.changed(); ctx.onDraftChange(); renderList(); renderEditor(); ctx.onViewClosed?.(); }, 'danger'));
    }
    function renderSettings(target) {
      const content = propertyContent(); content.propertySettings ||= {}; const settings = content.propertySettings; settings.serviceCities ||= []; settings.customLocations ||= [];
      const panel = el('details', '', 'property-settings card'); panel.append(el('summary', words('Property defaults & locations', 'پراپرٹی کی عمومی اور لوکیشن سیٹنگز')));
      const referenceHelp = el('details', '', 'property-more-fields'); referenceHelp.append(el('summary', words('How references and local drafts work', 'حوالہ نمبر اور مقامی مسودے کیسے کام کرتے ہیں؟')));
      referenceHelp.append(el('p', words('Choose your own unique reference for a new listing, or leave it blank for an automatic JEA number. Apply checks current listings, local drafts and recorded used references, then fixes the reference for this property; Publish sends it online. Recorded references stay reserved after deletion. The automatic counter is not a count of published properties, and earlier gaps stay intact. References deleted before this update cannot be reconstructed; avoid reusing those old shared codes.', 'نئی پراپرٹی کے لیے اپنا منفرد حوالہ لکھیں یا خودکار JEA نمبر کے لیے خالی چھوڑیں۔ شامل کرتے وقت موجودہ پراپرٹیز، مقامی مسودوں اور محفوظ استعمال شدہ حوالوں سے جانچ ہو کر حوالہ مستقل ہو جاتا ہے؛ شائع کرنے پر پراپرٹی آن لائن جاتی ہے۔ محفوظ حوالے حذف کے بعد بھی کسی دوسری پراپرٹی کو نہیں ملتے۔ خودکار نمبر شائع شدہ پراپرٹیز کی گنتی نہیں، اس لیے پہلے کا خلا برقرار رہتا ہے۔ اس اپ ڈیٹ سے پہلے حذف شدہ حوالے خود واپس نہیں مل سکتے؛ ایسے پرانے مشترک نمبر دوبارہ استعمال نہ کریں۔')));
      referenceHelp.append(el('p', words('Use Local drafts above to resume or individually discard unfinished work. These drafts stay on this browser; after reload choose Restore draft when offered. Backup & restore → Download local drafts saves a recovery copy.', 'نامکمل کام دوبارہ کھولنے یا الگ الگ ہٹانے کے لیے اوپر مقامی مسودے استعمال کریں۔ یہ اسی براؤزر میں رہتے ہیں؛ دوبارہ کھولنے پر بحال کرنے کا پیغام آئے تو بحال کریں۔ بیک اپ میں مقامی مسودے ڈاؤن لوڈ کر کے نقل محفوظ کریں۔'))); panel.append(referenceHelp);
      panel.append(selectInput(words('Default marla size for new drafts', 'نئے مسودوں کے لیے مرلے کا عمومی سائز'), [['', words('Ask for each listing', 'ہر پراپرٹی میں الگ مقرر کریں')], ['225', '225 sq ft'], ['250', '250 sq ft'], ['272.25', '272.25 sq ft']], settings.defaultMarlaSqft || '', value => { settings.defaultMarlaSqft = value ? Number(value) : null; ctx.changed(); }));
      panel.append(el('p', words('Changing a default never changes existing listings. Confirm each property’s measurement convention.', 'عمومی سائز بدلنے سے پرانی پراپرٹیز نہیں بدلیں گی۔ ہر پراپرٹی کی پیمائش تصدیق کریں۔'), 'note'));
      const serviceTitle = el('h3', words('Service cities', 'سروس کے شہر')), cityWrap = el('label', words('Find a city to add', 'شامل کرنے کے لیے شہر تلاش کریں')), cityInput = el('input'); cityInput.placeholder = words('Search Punjab cities…', 'پنجاب کے شہر تلاش کریں…'); cityWrap.append(cityInput); const chips = el('div', '', 'property-location-chips');
      function drawCities() { chips.replaceChildren(); for (const cityId of settings.serviceCities) { const place = root.JSA_LOCATIONS?.findCity?.(cityId, content); const chip = button((place ? tr(place.name) : cityId) + ' ×', () => { settings.serviceCities = settings.serviceCities.filter(id => id !== cityId); ctx.changed(); drawCities(); }, 'property-location-chip'); chip.setAttribute('aria-label', words('Remove service city ', 'سروس شہر ہٹائیں: ') + (place ? tr(place.name) : cityId)); chips.append(chip); } if (!settings.serviceCities.length) chips.append(el('p', words('No preferred cities selected. Visitors can still search Punjab cities.', 'کوئی ترجیحی شہر منتخب نہیں؛ زائرین پنجاب کے شہر تلاش کر سکتے ہیں۔'), 'note')); }
      if (root.JSA_LOCATIONS) settingsControls.push(root.JSA_LOCATIONS.attachCity(cityInput, { content: propertyContent, lang, allowCustom: false, onSelect: place => { if (place.id && !settings.serviceCities.includes(place.id)) { settings.serviceCities.push(place.id); ctx.changed(); drawCities(); } cityInput.value = ''; } }));
      panel.append(serviceTitle, cityWrap, chips); drawCities();
      const missing = el('details', '', 'property-more-fields'); missing.append(el('summary', words('Add a missing city or locality', 'ناموجود شہر یا علاقہ شامل کریں')));
      const type = selectInput(words('Place type', 'جگہ کی قسم'), [['city', words('City / town', 'شہر / قصبہ')], ['locality', words('Locality / mauza', 'علاقہ / موضع')]], 'city', value => { localityCityLabel.hidden = value !== 'locality'; districtLabel.hidden = value !== 'city'; });
      const grid = el('div', '', 'property-fields-grid'), nameEnLabel = el('label', 'Name · English'), nameUrLabel = el('label', 'نام · اردو'), nameEn = el('input'), nameUr = el('input'); nameUr.dir = 'rtl'; nameEnLabel.append(nameEn); nameUrLabel.append(nameUr); grid.append(nameEnLabel, nameUrLabel);
      const districtLabel = el('label', words('District', 'ضلع')), district = el('input'); districtLabel.append(district);
      const localityCityLabel = el('label', words('Locality belongs to city', 'علاقہ کس شہر میں ہے؟')), localityCity = el('input'); localityCityLabel.hidden = true; localityCityLabel.append(localityCity); let selectedCity = null;
      if (root.JSA_LOCATIONS) settingsControls.push(root.JSA_LOCATIONS.attachCity(localityCity, { content: propertyContent, lang, allowCustom: false, onSelect: place => { selectedCity = place; } }));
      localityCity.addEventListener('input', () => { selectedCity = null; });
      missing.append(type, grid, districtLabel, localityCityLabel, button(words('Add location', 'لوکیشن شامل کریں'), () => {
        const kind = type.querySelector('select').value; if (!nameEn.value.trim() && !nameUr.value.trim()) { ctx.message(words('Enter a place name.', 'جگہ کا نام لکھیں۔'), true); return; } if (kind === 'locality' && !selectedCity) { ctx.message(words('Select the locality’s city first.', 'پہلے علاقے کا شہر منتخب کریں۔'), true); return; }
        const place = { id: 'custom-' + crypto.randomUUID(), name: { en: nameEn.value.trim(), ur: nameUr.value.trim() }, province: 'Punjab', aliases: [] };
        if (kind === 'city') Object.assign(place, { city: place.name.en || place.name.ur, district: district.value.trim(), localities: [] }); else Object.assign(place, { kind: 'locality', cityId: selectedCity.id, city: selectedCity.city || selectedCity.name });
        settings.customLocations.push(place); if (kind === 'city') settings.serviceCities.push(place.id); ctx.changed(); nameEn.value = ''; nameUr.value = ''; district.value = ''; drawCities(); ctx.message(words('Location added to changes. Publish to make it available.', 'لوکیشن تبدیلیوں میں شامل ہے۔ دستیاب کرنے کے لیے شائع کریں۔'));
      })); panel.append(missing); target.append(panel);
    }
    function getView() { return { editorKey: selected()?.key || '', step: state.step, page: state.page, filters: clone(state.filters) }; }
    function setView(view = {}) { state.selectedKey = state.drafts.some(draft => draft.key === view.editorKey) ? view.editorKey : ''; if (['basic', 'location', 'pricing', 'photos', 'review'].includes(view.step)) state.step = view.step; if (Number.isInteger(view.page) && view.page > 0) state.page = view.page; if (view.filters) state.filters = { text: String(view.filters.text || ''), category: String(view.filters.category || ''), status: String(view.filters.status || '') }; }
    function refreshStatus() { renderList(); if (!selected()) renderEditor(); }
    return Object.freeze({ mount, add, snapshot, restore, reset, getView, setView, refreshStatus, countDrafts: () => state.drafts.filter(worthSaving).length, draftContent: () => state.drafts.map(item => item.property), disposeView: disposeCombos });
  }
  return Object.freeze({ create, numeric, pageSize });
});
