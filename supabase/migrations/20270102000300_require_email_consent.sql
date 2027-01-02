-- Existing sessions and profile edits never fire this insert trigger.
-- Keep non-login fixtures without email credentials independent of registration.
create or replace function public.record_creator_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  profile jsonb := new.raw_user_meta_data->'creator';
  consent jsonb := new.raw_user_meta_data->'registration_consent';
begin
  if profile is null and consent is null and
    (new.email is null or (coalesce(new.encrypted_password,'') = '' and
      coalesce(new.raw_app_meta_data->>'provider','') <> 'email'))
  then return new; end if;
  if consent is distinct from '{"privacy":"2027-01-02.1","terms":"2027-01-02.1","accepted_privacy":true,"accepted_terms":true}'::jsonb
  then raise exception 'registration consent required'; end if;
  insert into public.creator_profiles(owner_id,display_name,username,bio,category)
    values(new.id,profile->>'display_name',profile->>'username',
           coalesce(profile->>'bio',''),coalesce(profile->>'category',''));
  insert into public.registration_consents(owner_id,privacy_version,terms_version)
    values(new.id,consent->>'privacy',consent->>'terms');
  return new;
end $$;
