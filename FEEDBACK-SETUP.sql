-- JSA moderated reviews. Run once in the EXISTING Supabase project's SQL Editor.
-- Reuses the existing Main Admin ID; never put a service-role key in website code.
-- No existing properties, images, settings or accounts are changed by this file.
begin;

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

commit;

-- Read-only verification: visitors have no table privileges; the Main Admin
-- policy controls moderation, and visitors can execute only the two safe RPCs.
select policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='public' and tablename='jsa_feedback';
