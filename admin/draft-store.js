/* Local recovery only. This file never sends a draft to the public content API. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JSA_DRAFT_STORE = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  function create({ storage, scope, userId }) {
    if (!storage || !scope || !userId) throw Error('A signed-in account and storage are required for draft recovery.');
    const key = 'jsa-editor-recovery:v1:' + encodeURIComponent(scope) + ':' + encodeURIComponent(userId);
    function read() {
      const raw = storage.getItem(key);
      if (!raw) return null;
      const item = JSON.parse(raw);
      if (!item || item.version !== 1 || item.userId !== userId || item.scope !== scope ||
          !item.content || typeof item.content !== 'object' || Array.isArray(item.content) ||
          !(item.baseStamp === null || typeof item.baseStamp === 'string') ||
          typeof item.savedAt !== 'string') {
        throw Error('This saved draft cannot be read. Download a fresh content backup before clearing it.');
      }
      return item;
    }
    function write(state) {
      if (!state || !state.content || typeof state.content !== 'object' || Array.isArray(state.content)) {
        throw Error('Draft content is missing.');
      }
      const item = {
        version: 1, scope, userId,
        savedAt: new Date().toISOString(),
        baseStamp: state.baseStamp || null,
        dirty: state.dirty === true,
        content: state.content,
        properties: state.properties || { version: 1, drafts: [] },
        posters: state.posters || { version: 1, drafts: [] },
        catalogue: state.catalogue || null,
        replacedImages: Array.isArray(state.replacedImages) ? state.replacedImages.filter(value => typeof value === 'string') : []
      };
      storage.setItem(key, JSON.stringify(item));
      return item;
    }
    return Object.freeze({ read, write, clear: () => storage.removeItem(key) });
  }
  return Object.freeze({ create });
});
