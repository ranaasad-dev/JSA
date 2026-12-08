/* Published advertising and profile galleries. They share media, never property filters. */
(async () => {
  'use strict';
  const C = await window.JSA_CONTENT_READY;
  const page = document.body.dataset.page;
  if (!C || !['advertisements', 'owner'].includes(page) || !window.JSA_FEATURES) return;
  const isAds = page === 'advertisements';
  const area = document.querySelector(isAds ? '#advertisement-gallery-section' : '#profile-gallery-section');
  if (!area) return;
  const f = window.JSA_FEATURES;
  const navigation=window.JSA_PUBLIC_NAVIGATION,contextName='collection:'+page;
  const enabled = key => f.enabled(C, key);
  const lang = () => document.documentElement.lang === 'ur' ? 'ur' : 'en';
  const tr = value => typeof value === 'string' ? value : value?.[lang()] || value?.en || value?.ur || '';
  const t = (en, ur) => lang() === 'ur' ? ur : en;
  const node = (tag, value, className) => { const el = document.createElement(tag); el.textContent = value || ''; if (className) el.className = className; return el; };
  const key = item => String(item?.uid || item?.id || '');
  const plain = item => [item?.en, item?.ur].filter(Boolean).join(' ');
  const norm = value => window.JSA_PROPERTY_DETAILS?.normalizeText(String(value || '')) || String(value || '').toLowerCase();
  const cleanPhoto = photo => typeof photo === 'string' ? { src: photo } : photo;
  const photos = item => (Array.isArray(item?.photos) ? item.photos : []).map(cleanPhoto).filter(p => p && typeof p.src === 'string' && p.src);
  const published = item => item && item.visible !== false && !item.draft && !item.isDraft && item.publicationStatus !== 'draft' && !['hidden','draft'].includes(item.visibility) && item.status !== 'draft';
  const propertyVisible = p => published(p) && enabled('pageProperties') && ['available', 'sold'].includes(p.status) && enabled(p.status === 'sold' ? 'soldProperties' : 'availableProperties');
  const linkedProperty = ad => ad.propertyRef ? C.gallery?.find(p => (key(p) === ad.propertyRef || p.id === ad.propertyRef) && propertyVisible(p)) : null;
  const albumFeature = id => ({ family: 'familyAlbum', achievements: 'achievementsAlbum', highlights: 'otherHighlights' }[id]);
  const albums = () => (C.profileGallery?.albums || []).filter(album => album.visible !== false && (!albumFeature(album.id) || enabled(albumFeature(album.id))));
  const allowed = () => isAds ? enabled('pageAdvertisements') : enabled('profileGallery');
  const canView = () => allowed() && enabled(isAds ? 'advertisementViewer' : 'profileGalleryViewer');
  const entries = () => !allowed() ? [] : isAds ? (C.advertisements || []).filter(published) : (C.profileGallery?.posts || []).filter(post => published(post) && albums().some(album => album.id === post.albumId));
  const param = isAds ? 'ad' : 'post';
  const grid = area.querySelector('.poster-collection-grid');
  const tools = area.querySelector('.poster-collection-tools');
  const form = area.querySelector('.poster-collection-search');
  const query = form?.querySelector('input[name="q"]');
  const albumSelect = area.querySelector('select[name="album"]');
  const status = area.querySelector('.poster-collection-status');
  const empty = area.querySelector('.poster-collection-empty');
  const more = area.querySelector('.poster-collection-more');
  const notice = area.querySelector('.poster-collection-notice');
  const viewer = document.querySelector('#poster-collection-viewer');
  let visible = 8, active = null, photoIndex = 0, opener = null, zoomed = false, lastQuery = '', lastAlbum = 'all', restoreY = null;

  function href(item) {
    const url = new URL(isAds ? 'advertisements.html' : 'owner.html', document.baseURI);
    url.searchParams.set(param, key(item)); url.searchParams.set('lang', lang()); return url.href;
  }
  function propertyHref(p) {
    const url = new URL('gallery.html', document.baseURI); url.searchParams.set('property', key(p)); url.searchParams.set('lang', lang()); return url.href;
  }
  function enquiry(ad, property) {
    const label = t('Advertisement', 'اشتہار');
    const parts = [t('Assalam-o-Alaikum, please share details about:', 'السلام علیکم، اس کے بارے میں معلومات چاہیے:'), label + ': ' + tr(ad.title), ad.id ? t('Reference: ', 'حوالہ نمبر: ') + ad.id : ''];
    if (property) {
      const d = window.JSA_PROPERTY_DETAILS;
      parts.push(t('Property: ', 'پراپرٹی: ') + (tr(property.caption) || property.id), t('Property reference: ', 'پراپرٹی کا حوالہ: ') + property.id, d?.locationText(property, lang()) || tr(property.area));
      if (property.landArea && property.landUnit) parts.push(property.landArea + ' ' + property.landUnit);
      const amount = property.ratePkr && property.priceBasis !== 'total' ? property.ratePkr : d?.priceFor(property, 'total');
      if (amount) parts.push(t('Price: ', 'قیمت: ') + Number(amount).toLocaleString('en-PK') + ' PKR' + (property.ratePkr && property.priceBasis !== 'total' ? ' / ' + property.priceBasis : ''));
      parts.push(propertyHref(property));
    } else parts.push(href(ad));
    try { const url = new URL(C.whatsapp); if (url.protocol !== 'https:') return ''; url.searchParams.set('text', parts.filter(Boolean).join('\n')); return url.href; } catch (_) { return ''; }
  }
  function writeUrl({ selected, push = false, modal = false } = {}) {
    const url = new URL(location.href);
    if (selected !== undefined) { if (selected) url.searchParams.set(param, selected); else url.searchParams.delete(param); }
    if (isAds) { if (lastQuery) url.searchParams.set('q', lastQuery); else url.searchParams.delete('q'); }
    else { if (lastAlbum && lastAlbum !== 'all') url.searchParams.set('album', lastAlbum); else url.searchParams.delete('album'); }
    if (url.searchParams.has(param) || url.searchParams.has('lang')) url.searchParams.set('lang', lang());
    if(push&&modal){try{const state={...history.state,collectionVisible:visible,collectionY:window.scrollY};if(navigation)navigation.writeState(state,location.href,{mode:'replace'});else history.replaceState(state,'',location.href)}catch(_){}}
    const state = { ...(history.state || {}), jsaCollectionEntry: modal, jsaCollectionPage: page, collectionVisible: visible, collectionY: window.scrollY };
    try { const mode=push&&url.href!==location.href?'push':'replace';if(navigation)navigation.writeState(state,url.href,{mode,context:modal?contextName:null});else history[mode==='push'?'pushState':'replaceState'](state,'',url.href); } catch (_) {}
  }
  function hydrate() {
    const params = new URL(location.href).searchParams;
    lastQuery = isAds ? (params.get('q') || '').slice(0, 200) : '';
    lastAlbum = !isAds ? params.get('album') || 'all' : 'all';
    if (query) query.value = lastQuery;
    const candidate = params.get('lang');
    if (enabled('languageSwitch') && ['en', 'ur'].includes(candidate)) {
      document.documentElement.lang = candidate; document.documentElement.dir = candidate === 'ur' ? 'rtl' : 'ltr';
    }
  }
  function showNotice(show) { notice.hidden = !show; notice.textContent = show ? t('This poster is currently unavailable. You can browse the other posters below.', 'یہ پوسٹر فی الحال دستیاب نہیں۔ نیچے دوسرے پوسٹر دیکھ سکتے ہیں۔') : ''; }
  function addImage(container, photo, alt, large = false) {
    if (!photo) { container.append(node('span', t('Poster unavailable', 'پوسٹر دستیاب نہیں'), 'property-image-placeholder')); return; }
    const image = document.createElement('img'); image.src = large ? photo.src : photo.thumbnail || photo.src; image.alt = tr(photo.alt) || alt; image.decoding = 'async';
    if (!large) image.loading = 'lazy';
    if (Number(photo.width) > 0 && Number(photo.height) > 0) { image.width = photo.width; image.height = photo.height; }
    image.onerror = () => { if (!large && photo.thumbnail && image.getAttribute('src') !== photo.src) { image.src = photo.src; return; } image.remove(); container.append(node('span', t('Poster unavailable', 'پوسٹر دستیاب نہیں'), 'property-image-placeholder')); };
    container.append(image);
  }
  function addActions(container, item, detailsButton) {
    if (detailsButton && canView()) {
      const button = node('button', t('View poster', 'پوسٹر دیکھیں'), 'poster-secondary-action'); button.type = 'button'; button.onclick = () => open(item, { push: true, from: button }); container.append(button);
    }
    if (!isAds) return;
    const property = linkedProperty(item);
    if (item.propertyRef && !property && item.cta!=='none') container.append(node('span', t('Linked property is currently unavailable.', 'متعلقہ پراپرٹی فی الحال دستیاب نہیں۔'), 'poster-linked-unavailable'));
    if (property && ['property','whatsapp'].includes(item.cta)) {
      const link = node('a', t('View property', 'پراپرٹی دیکھیں'), 'poster-secondary-action'); link.href = propertyHref(property); container.append(link);
    }
    if (item.cta === 'whatsapp' && enabled('advertisementContact') && (!item.propertyRef || property && enabled('propertyEnquiry'))) {
      const url = enquiry(item, property); if (!url) return;
      const link = node('a', t('Ask on WhatsApp', 'واٹس ایپ پر معلومات لیں'), 'property-enquiry'); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.dataset.feature = 'advertisementContact'; link.dataset.advertisementRef = key(item);
      if (property) { link.dataset.propertyRef = property.id; link.dataset.propertyKey = key(property); }
      container.append(link);
    }
  }
  function filterEntries() {
    let all = entries();
    if (isAds && enabled('advertisementSearch') && lastQuery) {
      const words = norm(lastQuery).split(' ').filter(Boolean);
      all = all.filter(item => { const p = linkedProperty(item); const text = norm([item.id, tr(item.title), plain(item.title), tr(item.description), plain(item.description), ...(item.tags || []), p?.id, p ? window.JSA_PROPERTY_DETAILS?.locationText(p, lang()) : ''].join(' ')); return words.every(word => text.includes(word)); });
    }
    if (!isAds && lastAlbum !== 'all') all = all.filter(item => item.albumId === lastAlbum);
    return all;
  }
  function render() {
    area.hidden = !allowed();
    if (!allowed()) { grid.replaceChildren(); if (viewer.open) viewer.close(); active = null; return; }
    area.querySelector('.poster-collection-heading').textContent = isAds ? t('Advertisements', 'اشتہارات') : t('Family & achievements', 'خاندان اور کامیابیاں');
    area.querySelector('.poster-collection-intro').textContent = isAds ? t('Business announcements, services and property posters.', 'کاروباری اعلانات، خدمات اور پراپرٹی کے پوسٹر۔') : t('Photographs, achievements and highlights shared by '+tr(C.owner)+'.', tr(C.owner)+' کی جانب سے شیئر کردہ تصاویر، کامیابیاں اور یادگار لمحات۔');
    if (form) {
      form.hidden = !enabled('advertisementSearch'); query.placeholder = t('Search advertisements or reference…', 'اشتہار یا حوالہ نمبر تلاش کریں…'); query.setAttribute('aria-label', t('Search advertisements', 'اشتہارات تلاش کریں'));
      form.querySelector('button[type="submit"]').textContent = t('Search', 'تلاش'); form.querySelector('button[type="reset"]').textContent = t('Clear', 'صاف کریں');
    }
    if (albumSelect) {
      albumSelect.replaceChildren(); const any = node('option', t('All albums', 'تمام البم')); any.value = 'all'; albumSelect.append(any);
      for (const album of albums()) { const option = node('option', tr(album.name)); option.value = album.id; albumSelect.append(option); }
      if (!albums().some(album => album.id === lastAlbum)) lastAlbum = 'all'; albumSelect.value = lastAlbum;
      area.querySelector('.poster-album-label').textContent = t('Album', 'البم');
    }
    const list = filterEntries(); grid.replaceChildren();
    for (const item of list.slice(0, visible)) {
      const card = document.createElement('article'); card.className = 'poster-collection-card';
      const media = document.createElement(canView() ? 'button' : 'div'); media.className = 'poster-collection-open';
      if (canView()) { media.type = 'button'; media.setAttribute('aria-label', t('Open poster: ', 'پوسٹر کھولیں: ') + tr(item.title)); media.onclick = () => open(item, { push: true, from: media }); }
      addImage(media, photos(item)[0], tr(item.title)); card.append(media);
      const caption = document.createElement('div'); caption.className = 'poster-collection-caption';
      if (!isAds) caption.append(node('span', tr(albums().find(album => album.id === item.albumId)?.name), 'poster-album-badge'));
      caption.append(node('h3', tr(item.title) || item.id));
      const description = tr(isAds ? item.description : item.caption); if (description) caption.append(node('p', description, 'poster-caption-summary'));
      if (isAds && item.id) caption.append(node('p', t('Reference: ', 'حوالہ نمبر: ') + item.id, 'property-reference'));
      const actions = document.createElement('div'); actions.className = 'poster-collection-actions'; addActions(actions, item, true); caption.append(actions); card.append(caption); grid.append(card);
    }
    status.textContent = t(Math.min(visible, list.length) + ' of ' + list.length + ' posters', list.length + ' میں سے ' + Math.min(visible, list.length) + ' پوسٹر');
    empty.hidden = list.length > 0; empty.textContent = isAds && lastQuery ? t('No matching advertisements. Try another word or clear the search.', 'اس تلاش کے مطابق کوئی اشتہار نہیں ملا۔ دوسرا لفظ لکھیں یا تلاش صاف کریں۔') : t('No posters have been published here yet.', 'یہاں ابھی کوئی پوسٹر شائع نہیں ہوا۔');
    more.hidden = list.length <= visible; more.textContent = t('Show more posters', 'مزید پوسٹر دکھائیں');
    tools.hidden = isAds ? !enabled('advertisementSearch') : albums().length < 2;
    syncSelected();
    window.JSA_PUBLIC_CONTROLS?.apply(C);
  }
  function renderViewer() {
    if (!active) return;
    const all = photos(active); photoIndex = Math.min(photoIndex, Math.max(0, all.length - 1));
    viewer.querySelector('.collection-view-title').textContent = tr(active.title) || active.id;
    viewer.querySelector('.collection-view-close').setAttribute('aria-label', t('Close poster', 'پوسٹر بند کریں'));
    viewer.querySelector('.collection-view-count').textContent = all.length ? photoIndex + 1 + ' / ' + all.length : '';
    const prev = viewer.querySelector('.collection-view-prev'), next = viewer.querySelector('.collection-view-next');
    prev.textContent = t('Previous', 'پچھلا'); next.textContent = t('Next', 'اگلا'); prev.disabled = photoIndex === 0; next.disabled = photoIndex >= all.length - 1;
    viewer.querySelector('.collection-view-navigation').hidden = all.length < 2;
    const stage = viewer.querySelector('.collection-view-stage'); stage.replaceChildren(); addImage(stage, all[photoIndex], tr(active.title), true); stage.classList.toggle('is-zoomed', zoomed);
    const zoom = viewer.querySelector('.collection-view-zoom'); zoom.textContent = zoomed ? t('Fit poster', 'پورا پوسٹر') : t('Zoom poster', 'پوسٹر بڑا کریں'); zoom.setAttribute('aria-pressed', String(zoomed)); zoom.disabled = !all.length;
    const description = viewer.querySelector('.collection-view-caption'); description.textContent = tr(isAds ? active.description : active.caption); description.hidden = !description.textContent;
    const actions = viewer.querySelector('.collection-view-actions'); actions.replaceChildren(); addActions(actions, active, false);
    viewer.querySelector('.collection-view-copy').textContent = t('Copy link', 'لنک کاپی کریں');
  }
  function open(item, { push = false, from = null } = {}) {
    if (!canView() || !entries().some(entry => key(entry) === key(item))) return;
    if (from) { opener = from; restoreY = window.scrollY; }
    active = item; photoIndex = 0; zoomed = false; renderViewer(); showNotice(false);
    viewer.querySelector('.collection-view-message').textContent = '';
    if (!viewer.open) { viewer.showModal(); viewer.querySelector('.collection-view-close').focus({ preventScroll: true }); }
    if (push) writeUrl({ selected: key(item), push: true, modal: true });
  }
  function close({ back = true } = {}) {
    active = null; if (viewer.open) viewer.close();
    if (back && history.state?.jsaCollectionEntry && history.state?.jsaCollectionPage === page) { if(navigation){if(navigation.leaveContext(contextName))return;}else{history.back();return;} }
    writeUrl({ selected: '', modal: false }); showNotice(false);
  }
  function syncSelected() {
    const requested = new URL(location.href).searchParams.get(param);
    if (!requested) { active = null; if (viewer.open) viewer.close(); showNotice(false); return; }
    if(navigation&&allowed()){const plain=new URL(location.href);plain.searchParams.delete(param);navigation.ensureViewer(contextName,plain.href,{jsaCollectionEntry:true,jsaCollectionPage:page,collectionVisible:visible});}
    const item = entries().find(entry => key(entry) === requested || entry.id === requested);
    if (!item || !canView()) { active = null; if (viewer.open) viewer.close(); showNotice(true); return; }
    if (viewer.open && key(active) === key(item)) { active = item; renderViewer(); } else open(item);
  }
  async function copyLink() {
    if (!active) return;
    const url = href(active), result = viewer.querySelector('.collection-view-message');
    try { await navigator.clipboard.writeText(url); result.textContent = t('Link copied.', 'لنک کاپی ہو گیا۔'); }
    catch (_) { result.replaceChildren(node('span', t('Copy this link: ', 'یہ لنک کاپی کریں: '))); const input = document.createElement('input'); input.readOnly = true; input.type = 'url'; input.value = url; input.dir = 'ltr'; input.className = 'collection-link-fallback'; result.append(input); input.focus(); input.select(); }
  }
  if (form) {
    form.addEventListener('submit', event => { event.preventDefault(); lastQuery = query.value.trim().slice(0, 200); visible = 8; writeUrl({ selected: '', push: true }); render(); status.focus({ preventScroll: true }); });
    form.addEventListener('reset', event => { event.preventDefault(); query.value = ''; lastQuery = ''; visible = 8; writeUrl({ selected: '', push: true }); render(); query.focus(); });
  }
  if (albumSelect) albumSelect.addEventListener('change', () => { lastAlbum = albumSelect.value; visible = 8; writeUrl({ selected: '', push: true }); render(); });
  more.onclick = () => { visible += 8; writeUrl(); render(); };
  viewer.querySelector('.collection-view-close').onclick = () => close();
  viewer.querySelector('.collection-view-prev').onclick = () => { if (photoIndex > 0) { photoIndex--; zoomed = false; renderViewer(); } };
  viewer.querySelector('.collection-view-next').onclick = () => { if (active && photoIndex < photos(active).length - 1) { photoIndex++; zoomed = false; renderViewer(); } };
  viewer.querySelector('.collection-view-zoom').onclick = () => { zoomed = !zoomed; renderViewer(); };
  viewer.querySelector('.collection-view-copy').onclick = copyLink;
  viewer.addEventListener('cancel', event => { event.preventDefault(); close(); });
  viewer.addEventListener('close', () => { if (opener?.isConnected && allowed()) opener.focus({ preventScroll: true }); if (restoreY !== null) window.scrollTo({ top: restoreY, behavior: 'instant' }); });
  viewer.addEventListener('click', event => { if (event.target !== viewer) return; const box = viewer.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close(); });
  navigation?.registerContext(contextName,{urlManaged:true,dialog:viewer,isOpen:()=>viewer.open||new URL(location.href).searchParams.has(param),open:()=>syncSelected(),close:()=>close()});
  navigation?.dialogButton(viewer);
  window.addEventListener('popstate', event => { if(navigation?.isContextTraversal(event))return;hydrate(); visible = Math.max(8, Number(history.state?.collectionVisible) || 8); render(); });
  document.addEventListener('jsa:public-rendered', render);
  hydrate(); render();
})().catch(() => { const box = document.querySelector('.poster-collection-status'); if (box) box.textContent = document.documentElement.lang === 'ur' ? 'پوسٹر لوڈ نہیں ہو سکے۔ صفحہ دوبارہ کھولیں۔' : 'Posters could not be loaded. Please reload this page.'; });
