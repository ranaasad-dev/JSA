/* Admin sharing artwork is a local edit until the existing Publish action succeeds. */
(function (root) {
  'use strict';
  const mounts = new WeakMap();
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' ? value : '';

  function render(ctx) {
    const container = ctx.container;
    if (!container) throw Error('A sharing settings container is required.');
    mounts.get(container)?.();
    const content = ctx.getContent(), language = ctx.getLanguage() === 'ur' ? 'ur' : 'en';
    const words = (en, ur) => language === 'ur' ? ur : en;
    const local = value => typeof value === 'string' ? value : text(value?.[language]) || text(value?.en) || text(value?.ur);
    const siteUrl = new URL('../', root.location.href);
    const seo = value => record(value?.seo) ? value.seo : {};
    let disposed = false, uploading = false, checking = false, uploadEpoch = 0, checkEpoch = 0, controller = null;
    const panel = el('section', '', 'share-preview-admin'); panel.dataset.sharePreviewAdmin = '';
    const live = () => !disposed && panel.isConnected && ctx.getContent() === content;
    const current = () => seo(content);
    const saved = () => seo(ctx.getPublishedContent());
    function el(tag, value = '', className = '') {
      const node = root.document.createElement(tag); node.textContent = value;
      if (className) node.className = className;
      return node;
    }
    function icon(kind) {
      const node = root.document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      node.setAttribute('viewBox', '0 0 24 24'); node.setAttribute('width', '20'); node.setAttribute('height', '20');
      node.setAttribute('fill', 'none'); node.setAttribute('stroke', 'currentColor'); node.setAttribute('stroke-width', '1.7');
      node.setAttribute('stroke-linecap', 'round'); node.setAttribute('stroke-linejoin', 'round');
      node.setAttribute('aria-hidden', 'true'); node.setAttribute('focusable', 'false');
      const path = root.document.createElementNS(node.namespaceURI, 'path');
      path.setAttribute('d', kind === 'upload' ? 'M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5' : kind === 'check' ? 'M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 11.5-2L20 8M4 16l2.5 3A7 7 0 0 0 18 17' : 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2');
      node.append(path); return node;
    }
    function button(label, kind, handler, hook) {
      const node = el('button', '', 'share-preview-button'); node.type = 'button';
      node.append(icon(kind), el('span', label)); node.dataset[hook] = '';
      node.addEventListener('click', handler); return node;
    }
    function imageUrl(value) {
      if (typeof value !== 'string' || !value || value.length > 4096 || /[\\\u0000-\u0020\u007f]/.test(value)) return '';
      try {
        const localAsset = /^assets\/images\//.test(value);
        if (!/^https:\/\//i.test(value) && !localAsset) return '';
        if (localAsset && value.split('/').some(part => part === '..' || part === '.')) return '';
        const url = new URL(value, siteUrl);
        if ((url.protocol !== 'https:' && !(localAsset && url.protocol === 'http:' && url.origin === siteUrl.origin)) || url.username || url.password || url.hash) return '';
        return url.href;
      } catch (_) { return ''; }
    }
    function stateKey(value) {
      const valueSeo = seo(value);
      const pair = value => typeof value === 'string' ? [value, value] : [text(value?.en), text(value?.ur)];
      return JSON.stringify([text(valueSeo.shareImage), pair(valueSeo.title), pair(valueSeo.description), pair(value?.brand), text(value?.appearance?.defaultLanguage)]);
    }
    function publishedLink() {
      const snapshot = ctx.getPublishedContent();
      if (!record(snapshot) || !imageUrl(seo(snapshot).shareImage)) return '';
      // Stable 64-bit fingerprint of published metadata; never use a draft or clock.
      let hash = 0xcbf29ce484222325n;
      for (const character of stateKey(snapshot)) {
        hash = BigInt.asUintN(64, (hash ^ BigInt(character.codePointAt(0))) * 0x100000001b3n);
      }
      const url = new URL(siteUrl.href);
      url.searchParams.set('jsa_share_check', '1');
      url.searchParams.set('v', hash.toString(16).padStart(16, '0'));
      return url.href;
    }
    function note(value, error = false) {
      if (!live()) return;
      status.textContent = value; status.dataset.error = String(error);
    }
    function report(value, error = false) { note(value, error); ctx.message?.(value, error); }
    async function task(action) {
      try { return await (ctx.task ? ctx.task(action) : action()); }
      catch (error) { if (live()) report(error.message || words('Please try again.', 'دوبارہ کوشش کریں۔'), true); }
    }
    function ready() {
      if (ctx.isBusy?.() || uploading) { note(words('Wait for the current upload or save to finish.', 'موجودہ اپ لوڈ یا محفوظ کرنے کا کام مکمل ہونے دیں۔')); return false; }
      return live();
    }

    const intro = el('div', '', 'share-preview-intro');
    intro.append(el('h2', words('Link preview poster', 'لنک پیش منظر کا پوسٹر')),
      el('p', words('Upload your business poster, review it here, then use Publish changes above.', 'اپنے کاروبار کا پوسٹر اپ لوڈ کریں، یہاں دیکھیں، پھر اوپر شائع کریں کا بٹن استعمال کریں۔')));
    const badge = el('span', '', 'share-preview-state'); badge.dataset.sharePreviewState = '';
    intro.append(badge); panel.append(intro);
    const layout = el('div', '', 'share-preview-layout'), controls = el('div', '', 'share-preview-controls');
    const uploadInput = el('input', '', 'share-preview-file'); uploadInput.type = 'file'; uploadInput.accept = 'image/jpeg,image/png,image/webp';
    uploadInput.tabIndex = -1; uploadInput.setAttribute('aria-label', words('Choose a link preview poster', 'لنک پیش منظر کے لیے پوسٹر منتخب کریں')); uploadInput.dataset.sharePreviewFile = '';
    const uploadButton = button(words('Upload / change poster', 'پوسٹر اپ لوڈ یا تبدیل کریں'), 'upload', () => { if (ready()) uploadInput.click(); }, 'sharePreviewUpload');
    uploadButton.classList.add('primary');
    controls.append(uploadInput, uploadButton,
      el('p', words('JPG, PNG or WebP · up to 20 MB. Prepared as a 1200 × 630 image with the complete poster visible.', 'JPG، PNG یا WebP · زیادہ سے زیادہ 20 MB۔ مکمل پوسٹر دکھاتے ہوئے 1200 × 630 کی تصویر تیار ہوگی۔'), 'share-preview-hint'),
      el('p', words('Uploading changes this editor only. Publish changes saves the new preview online.', 'اپ لوڈ کرنے سے صرف اس ایڈیٹر میں تبدیلی آتی ہے۔ شائع کرنے پر نیا پیش منظر آن لائن محفوظ ہوگا۔'), 'share-preview-hint'));

    const card = el('figure', '', 'share-preview-card');
    const artwork = el('img', '', 'share-preview-artwork'); artwork.alt = words('Selected link preview poster', 'منتخب لنک پیش منظر کا پوسٹر'); artwork.decoding = 'async'; artwork.dataset.sharePreviewImage = '';
    const empty = el('div', words('Choose a poster for your website link.', 'ویب سائٹ کے لنک کے لیے پوسٹر منتخب کریں۔'), 'share-preview-empty');
    const cardBody = el('figcaption', '', 'share-preview-card-body');
    const domain = el('small', siteUrl.hostname, 'share-preview-domain'); domain.dir = 'ltr';
    const cardTitle = el('strong'); cardTitle.dataset.sharePreviewTitle = '';
    const cardDescription = el('p'); cardDescription.dataset.sharePreviewDescription = '';
    cardBody.append(domain, cardTitle, cardDescription); card.append(artwork, empty, cardBody);
    const illustration = el('div', '', 'share-preview-illustration'); illustration.append(el('p', words('Preview illustration', 'پیش منظر کا نمونہ'), 'share-preview-caption'), card,
      el('p', words('Each app chooses its own card layout. This illustration keeps your whole poster visible.', 'ہر ایپ اپنے انداز میں کارڈ دکھاتی ہے۔ اس نمونے میں آپ کا مکمل پوسٹر نظر آتا ہے۔'), 'share-preview-hint'));
    layout.append(controls, illustration); panel.append(layout);

    const fields = el('details', '', 'share-preview-text-settings'); fields.dataset.sharePreviewTextSettings = '';
    fields.append(el('summary', words('Edit link title and description', 'لنک کا عنوان اور تفصیل بدلیں')));
    const fieldGrid = el('div', '', 'share-preview-text-grid');
    for (const [key, en, ur, limit] of [['title', 'Title', 'عنوان', 200], ['description', 'Description', 'تفصیل', 500]]) {
      for (const code of ['en', 'ur']) {
        const label = el('label', (language === 'ur' ? ur : en) + ' · ' + (code === 'ur' ? 'اردو' : 'English'));
        const input = el(key === 'description' ? 'textarea' : 'input'); input.dir = code === 'ur' ? 'rtl' : 'ltr'; input.lang = code; input.maxLength = limit;
        if (key === 'description') input.rows = 3;
        const value = current()[key]; input.value = record(value) ? text(value[code]) : code === 'en' ? text(value) : '';
        input.dataset.sharePreviewField = key + '.' + code;
        input.addEventListener('input', () => {
          if (!live()) return;
          if (!record(content.seo)) content.seo = {};
          if (!record(content.seo[key])) content.seo[key] = { en: text(content.seo[key]), ur: '' };
          content.seo[key][code] = input.value;
          ctx.changed(); refreshCard();
        }); label.append(input); fieldGrid.append(label);
      }
    }
    fields.append(fieldGrid); panel.append(fields);

    const checkPanel = el('section', '', 'share-preview-check');
    checkPanel.append(el('h3', words('Check the published preview', 'شائع شدہ پیش منظر چیک کریں')),
      el('p', words('After publishing, check the metadata served by your Netlify website. This reads the published version, not this editor’s unsaved changes.', 'شائع کرنے کے بعد Netlify ویب سائٹ کا پیش منظر چیک کریں۔ یہ شائع شدہ مواد پڑھتا ہے، ایڈیٹر کی غیر شائع شدہ تبدیلیاں نہیں۔'), 'share-preview-hint'));
    const actions = el('div', '', 'share-preview-actions');
    const checkButton = button(words('Check published preview', 'شائع شدہ پیش منظر چیک کریں'), 'check', () => { if (ready() && !checking) void checkPublished(); }, 'sharePreviewCheck');
    const copyButton = button(words('Copy sharing link', 'شیئرنگ لنک کاپی کریں'), 'link', copyLink, 'sharePreviewCopy');
    const shareButton = button(words('Share on WhatsApp', 'واٹس ایپ پر شیئر کریں'), 'link', () => {
      const url = publishedLink();
      if (live() && url) root.open('https://wa.me/?text=' + encodeURIComponent(url), '_blank', 'noopener,noreferrer');
    }, 'sharePreviewWhatsapp');
    shareButton.classList.add('primary');
    const linkLabel = el('label', words('Current published sharing link', 'موجودہ شائع شدہ شیئرنگ لنک'), 'share-preview-link-label');
    const linkField = el('input'); linkField.type = 'text'; linkField.readOnly = true; linkField.dir = 'ltr'; linkField.dataset.sharePreviewLink = '';
    linkField.addEventListener('focus', () => linkField.select());
    linkLabel.append(linkField);
    const linkHint = el('p', '', 'share-preview-hint'); linkHint.dataset.sharePreviewLinkHint = '';
    actions.append(copyButton, shareButton, checkButton); checkPanel.append(linkLabel, linkHint, actions);
    const result = el('div', '', 'share-preview-result'); result.dataset.sharePreviewResult = ''; result.hidden = true; checkPanel.append(result);
    const status = el('p', '', 'share-preview-status'); status.dataset.sharePreviewStatus = ''; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true');
    checkPanel.append(status, el('p', words('WhatsApp and Facebook control when saved link cards refresh. A new upload uses a new image URL; an already-sent message may keep its previous card.', 'محفوظ لنک کارڈ کب تازہ ہوگا، یہ WhatsApp اور Facebook طے کرتے ہیں۔ نئی تصویر کا نیا لنک بنتا ہے؛ پہلے بھیجے گئے پیغام میں پچھلا کارڈ رہ سکتا ہے۔'), 'share-preview-hint'));
    const fallback = el('details', '', 'share-preview-static-help'); fallback.append(el('summary', words('Using GitHub Pages or a static preview?', 'GitHub Pages یا جامد پیش منظر استعمال کر رہے ہیں؟')),
      el('p', words('Automatic sharing updates need the one-time Netlify preview update to be deployed. GitHub Pages still uses the existing static SEO export and GitHub deployment flow.', 'خودکار شیئرنگ اپ ڈیٹ کے لیے Netlify کا یہ کوڈ اپ ڈیٹ ایک بار deploy ہونا ضروری ہے۔ GitHub Pages پر پہلے والا static SEO export اور GitHub deploy والا طریقہ استعمال ہوگا۔'), 'share-preview-hint'));
    checkPanel.append(fallback); panel.append(checkPanel); container.append(panel);

    function refreshCard() {
      if (!live()) return;
      const value = current(), url = imageUrl(value.shareImage);
      artwork.hidden = !url; empty.hidden = !!url;
      if (url) { if (artwork.src !== url) artwork.src = url; } else artwork.removeAttribute('src');
      cardTitle.textContent = local(value.title) || local(content.brand) || words('Website title', 'ویب سائٹ کا عنوان');
      cardDescription.textContent = local(value.description);
      const unpublished = stateKey(content) !== stateKey(ctx.getPublishedContent());
      badge.textContent = unpublished ? words('Unpublished changes', 'غیر شائع شدہ تبدیلیاں') : words('Matches saved settings', 'محفوظ ترتیبات کے مطابق'); badge.dataset.pending = String(unpublished);
      linkField.value = publishedLink();
      copyButton.disabled = shareButton.disabled = !linkField.value;
      linkHint.textContent = !linkField.value ? words('Publish a poster first to create a sharing link.', 'شیئرنگ لنک بنانے کے لیے پہلے پوسٹر شائع کریں۔') : unpublished ? words('This link still uses the last published settings. Publish changes to generate the updated link.', 'یہ لنک آخری شائع شدہ ترتیبات کا ہے۔ نیا لنک بنانے کے لیے تبدیلیاں شائع کریں۔') : words('A new published poster or sharing text generates a fresh link automatically. Share this link instead of the old website address.', 'نیا پوسٹر یا شیئرنگ متن شائع ہونے پر نیا لنک خود بنے گا۔ پرانے ویب سائٹ پتے کی بجائے یہی لنک شیئر کریں۔');
    }
    artwork.addEventListener('error', () => {
      if (!live()) return; artwork.hidden = true; empty.hidden = false;
      empty.textContent = words('This poster could not load. Choose a new image or check its saved URL.', 'یہ پوسٹر لوڈ نہیں ہو سکا۔ نئی تصویر منتخب کریں یا محفوظ لنک چیک کریں۔');
    });
    uploadInput.addEventListener('change', () => {
      const file = uploadInput.files?.[0]; uploadInput.value = '';
      if (!file || !ready()) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !Number.isFinite(file.size) || file.size < 1 || file.size > 20 * 1024 * 1024) {
        report(words('Choose a JPG, PNG or WebP image up to 20 MB.', '20 MB تک کی JPG، PNG یا WebP تصویر منتخب کریں۔'), true); return;
      }
      void task(async () => {
        const token = ++uploadEpoch, originalSeo = content.seo, originalImage = current().shareImage;
        uploading = true; uploadButton.disabled = true; checkButton.disabled = true;
        note(words('Preparing and uploading the complete poster…', 'مکمل پوسٹر تیار اور اپ لوڈ ہو رہا ہے…'));
        try {
          const uploaded = await ctx.uploadShareImage(file);
          const url = imageUrl(uploaded?.src);
          if (!url || !/^https:\/\//i.test(uploaded.src) || uploaded.type !== 'image/jpeg' || uploaded.width !== 1200 || uploaded.height !== 630) throw Error(words('The prepared poster was not valid. Your current poster is kept.', 'تیار شدہ پوسٹر درست نہیں۔ موجودہ پوسٹر برقرار ہے۔'));
          if (!live() || token !== uploadEpoch || content.seo !== originalSeo || current().shareImage !== originalImage) {
            ctx.queueRemovedImage?.(url); return;
          }
          if (!record(content.seo)) content.seo = {};
          Object.assign(content.seo, { shareImage: url, shareImageWidth: uploaded.width, shareImageHeight: uploaded.height, shareImageType: uploaded.type });
          if (originalImage && originalImage !== url) ctx.queueRemovedImage?.(originalImage);
          ctx.changed(); refreshCard(); invalidateCheck();
          report(words('Poster ready in this editor. Use Publish changes above to update sharing.', 'پوسٹر اس ایڈیٹر میں تیار ہے۔ شیئرنگ اپ ڈیٹ کرنے کے لیے اوپر شائع کریں استعمال کریں۔'));
        } catch (error) { if (live() && token === uploadEpoch) report(error.message || words('Upload failed. Your current poster is kept.', 'اپ لوڈ ناکام ہوا۔ موجودہ پوسٹر برقرار ہے۔'), true); }
        finally { if (token === uploadEpoch) { uploading = false; if (live()) { uploadButton.disabled = false; checkButton.disabled = checking; } } }
      });
    });

    function invalidateCheck() {
      checkEpoch++; controller?.abort(); controller = null; checking = false; checkButton.disabled = uploading;
      result.hidden = true; result.replaceChildren(); status.textContent = ''; delete status.dataset.error;
    }
    async function copyLink() {
      const url = publishedLink();
      if (!live() || !url) return;
      try {
        if (!root.navigator?.clipboard?.writeText) throw Error('Clipboard unavailable');
        await root.navigator.clipboard.writeText(url);
        if (live()) note(words('Sharing link copied.', 'شیئرنگ لنک کاپی ہو گیا۔'));
      } catch (_) {
        if (!live()) return;
        result.replaceChildren(); result.hidden = false;
        const input = el('input'); input.type = 'text'; input.value = url; input.readOnly = true; input.dir = 'ltr'; input.setAttribute('aria-label', words('Website link to copy', 'کاپی کرنے کے لیے ویب سائٹ کا لنک')); result.append(input); input.focus(); input.select();
        note(words('Copy the selected link using Copy or Ctrl+C.', 'منتخب لنک کو Copy یا Ctrl+C سے کاپی کریں۔'));
      }
    }
    async function checkPublished() {
      const token = ++checkEpoch, expected = ctx.getPublishedContent(), expectedKey = stateKey(expected), expectedImage = imageUrl(seo(expected).shareImage);
      checking = true; checkButton.disabled = true; result.hidden = true; result.replaceChildren();
      controller = new root.AbortController(); const requestController = controller;
      const timer = root.setTimeout(() => requestController.abort(), 8000);
      note(words('Checking the published preview…', 'شائع شدہ پیش منظر چیک ہو رہا ہے…'));
      try {
        const response = await root.fetch(new URL(publishedLink() || '../?jsa_share_check=1', root.location.href), { cache: 'no-store', credentials: 'omit', headers: { Accept: 'text/html' }, signal: requestController.signal });
        if (!live() || token !== checkEpoch) return;
        if (!response.ok) throw Error(words('The website preview could not be checked. Try again.', 'ویب سائٹ کا پیش منظر چیک نہیں ہو سکا۔ دوبارہ کوشش کریں۔'));
        const state = response.headers.get('X-JSA-Share-Preview');
        if (state !== 'published') {
          note(state === 'fallback' ? words('The website is using its fallback preview. The latest published poster was not verified; try again.', 'ویب سائٹ متبادل پیش منظر استعمال کر رہی ہے۔ تازہ شائع شدہ پوسٹر کی تصدیق نہیں ہو سکی؛ دوبارہ کوشش کریں۔') : words('Automatic preview updates are not active on this address yet. Deploy this update on Netlify once. GitHub Pages needs the static SEO export.', 'اس پتے پر خودکار پیش منظر اپ ڈیٹ ابھی فعال نہیں۔ یہ اپ ڈیٹ ایک بار Netlify پر deploy کریں۔ GitHub Pages کے لیے static SEO export ضروری ہے۔'), true);
          return;
        }
        const size = Number(response.headers.get('content-length'));
        if (size > 1024 * 1024) throw Error(words('The preview response was too large to verify.', 'پیش منظر کا جواب تصدیق کے لیے بہت بڑا ہے۔'));
        const html = await response.text();
        if (!live() || token !== checkEpoch) return;
        if (html.length > 1024 * 1024) throw Error(words('The preview response was too large to verify.', 'پیش منظر کا جواب تصدیق کے لیے بہت بڑا ہے۔'));
        if (stateKey(ctx.getPublishedContent()) !== expectedKey) { note(words('The saved settings changed during this check. Check again.', 'جانچ کے دوران محفوظ ترتیبات بدل گئیں۔ دوبارہ چیک کریں۔'), true); return; }
        const document = new root.DOMParser().parseFromString(html, 'text/html');
        const metadata = name => document.head.querySelector('meta[property="' + name + '"]')?.getAttribute('content') || '';
        const returnedImage = metadata('og:image'), publishedImage = imageUrl(returnedImage);
        if (!publishedImage || !metadata('og:title').trim()) throw Error(words('The website returned incomplete sharing metadata. The preview was not verified.', 'ویب سائٹ سے شیئرنگ کی نامکمل تفصیل ملی۔ پیش منظر کی تصدیق نہیں ہوئی۔'));
        result.hidden = false; result.append(el('strong', words('Published preview returned by the website', 'ویب سائٹ سے موصول شائع شدہ پیش منظر')));
        if (publishedImage) { const image = el('img', '', 'share-preview-published-image'); image.src = publishedImage; image.alt = words('Verified published preview image', 'چیک کی گئی شائع شدہ تصویر'); image.decoding = 'async'; result.append(image); }
        result.append(el('p', metadata('og:title'), 'share-preview-published-title'), el('p', metadata('og:description'), 'share-preview-hint'));
        if (publishedImage !== expectedImage) {
          note(words('The server returned a different published poster from this admin session. Reload the saved content and check again before changing it.', 'سرور سے اس ایڈمن سیشن سے مختلف شائع شدہ پوسٹر ملا ہے۔ محفوظ مواد دوبارہ لوڈ کر کے تبدیلی سے پہلے پھر چیک کریں۔'), true);
        } else {
          note(words('Netlify sharing updates are active. The server is serving the saved poster for a fresh preview request. Social apps control when their older cards refresh.', 'Netlify کی شیئرنگ اپ ڈیٹ فعال ہے۔ نئی پیش منظر درخواست پر سرور محفوظ پوسٹر دے رہا ہے۔ پرانے کارڈ کب تازہ ہوں گے، یہ سوشل ایپس طے کرتی ہیں۔'));
        }
      } catch (error) {
        if (live() && token === checkEpoch) note(error.name === 'AbortError' ? words('The preview check timed out. Your saved poster was not changed. Try again.', 'پیش منظر کی جانچ میں وقت لگ گیا۔ محفوظ پوسٹر نہیں بدلا۔ دوبارہ کوشش کریں۔') : error.message || words('Could not verify the preview. Try again.', 'پیش منظر کی تصدیق نہیں ہو سکی۔ دوبارہ کوشش کریں۔'), true);
      } finally { root.clearTimeout(timer); if (token === checkEpoch) { checking = false; controller = null; if (live()) checkButton.disabled = uploading; } }
    }

    function cleanup() {
      if (disposed) return; disposed = true; uploadEpoch++; checkEpoch++; controller?.abort(); controller = null;
      if (mounts.get(container) === cleanup) mounts.delete(container);
    }
    cleanup.refresh = () => { if (live()) { invalidateCheck(); refreshCard(); } };
    mounts.set(container, cleanup); refreshCard();
    return cleanup;
  }
  root.JSA_SHARE_PREVIEW_ADMIN = Object.freeze({ render });
})(window);
