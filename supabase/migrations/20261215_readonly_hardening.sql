-- Incremental, idempotent Read-Only Mode & Integrity Hardening Migration
-- Safe for: (A) Fresh install, (B) Commercial controls install, (C) Partial install without diary triggers, (D) Repeated runs.
-- DO NOT execute against live database without explicit owner review and approval.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- 1. Ensure UTC-deterministic calendar-month arithmetic
create or replace function public.td_add_calendar_months(p_base timestamptz, p_months integer)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select ((p_base at time zone 'UTC') + make_interval(months => greatest(1, p_months))) at time zone 'UTC';
$$;

-- 2. Harden td_plan_guard for INSERT, UPDATE, and DELETE across trades and financial/journal meta keys
create or replace function public.td_plan_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.platform_pricing;
  target_uid uuid;
begin
  if tg_op = 'DELETE' then target_uid := old.user_id;
  else target_uid := new.user_id;
  end if;

  if auth.uid() is null then return coalesce(new, old); end if;
  if target_uid is distinct from auth.uid()
     or (tg_op = 'UPDATE' and old.user_id is distinct from target_uid)
     or exists (select 1 from public.profiles where user_id = target_uid and is_blocked) then
    raise exception 'Diary write denied' using errcode = '42501';
  end if;

  select * into p from public.platform_pricing where id = 'default';
  if not found or not coalesce(p.enforcement_enabled, false) then
    return coalesce(new, old);
  end if;

  if public.td_role(target_uid) in ('admin','owner') or public.is_user_pro(target_uid) then
    return coalesce(new, old);
  end if;

  if tg_table_name = 'trades' then
    raise exception 'Read-Only Mode: Trial or subscription expired. Existing trades remain safe and exportable.' using errcode = '42501';
  elsif tg_table_name = 'traders_diary_meta' then
    -- Only profile preferences remain writable. Check both sides of a key rename.
    if (tg_op = 'INSERT' or old.key in ('user_name','user_avatar'))
       and (tg_op = 'DELETE' or new.key in ('user_name','user_avatar')) then
      return coalesce(new, old);
    end if;
    raise exception 'Read-Only Mode: Trial or subscription expired. Financial and journal records are read-only.' using errcode = '42501';
  end if;

  return coalesce(new, old);
end $$;

-- 3. Safely install or upgrade triggers on trades & traders_diary_meta (covers INSERT, UPDATE, DELETE)
do $$
begin
  if to_regclass('public.trades') is not null then
    drop trigger if exists td_trade_limits on public.trades;
    create trigger td_trade_limits
      before insert or update or delete on public.trades
      for each row execute function public.td_plan_guard();
  end if;

  if to_regclass('public.traders_diary_meta') is not null then
    drop trigger if exists td_account_limits on public.traders_diary_meta;
    create trigger td_account_limits
      before insert or update or delete on public.traders_diary_meta
      for each row execute function public.td_plan_guard();
  end if;
end $$;

-- 4. Ensure is_user_pro treats grandfathered & complimentary access safely without altering subscription rows
create or replace function public.is_user_pro(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.subscriptions s
    where s.user_id = uid
      and (
        s.complimentary_access
        or s.grandfathered_access
        or (s.plan = 'pro' and s.status = 'active' and s.current_period_end > now())
        or (s.status = 'trialing' and s.trial_ends_at is not null and s.trial_ends_at > now())
      )
  );
$$;
revoke all on function public.is_user_pro(uuid) from public, anon, authenticated;
grant execute on function public.is_user_pro(uuid) to service_role;

-- 5. Support OWNER_LIFETIME and COMPLIMENTARY_ACCESS cleanly in td_access
create or replace function public.td_access(p_device text, p_label text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  result := public.td_access_base(p_device, p_label);
  if result ? 'isOwnerLifetime' and (result->>'isOwnerLifetime')::boolean then
    result := result || '{"accessState":"OWNER_LIFETIME"}'::jsonb;
  elsif result ? 'plan' and exists (
    select 1 from public.subscriptions
    where user_id = auth.uid() and (grandfathered_access or complimentary_access)
  ) then
    result := result || '{"accessState":"COMPLIMENTARY_ACCESS"}'::jsonb;
  end if;
  return result;
end $$;
revoke all on function public.td_access(text, text) from public, anon;
grant execute on function public.td_access(text, text) to authenticated;

commit;
