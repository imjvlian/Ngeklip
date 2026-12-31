-- One temporary envelope per verified user. No provider, email or key metadata.
create table public.key_transfers (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  transfer_id uuid not null default gen_random_uuid(),
  envelope text not null check (length(envelope) between 72 and 2104 and envelope ~ '^[0-9a-f]+$'),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
alter table public.key_transfers enable row level security;
revoke all on public.key_transfers from public, anon, authenticated;
grant select, delete on public.key_transfers to authenticated;

create policy read_active on public.key_transfers for select to authenticated
  using ((select auth.uid()) = owner_id and expires_at > now());
create policy erase_own on public.key_transfers for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Replacing a transfer is atomic. The caller cannot specify owner, ID or expiry.
create function public.start_key_transfer(payload text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
  ticket uuid;
begin
  if account is null or not exists (
    select 1 from auth.users where id = account and email_confirmed_at is not null
      and not is_anonymous and deleted_at is null
  ) then raise exception 'verified account required'; end if;
  insert into public.key_transfers(owner_id,envelope) values(account,payload)
  on conflict(owner_id) do update set envelope=excluded.envelope,
    transfer_id=excluded.transfer_id, expires_at=excluded.expires_at
  returning transfer_id into ticket;
  return ticket;
end $$;
revoke all on function public.start_key_transfer(text) from public, anon;
grant execute on function public.start_key_transfer(text) to authenticated;

create extension if not exists pg_cron;
select cron.schedule('ngeklip-remove-expired-transfers', '* * * * *',
  $$delete from public.key_transfers where expires_at <= now()$$);
