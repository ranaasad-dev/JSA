'use strict';
// The actual Edge handler is imported below. Every outgoing request is a local
// fixture; these checks never contact Supabase or the deployed Netlify site.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const edge=import(pathToFileURL(path.join(root,'netlify/edge-functions/share-preview.js')).href);
const stamp='2026-12-11T12:30:00.000000+00:00';
const copy=value=>JSON.parse(JSON.stringify(value));
const bi=(en,ur=en)=>({en,ur});
const row=()=>({seo:{title:bi('Joyia Estate Advisor','جوئیہ اسٹیٹ ایڈوائزر'),description:bi('Find property and contact us.','پراپرٹی تلاش کریں اور رابطہ کریں۔'),shareImage:'https://images.example.test/new-poster.jpg'},brand:bi('Joyia'),language:'en',controls:{siteEnabled:true,pageHome:true},updated_at:stamp});
const document=(page='index.html')=>'<!doctype html><html><head><meta charset="utf-8"><title>Old title</title><meta name="description" content="Old description"><meta property="og:title" content="Old"><meta property="og:image" content="https://old.example.test/deleted.jpg"><meta property="og:image:width" content="999"><meta name="twitter:image" content="https://old.example.test/deleted.jpg"><meta name="twitter:card" content="summary"><link rel="canonical" href="https://jsa-properties.netlify.app/'+(page==='index.html'?'':page)+'"></head><body><main id="keep">Normal page</main><script>window.keep=true;</script></body></html>';
const meta=(html,key)=>{const match=html.match(new RegExp('<meta\\s+(?:property|name)="'+key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"\\s+content="([^"]*)"'));return match?.[1]??null;};
async function fixture(t,{data=row(),html=document(),status=200,headers={},failure,fetchImpl}={}){
 const {default:handler,config}=await edge;const requests=[];let calls=0;
 const prior=global.fetch;
 global.fetch=async(url,options)=>{requests.push({url:String(url),options});if(fetchImpl)return fetchImpl(url,options);if(failure)throw failure;return new Response(JSON.stringify([data]),{status:200,headers:{'content-type':'application/json'}});};
 t.after(()=>{global.fetch=prior;});
 const request=(suffix='/?jsa_share_check=1',head={},method='GET')=>new Request('https://jsa-properties.netlify.app'+suffix,{method,headers:head});
 const response=()=>new Response(html,{status,headers:{'content-type':'text/html; charset=utf-8','etag':'"old"','cache-control':'public,max-age=500','content-length':'12','x-original':'kept',...headers}});
 const run=async(req=request())=>{const original=response();const result=await handler(req,{next:async()=>{calls++;return original;}});return {result,original};};
 return {run,handler,request,requests,config,get calls(){return calls;}};
}

test('shared public Supabase configuration still works in the browser and Edge runtime',async()=>{
 const context={window:{}};vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(root,'assets/js/supabase-config.js'),'utf8'),context);
 await edge;assert.equal(global.JSA_CONFIG.url,context.window.JSA_CONFIG.url);assert.equal(global.JSA_CONFIG.key,context.window.JSA_CONFIG.key);assert.equal(Object.isFrozen(context.window.JSA_CONFIG),true);assert.ok(global.JSA_CONFIG.key.startsWith('sb_publishable_'));
});
test('only the six public document families are routed; unexpected errors fail open',async()=>{
 const {config}=await edge;assert.equal(config.onError,'bypass');assert.deepEqual(config.method,['GET','HEAD']);
 assert.equal(config.path.length,19);for(const path of ['/', '/index','/index.html','/gallery/','/gallery.html','/advertisements','/owner','/office/','/contact.html'])assert.ok(config.path.includes(path));
 assert.ok(config.path.every(path=>!path.includes('*')&&!path.includes('admin')&&!path.includes('assets')));assert.equal(config.cache,undefined);
});
test('ordinary browsing, HEAD, POST and unrelated paths bypass without a database or origin read',async t=>{
 const f=await fixture(t);
 for(const req of [f.request('/',{'user-agent':'Mozilla/5.0','netlify-agent-category':'browser'}),f.request('/',{'user-agent':'Mozilla/5.0 Instagram/123','netlify-agent-category':'browser'}),f.request('/?jsa_share_check=0'),f.request('/admin/index.html?jsa_share_check=1'),f.request('/assets/site.css?jsa_share_check=1'),f.request('/?jsa_share_check=1',{},'HEAD'),f.request('/?jsa_share_check=1',{},'POST')])assert.equal((await f.run(req)).result,undefined);
 assert.equal(f.requests.length,0);assert.equal(f.calls,0);
});
test('Netlify preview/crawler categories and known social User-Agents are recognized case-insensitively',async t=>{
 const f=await fixture(t);
 for(const headers of [{'Netlify-Agent-Category':'page-preview;general'},{'netlify-agent-category':'crawler;social'},{'netlify-agent-category':'CRAWLER;general'},{'User-Agent':'WhatsApp/2.25'},{'User-Agent':'facebookexternalhit/1.1'},{'User-Agent':'TwitterBot'},{'User-Agent':'LinkedInBot/1.0'},{'User-Agent':'TelegramBot (like TwitterBot)'},{'User-Agent':'Discordbot/2.0'}]){
  const {result}=await f.run(f.request('/',headers));assert.equal(result.headers.get('x-jsa-share-preview'),'published');await result.text();
 }
 assert.equal(f.requests.length,9);
});
test('forced admin verification returns published server HTML and reads only current public settings',async t=>{
 const f=await fixture(t);const {result}=await f.run(f.request('/?jsa_share_check=1&url=https://evil.example',{Cookie:'admin-session=secret',Authorization:'Bearer secret'}));const html=await result.text();
 assert.equal(result.headers.get('X-JSA-Share-Preview'),'published');assert.equal(result.headers.get('X-JSA-Share-Version'),stamp);
 assert.equal(meta(html,'og:image'),'https://images.example.test/new-poster.jpg');assert.equal(meta(html,'twitter:image'),'https://images.example.test/new-poster.jpg');assert.equal(meta(html,'og:title'),'Joyia Estate Advisor');assert.equal(meta(html,'og:url'),'https://jsa-properties.netlify.app/');
 assert.ok(html.includes('<main id="keep">Normal page</main>'));assert.ok(!html.includes('old.example.test'));assert.ok(!html.includes('secret'));
 assert.equal(f.requests.length,1);const {url,options}=f.requests[0],u=new URL(url);assert.equal(u.origin,global.JSA_CONFIG.url);assert.equal(u.pathname,'/rest/v1/jsa_content');assert.equal(u.searchParams.get('id'),'eq.website');assert.equal(u.searchParams.get('limit'),'1');assert.equal(u.searchParams.get('select'),'seo:content->seo,brand:content->brand,language:content->appearance->>defaultLanguage,controls:content->featureControls,updated_at');
 assert.deepEqual(Object.keys(options.headers).sort(),['Accept','apikey']);assert.equal(options.headers.apikey,global.JSA_CONFIG.key);assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.ok(options.signal instanceof AbortSignal);
});
test('each page alias keeps its canonical page while ignoring property and check query parameters',async t=>{
 const f=await fixture(t,{html:document('gallery.html')});
 for(const suffix of ['/gallery','/gallery.html','/gallery/']){const {result}=await f.run(f.request(suffix+'?jsa_share_check=1&property=PRIVATE-HIDDEN-ID'));const html=await result.text();assert.equal(meta(html,'og:title'),'Properties | Joyia Estate Advisor');assert.equal(meta(html,'og:url'),'https://jsa-properties.netlify.app/gallery.html');assert.ok(!html.includes('PRIVATE-HIDDEN-ID'));}
});
test('a new published image/version is read on the next check without a deployment or stale metadata cache',async t=>{
 let current=row();const f=await fixture(t,{fetchImpl:async()=>new Response(JSON.stringify([current]),{headers:{'content-type':'application/json'}})});
 let result=(await f.run()).result;assert.equal(meta(await result.text(),'og:image'),current.seo.shareImage);
 current=copy(current);current.seo.shareImage='https://images.example.test/replacement.jpg';current.updated_at='2026-12-11T13:00:00Z';
 result=(await f.run()).result;assert.equal(result.headers.get('X-JSA-Share-Version'),current.updated_at);assert.equal(meta(await result.text(),'og:image'),current.seo.shareImage);assert.equal(f.requests.length,2);
});
test('admin default Urdu language is used and uploaded title/description are escaped as text',async t=>{
 const data=row();data.language='ur';data.seo.title.ur='جوئیہ <script>alert("x")</script> & کاروبار';data.seo.description.ur='" onload="evil" >تفصیلات';data.seo.shareImageAlt=bi('Alt','تصویر <b>');
 const f=await fixture(t,{data});const html=await (await f.run()).result.text();assert.equal(meta(html,'og:locale'),'ur_PK');assert.ok(html.includes('جوئیہ &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; کاروبار'));assert.ok(!html.includes('<script>alert("x")</script>'));assert.equal(meta(html,'og:image:alt'),'تصویر &lt;b&gt;');
});
test('duplicate and differently quoted metadata is replaced without altering script/style/comment strings',async t=>{
 const untouched=`<script>const sample = '<meta property="og:image" content="script-string">';const end = '</head>';</script><style>.x::before{content:'<meta name="twitter:image">'}</style><!-- <meta property="og:image" content="comment"> -->`;
 const html=document().replace('<title>Old title</title>',untouched+`<title>Old title</title><META CONTENT='duplicate' PROPERTY='OG:IMAGE'><meta name=og:image content=other><meta property='o&#103;:image' content='encoded'><meta name='twitter:image:alt' content='Old alt'><link rel='canonical alternate' href='https://jsa-properties.netlify.app/'>`);
 const f=await fixture(t,{html});const result=await (await f.run()).result.text();assert.ok(result.includes(untouched));assert.ok(!result.includes("CONTENT='duplicate'"));assert.ok(!result.includes('content=other'));assert.ok(!result.includes("content='encoded'"));assert.equal((result.match(/<meta property="og:image" content="https:\/\/images.example.test\/new-poster.jpg">/g)||[]).length,1);assert.equal((result.match(/<link rel="canonical"/g)||[]).length,1);
});
test('relative bundled image URLs resolve on the canonical site; complete dimensions are emitted only when valid',async t=>{
 const data=row();data.seo.shareImage='assets/images/share-preview.jpg';data.seo.shareImageWidth=1200;data.seo.shareImageHeight=630;
 const f=await fixture(t,{data,html:document('owner.html')});const html=await (await f.run(f.request('/owner?jsa_share_check=1'))).result.text();assert.equal(meta(html,'og:image'),'https://jsa-properties.netlify.app/assets/images/share-preview.jpg');assert.equal(meta(html,'og:image:width'),'1200');assert.equal(meta(html,'og:image:height'),'630');assert.equal(meta(html,'og:title'),'Owner profile | Joyia Estate Advisor');
});
test('missing dimensions remove stale width/height and a deliberately blank image removes every image tag',async t=>{
 const data=row();data.seo.shareImage='';const f=await fixture(t,{data});const result=(await f.run()).result;assert.equal(result.headers.get('X-JSA-Share-Preview'),'published');const html=await result.text();assert.equal(meta(html,'og:image'),null);assert.equal(meta(html,'twitter:image'),null);assert.equal(meta(html,'og:image:width'),null);assert.equal(meta(html,'twitter:card'),'summary');
});
for(const value of ['javascript:alert(1)','data:image/svg+xml,<svg/>','https://name:password@images.example.test/a.jpg','//images.example.test/a.jpg','https://images.example.test/a.jpg\r\nInjected:x','https://images.example.test/a.jpg#fragment'])test('invalid share image fails safely: '+value.slice(0,45),async t=>{
 const data=row();data.seo.shareImage=value;const f=await fixture(t,{data});const result=(await f.run()).result;assert.equal(result.headers.get('X-JSA-Share-Preview'),'fallback');const html=await result.text();assert.ok(html.includes('<main id="keep">Normal page</main>'));assert.ok(!html.includes(value));assert.equal(f.requests.length,1);
});
test('turned-off site or page cannot emit its configured poster/title in crawler metadata',async t=>{
 const data=row();data.controls.pageProperties=false;data.seo.title.en='Do not share hidden title';const f=await fixture(t,{data,html:document('gallery.html')});const result=(await f.run(f.request('/gallery?jsa_share_check=1'))).result;assert.equal(result.headers.get('X-JSA-Share-Preview'),'fallback');const html=await result.text();assert.equal(meta(html,'og:image'),null);assert.equal(meta(html,'robots'),'noindex, nofollow');assert.ok(!html.includes('Do not share hidden title'));
});
test('transformed responses cannot reuse the static ETag/content length/encoding or cache stale settings',async t=>{
 const f=await fixture(t,{headers:{'content-encoding':'gzip','last-modified':'Wed, 10 Dec 2025 10:00:00 GMT','expires':'Wed, 10 Dec 2030 10:00:00 GMT'}});const result=(await f.run()).result;
 for(const name of ['etag','content-length','content-encoding','last-modified','expires'])assert.equal(result.headers.get(name),null);
 for(const name of ['cache-control','cdn-cache-control','netlify-cdn-cache-control'])assert.equal(result.headers.get(name),'no-store');assert.equal(result.headers.get('x-original'),'kept');assert.equal(result.headers.get('content-type'),'text/html; charset=utf-8');await result.text();
});
test('redirects, errors and non-HTML responses pass through without a Supabase call',async t=>{
 const {default:handler}=await edge;const prior=global.fetch;let calls=0;global.fetch=async()=>{calls++;throw Error('Unexpected fetch');};t.after(()=>{global.fetch=prior;});
 for(const original of [new Response('',{status:301,headers:{Location:'/gallery.html'}}),new Response('not found',{status:404,headers:{'content-type':'text/html'}}),new Response('json',{headers:{'content-type':'application/json'}}),new Response(null,{status:304})])assert.equal(await handler(new Request('https://jsa-properties.netlify.app/gallery?jsa_share_check=1'),{next:async()=>original}),original);
 assert.equal(calls,0);
});
for(const mode of ['network','HTTP','non-JSON','malformed JSON','missing row','invalid SEO','invalid controls','invalid stamp','oversized response'])test('read failure returns usable fallback HTML: '+mode,async t=>{
 let data=row();if(mode==='invalid SEO')data.seo=[];if(mode==='invalid controls')data.controls={siteEnabled:'false'};if(mode==='invalid stamp')data.updated_at='bad\r\nheader';
 const f=await fixture(t,{fetchImpl:async()=>{
  if(mode==='network')throw Error('Offline');
  const status=mode==='HTTP'?503:200;const body=mode==='malformed JSON'?'{broken':mode==='missing row'?'[]':JSON.stringify([data]);
  return new Response(body,{status,headers:{'content-type':mode==='non-JSON'?'text/html':'application/json',...(mode==='oversized response'?{'content-length':'99999999'}:{})}});
 }});
 const result=(await f.run()).result;assert.equal(result.status,200);assert.equal(result.headers.get('X-JSA-Share-Preview'),'fallback');assert.equal(result.headers.get('X-JSA-Share-Version'),null);assert.ok((await result.text()).includes('<main id="keep">Normal page</main>'));
});
test('size limit also applies to a chunked JSON response without Content-Length',async t=>{
 const f=await fixture(t,{fetchImpl:async()=>new Response(' '.repeat(70*1024),{headers:{'content-type':'application/json'}})});const result=(await f.run()).result;assert.equal(result.headers.get('X-JSA-Share-Preview'),'fallback');await result.text();
});
test('request deadline aborts a stalled settings body after headers already arrived',{timeout:10000},async t=>{
 let canceled=false;const f=await fixture(t,{fetchImpl:async()=>new Response(new ReadableStream({cancel(){canceled=true;}}),{headers:{'content-type':'application/json'}})});
 const started=Date.now(),result=(await f.run()).result;assert.ok(Date.now()-started<7000);assert.equal(canceled,true);assert.equal(result.headers.get('X-JSA-Share-Preview'),'fallback');assert.ok((await result.text()).includes('Normal page'));
});
test('malformed HTML remains usable and cannot be labeled as a successful generated preview',async t=>{
 const f=await fixture(t,{html:'<html><body>No head, but keep this body.</body></html>'});const result=(await f.run()).result;assert.equal(result.headers.get('X-JSA-Share-Preview'),'fallback');assert.equal(await result.text(),'<html><body>No head, but keep this body.</body></html>');
});
