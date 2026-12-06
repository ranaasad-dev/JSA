/* Shared public colour palettes. Saving them remains behind the existing admin login. */
((scope) => {
  'use strict';
  const freeze = Object.freeze;
  const defaults = freeze({brandColor:'#072b49',accent:'#dbb765',palette:'custom'});
  const preset = (id,en,ur,brandColor,accent) => freeze({id,label:freeze({en,ur}),brandColor,accent});
  const presets = freeze([
    preset('navy-gold','Original navy & gold','اصل نیوی اور سنہری','#072b49','#dbb765'),
    preset('classic-estate','Classic emerald & ivory','کلاسک زمردی اور آئیوری','#164d3b','#aa8137'),
    preset('emerald-gold','Emerald & gold','زمردی اور سنہری','#064e3b','#d7b56d'),
    preset('forest-cream','Forest & cream','گہرا سبز اور کریم','#294c36','#d7cba8'),
    preset('burgundy-gold','Burgundy & gold','برگنڈی اور سنہری','#641e36','#dab871'),
    preset('charcoal-copper','Charcoal & copper','چارکول اور تانبئی','#292d32','#c9956b'),
    preset('royal-blue','Royal blue & pearl','رائل بلیو اور موتی','#203c70','#c6d4ee'),
    preset('teal-sand','Teal & sand','ٹیل اور ریتلا','#14575b','#dec499'),
    preset('plum-silver','Plum & silver','جامنی اور سلور','#503752','#c6bccb')
  ]);
  const byId = new Map(presets.map(item=>[item.id,item]));
  const ids = freeze(['custom',...presets.map(item=>item.id)]);
  const hex = value => typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value);
  const object = value => value!==null && typeof value==='object' && !Array.isArray(value);
  const rgb = color => [1,3,5].map(start=>parseInt(color.slice(start,start+2),16));
  const color = channels => '#'+channels.map(value=>Math.round(Math.min(255,Math.max(0,value))).toString(16).padStart(2,'0')).join('');
  function mix(first,second,amount) {
    const a=rgb(first),b=rgb(second);
    return color(a.map((value,index)=>value+(b[index]-value)*amount));
  }
  function luminance(value) {
    const channels=rgb(value).map(channel=>{const n=channel/255;return n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4)});
    return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
  }
  function contrast(first,second) {
    const a=luminance(first),b=luminance(second);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  }
  function readableText(background) {
    const value=hex(background)?background:defaults.brandColor;
    return contrast('#ffffff',value)>=contrast('#000000',value)?'#ffffff':'#000000';
  }
  const minimumContrast=(foreground,backgrounds)=>Math.min(...backgrounds.map(background=>contrast(foreground,background)));
  function readable(candidate,backgrounds,ratio=4.5) {
    if(minimumContrast(candidate,backgrounds)>=ratio)return candidate;
    const dark='#000000',light='#ffffff';
    const target=minimumContrast(dark,backgrounds)>=minimumContrast(light,backgrounds)?dark:light;
    // Backgrounds in one palette have similar luminance; the endpoint always
    // has enough contrast. Small steps avoid rounding below the target ratio.
    for(let amount=.01;amount<1;amount+=.01){const adjusted=mix(candidate,target,amount);if(minimumContrast(adjusted,backgrounds)>=ratio)return adjusted}
    return target;
  }
  function darkenTo(value,limit) {
    if(luminance(value)<=limit)return value;
    for(let amount=.01;amount<1;amount+=.01){const adjusted=mix(value,'#000000',amount);if(luminance(adjusted)<=limit)return adjusted}
    return '#000000';
  }
  function normalize(appearance) {
    if(!object(appearance))throw Error('Invalid appearance settings. / تھیم کی ترتیب درست نہیں۔');
    appearance.palette??=defaults.palette;
    // Preserve colours in older backups that used an unrecognised preset name.
    if(typeof appearance.palette==='string'&&!ids.includes(appearance.palette))appearance.palette='custom';
    appearance.brandColor??=defaults.brandColor;
    appearance.accent??=defaults.accent;
    return appearance;
  }
  function validate(appearance) {
    if(!object(appearance)||!ids.includes(appearance.palette)||!hex(appearance.brandColor)||!hex(appearance.accent))
      throw Error('Choose a valid colour theme and colours. / درست تھیم اور رنگ منتخب کریں۔');
    return appearance;
  }
  function setPreset(appearance,id) {
    if(!object(appearance)||!ids.includes(id))throw Error('Unknown colour theme. / یہ تھیم دستیاب نہیں۔');
    if(id!=='custom'){
      const selected=byId.get(id);
      appearance.brandColor=selected.brandColor;
      appearance.accent=selected.accent;
    }
    appearance.palette=id;
    return appearance;
  }
  function resolve(appearance) {
    const selected=byId.get(appearance?.palette);
    if(selected)return selected;
    return {
      id:'custom',
      brandColor:hex(appearance?.brandColor)?appearance.brandColor.toLowerCase():defaults.brandColor,
      accent:hex(appearance?.accent)?appearance.accent.toLowerCase():defaults.accent
    };
  }
  function tokens(appearance,mode='light') {
    const selected=resolve(appearance),brand=selected.brandColor,accent=selected.accent,dark=mode==='dark';
    let bg=dark?darkenTo(mix(brand,'#000000',.52),.025):mix(mix('#ffffff',brand,.025),accent,.025);
    let card=dark?darkenTo(mix(brand,'#202620',.47),.055):'#ffffff';
    let text=dark?mix('#ffffff',brand,.035):mix(brand,'#000000',.48);
    let muted=dark?mix('#ffffff',brand,.28):mix(brand,'#ffffff',.29);
    let line=dark?mix(card,'#ffffff',.18):mix(bg,brand,.18);
    let soft=dark?mix(card,brand,.14):mix(bg,brand,.035);
    let deep=darkenTo(mix(brand,'#000000',.65),.035);
    let glow=darkenTo(mix(brand,'#ffffff',.12),.075);
    let lightAccent=mix(accent,'#ffffff',.28);
    // These presets preserve the established public/admin colour families.
    if(selected.id==='navy-gold'||(selected.id==='custom'&&brand===defaults.brandColor&&accent===defaults.accent)){
      bg=dark?'#071c2c':'#faf8f2';card=dark?'#102b3f':'#ffffff';
      text=dark?'#f5f2e9':'#102e42';muted=dark?'#c1cbd1':'#536573';
      line=dark?'#30485a':'#dcdedb';soft=dark?'#163448':'#f3f1e9';
      deep='#031b30';glow='#174c75';lightAccent='#f4db9a';
    }
    if(selected.id==='classic-estate'){
      bg=dark?'#0d2019':'#f5f5ef';card=dark?'#163027':'#fffefa';
      text=dark?'#edf1e9':'#193b31';muted=dark?'#b0c3b5':'#65756c';
      line=dark?'#344c3f':'#dce3d9';soft=dark?'#1b352b':'#f0f3ec';
      deep='#10291f';glow='#164d3b';lightAccent='#d6b970';
    }
    const surfaces=[bg,card,soft];
    text=readable(text,surfaces);
    muted=readable(muted,surfaces);
    const onBrand=readableText(brand);
    const onAccent=readableText(accent);
    // One foreground must work on both ends of every accent gradient.
    lightAccent=readable(lightAccent,[onAccent]);
    const overlayAlpha={strong:'f0',mid:'e0',faint:'d1',base:'db'};
    // The photo may be pure white. Include the least opaque overlay over that
    // worst-case image when choosing all hero foregrounds, not just the solid
    // hero colours. Stronger/nested overlays can only make that surface darker.
    const photoHighlight=mix('#ffffff',deep,parseInt(overlayAlpha.faint,16)/255);
    const heroSurfaces=[deep,glow,photoHighlight];
    const heroText=readable('#ffffff',heroSurfaces);
    const heroMuted=readable(mix('#ffffff',deep,.18),heroSurfaces);
    const heroAccent=readable(lightAccent,heroSurfaces);
    const accentText=readable(accent,surfaces);
    return freeze({
      '--navy':brand,'--deep':deep,'--gold':accent,'--gold-light':lightAccent,
      '--bg':bg,'--card':card,'--text':text,'--muted':muted,'--line':line,
      '--on-brand':onBrand,'--on-accent':onAccent,'--accent-text':accentText,
      '--focus':readable(accent,surfaces,3),'--surface-soft':soft,
      '--border-strong':readable(line,surfaces,3),
      '--hero-glow':glow,'--hero-text':heroText,'--hero-muted':heroMuted,'--hero-accent':heroAccent,
      '--hero-overlay-strong':deep+overlayAlpha.strong,'--hero-overlay-mid':deep+overlayAlpha.mid,
      '--hero-overlay-faint':deep+overlayAlpha.faint,'--hero-overlay-base':deep+overlayAlpha.base,
      '--service-start':card,'--service-end':soft,'--service-edge':accentText,
      '--service-shadow':dark?mix(bg,'#000000',.32):mix(line,bg,.35),
      '--icon-bg':lightAccent,'--icon-fg':onAccent,'--icon-line':accentText,
      '--image-surface':dark?mix(card,deep,.45):mix(bg,brand,.08),
      '--overlay':deep+'e8','--shadow-soft':deep+(dark?'45':'16'),
      '--shadow-strong':deep+(dark?'85':'50')
    });
  }
  function apply(element,appearance,mode='light') {
    if(!element?.style?.setProperty)throw Error('A theme target element is required.');
    const value=tokens(appearance,mode);
    for(const [key,color]of Object.entries(value))element.style.setProperty(key,color);
    element.setAttribute('data-palette',resolve(appearance).id);
    element.setAttribute('data-palette-mode',mode==='dark'?'dark':'light');
    return value;
  }
  const api=freeze({presets,ids,defaults,setPreset,tokens,apply,normalize,validate,readableText});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(scope)scope.JSA_THEME=api;
})(typeof window!=='undefined'?window:globalThis);
