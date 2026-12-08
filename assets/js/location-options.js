/* Small, lazy location catalogue and keyboard-accessible bounded suggestions. */
(() => {
  'use strict';
  const catalogueURL = new URL('../data/punjab-places.json', document.currentScript.src).href;
  let catalogue, loading, serial = 0;
  const attached = new Map();
  const normalize = value => String(value || '').normalize('NFKC').toLocaleLowerCase()
    .replace(/[\u064b-\u065f\u0670]/g, '').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const localized = (value, lang) => typeof value === 'string' ? value : value?.[lang] || value?.en || value?.ur || '';
  async function load() {
    if (catalogue) return catalogue;
    if (!loading) loading = fetch(catalogueURL, {credentials:'same-origin'})
      .then(response => { if (!response.ok) throw Error('Locations unavailable'); return response.json(); })
      .then(data => { if (!Array.isArray(data.places)) throw Error('Invalid locations'); catalogue = data.places; return catalogue; })
      .finally(() => { loading = null; });
    return loading;
  }
  const read = value => typeof value === 'function' ? value() : value;
  function customPlaces(content) {
    return Array.isArray(content?.propertySettings?.customLocations) ? content.propertySettings.customLocations : [];
  }
  function cityFromProperty(property) {
    const location = property.location;
    if (!location?.city) return null;
    const city = localized(location.city, 'en');
    return {id:location.cityId || 'saved-' + normalize(city).replaceAll(' ', '-'), city,
      name:typeof location.city === 'object' ? location.city : {en:city,ur:location.cityUr || ''},
      district:location.district || '', province:location.province || 'Punjab', aliases:[]};
  }
  function unique(items) {
    const result = new Map();
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const name = localized(item.name || item.city, 'en');
      if (!name) continue;
      const key = normalize(name) + '|' + normalize(item.district || '') + '|' + normalize(item.cityId || '');
      if (!result.has(key)) result.set(key, item);
    }
    return [...result.values()];
  }
  function matches(place, query) {
    const words = normalize(query).split(' ').filter(Boolean);
    const haystack = normalize([place.city, localized(place.name, 'en'), localized(place.name, 'ur'),
      place.district, ...(place.aliases || [])].join(' '));
    return words.every(word => haystack.includes(word));
  }
  async function cities(query = '', content = {}) {
    let base = [];
    try { base = await load(); } catch (_) { /* Saved locations remain available offline. */ }
    const saved = (content.gallery || []).map(cityFromProperty).filter(Boolean);
    const extra = customPlaces(content).filter(place => place.kind !== 'locality');
    const service = new Set((content.propertySettings?.serviceCities || []).map(value => normalize(typeof value === 'string' ? value : value?.id || value?.city)));
    return unique([...extra, ...base, ...saved]).filter(place => matches(place, query)).sort((a,b) => {
      const priority = p => service.has(normalize(p.id)) || service.has(normalize(p.city)) || (!service.size && p.serviceArea) ? 1 : 0;
      const exact = p => normalize(p.city || localized(p.name,'en')) === normalize(query) ? 1 : 0;
      return exact(b)-exact(a) || priority(b)-priority(a) || (b.population || 0)-(a.population || 0) || localized(a.name,'en').localeCompare(localized(b.name,'en'));
    });
  }
  function sameCity(place, city) {
    if (!city) return true;
    const id = typeof city === 'object' ? city.id || city.cityId : city;
    const name = typeof city === 'object' ? city.city || localized(city.name,'en') : city;
    return Boolean(id && place.cityId === id) || normalize(place.city) === normalize(name);
  }
  function localities(query = '', content = {}, city = null) {
    const saved = (content.gallery || []).flatMap(property => {
      const location = property.location;
      if (!location?.locality || !localized(location.locality,'en')) return [];
      return [{id:location.localityId || 'area-' + normalize(localized(location.locality,'en')).replaceAll(' ','-'),
        kind:'locality',name:location.locality,cityId:location.cityId || '',city:localized(location.city,'en'),province:location.province || 'Punjab'}];
    });
    const nested=customPlaces(content).flatMap(place=>(place.localities||[]).map(area=>({
      ...(typeof area==='string'?{name:{en:area,ur:''}}:area),kind:'locality',cityId:place.id,city:place.city||localized(place.name,'en'),province:place.province||'Punjab'
    })));
    return unique([...customPlaces(content).filter(place => place.kind === 'locality'), ...nested, ...saved])
      .filter(place => sameCity(place,city) && matches(place,query));
  }
  function find(id,content={}) {
    return [...customPlaces(content),...(catalogue||[]),...(content.gallery||[]).map(cityFromProperty).filter(Boolean)]
      .find(place=>place?.id===id || normalize(place?.city)===normalize(id)) || null;
  }
  function attach(input, settings, kind) {
    if (!input) return {destroy(){},setValue(){}};
    input._jsaLocations?.destroy();
    const token = 'jsa-location-' + (++serial), popup = document.createElement('div');
    popup.className = 'location-options'; popup.id = token; popup.hidden = true;
    popup.setAttribute('role','listbox');
    (input.closest('dialog') || document.body).append(popup);
    input.setAttribute('role','combobox'); input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-expanded','false'); input.setAttribute('aria-controls', token);
    input.autocomplete = 'off'; input.spellcheck = false;
    let options = [], active = -1, generation = 0, destroyed = false, composing = false;
    const lang = () => read(settings.lang) === 'ur' ? 'ur' : 'en';
    const words = (en,ur) => lang() === 'ur' ? ur : en;
    const label = place => localized(place.name || place.city, lang());
    function position() {
      if (popup.hidden) return;
      const r=input.getBoundingClientRect(), viewport=window.visualViewport;
      const height=viewport?.height || innerHeight, top=viewport?.offsetTop || 0;
      const below=height+top-r.bottom-8, above=r.top-top-8;
      const up=below<160 && above>below, space=Math.max(80,Math.min(288,up?above:below));
      popup.style.position='fixed'; popup.style.width=Math.min(r.width,innerWidth-16)+'px';
      popup.style.left=Math.max(8,Math.min(r.left,innerWidth-popup.offsetWidth-8))+'px';
      popup.style.maxHeight=space+'px'; popup.style.top=up?Math.max(top+4,r.top-Math.min(popup.scrollHeight,space)-6)+'px':r.bottom+6+'px';
      popup.dir=lang()==='ur'?'rtl':'ltr';
    }
    function close() { generation++; popup.hidden=true; active=-1; input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant'); }
    function select(index) {
      const place=options[index]; if (!place) return;
      input.value=label(place); close();
      // Notify ordinary text listeners first: they may clear a prior location ID.
      // The selection callback then records the chosen place's structured ID.
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.dispatchEvent(new Event('change',{bubbles:true}));
      settings.onSelect?.(place);
      close(); input.focus({preventScroll:true});
    }
    function highlight(index) {
      active=index;
      [...popup.querySelectorAll('[role=option]')].forEach((item,i) => item.setAttribute('aria-selected',String(i===index)));
      const item=popup.querySelector('#'+token+'-'+index);
      if(item){input.setAttribute('aria-activedescendant',item.id); item.scrollIntoView({block:'nearest'});}
    }
    async function show() {
      if(destroyed||composing||input.disabled||input.readOnly) return;
      const request=++generation, query=input.value.trim(), content=read(settings.content)||{};
      popup.replaceChildren(); const waiting=document.createElement('div'); waiting.className='location-option-note';
      waiting.textContent=words('Loading suggestions…','تجاویز لوڈ ہو رہی ہیں…'); popup.append(waiting);
      popup.hidden=false; input.setAttribute('aria-expanded','true'); position();
      const list=kind==='city'?await cities(query,content):localities(query,content,read(settings.city));
      if(destroyed||request!==generation||document.activeElement!==input) return;
      options=list.slice(0,8); active=-1; popup.replaceChildren();
      if(settings.allowCustom && query.length>=2 && !list.some(place=>normalize(label(place))===normalize(query))){
        const selected=read(settings.city);
        options.push({id:'custom-'+normalize(query).replaceAll(' ','-'),kind:kind==='city'?'city':'locality',
          city:kind==='city'?query:typeof selected==='string'?selected:selected?.city||localized(selected?.name,'en'),
          cityId:kind==='locality'?(selected?.id||selected?.cityId||''):undefined,
          name:{en:query,ur:lang()==='ur'?query:''},province:'Punjab',district:'',custom:true});
      }
      options.forEach((place,i) => {
        const item=document.createElement('div'); item.id=token+'-'+i; item.className='location-option';
        item.setAttribute('role','option'); item.setAttribute('aria-selected','false');
        const title=document.createElement('strong'); title.textContent=(place.custom?words('Use: ','یہ نام استعمال کریں: '):'')+label(place); item.append(title);
        const secondary=place.district || (kind==='locality'?place.city:'');
        if(secondary){const sub=document.createElement('small');sub.textContent=secondary;item.append(sub);}
        item.addEventListener('pointerdown',event=>{event.preventDefault();select(i);});
        popup.append(item);
      });
      const note=document.createElement('div'); note.className='location-option-note';
      note.textContent=options.length?(list.length>8?words('Type more to narrow the list.','فہرست مختصر کرنے کے لیے مزید لکھیں۔'):words('Choose a suggestion or keep your typed name.','تجویز منتخب کریں یا اپنا لکھا ہوا نام رکھیں۔')):
        words('No saved match. You can type the location.','محفوظ فہرست میں نام نہیں ملا۔ آپ لوکیشن لکھ سکتے ہیں۔');
      popup.append(note);
      if(kind==='city') {
        const credit=document.createElement('a'); credit.className='location-option-credit';
        credit.href='https://www.geonames.org/'; credit.target='_blank'; credit.rel='noopener noreferrer';
        credit.textContent=words('City data: GeoNames · CC BY 4.0','شہروں کا ڈیٹا: GeoNames · CC BY 4.0');
        popup.append(credit);
      }
      position();
    }
    const onInput=()=>{if(!composing)show();};
    const onKey=event=>{
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){
        event.preventDefault(); if(popup.hidden){show();return;}
        if(options.length)highlight((active+(event.key==='ArrowDown'?1:-1)+options.length)%options.length);
      }else if(event.key==='Enter'&&!popup.hidden&&active>=0){event.preventDefault();select(active);}
      else if(event.key==='Escape'&&!popup.hidden){event.preventDefault();event.stopPropagation();close();}
      else if(event.key==='Tab')close();
    };
    const outside=event=>{if(event.target!==input&&!popup.contains(event.target))close();};
    const onBlur=()=>{setTimeout(()=>{if(document.activeElement!==input)close();},0);};
    const compositionStart=()=>{composing=true;}; const compositionEnd=()=>{composing=false;show();};
    input.addEventListener('focus',show); input.addEventListener('input',onInput); input.addEventListener('keydown',onKey); input.addEventListener('blur',onBlur);
    input.addEventListener('compositionstart',compositionStart); input.addEventListener('compositionend',compositionEnd);
    document.addEventListener('pointerdown',outside); window.addEventListener('resize',position); window.addEventListener('scroll',position,true);
    window.visualViewport?.addEventListener('resize',position);
    const api={
      setValue(value){input.value=typeof value==='string'?value:label(value||{});close();},
      destroy(){destroyed=true;close();popup.remove();input.removeEventListener('focus',show);input.removeEventListener('input',onInput);input.removeEventListener('keydown',onKey);input.removeEventListener('blur',onBlur);input.removeEventListener('compositionstart',compositionStart);input.removeEventListener('compositionend',compositionEnd);document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);window.visualViewport?.removeEventListener('resize',position);attached.delete(input);delete input._jsaLocations;}
    };
    input._jsaLocations=api; attached.set(input,api); return api;
  }
  new MutationObserver(()=>{for(const [input,api] of attached)if(!input.isConnected)api.destroy();}).observe(document.documentElement,{childList:true,subtree:true});
  window.JSA_LOCATIONS=Object.freeze({load,cities,localities,find,findCity:find,normalize,attachCity:(input,settings)=>attach(input,settings,'city'),attachLocality:(input,settings)=>attach(input,settings,'locality')});
})();
