-- JSA complete update: run once in the EXISTING project SQL Editor.
-- Existing website data, images and the admin login are retained.
-- Do not rerun ADMIN-SETUP.sql for this update.
begin;

-- Source: FEEDBACK-SETUP.sql
-- JSA moderated reviews. Run once in the EXISTING Supabase project's SQL Editor.
-- Reuses the existing Main Admin ID; never put a service-role key in website code.
-- No existing properties, images, settings or accounts are changed by this file.

create table if not exists public.jsa_feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  display_name text not null check (char_length(display_name) between 2 and 80),
  city text not null default '' check (char_length(city) <= 120),
  rating smallint not null check (rating between 1 and 5),
  message text not null check (char_length(message) between 10 and 1500),
  property_ref text not null default '' check (char_length(property_ref) <= 100),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  publication_consent boolean not null check (publication_consent = true),
  reviewed_at timestamptz,
  client_hash text not null
);
create index if not exists jsa_feedback_public_idx on public.jsa_feedback(status, created_at desc);
create index if not exists jsa_feedback_client_idx on public.jsa_feedback(client_hash, created_at desc);
alter table public.jsa_feedback enable row level security;
revoke all on public.jsa_feedback from public, anon, authenticated;
grant select, delete on public.jsa_feedback to authenticated;
grant update(status) on public.jsa_feedback to authenticated;
drop policy if exists "JSA Main Admin feedback" on public.jsa_feedback;
create policy "JSA Main Admin feedback" on public.jsa_feedback for all to authenticated
using ((select auth.uid()) = 'ab917e3a-1d14-42c1-bcc2-2cd20e481900'::uuid)
with check ((select auth.uid()) = 'ab917e3a-1d14-42c1-bcc2-2cd20e481900'::uuid);

create or replace function public.jsa_feedback_reviewed()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status then new.reviewed_at = clock_timestamp(); end if;
  return new;
end;
$$;
revoke all on function public.jsa_feedback_reviewed() from public, anon, authenticated;
drop trigger if exists jsa_feedback_review_time on public.jsa_feedback;
create trigger jsa_feedback_review_time before update on public.jsa_feedback
for each row execute function public.jsa_feedback_reviewed();

-- Visitors cannot insert into or read the private table. This function accepts
-- only review fields; callers cannot set approval, timestamps or another ID.
create or replace function public.jsa_submit_feedback(
  p_display_name text, p_city text, p_rating integer, p_message text,
  p_property_ref text, p_publication_consent boolean, p_client_key uuid,
  p_website text default ''
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_settings jsonb;
  v_hash text;
  v_name text := btrim(coalesce(p_display_name,''));
  v_message text := btrim(coalesce(p_message,''));
begin
  if coalesce(p_website,'') <> '' then return false; end if;
  select content->'featureControls' into v_settings from public.jsa_content where id='website';
  if not found or coalesce(v_settings->>'siteEnabled','true') <> 'true'
     or coalesce(v_settings->>'feedback','true') <> 'true' then
    raise exception 'Feedback is temporarily closed.' using errcode='P0001';
  end if;
  if p_publication_consent is distinct from true or p_client_key is null then
    raise exception 'Confirm review publication before sending.' using errcode='22023';
  end if;
  if char_length(v_name) not between 2 and 80 or char_length(v_message) not between 10 and 1500
     or p_rating is null or p_rating not between 1 and 5
     or char_length(coalesce(p_city,'')) > 120 or char_length(coalesce(p_property_ref,'')) > 100 then
    raise exception 'Check the review fields.' using errcode='22023';
  end if;
  -- These are basic abuse limits, not identity verification. Approval is always manual.
  v_hash := md5(p_client_key::text);
  perform pg_catalog.pg_advisory_xact_lock(847125);
  if (select count(*) from public.jsa_feedback where created_at > now()-interval '1 day') >= 100
     or (select count(*) from public.jsa_feedback where client_hash=v_hash and created_at > now()-interval '1 day') >= 3
     or exists(select 1 from public.jsa_feedback where client_hash=v_hash and created_at > now()-interval '2 minutes') then
    raise exception 'Please wait before sending another review.' using errcode='P0001';
  end if;
  insert into public.jsa_feedback(display_name,city,rating,message,property_ref,publication_consent,client_hash)
  values(v_name,btrim(coalesce(p_city,'')),p_rating::smallint,v_message,btrim(coalesce(p_property_ref,'')),true,v_hash);
  return true;
end;
$$;
revoke all on function public.jsa_submit_feedback(text,text,integer,text,text,boolean,uuid,text) from public;
grant execute on function public.jsa_submit_feedback(text,text,integer,text,text,boolean,uuid,text) to anon, authenticated;

-- Only approved public fields leave this function. Pending/rejected rows and
-- the private anti-abuse identifier are never exposed to anonymous requests.
create or replace function public.jsa_public_reviews(p_limit integer default 6, p_offset integer default 0)
returns table(id uuid,display_name text,city text,rating smallint,message text,property_ref text,created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id,f.display_name,f.city,f.rating,f.message,f.property_ref,f.created_at
  from public.jsa_feedback f
  where f.status='approved' and f.publication_consent=true
    and exists(select 1 from public.jsa_content c where c.id='website'
      and coalesce(c.content->'featureControls'->>'siteEnabled','true')='true'
      and coalesce(c.content->'featureControls'->>'reviews','true')='true')
  order by f.created_at desc,f.id
  limit greatest(1,least(coalesce(p_limit,6),24)) offset greatest(0,least(coalesce(p_offset,0),10000));
$$;
revoke all on function public.jsa_public_reviews(integer,integer) from public;
grant execute on function public.jsa_public_reviews(integer,integer) to anon, authenticated;

-- Read-only verification: visitors have no table privileges; the Main Admin
-- policy controls moderation, and visitors can execute only the two safe RPCs.
select policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='public' and tablename='jsa_feedback';

-- Source: ENGAGEMENT-SETUP.sql
-- JSA property likes and private visitor reports.
-- Run in the EXISTING Supabase project's SQL Editor after ADMIN-SETUP.sql.
-- FEEDBACK-SETUP.sql is independent and supplies moderated reviews.
-- Safe to re-run; existing content, accounts, images, likes and reports remain.
-- Anonymous browser tokens are not verified people. Limits below are basic
-- abuse mitigation; no IP address, raw search phrase or contact is collected.

create schema if not exists jsa_private;
revoke all on schema jsa_private from public, anon, authenticated;

create table if not exists public.jsa_property_likes (
  property_key text not null check (char_length(property_key) between 1 and 100),
  client_hash text not null check (char_length(client_hash)=32),
  created_at timestamptz not null default now(),
  primary key (property_key,client_hash)
);
create index if not exists jsa_likes_client_time_idx on public.jsa_property_likes(client_hash,created_at desc);
alter table public.jsa_property_likes enable row level security;
revoke all on public.jsa_property_likes from public,anon,authenticated;
-- Reports expose totals to the authorized admin, not anonymous browser tokens.

create table if not exists public.jsa_analytics_daily (
  day date primary key,
  sessions bigint not null default 0,
  page_views bigint not null default 0,
  searches bigint not null default 0,
  zero_results bigint not null default 0,
  property_opens bigint not null default 0,
  whatsapp_clicks bigint not null default 0,
  call_clicks bigint not null default 0
);
create table if not exists public.jsa_analytics_pages_daily (
  day date not null,
  page text not null,
  views bigint not null default 0,
  primary key(day,page)
);
create table if not exists public.jsa_analytics_properties_daily (
  day date not null,
  property_key text not null check(char_length(property_key) between 1 and 100),
  opens bigint not null default 0,
  whatsapp_clicks bigint not null default 0,
  call_clicks bigint not null default 0,
  primary key(day,property_key)
);
alter table public.jsa_analytics_daily enable row level security;
alter table public.jsa_analytics_pages_daily enable row level security;
alter table public.jsa_analytics_properties_daily enable row level security;
revoke all on public.jsa_analytics_daily,public.jsa_analytics_pages_daily,public.jsa_analytics_properties_daily from public,anon,authenticated;

create table if not exists jsa_private.request_buckets (
  bucket timestamptz not null,
  kind text not null,
  n integer not null default 0,
  primary key(bucket,kind)
);
create table if not exists jsa_private.like_guards (
  client_hash text primary key,
  window_start timestamptz not null,
  n integer not null default 0,
  expires_at timestamptz not null
);
create table if not exists jsa_private.analytics_sessions (
  client_hash text primary key,
  last_seen timestamptz not null,
  window_start timestamptz not null,
  n integer not null default 0
);
create table if not exists jsa_private.analytics_events (
  client_hash text not null,
  event text not null,
  page text not null,
  property_key text not null default '',
  last_seen timestamptz not null,
  primary key(client_hash,event,page,property_key)
);
create index if not exists jsa_like_guard_expiry_idx on jsa_private.like_guards(expires_at);
create index if not exists jsa_analytics_session_expiry_idx on jsa_private.analytics_sessions(last_seen);
create index if not exists jsa_analytics_event_expiry_idx on jsa_private.analytics_events(last_seen);
revoke all on all tables in schema jsa_private from public,anon,authenticated;
alter table jsa_private.request_buckets enable row level security;
alter table jsa_private.like_guards enable row level security;
alter table jsa_private.analytics_sessions enable row level security;
alter table jsa_private.analytics_events enable row level security;

-- Same published-content eligibility used by the public property gallery.
-- A disabled category hides its filter only; it does not hide old properties.
create or replace function jsa_private.property_key(p_reference text,p_content jsonb)
returns text language sql stable set search_path='' as $$
  select coalesce(nullif(p->>'uid',''),p->>'id')
  from jsonb_array_elements(case when jsonb_typeof(p_content->'gallery')='array'
    then p_content->'gallery' else '[]'::jsonb end) p
  where p_reference in (p->>'uid',p->>'id')
    and coalesce(p_content->'featureControls'->>'siteEnabled','true')='true'
    and coalesce(p_content->'featureControls'->>'pageProperties','true')='true'
    and coalesce(p->>'visible','true')='true'
    and coalesce(p->>'visibility','') not in ('hidden','draft')
    and coalesce(p->>'publicationStatus','published')<>'draft'
    and coalesce(p->>'draft','false')<>'true'
    and coalesce(p->>'isDraft','false')<>'true'
    and p->>'status' in ('available','sold')
    and coalesce(p_content->'featureControls'->>(case when p->>'status'='sold'
      then 'soldProperties' else 'availableProperties' end),'true')='true'
  limit 1;
$$;
revoke all on function jsa_private.property_key(text,jsonb) from public,anon,authenticated;

-- A finite batch supplies counts and only the caller's own browser-token state.
-- p_keys may contain either stable UIDs or old display references.
create or replace function public.jsa_property_like_state(p_keys text[],p_client_key uuid)
returns table(property_key text,liked boolean,total bigint)
language plpgsql stable security definer set search_path='' as $$
declare v_content jsonb; v_hash text; v_show boolean;
begin
  if p_client_key is null or p_keys is null or cardinality(p_keys)>50 then
    raise exception 'Invalid Like request.' using errcode='22023';
  end if;
  if exists(select 1 from unnest(p_keys) k where k is null or char_length(k) not between 1 and 100) then
    raise exception 'Invalid property reference.' using errcode='22023';
  end if;
  select content into v_content from public.jsa_content where id='website';
  if not found or coalesce(v_content->'featureControls'->>'propertyLikes','true')<>'true' then return; end if;
  v_hash:=md5(p_client_key::text);
  v_show:=coalesce(v_content->'featureControls'->>'showLikeCounts','true')='true';
  return query
    with requested as (
      select distinct jsa_private.property_key(k,v_content) as k from unnest(p_keys) k
    )
    select r.k,
      exists(select 1 from public.jsa_property_likes l where l.property_key=r.k and l.client_hash=v_hash),
      case when v_show then (select count(*) from public.jsa_property_likes l where l.property_key=r.k) else null::bigint end
    from requested r where r.k is not null;
end;
$$;
revoke all on function public.jsa_property_like_state(text[],uuid) from public,anon,authenticated;
grant execute on function public.jsa_property_like_state(text[],uuid) to anon,authenticated;

-- Set the desired state, never accept a client-supplied total. Repeating a
-- request has no extra effect; the composite primary key handles concurrency.
create or replace function public.jsa_set_property_like(p_property_key text,p_client_key uuid,p_liked boolean)
returns table(property_key text,liked boolean,total bigint)
language plpgsql security definer set search_path='' as $$
declare
  v_content jsonb; v_key text; v_hash text; v_now timestamptz:=clock_timestamp();
  v_bucket timestamptz; v_n integer;
begin
  if p_client_key is null or p_liked is null or p_property_key is null
     or char_length(p_property_key) not between 1 and 100 then
    raise exception 'Invalid Like request.' using errcode='22023';
  end if;
  select content into v_content from public.jsa_content where id='website';
  if not found or coalesce(v_content->'featureControls'->>'propertyLikes','true')<>'true' then
    raise exception 'Likes are temporarily unavailable.' using errcode='P0001';
  end if;
  v_key:=jsa_private.property_key(p_property_key,v_content);
  if v_key is null then raise exception 'This property is not available.' using errcode='P0001'; end if;
  v_hash:=md5(p_client_key::text);v_bucket:=date_trunc('minute',v_now);
  perform pg_catalog.pg_advisory_xact_lock(847126);
  delete from jsa_private.request_buckets where bucket < v_now-interval '2 hours';
  delete from jsa_private.like_guards where expires_at < v_now;
  select n into v_n from jsa_private.request_buckets where bucket=v_bucket and kind='likes';
  if coalesce(v_n,0)>=120 then raise exception 'Please try again shortly.' using errcode='P0001'; end if;
  select n into v_n from jsa_private.like_guards where client_hash=v_hash and window_start>v_now-interval '1 minute';
  if coalesce(v_n,0)>=30 then raise exception 'Please wait before another Like.' using errcode='P0001'; end if;
  insert into jsa_private.request_buckets(bucket,kind,n) values(v_bucket,'likes',1)
    on conflict(bucket,kind) do update set n=jsa_private.request_buckets.n+1;
  insert into jsa_private.like_guards(client_hash,window_start,n,expires_at) values(v_hash,v_now,1,v_now+interval '2 hours')
    on conflict(client_hash) do update set
      n=case when jsa_private.like_guards.window_start>v_now-interval '1 minute' then jsa_private.like_guards.n+1 else 1 end,
      window_start=case when jsa_private.like_guards.window_start>v_now-interval '1 minute' then jsa_private.like_guards.window_start else v_now end,
      expires_at=v_now+interval '2 hours';
  if p_liked then
    insert into public.jsa_property_likes(property_key,client_hash) values(v_key,v_hash)
      on conflict on constraint jsa_property_likes_pkey do nothing;
  else
    delete from public.jsa_property_likes l where l.property_key=v_key and l.client_hash=v_hash;
  end if;
  return query select s.property_key,s.liked,s.total from public.jsa_property_like_state(array[v_key],p_client_key) s;
end;
$$;
revoke all on function public.jsa_set_property_like(text,uuid,boolean) from public,anon,authenticated;
grant execute on function public.jsa_set_property_like(text,uuid,boolean) to anon,authenticated;

-- No raw query text, URLs, IP addresses, names or contacts are accepted here.
-- Sessions are browser estimates. Debounced click counts do not prove a call
-- or WhatsApp message was completed. Raw deduplication tokens expire in 2h;
-- aggregate totals keep 365 days. All dates use Pakistan time.
create or replace function public.jsa_track_analytics(
  p_session uuid,p_event text,p_page text,p_property_ref text default '',p_result_count integer default null
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  v_content jsonb; v_flags jsonb; v_key text:=''; v_hash text;
  v_now timestamptz:=clock_timestamp();v_day date;v_bucket timestamptz;
  v_n integer;v_last timestamptz;v_gap interval;v_new_session boolean;v_page_flag text;
begin
  if p_session is null or p_event is null or p_page is null or p_event not in ('page_view','search','property_open','whatsapp_click','call_click')
    or p_page not in ('home','gallery','advertisements','owner','contact','office')
    or char_length(coalesce(p_property_ref,''))>100 then return false;end if;
  select content into v_content from public.jsa_content where id='website';v_flags:=v_content->'featureControls';
  if not found or coalesce(v_flags->>'siteEnabled','true')<>'true'
    or coalesce(v_flags->>'analytics','true')<>'true' then return false;end if;
  v_page_flag:=case p_page when 'home' then 'pageHome' when 'gallery' then 'pageProperties'
    when 'advertisements' then 'pageAdvertisements' when 'owner' then 'pageOwner'
    when 'contact' then 'pageContact' else 'pageOffice' end;
  if coalesce(v_flags->>v_page_flag,'true')<>'true' then return false;end if;
  if p_event='search' and (p_page<>'gallery' or coalesce(v_flags->>'propertySearch','true')<>'true'
    or p_result_count is null or p_result_count<0 or p_result_count>100000) then return false;end if;
  if p_event='whatsapp_click' and coalesce(v_flags->>'whatsapp','true')<>'true' then return false;end if;
  if p_event='call_click' and coalesce(v_flags->>'call','true')<>'true' then return false;end if;
  if coalesce(p_property_ref,'')<>'' then
    v_key:=jsa_private.property_key(p_property_ref,v_content);
    if v_key is null then return false;end if;
  elsif p_event='property_open' then return false;end if;
  if p_event='property_open' and coalesce(v_flags->>'posterViewer','true')<>'true' then return false;end if;
  if p_event='whatsapp_click' and v_key<>'' and
    ((p_page='advertisements' and coalesce(v_flags->>'advertisementContact','true')<>'true') or
     (p_page<>'advertisements' and coalesce(v_flags->>'propertyEnquiry','true')<>'true')) then return false;end if;
  v_hash:=md5(p_session::text);v_day:=(v_now at time zone 'Asia/Karachi')::date;v_bucket:=date_trunc('minute',v_now);
  perform pg_catalog.pg_advisory_xact_lock(847127);
  delete from jsa_private.analytics_events where last_seen<v_now-interval '2 hours';
  delete from jsa_private.analytics_sessions where last_seen<v_now-interval '2 hours';
  delete from jsa_private.request_buckets where bucket<v_now-interval '2 hours';
  delete from public.jsa_analytics_daily where day<v_day-365;
  delete from public.jsa_analytics_pages_daily where day<v_day-365;
  delete from public.jsa_analytics_properties_daily where day<v_day-365;
  select n into v_n from jsa_private.request_buckets where bucket=v_bucket and kind='analytics';
  if coalesce(v_n,0)>=1000 then return false;end if;
  select n into v_n from jsa_private.analytics_sessions where client_hash=v_hash and window_start>v_now-interval '1 minute';
  if coalesce(v_n,0)>=120 then return false;end if;
  v_gap:=case when p_event='page_view' then interval '30 seconds' when p_event='search' then interval '2 seconds'
    when p_event='property_open' then interval '5 seconds' else interval '2 seconds' end;
  select last_seen into v_last from jsa_private.analytics_events
    where client_hash=v_hash and event=p_event and page=p_page and property_key=v_key;
  if v_last>v_now-v_gap then return false;end if;
  select last_seen into v_last from jsa_private.analytics_sessions where client_hash=v_hash;
  v_new_session:=v_last is null or v_last<v_now-interval '30 minutes';
  insert into jsa_private.request_buckets(bucket,kind,n) values(v_bucket,'analytics',1)
    on conflict(bucket,kind) do update set n=jsa_private.request_buckets.n+1;
  insert into jsa_private.analytics_sessions(client_hash,last_seen,window_start,n) values(v_hash,v_now,v_now,1)
    on conflict(client_hash) do update set last_seen=v_now,
      n=case when jsa_private.analytics_sessions.window_start>v_now-interval '1 minute' then jsa_private.analytics_sessions.n+1 else 1 end,
      window_start=case when jsa_private.analytics_sessions.window_start>v_now-interval '1 minute' then jsa_private.analytics_sessions.window_start else v_now end;
  insert into jsa_private.analytics_events(client_hash,event,page,property_key,last_seen) values(v_hash,p_event,p_page,v_key,v_now)
    on conflict(client_hash,event,page,property_key) do update set last_seen=v_now;
  insert into public.jsa_analytics_daily(day,sessions,page_views,searches,zero_results,property_opens,whatsapp_clicks,call_clicks)
    values(v_day,v_new_session::integer,(p_event='page_view')::integer,(p_event='search')::integer,
      (p_event='search' and p_result_count=0)::integer,(p_event='property_open')::integer,
      (p_event='whatsapp_click')::integer,(p_event='call_click')::integer)
    on conflict(day) do update set
      sessions=jsa_analytics_daily.sessions+excluded.sessions,
      page_views=jsa_analytics_daily.page_views+excluded.page_views,
      searches=jsa_analytics_daily.searches+excluded.searches,
      zero_results=jsa_analytics_daily.zero_results+excluded.zero_results,
      property_opens=jsa_analytics_daily.property_opens+excluded.property_opens,
      whatsapp_clicks=jsa_analytics_daily.whatsapp_clicks+excluded.whatsapp_clicks,
      call_clicks=jsa_analytics_daily.call_clicks+excluded.call_clicks;
  if p_event='page_view' then
    insert into public.jsa_analytics_pages_daily(day,page,views) values(v_day,p_page,1)
      on conflict(day,page) do update set views=jsa_analytics_pages_daily.views+1;
  end if;
  if v_key<>'' then
    insert into public.jsa_analytics_properties_daily(day,property_key,opens,whatsapp_clicks,call_clicks)
      values(v_day,v_key,(p_event='property_open')::integer,(p_event='whatsapp_click')::integer,(p_event='call_click')::integer)
      on conflict(day,property_key) do update set
        opens=jsa_analytics_properties_daily.opens+excluded.opens,
        whatsapp_clicks=jsa_analytics_properties_daily.whatsapp_clicks+excluded.whatsapp_clicks,
        call_clicks=jsa_analytics_properties_daily.call_clicks+excluded.call_clicks;
  end if;
  return true;
end;
$$;
revoke all on function public.jsa_track_analytics(uuid,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.jsa_track_analytics(uuid,text,text,text,integer) to anon,authenticated;

-- One bounded private report call; privileged raw tables stay inaccessible.
create or replace function public.jsa_engagement_report(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v_start date;v_end date;v_result jsonb;
begin
  if (select auth.uid()) is distinct from 'ab917e3a-1d14-42c1-bcc2-2cd20e481900'::uuid then
    raise exception 'Main Admin access required.' using errcode='42501';
  end if;
  v_end:=(now() at time zone 'Asia/Karachi')::date;
  v_start:=v_end-greatest(1,least(coalesce(p_days,30),90))+1;
  select jsonb_build_object(
    'from',v_start,'to',v_end,'timezone','Asia/Karachi',
    'totals',(select jsonb_build_object('sessions',coalesce(sum(sessions),0),'page_views',coalesce(sum(page_views),0),
      'searches',coalesce(sum(searches),0),'zero_results',coalesce(sum(zero_results),0),'property_opens',coalesce(sum(property_opens),0),
      'whatsapp_clicks',coalesce(sum(whatsapp_clicks),0),'call_clicks',coalesce(sum(call_clicks),0))
      from public.jsa_analytics_daily where day between v_start and v_end),
    'current_likes',(select count(*) from public.jsa_property_likes),
    'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from public.jsa_analytics_daily d where day between v_start and v_end),'[]'::jsonb),
    'pages',coalesce((select jsonb_agg(to_jsonb(s) order by s.views desc) from
      (select page,sum(views) as views from public.jsa_analytics_pages_daily where day between v_start and v_end group by page) s),'[]'::jsonb),
    'properties',coalesce((select jsonb_agg(to_jsonb(s) order by s.opens desc,s.likes desc,s.property_key) from
      (with activity as (select property_key,sum(opens) as opens,sum(whatsapp_clicks) as whatsapp_clicks,sum(call_clicks) as call_clicks
          from public.jsa_analytics_properties_daily where day between v_start and v_end group by property_key),
        liked as (select property_key,count(*) as likes from public.jsa_property_likes group by property_key)
       select coalesce(a.property_key,l.property_key) as property_key,coalesce(a.opens,0) as opens,
         coalesce(a.whatsapp_clicks,0) as whatsapp_clicks,coalesce(a.call_clicks,0) as call_clicks,coalesce(l.likes,0) as likes
       from activity a full join liked l on a.property_key=l.property_key
       order by opens desc,likes desc,property_key limit 100) s),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.jsa_engagement_report(integer) from public,anon,authenticated;
grant execute on function public.jsa_engagement_report(integer) to authenticated;

-- This setup does not modify public property data or grant visitors admin access.
-- Installers should verify both allow and deny cases with tests/engagement-sql.test.cjs.

commit;
