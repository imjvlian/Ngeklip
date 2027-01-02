create table public.registration_consents (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  privacy_version text not null,
  terms_version text not null,
  accepted_at timestamptz not null default now()
);
alter table public.registration_consents enable row level security;
revoke all on public.registration_consents from anon, authenticated, public;
grant select on public.registration_consents to authenticated;
create policy read_own_registration_consent on public.registration_consents
  for select to authenticated using (owner_id = (select auth.uid()));

-- Capture explicit acceptance at creation only. Later user_metadata edits
-- cannot change a server timestamp or create a record for an older account.
create function public.record_creator_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  profile jsonb := new.raw_user_meta_data->'creator';
  consent jsonb := new.raw_user_meta_data->'registration_consent';
begin
  if profile is null and consent is null then return new; end if;
  if consent is distinct from '{"privacy":"2027-01-02.1","terms":"2027-01-02.1","accepted_privacy":true,"accepted_terms":true}'::jsonb
  then raise exception 'registration consent required'; end if;
  insert into public.creator_profiles(owner_id,display_name,username,bio,category)
    values(new.id,profile->>'display_name',profile->>'username',
           coalesce(profile->>'bio',''),coalesce(profile->>'category',''));
  insert into public.registration_consents(owner_id,privacy_version,terms_version)
    values(new.id,consent->>'privacy',consent->>'terms');
  return new;
end $$;
revoke all on function public.record_creator_signup() from anon, authenticated, public;
create trigger ngeklip_creator_signup after insert on auth.users
  for each row execute function public.record_creator_signup();
