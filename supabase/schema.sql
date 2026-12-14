-- Nearby community tables for Supabase.
-- Run this once in the SQL editor of a new Supabase project.
-- It creates accounts' public profiles, posts, reviews, likes and reports,
-- and the rules for who may read and write each one.
-- Photos and videos are left out on purpose.

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  group_id text not null check (char_length(group_id) between 1 and 60),
  -- A plain hex colour only, so a profile can never point at an outside address.
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  joined_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid()
    constraint posts_author_id_fkey references public.profiles (id) on delete cascade,
  group_id text not null check (char_length(group_id) between 1 and 60),
  kind text not null check (kind in ('update', 'food', 'event', 'question')),
  text text not null check (char_length(text) between 3 and 280),
  place_id text check (place_id is null or char_length(place_id) <= 120),
  created_at timestamptz not null default now()
);

create index posts_created_at_idx on public.posts (created_at desc);
create index posts_author_idx on public.posts (author_id, created_at desc);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id text not null check (char_length(place_id) between 1 and 120),
  author_id uuid not null default auth.uid()
    constraint reviews_author_id_fkey references public.profiles (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  dish text not null default '' check (char_length(dish) <= 40),
  text text not null default '' check (char_length(text) <= 500),
  tags text[] not null default '{}' check (
    tags <@ array['hangout', 'work', 'family', 'budget', 'date']::text[]
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One review per member per place. Saving again edits it.
  unique (place_id, author_id)
);

create index reviews_place_idx on public.reviews (place_id);

create table public.likes (
  target_type text not null check (target_type in ('post', 'review')),
  target_id uuid not null,
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, member_id)
);

create table public.reports (
  id bigint generated always as identity primary key,
  target_type text not null check (target_type in ('post', 'review')),
  target_id uuid not null,
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('spam', 'rude', 'wrong', 'other')),
  created_at timestamptz not null default now(),
  unique (target_type, target_id, member_id)
);

-- -------------------------------------------------------------- triggers

-- A new account gets its public profile from the details given at sign-up.
-- If the username is taken or not allowed, the sign-up fails as a whole.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, handle, group_id, color)
  values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 40),
    lower(coalesce(new.raw_user_meta_data ->> 'handle', '')),
    coalesce(new.raw_user_meta_data ->> 'group_id', ''),
    case
      when lower(coalesce(new.raw_user_meta_data ->> 'color', '')) ~ '^#[0-9a-f]{6}$'
        then lower(new.raw_user_meta_data ->> 'color')
      else '#0b6e56'
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Slow down flooding: at most 5 posts in 10 minutes, and no exact repeats in that time.
create function public.check_post_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  select count(*) into recent
  from public.posts
  where author_id = new.author_id
    and created_at > now() - interval '10 minutes';
  if recent >= 5 then
    raise exception 'Too many posts in a few minutes' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.posts
    where author_id = new.author_id
      and text = new.text
      and created_at > now() - interval '10 minutes'
  ) then
    raise exception 'Duplicate post' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger posts_rate_limit
before insert on public.posts
for each row execute function public.check_post_rate();

-- The time of a review edit is set here, not by the phone.
create function public.touch_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger reviews_touch
before update on public.reviews
for each row execute function public.touch_review();

-- Likes go when the post or review they belong to goes.
create function public.drop_likes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.likes
  where target_type = tg_argv[0] and target_id = old.id;
  return old;
end;
$$;

create trigger posts_drop_likes
after delete on public.posts
for each row execute function public.drop_likes('post');

create trigger reviews_drop_likes
after delete on public.reviews
for each row execute function public.drop_likes('review');

-- ---------------------------------------------------- who may do what

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.reviews enable row level security;
alter table public.likes enable row level security;
alter table public.reports enable row level security;

-- Supabase gives new tables wide default rights. Take them all away first,
-- then hand back only what the app needs, column by column.
revoke all on public.profiles, public.posts, public.reviews, public.likes, public.reports
  from public, anon, authenticated;
revoke execute on function
  public.handle_new_user(), public.check_post_rate(), public.touch_review(), public.drop_likes()
  from public, anon, authenticated;

grant select on public.profiles, public.posts, public.reviews, public.likes to anon, authenticated;
grant update (name, group_id, color) on public.profiles to authenticated;
grant insert (group_id, kind, text, place_id), delete on public.posts to authenticated;
grant insert (place_id, stars, dish, text, tags), update (stars, dish, text, tags), delete on public.reviews to authenticated;
grant insert (target_type, target_id), delete on public.likes to authenticated;
grant select, insert (target_type, target_id, reason) on public.reports to authenticated;

-- Profiles hold only what shows beside a post: name, username, area and colour.
create policy "Profiles are public" on public.profiles
  for select to anon, authenticated using (true);
create policy "Members edit their own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Posts are public" on public.posts
  for select to anon, authenticated using (true);
create policy "Members post as themselves" on public.posts
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Members delete their own posts" on public.posts
  for delete to authenticated using (author_id = (select auth.uid()));

create policy "Reviews are public" on public.reviews
  for select to anon, authenticated using (true);
create policy "Members review as themselves" on public.reviews
  for insert to authenticated with check (author_id = (select auth.uid()));
create policy "Members edit their own review" on public.reviews
  for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "Members delete their own review" on public.reviews
  for delete to authenticated using (author_id = (select auth.uid()));

create policy "Likes are public" on public.likes
  for select to anon, authenticated using (true);
create policy "Members like as themselves" on public.likes
  for insert to authenticated with check (member_id = (select auth.uid()));
create policy "Members remove their own like" on public.likes
  for delete to authenticated using (member_id = (select auth.uid()));

-- Reports are read by the project owner in the Supabase dashboard.
-- A member sees only the reports they sent, so the item stays hidden for them.
create policy "Members see their own reports" on public.reports
  for select to authenticated using (member_id = (select auth.uid()));
create policy "Members report as themselves" on public.reports
  for insert to authenticated with check (member_id = (select auth.uid()));
