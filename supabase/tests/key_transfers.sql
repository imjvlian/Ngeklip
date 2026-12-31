begin;
do $$
begin
 if has_table_privilege('anon','public.key_transfers','select')
    or has_function_privilege('anon','public.start_key_transfer(text)','execute')
    or has_table_privilege('authenticated','public.key_transfers','update')
 then raise exception 'unexpected access'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
values ('00000000-0000-4000-8000-000000000001','a@example.invalid',now(),false),
       ('00000000-0000-4000-8000-000000000002','b@example.invalid',now(),false);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$
declare old_id uuid; new_id uuid;
begin
 old_id := public.start_key_transfer(repeat('a',128));
 new_id := public.start_key_transfer(repeat('b',128));
 if old_id = new_id or (select count(*) from public.key_transfers) <> 1 then raise exception 'bad replacement'; end if;
 delete from public.key_transfers where transfer_id = old_id;
 if not exists (select 1 from public.key_transfers where transfer_id=new_id) then raise exception 'new transfer lost'; end if;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
 if exists(select 1 from public.key_transfers) then raise exception 'not isolated'; end if;
 delete from public.key_transfers where owner_id='00000000-0000-4000-8000-000000000001';
 if found then raise exception 'cross-account deletion'; end if;
end $$;
reset role;
update public.key_transfers set expires_at=now()-interval '1 second'
 where owner_id='00000000-0000-4000-8000-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ begin
 if exists(select 1 from public.key_transfers) then raise exception 'expired row visible'; end if;
 perform public.start_key_transfer(repeat('c',128));
 delete from public.key_transfers where owner_id=auth.uid();
 if not found then raise exception 'cannot revoke own transfer'; end if;
end $$;
rollback;
