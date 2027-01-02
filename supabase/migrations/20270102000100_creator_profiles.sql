create table public.creator_profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (
    display_name = btrim(display_name) and char_length(display_name) between 1 and 40
    and display_name !~ '[[:cntrl:]]' and display_name ~ '[^[:space:]]'
  ),
  username text not null unique check (username collate "C" ~ '^[a-z0-9_]{3,24}$'),
  bio text not null default '' check (char_length(bio) <= 140),
  category text not null default '' check (category in ('','Gaming','Podcast','Edukasi','Hiburan','Vlog','Lainnya'))
);

alter table public.creator_profiles enable row level security;
revoke all on public.creator_profiles from anon, authenticated, public;
grant select, insert on public.creator_profiles to authenticated;
grant update (display_name, username, bio, category) on public.creator_profiles to authenticated;

create policy own_profile_read on public.creator_profiles for select to authenticated
  using (owner_id = (select auth.uid()));
create policy own_profile_insert on public.creator_profiles for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy own_profile_edit on public.creator_profiles for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Only exact availability is exposed for registration. The unique constraint
-- decides concurrent claims once the user has an authenticated session.
create function public.creator_username_available(candidate text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce(candidate collate "C" ~ '^[a-z0-9_]{3,24}$', false)
    and not exists (select 1 from public.creator_profiles where username = candidate);
$$;
revoke all on function public.creator_username_available(text) from public;
grant execute on function public.creator_username_available(text) to anon, authenticated;
