-- Only opaque records. A revision prevents stale devices overwriting changes.
create table public.account_keys (
  owner_id uuid not null references auth.users(id) on delete cascade,
  slot text not null check (slot ~ '^[0-9a-f]{64}$'),
  envelope text not null check (length(envelope) between 74 and 4096 and envelope ~ '^[0-9a-f]+$'),
  revision uuid not null default gen_random_uuid(),
  primary key(owner_id,slot)
);
alter table public.account_keys enable row level security;
revoke all on public.account_keys from public, anon, authenticated;
grant select, delete on public.account_keys to authenticated;
create policy account_keys_owner_read on public.account_keys for select to authenticated
 using ((select auth.uid())=owner_id);
create policy account_keys_owner_delete on public.account_keys for delete to authenticated
 using ((select auth.uid())=owner_id);

create function public.save_account_key(account_id uuid, key_slot text, payload text, previous uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
 if account_id is distinct from auth.uid() or not exists (
    select 1 from auth.users where id=account_id and email_confirmed_at is not null
    and not is_anonymous and deleted_at is null
 ) then raise exception 'verified account required'; end if;
 if previous is null then
    insert into public.account_keys(owner_id,slot,envelope) values(account_id,key_slot,payload)
    on conflict do nothing returning revision into ticket;
 else
    update public.account_keys set envelope=payload, revision=gen_random_uuid()
    where owner_id=account_id and slot=key_slot and revision=previous returning revision into ticket;
 end if;
 if ticket is null then raise exception 'stale revision'; end if;
 return ticket;
end $$;
revoke all on function public.save_account_key(uuid,text,text,uuid) from public, anon;
grant execute on function public.save_account_key(uuid,text,text,uuid) to authenticated;
