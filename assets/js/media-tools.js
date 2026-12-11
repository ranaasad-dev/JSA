/* Image preparation and explicit media-field migration. No network calls or publishing. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_MEDIA = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const MAX_INPUT_BYTES = 20 * 1024 * 1024;
  const MAX_OUTPUT_BYTES = 5 * 1024 * 1024;
  const MAX_DECODED_PIXELS = 32000000;
  const imageTypes = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
  const presets = Object.freeze(Object.fromEntries(Object.entries({
    logo: 512,
    icon: 160,
    portrait: 1200,
    hero: 2000,
    photo: 2000,
    poster: 2000,
    thumbnail: 560
  }).map(([name, maxEdge]) => [name, Object.freeze({maxEdge, quality: .88})])));
  const presetPriority = ['icon', 'logo', 'thumbnail', 'portrait', 'hero', 'photo', 'poster'];
  const own = (value, key) => !!value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, key);
  const at = (value, key) => own(value, key) ? value[key] : undefined;

  // Only permit files below this directory. Decode each segment before checking
  // it, so encoded traversal, slashes and double-encoded paths cannot be fetched.
  function localImagePath(value) {
    if (typeof value !== 'string' || value.length > 4096 || !value.startsWith('assets/images/') || /[\\?#\u0000-\u0020\u007f]/.test(value)) return null;
    try {
      const parts = value.slice('assets/images/'.length).split('/').map(decodeURIComponent);
      if (!parts.length || parts.some(part => !part || part === '.' || part === '..' || !/^[a-z0-9_. -]+$/i.test(part))) return null;
      if (!/\.(?:jpe?g|png|webp)$/i.test(parts[parts.length - 1])) return null;
      return 'assets/images/' + parts.map(encodeURIComponent).join('/');
    } catch (_) {
      return null;
    }
  }

  // Enumerating actual content fields avoids replacing text, audio tracks,
  // service icon names, unknown extension fields, or the developer's links.
  function eachImageField(content, visit) {
    const add = (parent, key, path) => {
      if (own(parent, key) && typeof parent[key] === 'string') visit(parent, key, parent[key], path);
    };
    for (const key of ['logo', 'portrait', 'poster', 'heroImage', 'shareImage']) add(content, key, [key]);
    add(at(content, 'seo'), 'shareImage', ['seo', 'shareImage']);
    const remembrance = at(content, 'remembrance');
    for (const key of ['image', 'icon']) add(remembrance, key, ['remembrance', key]);
    add(at(at(content, 'developer'), 'card'), 'image', ['developer', 'card', 'image']);
    const officePhotos = at(at(content, 'office'), 'photos');
    if (Array.isArray(officePhotos)) officePhotos.forEach((photo, index) => {
      if (own(officePhotos, index)) add(photo, 'image', ['office', 'photos', index, 'image']);
    });
    const gallery = at(content, 'gallery');
    if (Array.isArray(gallery)) gallery.forEach((property, index) => {
      if (!own(gallery, index)) return;
      add(property, 'src', ['gallery', index, 'src']);
      const photos = at(property, 'photos');
      if (Array.isArray(photos)) photos.forEach((photo, photoIndex) => {
        if (!own(photos, photoIndex)) return;
        const path = ['gallery', index, 'photos', photoIndex];
        if (typeof photo === 'string') add(photos, photoIndex, path);
        else { add(photo, 'src', [...path, 'src']); add(photo, 'thumbnail', [...path, 'thumbnail']); }
      });
    });
    for (const [collection, pathPrefix] of [
      [at(content, 'advertisements'), ['advertisements']],
      [at(at(content, 'profileGallery'), 'posts'), ['profileGallery', 'posts']]
    ]) {
      if (!Array.isArray(collection)) continue;
      collection.forEach((post, index) => {
        if (!own(collection, index)) return;
        add(post, 'src', [...pathPrefix, index, 'src']);
        const photos = at(post, 'photos');
        if (!Array.isArray(photos)) return;
        photos.forEach((photo, photoIndex) => {
          if (!own(photos, photoIndex)) return;
          const path = [...pathPrefix, index, 'photos', photoIndex];
          if (typeof photo === 'string') add(photos, photoIndex, path);
          else { add(photo, 'src', [...path, 'src']); add(photo, 'thumbnail', [...path, 'thumbnail']); }
        });
      });
    }
  }

  function presetForPath(path) {
    if (!Array.isArray(path)) return 'photo';
    if (path[path.length - 1] === 'thumbnail') return 'thumbnail';
    if (path.length === 1 && path[0] === 'logo') return 'logo';
    if (path[0] === 'remembrance' && path[1] === 'icon') return 'icon';
    if ((path.length === 1 && path[0] === 'portrait') || (path[0] === 'remembrance' && path[1] === 'image') || (path[0] === 'developer' && path[1] === 'card' && path[2] === 'image')) return 'portrait';
    if (path.length === 1 && path[0] === 'heroImage') return 'hero';
    if ((path.length === 1 && path[0] === 'poster') || ['gallery', 'advertisements', 'profileGallery'].includes(path[0])) return 'poster';
    return 'photo';
  }

  function collectBundledImages(content) {
    const images = new Map();
    eachImageField(content, (_parent, _key, value, field) => {
      const src = localImagePath(value);
      if (!src) return;
      const preset = presetForPath(field);
      if (!images.has(src)) images.set(src, {src, fields: [], preset});
      const item = images.get(src);
      item.fields.push(field);
      if (presetPriority.indexOf(preset) > presetPriority.indexOf(item.preset)) item.preset = preset;
    });
    return [...images.values()];
  }

  function uploadedUrl(value) {
    if (typeof value !== 'string' || !value || /[\\\u0000-\u0020\u007f]/.test(value)) return false;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password && !url.hash;
    } catch (_) {
      return false;
    }
  }

  // Call only after each mapped upload succeeds. Rescan the current editor,
  // never the earlier collection: edits/reordering made during upload survive.
  function replaceBundledImages(currentContent, mapping) {
    if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) throw new Error('Image replacement mapping is required.');
    const entries = mapping instanceof Map ? [...mapping] : Object.entries(mapping);
    const replacements = new Map();
    for (const [source, target] of entries) {
      const src = localImagePath(source);
      if (!src || !uploadedUrl(target)) throw new Error('Use a safe bundled image path and a confirmed HTTPS upload URL.');
      if (replacements.has(src) && replacements.get(src) !== target) throw new Error('Conflicting upload URLs for the same image.');
      replacements.set(src, target);
    }
    let count = 0;
    eachImageField(currentContent, (parent, key, value) => {
      const src = localImagePath(value);
      if (src && replacements.has(src)) {
        parent[key] = replacements.get(src);
        count++;
      }
    });
    return count;
  }

  async function prepareImage(file, preset = 'photo') {
    if (!own(presets, preset)) throw new Error('Choose a valid image size preset.');
    const inputType = typeof file?.type === 'string' ? file.type.toLowerCase() : '';
    if (!imageTypes.has(inputType)) throw new Error('Use JPG, PNG or WebP images.');
    if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_INPUT_BYTES) throw new Error('Please choose an image no larger than 20 MB.');
    if (typeof globalThis.createImageBitmap !== 'function' || !globalThis.document?.createElement) throw new Error('Image processing is unavailable in this browser.');
    const bitmap = await globalThis.createImageBitmap(file);
    let canvas;
    try {
      const width = bitmap.width, height = bitmap.height;
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > MAX_DECODED_PIXELS) throw new Error('Please choose an image with no more than 32 million pixels.');
      const {maxEdge, quality} = presets[preset];
      const scale = Math.min(1, maxEdge / Math.max(width, height));
      const outputWidth = Math.max(1, Math.round(width * scale));
      const outputHeight = Math.max(1, Math.round(height * scale));
      const resized = outputWidth !== width || outputHeight !== height;
      canvas = globalThis.document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext('2d', {alpha: true});
      if (!context) throw new Error('Image processing is unavailable in this browser.');
      // A transparent canvas keeps PNG/WebP alpha; no background is painted.
      context.drawImage(bitmap, 0, 0, outputWidth, outputHeight);
      const converted = await new Promise((resolve, reject) => {
        try { canvas.toBlob(resolve, 'image/webp', quality); }
        catch (error) { reject(error); }
      });
      if (!converted || !['image/webp', 'image/png'].includes(converted.type) || !Number.isFinite(converted.size) || converted.size <= 0) throw new Error('Could not prepare this image. Please try another JPG, PNG or WebP file.');
      // Avoid degrading an optimized file for a negligible saving. Resizing is
      // still required for oversized dimensions, even if its byte size rises.
      const worthwhileSaving = file.size - converted.size >= Math.max(1024, file.size * .05);
      const processed = resized || worthwhileSaving;
      const blob = processed ? converted : file;
      if (blob.size > MAX_OUTPUT_BYTES) throw new Error('Image is too large after compression. Please resize it.');
      return {
        blob,
        extension: imageTypes.get(processed ? converted.type : inputType),
        width: outputWidth,
        height: outputHeight,
        originalBytes: file.size,
        processed
      };
    } finally {
      if (typeof bitmap.close === 'function') bitmap.close();
      // Release the temporary pixel buffer once the encoded Blob owns the data.
      if (canvas) { canvas.width = 1; canvas.height = 1; }
    }
  }

  async function preparePropertyImage(file) {
    // The large version preserves poster text. A separate thumbnail is used only
    // in result cards; both files are uploaded only after preparation succeeds.
    const full = await prepareImage(file, 'poster');
    const thumbnail = await prepareImage(full.blob, 'thumbnail');
    return {full, thumbnail};
  }

  // Social previews use a dedicated JPG canvas. Contain the whole poster so
  // contact details and text are never cropped by our preparation step.
  async function prepareShareImage(file) {
    const inputType = typeof file?.type === 'string' ? file.type.toLowerCase() : '';
    if (!imageTypes.has(inputType)) throw new Error('Use JPG, PNG or WebP images.');
    if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_INPUT_BYTES) throw new Error('Please choose an image no larger than 20 MB.');
    if (typeof globalThis.createImageBitmap !== 'function' || !globalThis.document?.createElement) throw new Error('Image processing is unavailable in this browser.');
    const bitmap = await globalThis.createImageBitmap(file);
    let canvas;
    try {
      const width = bitmap.width, height = bitmap.height;
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > MAX_DECODED_PIXELS) throw new Error('Please choose an image with no more than 32 million pixels.');
      canvas = globalThis.document.createElement('canvas');
      canvas.width = 1200; canvas.height = 630;
      const context = canvas.getContext('2d', {alpha: false});
      if (!context) throw new Error('Image processing is unavailable in this browser.');
      context.fillStyle = '#f6f3ec';
      context.fillRect(0, 0, 1200, 630);
      const scale = Math.min(1200 / width, 630 / height);
      const outputWidth = Math.max(1, Math.round(width * scale));
      const outputHeight = Math.max(1, Math.round(height * scale));
      context.drawImage(bitmap, Math.floor((1200 - outputWidth) / 2), Math.floor((630 - outputHeight) / 2), outputWidth, outputHeight);
      const blob = await new Promise((resolve, reject) => {
        try { canvas.toBlob(resolve, 'image/jpeg', .88); }
        catch (error) { reject(error); }
      });
      if (!blob || blob.type !== 'image/jpeg' || !Number.isFinite(blob.size) || blob.size <= 0 || blob.size > MAX_OUTPUT_BYTES) throw new Error('Could not prepare the preview JPG. Please choose another image.');
      return {blob, extension: 'jpg', width: 1200, height: 630, originalBytes: file.size, processed: true};
    } finally {
      if (typeof bitmap.close === 'function') bitmap.close();
      if (canvas) { canvas.width = 1; canvas.height = 1; }
    }
  }

  function collectImages(content) {
    const images = new Map();
    eachImageField(content, (_parent, _key, value, field) => {
      if (value && (localImagePath(value) || uploadedUrl(value))) {
        if (!images.has(value)) images.set(value, {src:value, fields:[]});
        images.get(value).fields.push(field);
      }
    });
    return [...images.values()];
  }
  function replaceImages(content, mapping) {
    const replacements = mapping instanceof Map ? mapping : new Map(Object.entries(mapping || {}));
    for (const target of replacements.values()) if (!uploadedUrl(target)) throw Error('Use confirmed HTTPS image URLs.');
    let count = 0;
    eachImageField(content, (parent,key,value) => {if (replacements.has(value)) {parent[key]=replacements.get(value);count++;}});
    return count;
  }

  return Object.freeze({presets, localImagePath, presetForPath, collectBundledImages, replaceBundledImages, prepareImage, preparePropertyImage, prepareShareImage, collectImages, replaceImages});
});
