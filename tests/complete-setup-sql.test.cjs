'use strict';
// Run the novice-facing combined SQL file, not a reconstructed migration.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let PGlite; try { ({ PGlite } = require('@electric-sql/pglite')); } catch (_) {}
const setup = fs.readFileSync(path.join(__dirname, '..', 'SUPABASE-COMPLETE-UPDATE.sql'), 'utf8');
const admin = 'ab917e3a-1d14-42c1-bcc2-2cd20e481900';
const stranger = '00000000-0000-4000-8000-000000000001';
const browser = '00000000-0000-4000-8000-000000000002';
const uid = 'd09375c3-8810-4498-ac83-74c8bd201f2b';
const original = { featureControls: {}, brand: 'Existing business', gallery: [{ uid, id: 'OLD-001', category: 'plots', status: 'available' }] };

async function fixture() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
    create table public.jsa_content(id text primary key,content jsonb not null);`);
  await db.query('insert into public.jsa_content values ($1,$2::jsonb)', ['website', JSON.stringify(original)]);
  return db;
}
async function asRole(db, name, subject, fn) {
  await db.exec('set role ' + name);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [subject || '']);
  try { return await fn(); }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub','',false)"); }
}
const anon = (db, fn) => asRole(db, 'anon', '', fn);

test('combined SQL installs and reapplies atomically with existing content, data and permissions retained', { skip: !PGlite }, async () => {
  const db = await fixture(), notices = [];
  try {
    // PL/pgSQL blocks use BEGIN without a semicolon; these are outer transactions.
    assert.equal((setup.match(/^begin;\s*$/gmi) || []).length, 1);
    assert.equal((setup.match(/^commit;\s*$/gmi) || []).length, 1);
    await db.exec(setup, { onNotice: notice => notices.push(notice) });
    const review = await anon(db, () => db.query("select public.jsa_submit_feedback('A visitor','Lahore',5,'Helpful and clear property information.','OLD-001',true,$1,'') as accepted", [browser]));
    assert.equal(review.rows[0].accepted, true);
    assert.equal((await anon(db, () => db.query('select * from public.jsa_public_reviews()'))).rows.length, 0);
    await asRole(db, 'authenticated', admin, () => db.query("update public.jsa_feedback set status='approved'"));
    await anon(db, () => db.query('select * from public.jsa_set_property_like($1,$2,true)', [uid, browser]));
    await anon(db, () => db.query("select public.jsa_track_analytics($1,'page_view','gallery','',null)", [browser]));

    // One repeat install must not reset approvals, Likes, traffic or public content.
    await db.exec(setup, { onNotice: notice => notices.push(notice) });
    assert.equal(notices.some(notice => /transaction.*progress|no transaction/i.test(notice.message || '')), false);
    assert.deepEqual((await db.query("select content from public.jsa_content where id='website'")).rows[0].content, original);
    assert.equal((await db.query('select status from public.jsa_feedback')).rows[0].status, 'approved');
    assert.equal(Number((await anon(db, () => db.query('select * from public.jsa_property_like_state($1::text[],$2)', [[uid], browser]))).rows[0].total), 1);
    const reviews = (await anon(db, () => db.query('select * from public.jsa_public_reviews()'))).rows;
    assert.equal(reviews.length, 1); assert.equal('client_hash' in reviews[0], false);

    for (const table of ['public.jsa_feedback', 'public.jsa_property_likes', 'public.jsa_analytics_daily', 'public.jsa_analytics_pages_daily', 'public.jsa_analytics_properties_daily', 'jsa_private.analytics_sessions']) {
      await assert.rejects(anon(db, () => db.query('select * from ' + table)), error => error.code === '42501');
    }
    await assert.rejects(anon(db, () => db.query('select public.jsa_engagement_report(30)')), error => error.code === '42501');
    await assert.rejects(asRole(db, 'authenticated', stranger, () => db.query('select public.jsa_engagement_report(30)')), error => error.code === '42501');
    assert.equal((await asRole(db, 'authenticated', stranger, () => db.query('select * from public.jsa_feedback'))).rows.length, 0);
    await assert.rejects(asRole(db, 'authenticated', admin, () => db.query("update public.jsa_feedback set message='Rewritten review'")), error => error.code === '42501');
    const report = (await asRole(db, 'authenticated', admin, () => db.query('select public.jsa_engagement_report(30) as result'))).rows[0].result;
    assert.equal(Number(report.current_likes), 1); assert.equal(Number(report.totals.page_views), 1);

    await db.query("update public.jsa_content set content=jsonb_set(content,'{featureControls}',$1::jsonb)", [JSON.stringify({ propertyLikes: false, feedback: false, reviews: false, analytics: false })]);
    await assert.rejects(anon(db, () => db.query('select * from public.jsa_set_property_like($1,$2,false)', [uid, browser])));
    await assert.rejects(anon(db, () => db.query("select public.jsa_submit_feedback('A visitor','',5,'Another useful property review.','',true,$1,'')", [stranger])));
    assert.equal((await anon(db, () => db.query('select * from public.jsa_public_reviews()'))).rows.length, 0);
    assert.equal((await anon(db, () => db.query("select public.jsa_track_analytics($1,'page_view','home','',null) as accepted", [browser]))).rows[0].accepted, false);
  } finally { await db.close(); }
});

test('an error before combined SQL commit rolls back both feature setups and keeps the existing site', { skip: !PGlite }, async () => {
  const db = await fixture();
  try {
    const failing = setup.replace(/^commit;\s*$/mi, 'select 1 / 0;\ncommit;');
    assert.notEqual(failing, setup);
    await assert.rejects(db.exec(failing), error => error.code === '22012');
    await db.exec('rollback;');
    const relations = await db.query("select to_regclass('public.jsa_feedback') as feedback,to_regclass('public.jsa_property_likes') as likes,to_regclass('public.jsa_analytics_daily') as analytics");
    assert.deepEqual(relations.rows[0], { feedback: null, likes: null, analytics: null });
    assert.equal((await db.query("select oid from pg_namespace where nspname='jsa_private'")).rows.length, 0);
    assert.equal((await db.query("select oid from pg_proc where proname in ('jsa_submit_feedback','jsa_set_property_like','jsa_engagement_report')")).rows.length, 0);
    assert.deepEqual((await db.query("select content from public.jsa_content where id='website'")).rows[0].content, original);
    // A clean retry after the failed transaction must work.
    await db.exec(setup);
    assert.equal((await db.query("select to_regclass('public.jsa_feedback') is not null as ready")).rows[0].ready, true);
  } finally { await db.close(); }
});
