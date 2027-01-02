begin;
do $$ declare
  meta jsonb := '{"creator":{"display_name":"Demo","username":"consent_test_27","bio":"","category":"Gaming"},"registration_consent":{"privacy":"2027-01-02.1","terms":"2027-01-02.1","accepted_privacy":true,"accepted_terms":true}}';
  uid uuid := gen_random_uuid();
begin
  if has_table_privilege('anon','public.registration_consents','select')
    or has_table_privilege('authenticated','public.registration_consents','insert')
    or has_table_privilege('authenticated','public.registration_consents','update')
    or has_table_privilege('authenticated','public.registration_consents','delete')
    then raise exception 'bad privileges'; end if;
  begin
    insert into auth.users(id,raw_user_meta_data) values(uid,meta #- '{registration_consent,accepted_privacy}');
    raise exception 'accepted missing consent';
  exception when raise_exception then if sqlerrm <> 'registration consent required' then raise; end if; end;
  begin
    insert into auth.users(id,email,raw_app_meta_data) values(uid,'no-consent@example.invalid','{"provider":"email"}');
    raise exception 'accepted empty email signup';
  exception when raise_exception then if sqlerrm <> 'registration consent required' then raise; end if; end;
  begin
    insert into auth.users(id,raw_user_meta_data) values(uid,jsonb_set(meta,'{registration_consent,accepted_terms}','false'));
    raise exception 'accepted declined terms';
  exception when raise_exception then if sqlerrm <> 'registration consent required' then raise; end if; end;
  insert into auth.users(id,raw_user_meta_data) values(uid,meta);
  update auth.users set raw_user_meta_data='{}' where id=uid;
  if not exists(select from public.registration_consents where owner_id=uid and accepted_at=now())
    or not exists(select from public.creator_profiles where owner_id=uid and category='Gaming')
    then raise exception 'missing signup data'; end if;
  delete from auth.users where id=uid;
  if exists(select from public.registration_consents where owner_id=uid) or exists(select from public.creator_profiles where owner_id=uid)
    then raise exception 'cleanup failed'; end if;
end $$;
rollback;
