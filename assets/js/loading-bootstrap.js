/* This source is inlined before external resources on every public page. */
(() => {
  'use strict';
  const root = document.documentElement;
  let slowTimer, deadline, renderComplete = false, resourceFailed = false, errorReason = 'request';
  try {
    root.lang = localStorage.getItem('joyia-language') === 'ur' ? 'ur' : 'en';
    root.dir = root.lang === 'ur' ? 'rtl' : 'ltr';
    root.dataset.theme = localStorage.getItem('joyia-theme') === 'dark' ? 'dark' : 'light';
  } catch (_) { root.dataset.theme = 'light'; }
  const messages = {
    request: ['Current information could not be loaded. Check your connection and try again.', 'تازہ معلومات لوڈ نہیں ہو سکیں۔ انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔'],
    offline: ['You appear to be offline. Reconnect, then try again.', 'انٹرنیٹ کنکشن دستیاب نہیں۔ دوبارہ کنیکٹ ہو کر کوشش کریں۔'],
    timeout: ['The connection is taking too long. Please try again.', 'کنکشن میں زیادہ وقت لگ رہا ہے۔ دوبارہ کوشش کریں۔'],
    files: ['Some page files could not load. Please try again to reopen the page.', 'صفحے کی کچھ فائلیں لوڈ نہیں ہو سکیں۔ صفحہ دوبارہ کھولنے کے لیے کوشش کریں۔'],
    render: ['The page could not finish opening. Please try again.', 'صفحہ مکمل طور پر نہیں کھل سکا۔ دوبارہ کوشش کریں۔']
  };
  function stop() { clearTimeout(slowTimer); clearTimeout(deadline); }
  function suspendDialogs() {
    const open = [...document.querySelectorAll('dialog[open]')];
    if (!open.length) return;
    // Keep the current URL/history layer while making the Retry button usable.
    window.JSA_PUBLIC_NAVIGATION?.suspend();
    for (const dialog of open) if (dialog.open) dialog.close();
  }
  function sync() {
    const state = root.dataset.contentState, panel = document.getElementById('site-content-state');
    document.body?.setAttribute('aria-busy', String(state === 'loading'));
    if (!panel) return;
    panel.hidden = state === 'ready';
    panel.querySelector('[data-state-loading]').hidden = state !== 'loading';
    panel.querySelector('[data-state-error]').hidden = state !== 'error';
    panel.querySelector('[data-state-retry]').hidden = state !== 'error';
    panel.querySelector('[data-state-slow]').hidden = state !== 'loading' || root.dataset.contentSlow !== 'true';
    if (state === 'error') {
      const message = messages[errorReason] || messages.request;
      for (const [index, language] of ['en', 'ur'].entries()) {
        const text = panel.querySelector('[data-state-error-text="' + language + '"]');
        if (text) text.textContent = message[index];
      }
    }
  }
  function set(state, reason = 'request') {
    root.dataset.contentState = state;
    if (state === 'error') {
      errorReason = reason;
      // A cached dialog must not leave the visible retry button outside an inert modal.
      suspendDialogs();
    }
    if (state !== 'loading') stop();
    sync();
    document.dispatchEvent(new Event('jsa:loading-state'));
  }
  function start() {
    stop(); root.dataset.contentSlow = 'false'; set('loading');
    slowTimer = setTimeout(() => { root.dataset.contentSlow = 'true'; sync(); }, 3500);
    deadline = setTimeout(() => set('error', navigator.onLine === false ? 'offline' : 'files'), 25000);
  }
  function complete() {
    if (resourceFailed) { set('error', 'files'); return; }
    if (renderComplete && !resourceFailed && [...document.querySelectorAll('link[data-site-style]')].every(link => link.dataset.loaded === 'true')) set('ready');
  }
  window.JSA_LOADING = {
    setState(state, reason) {
      if (state === 'ready') { renderComplete = true; complete(); }
      else if (state === 'loading') { renderComplete = false; if (resourceFailed) set('error', 'files'); else start(); }
      else set(state, reason);
    },
    styleReady() { complete(); },
    suspend: stop,
    sync
  };
  window.addEventListener('error', event => {
    const item = event.target;
    if (item?.matches?.('script[data-site-essential],link[data-site-style]')) {
      resourceFailed = true; set('error', 'files');
    }
  }, true);
  document.addEventListener('click', event => {
    if (!event.target.closest?.('[data-state-retry]')) return;
    if (!resourceFailed && window.JSA_PUBLIC_CONTENT?.retry) window.JSA_PUBLIC_CONTENT.retry();
    else window.location.reload();
  });
  document.addEventListener('DOMContentLoaded', sync, { once: true });
  // Collections can finish after the app's render callback. Catch their late
  // showModal() as well when a required resource has already failed.
  new MutationObserver(() => {
    if (root.dataset.contentState === 'error') suspendDialogs();
  }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
  start();
})();
