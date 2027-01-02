begin;
do $$ begin
 if has_table_privilege('anon','public.creator_profiles','select')
 or has_table_privilege('authenticated','public.creator_profiles','delete')
 or has_column_privilege('authenticated','public.creator_profiles','owner_id','update')
 then raise exception 'unexpected grants'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
values ('ada27000-0000-4000-8000-000000000001','creator27a@example.invalid',now(),false),
       ('ada27000-0000-4000-8000-000000000002','creator27b@example.invalid',now(),false);
set local role authenticated;
set local request.jwt.claims = '{"sub":"ada27000-0000-4000-8000-000000000001","role":"authenticated"}';
insert into public.creator_profiles(owner_id,display_name,username) values(auth.uid(),'Demo','tester27_a');
update public.creator_profiles set display_name='Demo Baru',bio='Bio uji',category='Podcast' where owner_id=auth.uid();
set local role anon;
do $$ begin
 if public.creator_username_available('tester27_a') or not public.creator_username_available('tester27_b')
 then raise exception 'availability mismatch'; end if;
end $$;
set local role authenticated;
set local request.jwt.claims = '{"sub":"ada27000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
 if exists(select from public.creator_profiles) then raise exception 'cross account read'; end if;
 update public.creator_profiles set bio='overwrite';
 if found then raise exception 'cross account update'; end if;
 begin
  insert into public.creator_profiles(owner_id,display_name,username) values('ada27000-0000-4000-8000-000000000001','Other','tester27_b');
  raise exception 'cross account insert';
 exception when insufficient_privilege then null; end;
 begin
  insert into public.creator_profiles(owner_id,display_name,username) values(auth.uid(),'Other','tester27_a');
  raise exception 'duplicate username';
 exception when unique_violation then null; end;
 begin
  insert into public.creator_profiles(owner_id,display_name,username) values(auth.uid(),'Other','Tester27_A');
  raise exception 'uppercase username';
 exception when check_violation then null; end;
end $$;
insert into public.creator_profiles(owner_id,display_name,username) values(auth.uid(),'Other','tester27_b');
set local request.jwt.claims = '{"sub":"ada27000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
 if (select count(*) from public.creator_profiles where display_name='Demo Baru' and bio='Bio uji' and category='Podcast') <> 1
 then raise exception 'profile restore failed'; end if;
end $$;
rollback;
