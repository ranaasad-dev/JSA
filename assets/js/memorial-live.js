/* Live totals connect only while their published switch is on and the dialog is open. */
let content = await window.JSA_CONTENT_READY;
const box = document.querySelector('#global-counters');
const status = document.querySelector('#global-status');
const dialog = document.querySelector('#memorial-dialog');

if (box && status && dialog) {
  const keys = ['fatiha', 'ikhlas', 'darood', 'istighfar'];
  let values = {}, ready = false, connected = false, api = null, state = 'setup';
  let connectStarted = false, generation = 0, sdkPromise = null, modules = null, database = null, signInTask = null;
  let subscriptions = [];
  const pending = new Set();
  const words = {
    setup: ['Live totals are not connected yet.', 'مجموعی گنتی ابھی منسلک نہیں۔'],
    connecting: ['Connecting to live totals…', 'مجموعی گنتی سے رابطہ ہو رہا ہے…'],
    live: ['Live totals across all visitors', 'تمام زائرین کی مجموعی گنتی'],
    offline: ['Connection unavailable. Please try again when online.', 'رابطہ دستیاب نہیں۔ انٹرنیٹ آنے پر دوبارہ کوشش کریں۔'],
    auth: ['Shared totals are unavailable. Please try again later.', 'مجموعی گنتی دستیاب نہیں۔ بعد میں دوبارہ کوشش کریں۔'],
    error: ['Could not save the count. Please try again.', 'گنتی محفوظ نہیں ہو سکی۔ دوبارہ کوشش کریں۔']
  };
  const enabled = () => Boolean(content && (!window.JSA_FEATURES || window.JSA_FEATURES.enabled(content, 'liveCounters')));
  const valid = token => token === generation && enabled() && dialog.open;
  const tr = value => value?.[document.documentElement.lang] || value?.en || '';

  function render() {
    if (!enabled()) { box.replaceChildren(); status.textContent = ''; return; }
    const ur = document.documentElement.lang === 'ur';
    status.textContent = words[state][ur ? 1 : 0];
    box.replaceChildren();
    keys.forEach((key, i) => {
      const card = document.createElement('article');
      const heading = document.createElement('h4');
      const number = document.createElement('output');
      const button = document.createElement('button');
      heading.textContent = tr(content.remembrance.counters[i]);
      number.textContent = ready ? String(values[key] || 0) : '—';
      number.setAttribute('aria-live', 'polite');
      button.textContent = ur ? 'مجموعی گنتی میں +1' : 'Add +1 to total';
      button.type = 'button';
      button.disabled = !ready || !connected || !dialog.open || pending.has(key);
      button.onclick = async () => {
        if (!enabled() || !dialog.open || !ready || !connected || pending.has(key) || !api) return;
        const token = generation, currentApi = api;
        pending.add(key); render();
        try { await currentApi.increment(key); if (valid(token)) state = 'live'; }
        catch (error) { if (valid(token)) state = 'error'; }
        finally { if (token === generation) { pending.delete(key); render(); } }
      };
      card.append(heading, number, button);
      box.append(card);
    });
  }

  function disconnect() {
    if (connectStarted || subscriptions.length || api) generation++;
    connectStarted = false; connected = false; ready = false; api = null;
    pending.clear();
    subscriptions.forEach(unsubscribe => { try { unsubscribe(); } catch (error) {} });
    subscriptions = [];
    if (database && modules) modules.database.goOffline(database);
    state = 'setup';
  }

  async function loadSdk() {
    if (!sdkPromise) {
      sdkPromise = Promise.all([
        import('https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/12.4.0/firebase-database.js'),
        import('https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js')
      ]).then(([app, database, auth]) => ({ app, database, auth })).catch(error => { sdkPromise = null; throw error; });
    }
    return sdkPromise;
  }

  async function connect(token) {
    const config = window.MEMORIAL_FIREBASE_CONFIG;
    if (!config?.databaseURL || !config?.apiKey) { connectStarted = false; return; }
    state = 'connecting'; render();
    try {
      const sdk = await loadSdk();
      if (!valid(token)) return;
      modules = sdk;
      const app = sdk.app.getApps().find(item => item.name === 'memorial') || sdk.app.initializeApp(config, 'memorial');
      database = sdk.database.getDatabase(app);
      // Keep the database offline until the allowed session has authenticated.
      sdk.database.goOffline(database);
      const auth = sdk.auth.getAuth(app);
      if (!auth.currentUser) {
        if (!signInTask) signInTask = sdk.auth.signInAnonymously(auth).finally(() => { signInTask = null; });
        await signInTask;
      }
      // A switch may have changed during imports or authentication. Stale work stops here.
      if (!valid(token)) return;
      sdk.database.goOnline(database);
      api = {
        increment: async key => {
          if (!valid(token)) return;
          const result = await sdk.database.runTransaction(
            sdk.database.ref(database, 'memorialCounts/' + key),
            value => valid(token) ? (Number.isSafeInteger(value) && value >= 0 ? value : 0) + 1 : undefined,
            { applyLocally: false }
          );
          if (!result.committed && valid(token)) throw Error('Count was not saved.');
        }
      };
      subscriptions.push(sdk.database.onValue(sdk.database.ref(database, '.info/connected'), snapshot => {
        if (!valid(token)) return;
        connected = snapshot.val() === true;
        state = connected ? (ready ? 'live' : 'connecting') : 'offline'; render();
      }));
      subscriptions.push(sdk.database.onValue(sdk.database.ref(database, 'memorialCounts'), snapshot => {
        if (!valid(token)) return;
        values = snapshot.val() || {}; ready = true; state = connected ? 'live' : 'offline'; render();
      }, error => {
        if (!valid(token)) return;
        ready = false; state = 'auth'; render();
      }));
    } catch (error) {
      if (!valid(token)) return;
      disconnect(); state = 'auth'; render();
    }
  }

  function connectWhenOpen() {
    if (!enabled() || !dialog.open) { disconnect(); render(); return; }
    if (connectStarted) return;
    connectStarted = true;
    const token = ++generation;
    void connect(token);
  }
  new MutationObserver(connectWhenOpen).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  document.addEventListener('jsa:content-updated', () => {
    content = window.SITE_CONTENT;
    connectWhenOpen(); render();
  });
  dialog.addEventListener('close', connectWhenOpen);
  render();
  connectWhenOpen();
}
