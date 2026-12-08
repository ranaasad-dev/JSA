'use strict';
// Executes the actual migrations against PostgreSQL-in-WASM. Install the optional
// test dependency @electric-sql/pglite; the deployed website has no dependency on it.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
let PGlite;try{({PGlite}=require('@electric-sql/pglite'));}catch(_){}
const root=path.resolve(__dirname,'..');
const admin='ab917e3a-1d14-42c1-bcc2-2cd20e481900';
const stranger='00000000-0000-4000-8000-000000000001';
const browser='00000000-0000-4000-8000-000000000002';
const browser2='00000000-0000-4000-8000-000000000003';
const uid='d09375c3-8810-4498-ac83-74c8bd201f2b';
const content={featureControls:{},categories:[{id:'plot',enabled:false}],gallery:[
 {id:'JSA-001',uid,category:'plot',status:'available'},
 {id:'JSA-OLD',status:'sold'},
 {id:'JSA-HIDDEN',status:'available',visible:false},
 {id:'JSA-DRAFT',status:'available',publicationStatus:'draft'}
]};
let db;
before(async()=>{
 if(!PGlite)return;
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;
 create table public.jsa_content(id text primary key,content jsonb not null);`);
 await db.query('insert into public.jsa_content values ($1,$2::jsonb)',['website',JSON.stringify(content)]);
 for(let i=0;i<2;i++)for(const name of ['FEEDBACK-SETUP.sql','ENGAGEMENT-SETUP.sql'])await db.exec(fs.readFileSync(path.join(root,name),'utf8'));
});
after(async()=>{if(db)await db.close();});
const pgtest=(name,fn)=>test(name,{skip:!PGlite},fn);
async function role(name,user,fn){
 await db.exec('set role '+name);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user||'']);
 try{return await fn();}finally{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");}
}
const anon=fn=>role('anon',null,fn);
async function flags(value){await db.query("update public.jsa_content set content=jsonb_set(content,'{featureControls}',$1::jsonb) where id='website'",[JSON.stringify(value)]);}
async function likes(key=uid,token=browser,liked=true){return anon(()=>db.query('select * from public.jsa_set_property_like($1,$2,$3)',[key,token,liked]));}
async function state(keys=[uid],token=browser){return anon(()=>db.query('select * from public.jsa_property_like_state($1::text[],$2::uuid)',[keys,token]));}
async function track(event='page_view',page='gallery',key='',results=null,token=browser){return anon(()=>db.query('select public.jsa_track_analytics($1,$2,$3,$4,$5) as accepted',[token,event,page,key,results]));}
async function submit(token=browser,extra={}){
 const value={name:'A visitor',city:'Lahore',rating:4,message:'A clear and useful property website.',reference:'JSA-001',consent:true,website:'',...extra};
 return anon(()=>db.query('select public.jsa_submit_feedback($1,$2,$3,$4,$5,$6,$7,$8) as accepted',[value.name,value.city,value.rating,value.message,value.reference,value.consent,token,value.website]));
}

pgtest('migrations are repeatable without replacing existing content or admin identity',async()=>{
 const result=await db.query("select content from public.jsa_content where id='website'");assert.deepEqual(result.rows[0].content,content);
});
pgtest('visitors cannot read or directly write private feedback, Like tokens, analytics or guard tables',async()=>{
 for(const sql of ['select * from public.jsa_feedback','delete from public.jsa_feedback','select * from public.jsa_property_likes','select * from public.jsa_analytics_daily','select * from jsa_private.analytics_sessions'])await assert.rejects(anon(()=>db.query(sql)),e=>e.code==='42501');
 await assert.rejects(anon(()=>db.query("insert into public.jsa_property_likes values ('fake','11111111111111111111111111111111',now())")),e=>e.code==='42501');
});
pgtest('anonymous feedback always enters pending and stays out of public reviews',async()=>{
 assert.equal((await submit()).rows[0].accepted,true);
 assert.equal((await anon(()=>db.query('select * from public.jsa_public_reviews()'))).rows.length,0);
 assert.equal((await db.query('select status from public.jsa_feedback')).rows[0].status,'pending');
});
pgtest('feedback validation, honeypot, consent and repeated browser submissions are enforced in SQL',async()=>{
 assert.equal((await submit(browser2,{website:'spam'})).rows[0].accepted,false);
 await assert.rejects(submit(browser2,{consent:false}),e=>e.code==='22023');
 await assert.rejects(submit(browser2,{rating:7}),e=>e.code==='22023');
 await assert.rejects(submit(browser2,{message:'tiny'}),e=>e.code==='22023');
 await assert.rejects(submit(browser),e=>e.message.includes('wait'));
});
pgtest('only designated Main Admin can see pending reviews and change approval',async()=>{
 assert.equal((await role('authenticated',stranger,()=>db.query('select * from public.jsa_feedback'))).rows.length,0);
 const denied=await role('authenticated',stranger,()=>db.query("update public.jsa_feedback set status='approved' returning id"));assert.equal(denied.rows.length,0);
 const adminRows=await role('authenticated',admin,()=>db.query("update public.jsa_feedback set status='approved' returning status,reviewed_at"));
 assert.equal(adminRows.rows.length,1);assert.ok(adminRows.rows[0].reviewed_at);
 await assert.rejects(role('authenticated',admin,()=>db.query("update public.jsa_feedback set message='An altered review text'") ),e=>e.code==='42501');
 const publicRows=await anon(()=>db.query('select * from public.jsa_public_reviews()'));
 assert.equal(publicRows.rows.length,1);assert.equal(publicRows.rows[0].message,'A clear and useful property website.');
 assert.equal('client_hash' in publicRows.rows[0],false);
});
pgtest('feedback and public review switches are separate and enforced at the database',async()=>{
 await flags({feedback:false});await assert.rejects(submit(browser2),e=>e.message.includes('closed'));assert.equal((await anon(()=>db.query('select * from public.jsa_public_reviews()'))).rows.length,1);
 await flags({reviews:false});assert.equal((await anon(()=>db.query('select * from public.jsa_public_reviews()'))).rows.length,0);
 await flags({siteEnabled:false});await assert.rejects(submit(browser2));await flags({});
});
pgtest('Like writes are idempotent and map display refs to immutable property UIDs',async()=>{
 let out=(await likes('JSA-001')).rows[0];assert.equal(out.property_key,uid);assert.equal(out.liked,true);assert.equal(Number(out.total),1);
 await likes(uid);out=(await state()).rows[0];assert.equal(Number(out.total),1);
 await likes(uid,browser2);out=(await state()).rows[0];assert.equal(Number(out.total),2);
 out=(await likes(uid,browser,false)).rows[0];assert.equal(out.liked,false);assert.equal(Number(out.total),1);
 assert.equal((await state([uid],browser2)).rows[0].liked,true);
});
pgtest('hidden, draft, deleted and disabled-parent properties cannot accept Likes',async()=>{
 for(const key of ['JSA-HIDDEN','JSA-DRAFT','DOES-NOT-EXIST'])await assert.rejects(likes(key),e=>e.message.includes('not available'));
 await flags({pageProperties:false});assert.equal((await state()).rows.length,0);await assert.rejects(likes());
 await flags({propertyLikes:false});assert.equal((await state()).rows.length,0);await assert.rejects(likes());
 await flags({soldProperties:false});await assert.rejects(likes('JSA-OLD'));
 await flags({});assert.equal((await likes('JSA-OLD')).rows[0].property_key,'JSA-OLD');
});
pgtest('public Like count may be hidden without erasing a visitor Like state',async()=>{
 await flags({showLikeCounts:false});const out=(await state([uid],browser2)).rows[0];assert.equal(out.total,null);assert.equal(out.liked,true);await flags({});
 await assert.rejects(state(Array.from({length:51},()=>uid)),e=>e.code==='22023');
});
pgtest('Like totals cannot be arbitrarily set and per-browser write limits are bounded',async()=>{
 const key='11111111-1111-4111-8111-111111111111';
 for(let i=0;i<30;i++)await likes(uid,key,true);
 await assert.rejects(likes(uid,key),e=>e.message.includes('wait'));
 assert.equal(Number((await state()).rows[0].total),2);
});
pgtest('analytics accept bounded events and deduplicate repeated immediate interactions',async()=>{
 assert.equal((await track()).rows[0].accepted,true);assert.equal((await track()).rows[0].accepted,false);
 assert.equal((await track('search','gallery','',0)).rows[0].accepted,true);
 assert.equal((await track('property_open','gallery','JSA-001')).rows[0].accepted,true);
 assert.equal((await track('whatsapp_click','gallery',uid)).rows[0].accepted,true);
 assert.equal((await track('call_click','gallery',uid)).rows[0].accepted,true);
 const row=(await db.query('select * from public.jsa_analytics_daily')).rows[0];
 assert.equal(Number(row.sessions),1);assert.equal(Number(row.page_views),1);assert.equal(Number(row.searches),1);assert.equal(Number(row.zero_results),1);
 assert.equal(Number(row.property_opens),1);assert.equal(Number(row.whatsapp_clicks),1);assert.equal(Number(row.call_clicks),1);
 const prop=(await db.query('select * from public.jsa_analytics_properties_daily')).rows[0];assert.equal(prop.property_key,uid);
});
pgtest('analytics rejects unknown events/pages, invalid search counts and disabled features',async()=>{
 for(const args of [['password','gallery'],['page_view','admin'],['search','gallery','',-1],['search','gallery','',null],['property_open','gallery','JSA-HIDDEN'],['page_view',null],[null,'gallery']])assert.equal((await track(...args)).rows[0].accepted,false);
 await flags({analytics:false});assert.equal((await track('page_view','home')).rows[0].accepted,false);
 await flags({whatsapp:false});assert.equal((await track('whatsapp_click','home')).rows[0].accepted,false);
 await flags({call:false});assert.equal((await track('call_click','home')).rows[0].accepted,false);
  await flags({posterViewer:false});assert.equal((await track('property_open','gallery',uid)).rows[0].accepted,false);
  await flags({propertyEnquiry:false});assert.equal((await track('whatsapp_click','gallery',uid)).rows[0].accepted,false);
 await flags({});
});
pgtest('private aggregate reports are available only to designated Main Admin',async()=>{
 await assert.rejects(anon(()=>db.query('select public.jsa_engagement_report(30)')),e=>e.code==='42501');
 await assert.rejects(role('authenticated',stranger,()=>db.query('select public.jsa_engagement_report(30)')),e=>e.code==='42501');
 const report=(await role('authenticated',admin,()=>db.query('select public.jsa_engagement_report(30) as report'))).rows[0].report;
 assert.equal(report.timezone,'Asia/Karachi');assert.equal(Number(report.totals.page_views),1);assert.equal(Number(report.current_likes),3);
 assert.ok(report.properties.some(p=>p.property_key===uid));assert.ok(!JSON.stringify(report).includes('client_hash'));
});
pgtest('short-lived dedupe tokens and old aggregate records are purged on collection',async()=>{
 await db.exec("update jsa_private.analytics_sessions set last_seen=now()-interval '3 hours';update jsa_private.analytics_events set last_seen=now()-interval '3 hours';insert into public.jsa_analytics_daily(day) values(current_date-400);");
 assert.equal((await track('page_view','home','',null,browser2)).rows[0].accepted,true);
 assert.equal((await db.query("select * from jsa_private.analytics_sessions where last_seen<now()-interval '2 hours'")).rows.length,0);
 assert.equal((await db.query('select * from public.jsa_analytics_daily where day<current_date-365')).rows.length,0);
});
