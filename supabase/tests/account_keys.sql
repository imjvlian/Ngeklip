begin;
do $$ begin
 if has_table_privilege('anon','public.account_keys','select')
 or has_table_privilege('authenticated','public.account_keys','insert')
 or has_function_privilege('anon','public.save_account_key(uuid,text,text,uuid)','execute')
 then raise exception 'unexpected grants'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous)
values ('00000000-0000-4000-8000-000000000001','a@example.invalid',now(),false),
       ('00000000-0000-4000-8000-000000000002','b@example.invalid',now(),false);
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $$ declare old_id uuid; next_id uuid;
begin
 old_id:=public.save_account_key(auth.uid(),repeat('b',64),repeat('e',128),null);
 next_id:=public.save_account_key(auth.uid(),repeat('b',64),repeat('a',128),old_id);
 if old_id=next_id then raise exception 'revision not changed'; end if;
 begin
   perform public.save_account_key(auth.uid(),repeat('b',64),repeat('e',128),old_id);
   raise exception 'stale update allowed';
 exception when raise_exception then if sqlerrm <> 'stale revision' then raise; end if; end;
end $$;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $$ begin
 if exists(select from public.account_keys) then raise exception 'not isolated'; end if;
 delete from public.account_keys;
 if found then raise exception 'cross-user delete'; end if;
 begin
   perform public.save_account_key('00000000-0000-4000-8000-000000000001',repeat('a',64),repeat('a',128),null);
   raise exception 'cross-user write';
 exception when raise_exception then if sqlerrm <> 'verified account required' then raise; end if; end;
end $$;
rollback;
