const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const Theme=require('../assets/js/public-theme.js');

const rgb=hex=>[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16));
function luminance(hex){const values=rgb(hex).map(channel=>{const value=channel/255;return value<=.04045?value/12.92:((value+.055)/1.055)**2.4});return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
function contrast(a,b){const first=luminance(a),second=luminance(b);return(Math.max(first,second)+.05)/(Math.min(first,second)+.05);}
function composite(foreground,background){const alpha=parseInt(foreground.slice(7),16)/255,a=rgb(foreground),b=rgb(background);return '#'+a.map((channel,index)=>Math.round(channel*alpha+b[index]*(1-alpha)).toString(16).padStart(2,'0')).join('');}
function target(){return{style:{values:new Map(),setProperty(key,value){this.values.set(key,value)}},attributes:{},setAttribute(key,value){this.attributes[key]=value}}}

test('nine independent public presets retain existing IDs and add the classic admin colours',()=>{
  assert.equal(Theme.presets.length,9);
  for(const id of ['navy-gold','emerald-gold','forest-cream','burgundy-gold','charcoal-copper','royal-blue','teal-sand','plum-silver','classic-estate'])assert.ok(Theme.ids.includes(id));
  assert.equal(new Set(Theme.presets.map(p=>p.brandColor)).size,9);
  assert.deepEqual(Theme.presets.find(p=>p.id==='classic-estate'),{id:'classic-estate',label:{en:'Classic emerald & ivory',ur:'کلاسک زمردی اور آئیوری'},brandColor:'#164d3b',accent:'#aa8137'});
  for(const preset of Theme.presets){assert.ok(preset.label.en);assert.ok(preset.label.ur);assert.ok(Object.isFrozen(preset));}
});

test('preset selection changes only the colour fields and custom keeps the selected colours',()=>{
  const appearance={defaultTheme:'dark',defaultLanguage:'ur',font:'modern',fontSize:19,menuLayout:'vertical',palette:'custom',brandColor:'#123456',accent:'#abcdef'};
  const others={...appearance};delete others.palette;delete others.brandColor;delete others.accent;
  for(const preset of Theme.presets){Theme.setPreset(appearance,preset.id);assert.equal(appearance.brandColor,preset.brandColor);assert.equal(appearance.accent,preset.accent);assert.equal(appearance.palette,preset.id);const copy={...appearance};delete copy.palette;delete copy.brandColor;delete copy.accent;assert.deepEqual(copy,others);Theme.validate(appearance);}
  const last={...appearance};Theme.setPreset(appearance,'custom');assert.deepEqual(appearance,{...last,palette:'custom'});
  assert.throws(()=>Theme.setPreset(appearance,'invalid'));assert.equal(appearance.palette,'custom');
});

test('normalization preserves legacy colours and other preferences without trusting unknown palette identifiers',()=>{
  const legacy={palette:'older-special-theme',brandColor:'#123456',accent:'#fedcba',defaultTheme:'dark'};
  assert.equal(Theme.normalize(legacy),legacy);
  assert.deepEqual(legacy,{palette:'custom',brandColor:'#123456',accent:'#fedcba',defaultTheme:'dark'});
  const empty={};Theme.normalize(empty);assert.deepEqual(empty,Theme.defaults);
  for(const value of ['red','#fff','#abcd00; color:red','url(https://example.com/image)','#00000000',{},null])assert.throws(()=>Theme.validate({palette:'custom',brandColor:value,accent:'#ffffff'}));
  for(const palette of ['invalid',{},[],null,0])assert.throws(()=>Theme.validate({palette,brandColor:'#000000',accent:'#ffffff'}));
});

const appearances=[...Theme.presets.map(p=>({...p,palette:p.id})),
  ...['#000000','#ffffff','#777777','#ff0000','#00ff00','#0000ff'].flatMap(brandColor=>['#000000','#ffffff','#767676','#ffff00'].map(accent=>({palette:'custom',brandColor,accent})))];
test('every preset and extreme custom palette keeps text and controls readable in light and dark modes',()=>{
  for(const appearance of appearances)for(const mode of ['light','dark']){
    const tokens=Theme.tokens(appearance,mode),label=appearance.palette+' '+appearance.brandColor+'/'+appearance.accent+' '+mode;
    const check=(fg,bg,min=4.5)=>assert.ok(contrast(tokens[fg],tokens[bg])>=min,`${label}: ${fg} on ${bg}: ${contrast(tokens[fg],tokens[bg]).toFixed(3)}`);
    for(const bg of ['--bg','--card','--surface-soft','--service-start','--service-end'])for(const fg of ['--text','--muted','--accent-text'])check(fg,bg);
    check('--on-brand','--navy');check('--on-accent','--gold');check('--on-accent','--gold-light');check('--icon-fg','--icon-bg');
    for(const bg of ['--deep','--hero-glow'])for(const fg of ['--hero-text','--hero-muted','--hero-accent'])check(fg,bg);
    for(const bg of ['--bg','--card','--surface-soft']){check('--focus',bg,3);check('--border-strong',bg,3);}
  }
});

test('hero foregrounds remain readable over bright/dark photographs and nested CTA overlays',t=>{
  let worst={ratio:Infinity,label:''};
  for(const appearance of appearances)for(const mode of ['light','dark']){
    const tokens=Theme.tokens(appearance,mode);
    for(const name of ['strong','mid','faint','base'])for(const photo of ['#ffffff','#000000']){
      const background=composite(tokens['--hero-overlay-'+name],photo);
      const nested=composite(tokens['--hero-overlay-base'],background);
      for(const surface of [background,nested])for(const key of ['--hero-text','--hero-muted','--hero-accent']){
        const ratio=contrast(tokens[key],surface),label=`${appearance.palette} ${appearance.brandColor}/${appearance.accent} ${mode}, ${key}, ${name} over ${photo}${surface===nested?' + nested CTA':''}`;
        if(ratio<worst.ratio)worst={ratio,label};
        assert.ok(ratio>=4.5,`${label}: ${ratio.toFixed(4)}`);
      }
    }
  }
  t.diagnostic(`Lowest photo-overlay contrast: ${worst.ratio.toFixed(4)}:1 (${worst.label})`);
});

test('all themes have the same safe token set and brand colours are preserved',()=>{
  const keys=Object.keys(Theme.tokens(Theme.defaults,'light')).sort();
  for(const appearance of appearances)for(const mode of ['light','dark']){
    const tokens=Theme.tokens(appearance,mode);assert.deepEqual(Object.keys(tokens).sort(),keys);
    for(const [key,value]of Object.entries(tokens)){assert.match(key,/^--[a-z-]+$/);assert.match(value,/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/);}
    assert.equal(tokens['--navy'],appearance.brandColor);assert.equal(tokens['--gold'],appearance.accent);
  }
  assert.equal(Theme.tokens({palette:'navy-gold'},'light')['--bg'],'#faf8f2');
  assert.equal(Theme.tokens({palette:'classic-estate'},'dark')['--bg'],'#0d2019');
});

test('repeat application replaces the full palette without affecting the mode or unrelated styles',()=>{
  const element=target();element.style.setProperty('--unrelated-control','retained');element.setAttribute('data-theme','dark');
  Theme.apply(element,{palette:'burgundy-gold'},'dark');
  Theme.apply(element,{palette:'classic-estate'},'light');
  const expected=Theme.tokens({palette:'classic-estate'},'light');
  for(const [key,value]of Object.entries(expected))assert.equal(element.style.values.get(key),value);
  assert.equal(element.style.values.get('--unrelated-control'),'retained');assert.equal(element.attributes['data-theme'],'dark');
  assert.equal(element.attributes['data-palette'],'classic-estate');assert.equal(element.attributes['data-palette-mode'],'light');
  const preview=target();Theme.apply(preview,{palette:'royal-blue'},'dark');assert.equal(element.attributes['data-palette'],'classic-estate');
});

test('runtime falls back safely for absent, stale and malformed values',()=>{
  const normal=Theme.tokens(Theme.defaults,'light');
  for(const invalid of [null,undefined,{},42,{palette:'custom',brandColor:'bad',accent:'url(unsafe)'},{palette:'unknown'}])assert.deepEqual(Theme.tokens(invalid,'unknown'),normal);
  assert.equal(Theme.tokens({palette:'navy-gold',brandColor:'#ffffff',accent:'#000000'})['--navy'],'#072b49');
  assert.equal(Theme.tokens({palette:'legacy',brandColor:'#123456',accent:'#abcdef'})['--navy'],'#123456');
});

test('separate admin-edited button colours get the more readable black or white foreground',()=>{
  for(const background of ['#000000','#ffffff','#767676','#777777','#ff0000','#00ff00','#0000ff']){
    const foreground=Theme.readableText(background);assert.ok(['#000000','#ffffff'].includes(foreground));assert.ok(contrast(foreground,background)>=4.5);
  }
  assert.equal(Theme.readableText('not-a-colour'),Theme.readableText(Theme.defaults.brandColor));
});

test('browser export does not read storage or mutate a document on load',()=>{
  const writes=[];const context={window:{},document:new Proxy({},{get(){throw Error('unexpected document access')}})};
  Object.defineProperty(context.window,'localStorage',{get(){throw Error('unexpected storage access')}});
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/js/public-theme.js'),'utf8'),context);
  assert.equal(context.window.JSA_THEME.presets.length,9);
  const node={style:{setProperty:(key,value)=>writes.push([key,value])},setAttribute(){}};
  context.window.JSA_THEME.apply(node,{palette:'navy-gold'},'light');assert.ok(writes.length>20);
});
