/* Current global sharing metadata for Netlify. No writes, accounts or private data.
   Human browsing stays static; preview crawlers and the admin's explicit check
   read only the published SEO projection. GitHub Pages keeps the static tags. */
import '../../assets/js/supabase-config.js';

const backend = globalThis.JSA_CONFIG;
const TIMEOUT_MS = 5000, MAX_SETTINGS_BYTES = 64 * 1024, MAX_HTML_BYTES = 2 * 1024 * 1024;
const pages = [
  { file: 'index.html', flag: 'pageHome', en: '', ur: '' },
  { file: 'gallery.html', flag: 'pageProperties', en: 'Properties', ur: 'پراپرٹیز' },
  { file: 'advertisements.html', flag: 'pageAdvertisements', en: 'Advertisements', ur: 'اشتہارات' },
  { file: 'owner.html', flag: 'pageOwner', en: 'Owner profile', ur: 'مالک کا تعارف' },
  { file: 'contact.html', flag: 'pageContact', en: 'Contact', ur: 'رابطہ' },
  { file: 'office.html', flag: 'pageOffice', en: 'Office', ur: 'دفتر' }
];
const routes = new Map([['/', pages[0]]]);
for (const page of pages) for (const path of ['/' + page.file, '/' + page.file.slice(0, -5), '/' + page.file.slice(0, -5) + '/']) routes.set(path, page);
const socialAgent = /WhatsApp|facebookexternalhit|Facebot|Meta-External(?:Agent|Fetcher)|Twitterbot|LinkedInBot|Pinterestbot|TelegramBot|Discordbot|Slackbot|SkypeUriPreview|Instagram|Google.*Preview|Googlebot|bingbot/i;
const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
const escape = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const text = (value, max = 1000) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, max) : '';
function localized(value, language, max) {
  return text(typeof value === 'string' ? value : record(value) ? value[language] || value.en || value.ur : '', max);
}
function https(value) {
  if (typeof value !== 'string' || !value || value.length > 4096 || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try { const url = new URL(value); return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password ? url : null; } catch (_) { return null; }
}
function imageUrl(value, canonical) {
  if (value === '' || value === undefined || value === null) return '';
  if (typeof value !== 'string' || /[\\\u0000-\u0020\u007f]/.test(value) || value.length > 4096) throw Error('Invalid image URL');
  const raw = value.startsWith('assets/images/') ? new URL(value, canonical).href : value;
  const url = https(raw); if (!url || url.hash) throw Error('Invalid image URL');
  return url.href;
}
function entity(value) {
  return value.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[0-9a-f]+);/gi, item => {
    const named = { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' };
    if (named[item.toLowerCase()]) return named[item.toLowerCase()];
    const number = item[2].toLowerCase() === 'x' ? parseInt(item.slice(3, -1), 16) : Number(item.slice(2, -1));
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : '';
  });
}
function attributes(tag) {
  const result = new Map(), body = tag.replace(/^<\/?[^\s>]+/, '');
  const pattern = /\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of body.matchAll(pattern)) {
    const key = match[1].toLowerCase(); if (!result.has(key)) result.set(key, entity(match[2] ?? match[3] ?? match[4] ?? ''));
  }
  return result;
}
// Treat script/style/title/comment contents as indivisible HTML tokens. A string
// resembling a meta tag inside inline JavaScript must never be edited.
function tokens(html) {
  return html.matchAll(/<!--[\s\S]*?(?:-->|$)|<(script|style|title)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<\/?[a-z][a-z0-9:-]*\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi);
}
function headOf(html) {
  let start = -1;
  for (const match of tokens(html)) {
    if (start < 0 && /^<head(?:\s|>)/i.test(match[0])) start = match.index + match[0].length;
    else if (start >= 0 && /^<\/head\s*>/i.test(match[0])) return { start, end: match.index, value: html.slice(start, match.index) };
  }
  throw Error('Missing HTML head');
}
function canonicalFor(head, page, requestUrl) {
  for (const match of tokens(head)) {
    if (!/^<link\b/i.test(match[0])) continue;
    const attrs = attributes(match[0]); if (!attrs.get('rel')?.toLowerCase().split(/\s+/).includes('canonical')) continue;
    const url = https(attrs.get('href'));
    if (url && (url.pathname.endsWith('/' + page.file) || (page.file === 'index.html' && url.pathname.endsWith('/')))) {
      url.search = ''; url.hash = ''; return url.href;
    }
  }
  const url = https(requestUrl.origin + '/'); if (!url) throw Error('Invalid page origin');
  return new URL(page.file === 'index.html' ? './' : page.file, url).href;
}
function metadata(row, page, canonical) {
  if (!record(row) || !record(row.seo) || typeof row.updated_at !== 'string' || row.updated_at.length > 64 || !/^[0-9TtZz:+.\-]+$/.test(row.updated_at) || !Number.isFinite(Date.parse(row.updated_at))) throw Error('Invalid published settings');
  const language = row.language === 'ur' ? 'ur' : 'en';
  const controls = row.controls == null ? {} : row.controls;
  if (!record(controls) || Object.keys(controls).length > 128 || Object.values(controls).some(value => typeof value !== 'boolean')) throw Error('Invalid website controls');
  const disabled = controls.siteEnabled === false || controls[page.flag] === false;
  const brand = localized(row.seo.title, language, 240) || localized(row.brand, language, 240) || 'JOYIA ESTATE ADVISOR';
  if (disabled) return { title: language === 'ur' ? 'یہ صفحہ فی الحال دستیاب نہیں' : 'This page is currently unavailable', description: '', brand: 'JOYIA ESTATE ADVISOR', image: '', language, disabled, version: row.updated_at };
  const description = localized(row.seo.description, language, 1000);
  const label = page[language];
  const image = imageUrl(row.seo.shareImage, canonical);
  const alt = localized(row.seo.shareImageAlt, language, 420) || brand;
  const width = row.seo.shareImageWidth, height = row.seo.shareImageHeight;
  const dimensions = image && Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && width <= 10000 && height <= 10000 ? { width, height } : {};
  return { title: label ? label + ' | ' + brand : brand, description, brand, image, alt, language, version: row.updated_at, ...dimensions };
}
function rewrite(html, head, canonical, values) {
  let position = 0, clean = '';
  const names = new Set(['description', 'twitter:card', 'twitter:title', 'twitter:description', 'twitter:url', 'twitter:image']);
  const properties = new Set(['og:title', 'og:description', 'og:type', 'og:url', 'og:site_name', 'og:locale', 'og:image']);
  for (const match of tokens(head.value)) {
    const tag = match[0], attrs = attributes(tag); let remove = /^<title\b/i.test(tag);
    if (/^<meta\b/i.test(tag)) {
      const name = (attrs.get('name') || '').toLowerCase(), property = (attrs.get('property') || '').toLowerCase();
      remove = names.has(name) || names.has(property) || properties.has(property) || properties.has(name) || [name, property].some(key => key.startsWith('twitter:image:') || key.startsWith('og:image:')) || (values.disabled && name === 'robots');
    }
    if (/^<link\b/i.test(tag) && attrs.get('rel')?.toLowerCase().split(/\s+/).includes('canonical')) remove = true;
    clean += head.value.slice(position, match.index) + (remove ? '' : tag); position = match.index + tag.length;
  }
  clean += head.value.slice(position);
  const meta = (attribute, key, value) => '<meta ' + attribute + '="' + key + '" content="' + escape(value) + '">';
  const additions = ['<title>' + escape(values.title) + '</title>', meta('name', 'description', values.description), meta('property', 'og:title', values.title), meta('property', 'og:description', values.description), meta('property', 'og:type', 'website'), meta('property', 'og:url', canonical), meta('property', 'og:site_name', values.brand), meta('property', 'og:locale', values.language === 'ur' ? 'ur_PK' : 'en_PK'), meta('name', 'twitter:card', values.image ? 'summary_large_image' : 'summary'), meta('name', 'twitter:title', values.title), meta('name', 'twitter:description', values.description)];
  if (values.image) {
    additions.push(meta('property', 'og:image', values.image), meta('property', 'og:image:secure_url', values.image), meta('property', 'og:image:alt', values.alt), meta('name', 'twitter:image', values.image), meta('name', 'twitter:image:alt', values.alt));
    if (values.width && values.height) additions.push(meta('property', 'og:image:width', values.width), meta('property', 'og:image:height', values.height));
  }
  if (values.disabled) additions.push(meta('name', 'robots', 'noindex, nofollow'));
  additions.push('<link rel="canonical" href="' + escape(canonical) + '">');
  return html.slice(0, head.start) + clean + '\n' + additions.join('\n') + '\n' + html.slice(head.end);
}
async function readSmall(response, limit, signal) {
  const size = response.headers.get('content-length');
  if (size && /^\d+$/.test(size) && Number(size) > limit) { void response.body?.cancel().catch(() => {}); throw Error('Response too large'); }
  if (!response.body) throw Error('Missing response body');
  const reader = response.body.getReader(), chunks = []; let total = 0;
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    for (;;) {
      if (signal.aborted) throw Error('Read timed out');
      const { value, done } = await reader.read();
      if (signal.aborted) throw Error('Read timed out');
      if (done) break;
      total += value.byteLength; if (total > limit) { void reader.cancel().catch(() => {}); throw Error('Response too large'); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } finally { signal.removeEventListener('abort', abort); reader.releaseLock(); }
}
async function published(signal) {
  const origin = https(backend?.url);
  if (!origin || !origin.hostname.endsWith('.supabase.co') || typeof backend?.key !== 'string' || !backend.key.startsWith('sb_publishable_')) throw Error('Public sharing configuration unavailable');
  const url = new URL('/rest/v1/jsa_content', origin);
  url.searchParams.set('id', 'eq.website'); url.searchParams.set('limit', '1');
  url.searchParams.set('select', 'seo:content->seo,brand:content->brand,language:content->appearance->>defaultLanguage,controls:content->featureControls,updated_at');
  const response = await fetch(url, { headers: { apikey: backend.key, Accept: 'application/json' }, signal, cache: 'no-store', credentials: 'omit', redirect: 'error' });
  if (!response.ok || !/^application\/json\b/i.test(response.headers.get('content-type') || '')) { void response.body?.cancel().catch(() => {}); throw Error('Published settings unavailable'); }
  const rows = JSON.parse(await readSmall(response, MAX_SETTINGS_BYTES, signal));
  if (!Array.isArray(rows) || rows.length !== 1) throw Error('Published settings unavailable');
  return rows[0];
}
function responseWith(original, body, status, version) {
  const headers = new Headers(original.headers);
  for (const name of ['etag', 'last-modified', 'expires']) headers.delete(name);
  if (typeof body === 'string') {
    headers.delete('content-length'); headers.delete('content-encoding');
    headers.set('Content-Type', 'text/html; charset=utf-8');
  }
  headers.set('Cache-Control', 'no-store'); headers.set('CDN-Cache-Control', 'no-store'); headers.set('Netlify-CDN-Cache-Control', 'no-store');
  headers.set('X-JSA-Share-Preview', status);
  if (version) headers.set('X-JSA-Share-Version', version); else headers.delete('X-JSA-Share-Version');
  return new Response(body, { status: original.status, statusText: original.statusText, headers });
}

export default async function sharePreview(request, context) {
  const url = new URL(request.url), page = routes.get(url.pathname);
  if (request.method !== 'GET' || !page) return;
  const category = request.headers.get('netlify-agent-category') || '';
  const previewCategory = /^(page-preview|crawler)(;|$)/i.test(category);
  const agentFallback = (!category || /^(other|none|tooling)(;|$)/i.test(category)) && socialAgent.test(request.headers.get('user-agent') || '');
  if (url.searchParams.get('jsa_share_check') !== '1' && !previewCategory && !agentFallback) return;
  const original = await context.next();
  if (original.status !== 200 || !/^text\/html\b/i.test(original.headers.get('content-type') || '')) return original;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let html;
  try {
    const [source, row] = await Promise.all([readSmall(original.clone(), MAX_HTML_BYTES, controller.signal).then(value => (html = value)), published(controller.signal)]);
    const head = headOf(source), canonical = canonicalFor(head.value, page, url), values = metadata(row, page, canonical);
    return responseWith(original, rewrite(source, head, canonical, values), values.disabled ? 'fallback' : 'published', values.version);
  } catch (_) {
    // Static fallback tags point to a bundled, undeletable image. Keeping the
    // original document also preserves normal public loading/retry behavior.
    return responseWith(original, html ?? original.body, 'fallback');
  } finally { clearTimeout(timer); controller.abort(); }
}

export const config = { path: [...routes.keys()], method: ['GET', 'HEAD'], onError: 'bypass' };
