-- Nearby business listings for Supabase: add a business, claim one, get verified.
-- Run this once in the SQL editor, after `schema.sql`.
--
-- What is public: live listings, and which places are verified with the details the owner keeps.
-- What is private: who claimed a place, their name, phone number, proof and code.
-- Only the person who sent a claim and the reviewers can read those.

-- ---------------------------------------------------------------- tables

-- People who may approve listings and claims. Nobody can read or change this from the app.
-- Add yourself in the SQL editor:
--   insert into public.reviewers select id from public.profiles where handle = 'your_username';
create table public.reviewers (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  added_at timestamptz not null default now()
);

-- Places people add. Hidden from everyone else until a reviewer puts them live.
create table public.business_listings (
  id uuid primary key default gen_random_uuid(),
  bucket text not null check (bucket in ('eat', 'hangout', 'live', 'play')),
  kind text not null check (kind ~ '^[a-z]{2,20}$'),
  name text not null check (char_length(name) between 2 and 80),
  city text not null check (city ~ '^[a-z]{2,30}$'),
  area text check (char_length(area) between 2 and 60),
  lat double precision not null check (lat between 26.3 and 30.5),
  lng double precision not null check (lng between 80.0 and 88.3),
  -- True when the point marks the town or neighbourhood and not the door.
  approx boolean not null default true,
  line text check (char_length(line) between 2 and 140),
  hours text check (char_length(hours) between 2 and 80),
  phone text check (phone ~ '^\+?[0-9][0-9 ()-]{5,18}$'),
  website text check (char_length(website) <= 200 and website ~ '^https?://[^\s"<>\\]+\.[^\s"<>\\]+$'),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  status text not null default 'pending' check (status in ('pending', 'live', 'declined')),
  submitted_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);

create index business_listings_status_idx on public.business_listings (status, created_at desc);
create index business_listings_sender_idx on public.business_listings (submitted_by, created_at desc);

-- A six digit code, made here so the phone cannot choose it.
create function public.new_claim_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select lpad((('x' || substr(md5(pg_catalog.gen_random_uuid()::text), 1, 7))::bit(28)::int % 1000000)::text, 6, '0');
$$;

-- Requests to run a place. Private to the sender and the reviewers.
create table public.business_claims (
  id uuid primary key default gen_random_uuid(),
  -- A place from the guide, or `b-` and the id of an added listing.
  place_id text not null check (char_length(place_id) between 1 and 120),
  member_id uuid not null default auth.uid()
    constraint business_claims_member_id_fkey references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'staff')),
  contact_name text check (char_length(contact_name) between 2 and 60),
  contact_phone text check (contact_phone ~ '^\+?[0-9][0-9 ()-]{5,18}$'),
  -- Where a reviewer can check: the place's own page, or the number on its sign.
  proof text check (char_length(proof) <= 300),
  code text default public.new_claim_code(),
  status text not null default 'pending' check (status in ('pending', 'verified', 'declined')),
  reason text check (reason in ('no_answer', 'wrong_code', 'not_business', 'duplicate', 'other')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  -- Contact details must be there while a claim is open or verified. A declined claim keeps none.
  check (status = 'declined' or (contact_name is not null and contact_phone is not null))
);

-- One open or verified claim per person per place.
create unique index business_claims_open_idx on public.business_claims (place_id, member_id)
  where status in ('pending', 'verified');
create index business_claims_status_idx on public.business_claims (status, created_at);

-- The public half of a claim: this place is verified, and the details its owner keeps.
create table public.verified_places (
  place_id text primary key check (char_length(place_id) between 1 and 120),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  verified_at timestamptz not null default now(),
  hours text check (char_length(hours) between 2 and 80),
  phone text check (phone ~ '^\+?[0-9][0-9 ()-]{5,18}$'),
  website text check (char_length(website) <= 200 and website ~ '^https?://[^\s"<>\\]+\.[^\s"<>\\]+$'),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------- functions

create function public.is_reviewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.reviewers where member_id = (select auth.uid()));
$$;

-- Which listings the signed-in person sent. The sender is not shown on the listing itself.
create function public.my_business_listings()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.business_listings where submitted_by = (select auth.uid());
$$;

-- At most 5 added places a day for each person.
create function public.check_listing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.business_listings
    where submitted_by = new.submitted_by and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Too many listings today' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger business_listings_check
before insert on public.business_listings
for each row execute function public.check_listing();

-- At most 5 claims a day, none on a place that already has a verified owner,
-- and none on an added listing that is not live, unless the same person added it.
create function public.check_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.business_claims
    where member_id = new.member_id and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'Too many claims today' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.verified_places where place_id = new.place_id) then
    raise exception 'Place already verified' using errcode = 'P0001';
  end if;
  if new.place_id like 'b-%' and not exists (
    select 1 from public.business_listings
    where 'b-' || id::text = new.place_id
      and (status = 'live' or (status = 'pending' and submitted_by = new.member_id))
  ) then
    raise exception 'Unknown listing' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger business_claims_check
before insert on public.business_claims
for each row execute function public.check_claim();

-- Taking back a verified claim, or deleting the account, also takes the badge down.
create function public.drop_verified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'verified' then
    delete from public.verified_places where place_id = old.place_id and owner_id = old.member_id;
  end if;
  return old;
end;
$$;

create trigger business_claims_drop_verified
after delete on public.business_claims
for each row execute function public.drop_verified();

-- Taking a listing back takes the claims on it along.
create function public.drop_listing_claims()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.business_claims where place_id = 'b-' || old.id::text;
  return old;
end;
$$;

create trigger business_listings_drop_claims
after delete on public.business_listings
for each row execute function public.drop_listing_claims();

create function public.touch_verified()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger verified_places_touch
before update on public.verified_places
for each row execute function public.touch_verified();

-- Nobody rates the place they run.
create function public.check_own_place()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.verified_places where place_id = new.place_id and owner_id = new.author_id) then
    raise exception 'Own place review' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger reviews_own_place
before insert or update on public.reviews
for each row execute function public.check_own_place();

-- A reviewer's answer to a listing. Live listings can also be taken down again.
-- Turning one down turns down the claims on it too, and wipes their contact details.
create function public.review_listing(listing_id uuid, verdict text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  was text;
begin
  if not public.is_reviewer() then
    raise exception 'Reviewers only' using errcode = '42501';
  end if;
  if verdict is null or verdict not in ('live', 'declined') then
    raise exception 'Unknown answer' using errcode = '22023';
  end if;
  select status into was from public.business_listings where id = listing_id for update;
  if was is null then
    raise exception 'Gone' using errcode = 'P0002';
  end if;
  update public.business_listings
  set status = verdict, decided_at = now(), decided_by = (select auth.uid())
  where id = listing_id;
  if verdict = 'declined' then
    delete from public.verified_places where place_id = 'b-' || listing_id::text;
    update public.business_claims
    set status = 'declined', code = null, contact_name = null, contact_phone = null, proof = null,
        reason = 'other', decided_at = now(), decided_by = (select auth.uid())
    where place_id = 'b-' || listing_id::text and status <> 'declined';
  end if;
end;
$$;

-- A reviewer's answer to a claim. Declining wipes the contact details, and
-- declining a verified claim takes the badge down.
create function public.review_claim(claim_id uuid, verdict text, why text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  claim public.business_claims;
begin
  if not public.is_reviewer() then
    raise exception 'Reviewers only' using errcode = '42501';
  end if;
  select * into claim from public.business_claims where id = claim_id for update;
  if claim.id is null then
    raise exception 'Gone' using errcode = 'P0002';
  end if;
  if verdict = 'verified' then
    if claim.status <> 'pending' then
      raise exception 'Already answered' using errcode = 'P0001';
    end if;
    insert into public.verified_places (place_id, owner_id)
    values (claim.place_id, claim.member_id)
    on conflict (place_id) do nothing;
    if not found then
      raise exception 'Place already verified' using errcode = 'P0001';
    end if;
    delete from public.reviews where place_id = claim.place_id and author_id = claim.member_id;
    update public.business_claims
    set status = 'verified', code = null, reason = null, decided_at = now(), decided_by = (select auth.uid())
    where id = claim_id;
  elsif verdict = 'declined' then
    if claim.status = 'declined' then
      raise exception 'Already answered' using errcode = 'P0001';
    end if;
    delete from public.verified_places where place_id = claim.place_id and owner_id = claim.member_id;
    update public.business_claims
    set status = 'declined', code = null, contact_name = null, contact_phone = null, proof = null,
        reason = coalesce(why, 'other'), decided_at = now(), decided_by = (select auth.uid())
    where id = claim_id;
  else
    raise exception 'Unknown answer' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------- who may do what

alter table public.reviewers enable row level security;
alter table public.business_listings enable row level security;
alter table public.business_claims enable row level security;
alter table public.verified_places enable row level security;

-- As in `schema.sql`: take every default right away, then hand back only what the app needs.
revoke all on public.reviewers, public.business_listings, public.business_claims, public.verified_places
  from public, anon, authenticated;
revoke execute on function
  public.new_claim_code(), public.is_reviewer(), public.my_business_listings(), public.check_listing(),
  public.check_claim(), public.drop_verified(), public.drop_listing_claims(), public.touch_verified(), public.check_own_place(),
  public.review_listing(uuid, text), public.review_claim(uuid, text, text)
  from public, anon, authenticated;

-- Needed for the code's default value when a claim is sent.
grant execute on function public.new_claim_code() to authenticated;
grant execute on function public.is_reviewer(), public.my_business_listings() to authenticated;
-- These two check for a reviewer themselves, before anything else.
grant execute on function public.review_listing(uuid, text), public.review_claim(uuid, text, text) to authenticated;

-- Who sent or decided a listing is left out of what people can read.
grant select (id, bucket, kind, name, city, area, lat, lng, approx, line, hours, phone, website, instagram, status, created_at)
  on public.business_listings to anon, authenticated;
grant insert (bucket, kind, name, city, area, lat, lng, approx, line, hours, phone, website, instagram), delete
  on public.business_listings to authenticated;

grant select (id, place_id, member_id, role, contact_name, contact_phone, proof, code, status, reason, created_at, decided_at)
  on public.business_claims to authenticated;
grant insert (place_id, role, contact_name, contact_phone, proof), delete on public.business_claims to authenticated;

-- The owner's account is left out of what people can read.
grant select (place_id, verified_at, hours, phone, website, instagram, updated_at)
  on public.verified_places to anon, authenticated;
grant update (hours, phone, website, instagram) on public.verified_places to authenticated;

create policy "Live listings are public" on public.business_listings
  for select to anon using (status = 'live');
create policy "Members see live listings and their own" on public.business_listings
  for select to authenticated
  using (status = 'live' or submitted_by = (select auth.uid()) or (select public.is_reviewer()));
create policy "Members add listings as themselves" on public.business_listings
  for insert to authenticated with check (submitted_by = (select auth.uid()) and status = 'pending');
create policy "Members take back a waiting listing" on public.business_listings
  for delete to authenticated using (submitted_by = (select auth.uid()) and status <> 'live');

create policy "Claims are seen by their sender and reviewers" on public.business_claims
  for select to authenticated using (member_id = (select auth.uid()) or (select public.is_reviewer()));
create policy "Members claim as themselves" on public.business_claims
  for insert to authenticated with check (member_id = (select auth.uid()) and status = 'pending');
create policy "Members take back their own claim" on public.business_claims
  for delete to authenticated using (member_id = (select auth.uid()));

create policy "Verified places are public" on public.verified_places
  for select to anon, authenticated using (true);
create policy "Owners keep their details right" on public.verified_places
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
