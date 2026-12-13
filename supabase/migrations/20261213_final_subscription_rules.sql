-- Finalized Pricing, 30-Day Free Trial, Calendar-Month Validity & Read-Only Mode Rules
-- Non-destructive migration: preserves all existing trading records, accounts, and grandfathered users.
begin;

alter table public.platform_pricing
  add column if not exists quarterly_months integer not null default 3 check (quarterly_months >= 1),
  add column if not exists yearly_months integer not null default 12 check (yearly_months >= 1),
  add column if not exists yearly_free_months integer not null default 2 check (yearly_free_months >= 0),
  add column if not exists auto_calculate_yearly boolean not null default true,
  add column if not exists yearly_manual_override_inr integer,
  add column if not exists trial_enabled boolean not null default true,
  add column if not exists reminder_days integer[] not null default '{7,3,1,0}',
  add column if not exists expiry_restrictions jsonb not null default '{"blockCreateTrade":true,"blockEditTrade":true,"blockBrokerImport":true,"blockBrokerSync":true,"blockAdvancedAnalytics":true,"blockJournalEntry":true}'::jsonb,
  add column if not exists payment_gateway_enabled boolean not null default true,
  add column if not exists enforcement_enabled boolean not null default false,
  add column if not exists plan_switch_policy text not null default 'preserve_remaining' check (plan_switch_policy in ('preserve_remaining', 'immediate_reset'));

-- Update default commercial pricing to finalized ₹399 (Quarterly) and ₹1,330 (Yearly) with 2 months free
update public.platform_pricing
set
  pro_quarterly_inr = 399,
  pro_yearly_inr = 1330,
  trial_days = 30,
  quarterly_months = 3,
  yearly_months = 12,
  yearly_free_months = 2,
  auto_calculate_yearly = true,
  updated_at = now()
where id = 'default' and pro_yearly_inr = 1499;

alter table public.subscriptions
  add column if not exists grandfathered_access boolean not null default false,
  add column if not exists trial_consumed boolean not null default true,
  add column if not exists complimentary_access boolean not null default false;

-- Existing accounts require an explicit access decision. Do not bulk-edit subscriptions.

-- Exact calendar-month addition (e.g., Jan 31 + 3 months -> Apr 30; leap-year aware)
create or replace function public.td_add_calendar_months(p_base timestamptz, p_months integer)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select p_base + make_interval(months => greatest(1, p_months));
$$;

-- Dynamic pricing quote RPC
create or replace function public.td_pricing(p_code text default '')
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'proQuarterlyInr', p.pro_quarterly_inr,
    'proYearlyInr', case
      when p.auto_calculate_yearly then greatest(1, round((p.pro_quarterly_inr::numeric / greatest(1, p.quarterly_months)) * greatest(1, p.yearly_months - p.yearly_free_months))::integer)
      when p.yearly_manual_override_inr is not null and p.yearly_manual_override_inr > 0 then p.yearly_manual_override_inr
      else p.pro_yearly_inr
    end,
    'quarterlyMonths', p.quarterly_months,
    'yearlyMonths', p.yearly_months,
    'yearlyFreeMonths', p.yearly_free_months,
    'autoCalculateYearly', p.auto_calculate_yearly,
    'yearlyManualOverrideInr', p.yearly_manual_override_inr,
    'trialDays', p.trial_days,
    'trialEnabled', p.trial_enabled,
    'reminderDays', p.reminder_days,
    'expiryRestrictions', p.expiry_restrictions,
    'paymentGatewayEnabled', p.payment_gateway_enabled,
    'enforcementEnabled', p.enforcement_enabled,
    'planSwitchPolicy', p.plan_switch_policy,
    'freeMaxMonthlyTrades', p.free_max_monthly_trades,
    'freeMaxBrokerAccounts', p.free_max_broker_accounts,
    'coupon', (
      select jsonb_build_object('code', code, 'discountType', discount_type, 'discountValue', discount_value)
      from public.coupons
      where code = upper(trim(p_code))
        and is_active
        and not archived
        and (expires_at is null or expires_at > now())
        and (max_uses is null or used_count < max_uses)
    )
  )
  from public.platform_pricing p
  where p.id = 'default';
$$;
grant execute on function public.td_pricing(text) to anon, authenticated, service_role;

-- Prevent trial resets on re-signup / logout; honor admin trial_enabled & trial_days
create or replace function public.handle_new_user_saas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cfg public.platform_pricing;
begin
  select * into cfg from public.platform_pricing where id = 'default';
  insert into public.profiles(user_id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      concat_ws(' ', new.raw_user_meta_data->>'first_name', new.raw_user_meta_data->>'last_name')
    )
  )
  on conflict do nothing;

  insert into public.subscriptions(user_id, plan, status, trial_ends_at, trial_consumed)
  values (
    new.id,
    'free',
    case when coalesce(cfg.trial_enabled, true) then 'trialing' else 'expired' end,
    case when coalesce(cfg.trial_enabled, true) then now() + make_interval(days => greatest(1, coalesce(cfg.trial_days, 30))) else now() end,
    true
  )
  on conflict do nothing;
  return new;
end $$;

-- Update td_reserve_order to use dynamic yearly calculation and enforce payment_gateway_enabled
create or replace function public.td_reserve_order(p_order text, p_uid uuid, p_cycle text, p_amount int, p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cfg public.platform_pricing;
  c public.coupons;
  price integer;
begin
  select * into strict cfg from public.platform_pricing where id = 'default';
  if not cfg.payment_gateway_enabled then
    raise exception 'Payment gateway is currently disabled';
  end if;

  price := case
    when p_cycle = 'yearly' then
      case
        when cfg.auto_calculate_yearly then greatest(1, round((cfg.pro_quarterly_inr::numeric / greatest(1, cfg.quarterly_months)) * greatest(1, cfg.yearly_months - cfg.yearly_free_months))::integer)
        when cfg.yearly_manual_override_inr is not null and cfg.yearly_manual_override_inr > 0 then cfg.yearly_manual_override_inr
        else cfg.pro_yearly_inr
      end
    else cfg.pro_quarterly_inr
  end;

  if p_code <> '' then
    select * into strict c from public.coupons
    where code = p_code and not archived and is_active
      and (expires_at is null or expires_at > now())
    for update;

    if c.max_uses is not null and c.used_count + (
      select count(*) from public.payment_orders
      where coupon_id = c.id and paid_id is null and created_at > now() - interval '20 minutes'
    ) >= c.max_uses then
      raise exception 'Coupon unavailable';
    end if;

    price := greatest(1, case
      when c.discount_type = 'percent' then round(price * (100 - c.discount_value) / 100.0)::integer
      else price - c.discount_value
    end);
  end if;

  if p_amount <> price * 100 then
    raise exception 'Quote changed';
  end if;

  insert into public.payment_orders(order_id, user_id, amount_paise, cycle, coupon_id)
  values (p_order, p_uid, p_amount, p_cycle, c.id);
end $$;

-- Update td_capture: preserve remaining trial days on early purchase + extend active subscriptions by exact calendar months
create or replace function public.td_capture(p_order text, p_payment text, p_amount int, p_uid uuid, p_event text default null)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.payment_orders;
  cfg public.platform_pricing;
  until_date timestamptz;
  months_to_add int;
  approx_days int;
  base_date timestamptz;
begin
  select * into strict o from public.payment_orders where order_id = p_order for update;
  if o.user_id is distinct from p_uid or o.amount_paise is distinct from p_amount or (o.paid_id is not null and o.paid_id <> p_payment) then
    raise exception 'Payment mismatch';
  end if;

  if p_event is not null then
    insert into public.webhook_events(event_id, event_type, payload)
    values (p_event, 'captured', jsonb_build_object('payment', p_payment))
    on conflict do nothing;
  end if;

  if o.paid_id is null then
    select * into strict cfg from public.platform_pricing where id = 'default';
    months_to_add := case when o.cycle = 'yearly' then greatest(1, cfg.yearly_months) else greatest(1, cfg.quarterly_months) end;

    insert into public.payments(user_id, razorpay_payment_id, razorpay_order_id, amount_paise, currency, plan, billing_cycle, status)
    values (p_uid, p_payment, o.order_id, p_amount, 'INR', 'pro', o.cycle, 'captured');

    select greatest(now(),
      case when status='active' and (billing_cycle=o.cycle or cfg.plan_switch_policy='preserve_remaining')
        then current_period_end end,
      case when status='trialing' then trial_ends_at end)
      into strict base_date from public.subscriptions where user_id=p_uid for update;

    update public.subscriptions
    set current_period_end = public.td_add_calendar_months(base_date, months_to_add),
      plan = 'pro',
      billing_cycle = o.cycle,
      status = 'active',
      autopay_enabled = false,
      grandfathered_access = false,
      updated_at = now()
    where user_id = p_uid
    returning current_period_end into strict until_date;

    approx_days := greatest(1, round(extract(epoch from (until_date - base_date)) / 86400.0)::integer);
    update public.payment_orders set paid_id = p_payment, granted_days = approx_days, granted_until = until_date where order_id = p_order;
    update public.coupons set used_count = used_count + 1 where id = o.coupon_id;
  else
    if o.refund_status = 'processed' then
      raise exception 'Already refunded';
    end if;
    select current_period_end into strict until_date from public.subscriptions where user_id = p_uid;
  end if;

  return until_date;
end $$;

-- Update td_plan_guard: respect enforcement_enabled & grandfathered_access; Read-Only Mode blocks writes when expired
create or replace function public.td_plan_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.platform_pricing;
  s public.subscriptions;
begin
  if auth.uid() is null or public.td_role(new.user_id) in ('admin', 'owner') or public.is_user_pro(new.user_id) then
    return new;
  end if;

  select * into strict p from public.platform_pricing where id = 'default';
  if not p.enforcement_enabled then
    return new;
  end if;

  select * into s from public.subscriptions where user_id = new.user_id;
  if coalesce(s.grandfathered_access, false) or coalesce(s.complimentary_access, false) then
    return new;
  end if;

  if tg_table_name = 'trades' then
    raise exception 'Read-Only Mode: Trial or subscription expired. Existing trades remain safe and exportable.';
  elsif new.key = 'broker_accounts' then
    raise exception 'Read-Only Mode: Trial or subscription expired. Upgrade to modify broker accounts.';
  end if;

  return new;
end $$;


-- Extend the existing audited RPCs without duplicating their authorization and session checks.
alter function public.td_admin_change(text,jsonb,text,text) rename to td_admin_change_base;
revoke all on function public.td_admin_change_base(text,jsonb,text,text) from public,anon,authenticated;
create function public.td_admin_change(category text,item jsonb,operation text,reason text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.td_admin_change_base(category,item,operation,reason);
  if category='Pricing' then
    update public.platform_pricing set
      quarterly_months=coalesce((item->>'quarterlyMonths')::int,quarterly_months),
      yearly_months=coalesce((item->>'yearlyMonths')::int,yearly_months),
      yearly_free_months=coalesce((item->>'yearlyFreeMonths')::int,yearly_free_months),
      auto_calculate_yearly=coalesce((item->>'autoCalculateYearly')::boolean,auto_calculate_yearly),
      yearly_manual_override_inr=(item->>'proYearlyInr')::int,
      trial_enabled=coalesce((item->>'trialEnabled')::boolean,trial_enabled),
      payment_gateway_enabled=coalesce((item->>'paymentGatewayEnabled')::boolean,payment_gateway_enabled),
      enforcement_enabled=coalesce((item->>'enforcementEnabled')::boolean,enforcement_enabled),
      reminder_days=case when item ? 'reminderDays' then array(select jsonb_array_elements_text(item->'reminderDays')::int) else reminder_days end,
      plan_switch_policy=coalesce(item->>'planSwitchPolicy',plan_switch_policy)
    where id='default';
    if exists(select 1 from public.platform_pricing where id='default' and
      (yearly_months<quarterly_months or yearly_free_months>=yearly_months or 0>any(reminder_days)))
      then raise exception 'Invalid pricing duration'; end if;
  end if;
end $$;
revoke all on function public.td_admin_change(text,jsonb,text,text) from public,anon;
grant execute on function public.td_admin_change(text,jsonb,text,text) to authenticated;

alter function public.td_access(text,text) rename to td_access_base;
revoke all on function public.td_access_base(text,text) from public,anon,authenticated;
create function public.td_access(p_device text,p_label text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  result:=public.td_access_base(p_device,p_label);
  if result ? 'plan' and exists(select 1 from public.subscriptions where user_id=auth.uid()
    and (grandfathered_access or complimentary_access)) then
    result:=result || '{"accessState":"COMPLIMENTARY_ACCESS"}'::jsonb;
  end if;
  return result;
end $$;
revoke all on function public.td_access(text,text) from public,anon;
grant execute on function public.td_access(text,text) to authenticated;
commit;
