'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const features = require('../assets/js/feature-controls.js');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));

function sharedModel() {
  const context = { window: {}, URL };
  vm.runInNewContext(read('assets/js/feature-controls.js'), context);
  vm.runInNewContext(read('assets/js/site-content.js'), context);
  vm.runInNewContext(read('assets/js/content-model.js'), context);
  return context.window;
}

test('the browser and Node exports expose the same control contract', () => {
  const context = { window: {}, URL };
  vm.runInNewContext(read('assets/js/feature-controls.js'), context);
  for (const key of ['raw','enabled','set','normalize','validate','pageKey','pageEnabled','canNavigate','firstEnabledPage']) {
    assert.equal(typeof context.window.JSA_FEATURES[key], 'function');
    assert.equal(typeof features[key], 'function');
  }
  assert.ok(features.catalog.length >= 63);
  assert.equal(new Set(features.catalog.map(item => item.key)).size, features.catalog.length);
  const groups = new Set(features.groups.map(group => group.id));
  for (const item of features.catalog) {
    assert.ok(groups.has(item.group), item.key);
    assert.ok(item.label.en && item.label.ur && item.description.en && item.description.ur, item.key);
    const visit = (key, stack = []) => {
      assert.ok(!stack.includes(key), 'Dependency cycle: ' + key);
      const current = features.catalog.find(entry => entry.key === key);
      assert.ok(current, key);
      current.parents.forEach(parent => visit(parent, [...stack, key]));
    };
    visit(item.key);
  }
});

test('old published content keeps its data and existing alias preferences', () => {
  const { JSA_MODEL: model, SITE_CONTENT } = sharedModel();
  const original = copy(SITE_CONTENT);
  original.announcement = { enabled: false, headline: { en:'News', ur:'اعلان' }, text:{en:'Saved',ur:'محفوظ'}, speed:25 };
  original.whatsappButton = { visible:false,shape:'pill',icon:'whatsapp',color:'#176044',position:'right' };
  const before = JSON.stringify(original);
  const normalized = model.validate(model.normalize(original));
  assert.equal(JSON.stringify(original), before, 'Shared normalization must not mutate supplied content.');
  assert.deepEqual(copy(normalized.gallery), original.gallery);
  for(const [key,value] of Object.entries(original.remembrance)) assert.deepEqual(copy(normalized.remembrance[key]),value,'Existing memorial data must stay intact: '+key);
  assert.equal(features.raw(normalized,'announcements'), false);
  assert.equal(features.raw(normalized,'floatingWhatsApp'), false);
  assert.equal(features.raw(normalized,'officeClock'), true);
  for (const item of features.catalog.filter(entry => !entry.aliasPath)) assert.equal(features.raw(normalized,item.key), true,item.key);
  assert.equal(Object.keys(normalized.featureControls).length,features.catalog.filter(item=>!item.aliasPath).length);
});

test('normalization preserves explicit Off values and is idempotent through JSON', () => {
  const content = {featureControls:{siteEnabled:true,soldProperties:false,propertyEnquiry:false,homeServices:false}};
  const normalized = features.normalize(content);
  assert.equal(normalized,content);
  const once = JSON.stringify(normalized);
  features.normalize(normalized);
  assert.equal(JSON.stringify(normalized),once);
  const restored=features.normalize(copy(normalized));
  for(const key of ['soldProperties','propertyEnquiry','homeServices']) assert.equal(features.raw(restored,key),false);
});

test('a parent disables only dependent behavior and keeps child choices for re-enable', () => {
  const content=features.normalize({});
  features.set(content,'propertySorting',false);
  features.set(content,'pageProperties',false);
  for(const key of ['propertySearch','categoryFilters','propertySorting','availableProperties','soldProperties','posterViewer','propertyEnquiry']) assert.equal(features.enabled(content,key),false,key);
  assert.equal(features.raw(content,'propertySearch'),true);
  assert.equal(features.enabled(content,'call'),true);
  assert.equal(features.enabled(content,'pageOwner'),true);
  features.set(content,'pageProperties',true);
  assert.equal(features.enabled(content,'propertySearch'),true);
  assert.equal(features.enabled(content,'propertySorting'),false);
  features.set(content,'propertySearch',false);
  assert.equal(features.enabled(content,'categoryFilters'),true,'Categories have their own independent control.');
});

test('global contact controls gate every child without overwriting its preference', () => {
  const content=features.normalize({});
  features.set(content,'whatsapp',false);
  assert.equal(features.enabled(content,'floatingWhatsApp'),false);
  assert.equal(features.enabled(content,'propertyEnquiry'),false);
  assert.equal(features.raw(content,'floatingWhatsApp'),true);
  assert.equal(features.raw(content,'propertyEnquiry'),true);
  features.set(content,'call',false);
  assert.equal(features.enabled(content,'mobileCall'),false);
  assert.equal(features.enabled(content,'copyPhone'),false);
  assert.equal(features.enabled(content,'email'),true);
  assert.equal(features.enabled(content,'address'),true);
  features.set(content,'whatsapp',true);
  assert.equal(features.enabled(content,'floatingWhatsApp'),true);
  assert.equal(features.enabled(content,'propertyEnquiry'),true);
});

test('shared owner and office text does not disappear because another page is Off', () => {
  const content=features.normalize({});
  features.set(content,'pageOwner',false);
  features.set(content,'pageOffice',false);
  assert.equal(features.enabled(content,'ownerBio'),true);
  assert.equal(features.enabled(content,'ownerPortrait'),true);
  assert.equal(features.enabled(content,'officeHours'),true);
  assert.equal(features.enabled(content,'ownerShortcut'),false);
  assert.equal(features.enabled(content,'profileDetails'),false);
  assert.equal(features.enabled(content,'officeClock'),false);
});

test('nested homepage, footer and memorial switches respect parent visibility', () => {
  const content=features.normalize({});
  for(const [parent,children] of [['homeHero',['homeHeroImage']],['homeAbout',['homePoster']],['footer',['developer']],['memorial',['memorialPhoto','memorialQuotes','memorialAudio','personalCounters','liveCounters']]]) {
    features.set(content,parent,false);
    children.forEach(key=>{assert.equal(features.enabled(content,key),false,key);assert.equal(features.raw(content,key),true,key);});
    features.set(content,parent,true);
    children.forEach(key=>assert.equal(features.enabled(content,key),true,key));
  }
});

test('legacy aliases have one source of truth in both old and new editors', () => {
  const content=features.normalize({});
  features.set(content,'announcements',true);
  features.set(content,'floatingWhatsApp',false);
  features.set(content,'officeClock',false);
  assert.equal(content.announcement.enabled,true);
  assert.equal(content.whatsappButton.visible,false);
  assert.equal(content.office.schedule.showClock,false);
  for(const key of ['announcements','floatingWhatsApp','officeClock']) assert.equal(Object.hasOwn(content.featureControls,key),false);
  content.whatsappButton.visible=true;
  assert.equal(features.raw(content,'floatingWhatsApp'),true);
  content.announcement.enabled=false;
  assert.equal(features.raw(content,'announcements'),false);
  const roundtrip=features.normalize(copy(content));
  assert.equal(features.raw(roundtrip,'officeClock'),false);
});

test('switching the whole public site Off never alters data or disables the admin route', () => {
  const content=features.normalize({gallery:[{id:'Saved property'}],remembrance:{counters:[1,2,3,4]}});
  const gallery=copy(content.gallery),counters=copy(content.remembrance.counters);
  features.set(content,'soldProperties',false);
  features.set(content,'siteEnabled',false);
  for(const item of features.catalog) assert.equal(features.enabled(content,item.key),false,item.key);
  assert.equal(features.firstEnabledPage(content),null);
  assert.equal(features.canNavigate(content,'admin/index.html','https://example.test/index.html'),true);
  assert.equal(features.canNavigate(content,'admin/reset-password.html','https://example.test/index.html'),true);
  assert.deepEqual(content.gallery,gallery);
  assert.deepEqual(content.remembrance.counters,counters);
  features.set(content,'siteEnabled',true);
  assert.equal(features.enabled(content,'pageHome'),true);
  assert.equal(features.enabled(content,'soldProperties'),false);
});

test('all public pages may be disabled and later restored without a validation dead end', () => {
  const {JSA_MODEL:model,SITE_CONTENT}=sharedModel();
  const content=model.normalize(SITE_CONTENT);
  for(const page of ['pageHome','pageProperties','pageAdvertisements','pageOwner','pageContact','pageOffice']) features.set(content,page,false);
  assert.doesNotThrow(()=>model.validate(content));
  assert.equal(features.firstEnabledPage(content),null);
  features.set(content,'pageOffice',true);
  assert.equal(features.firstEnabledPage(content),'office.html');
});

test('page lookup accepts body IDs, known file names and URL forms', () => {
  for(const [value,key] of [['home','pageHome'],['index.html','pageHome'],['/','pageHome'],['gallery','pageProperties'],['properties','pageProperties'],['owner.html?ref=menu#intro','pageOwner'],['https://example.test/JSA/contact.html','pageContact'],['office/','pageOffice'],['pageOffice','pageOffice']]) assert.equal(features.pageKey(value),key,value);
  for(const value of ['',null,'admin/index.html?x=1','ajtech-card/index.html','unknown']) assert.equal(features.pageKey(value),null);
});

test('disabled pages are blocked through relative, absolute, query, hash and pretty links', () => {
  const content=features.normalize({});features.set(content,'pageOwner',false);
  const base='https://example.test/JSA/gallery.html';
  for(const href of ['owner.html','./owner.html','owner.html?from=menu#intro','https://example.test/JSA/owner.html','/JSA/owner.html','/JSA/owner','/JSA/owner/','/JSA/%6fwner.html']) assert.equal(features.canNavigate(content,href,base),false,href);
  assert.equal(features.canNavigate(content,'contact.html',base),true);
  assert.equal(features.canNavigate(content,'/another-app/owner.html',base),true);
  assert.equal(features.canNavigate(content,'https://another.example/owner.html',base),true);
});

test('home-page gating handles Netlify root and GitHub Pages subdirectory links', () => {
  const content=features.normalize({});features.set(content,'pageHome',false);
  for(const [base,links] of [
    ['https://example.test/gallery.html',['/','index.html','/index','/index/']],
    ['https://example.test/JSA/gallery.html',['/JSA/','./','index.html','https://example.test/JSA/']],
    ['https://example.test/JSA/gallery/',['/JSA/','/JSA/index.html']],
    ['https://example.test/JSA/',['./','index.html']]
  ]) for(const link of links) assert.equal(features.canNavigate(content,link,base),false,base+' -> '+link);
});

test('non-page links stay available while dangerous or malformed destinations fail closed', () => {
  const content=features.normalize({});features.set(content,'siteEnabled',false);
  const base='https://example.test/JSA/';
  for(const href of ['mailto:owner@example.test','tel:+923000970707','https://wa.me/923000970707','admin/index.html']) assert.equal(features.canNavigate(content,href,base),true,href);
  for(const href of ['javascript:alert(1)','data:text/html,hello','file:///tmp/index.html','','https://[bad','/JSA/%zz']) assert.equal(features.canNavigate(content,href,base),false,href);
  assert.equal(features.canNavigate(content,'index.html','not-a-base'),false);
});

test('invalid flag objects, values, reserved names and aliases are rejected', () => {
  for(const flags of [null,[],true,'yes',3,new Date(),new Map()]) assert.throws(()=>features.normalize({featureControls:flags}),/Invalid Website controls/);
  for(const value of ['false',0,1,null,undefined,NaN,{},[]]) assert.throws(()=>features.normalize({featureControls:{pageHome:value}}),/On or Off/);
  for(const key of ['__proto__','constructor','prototype','bad-key']) assert.throws(()=>features.validate({featureControls:JSON.parse('{"'+key+'":true}')}),/On or Off/);
  assert.throws(()=>features.validate({announcement:{enabled:'false'}}),/On or Off/);
  assert.throws(()=>features.validate({whatsappButton:{visible:null}}),/On or Off/);
  assert.throws(()=>features.validate({office:{schedule:{showClock:1}}}),/On or Off/);
  assert.throws(()=>features.set({},'pageHome','false'),/On or Off/);
  assert.throws(()=>features.set({},'unknown',true),/Unknown/);
  assert.equal(features.enabled({},'unknown'),false);
  assert.equal(features.raw({},'unknown'),false);
});

test('the shared model rejects invalid switches before cloning can change their type', () => {
  const {JSA_MODEL:model,SITE_CONTENT}=sharedModel();
  const content=copy(SITE_CONTENT);content.featureControls={pageHome:NaN};
  assert.throws(()=>model.normalize(content),/On or Off/);
  assert.equal(model.safeUrl('owner.html'),true);
  assert.equal(model.safeUrl('owner.html#intro'),true);
  assert.equal(model.safeUrl('owner.html<script>'),false);
});

test('well-formed future boolean flags survive normalization without becoming active controls', () => {
  const content=features.normalize({featureControls:{futureFeature:false}});
  assert.equal(content.featureControls.futureFeature,false);
  assert.equal(features.enabled(content,'futureFeature'),false);
  assert.doesNotThrow(()=>features.validate(content));
});

test('ads, profile albums and likes keep independent parents and saved child preferences',()=>{
 const c=features.normalize({});
 features.set(c,'pageProperties',false);
 assert.equal(features.enabled(c,'propertyLikes'),false);
 assert.equal(features.enabled(c,'showLikeCounts'),false);
 assert.equal(features.enabled(c,'advertisementViewer'),true);
 assert.equal(features.enabled(c,'profileGalleryViewer'),true);
 features.set(c,'profileGallery',false);
 for(const key of ['familyAlbum','achievementsAlbum','otherHighlights','profileGalleryViewer'])assert.equal(features.enabled(c,key),false);
 assert.equal(features.raw(c,'familyAlbum'),true);
 features.set(c,'pageAdvertisements',false);
 for(const key of ['advertisementSearch','advertisementContact','advertisementViewer'])assert.equal(features.enabled(c,key),false);
 assert.equal(features.canNavigate(c,'advertisements.html','https://example.test/JSA/gallery.html'),false);
 assert.equal(features.canNavigate(c,'/JSA/advertisements','https://example.test/JSA/owner.html'),false);
 features.set(c,'pageAdvertisements',true);features.set(c,'whatsapp',false);
 assert.equal(features.enabled(c,'advertisementContact'),false);
 assert.equal(features.enabled(c,'advertisementSearch'),true);
});
