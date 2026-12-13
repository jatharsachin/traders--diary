-- Finalized Pricing (₹499 Quarterly / ₹1,599 Yearly), 30-Day Free Trial, Calendar-Month Validity & Pre-Razorpay Controls
-- Non-destructive migration: preserves all existing trading records, accounts, and grandfathered users.
-- DO NOT execute against live database without explicit owner review and approval.
begin;

alter table public.platform_pricing
  add column if not exists quarterly_months integer not null default 3 check (quarterly_months >= 1),
  add column if not exists yearly_months integer not null default 12 check (yearly_months >= 1),
  add column if not exists yearly_free_months integer not null default 0 check (yearly_free_months >= 0),
  add column if not exists auto_calculate_yearly boolean not null default false,
  add column if not exists yearly_manual_override_inr integer,
  add column if not exists trial_enabled boolean not null default true,
  add column if not exists reminder_days integer[] not null default '{7,3,1,0}',
  add column if not exists expiry_restrictions jsonb not null default '{"blockCreateTrade":true,"blockEditTrade":true,"blockBrokerImport":true,"blockBrokerSync":true,"blockAdvancedAnalytics":true,"blockJournalEntry":true}'::jsonb,
  add column if not exists payment_gateway_enabled boolean not null default false,
  add column if not exists enforcement_enabled boolean not null default false,
  add column if not exists plan_switch_policy text not null default 'preserve_remaining' check (plan_switch_policy in ('preserve_remaining', 'immediate_reset'));

-- Keep payment_gateway_enabled = false and enforcement_enabled = false by default before launch
update public.platform_pricing
set
  pro_quarterly_inr = 499,
  pro_yearly_inr = 1599,
  yearly_manual_override_inr = 1599,
  trial_days = 30,
  quarterly_months = 3,
  yearly_months = 12,
  yearly_free_months = 0,
  auto_calculate_yearly = false,
  payment_gateway_enabled = false,
  enforcement_enabled = false,
  updated_at = now()
where id = 'default' and pro_quarterly_inr=399 and pro_yearly_inr=1499 and yearly_manual_override_inr is null;

alter table public.subscriptions
  add column if not exists grandfathered_access boolean not null default false,
  add column if not exists trial_consumed boolean not null default true,
  add column if not exists complimentary_access boolean not null default false;

-- Leave all existing subscription records untouched.
-- Exact calendar-month addition (month-end & leap-year safe)
create or replace function public.td_add_calendar_months(p_base timestamptz, p_months integer)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select ((p_base at time zone 'UTC') + make_interval(months => greatest(1, p_months))) at time zone 'UTC';
$$;

-- Server-authoritative pricing quote RPC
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

-- Persist every Admin Pricing Control field cleanly
create or replace function public.td_admin_change(category text, item jsonb, operation text, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
  affected int;
  target_id text;
  qty int;
  qtr_inr int;
  yr_inr int;
begin
  perform public.td_require_admin();
  if operation not in ('create', 'edit', 'archive') or category not in ('Customer', 'Announcement', 'Coupon', 'Inquiry', 'Pricing') then
    raise exception 'Unsupported action';
  end if;

  target_id := coalesce(item->>'userId', item->>'id', 'default');

  if category = 'Customer' then
    uid := target_id::uuid;
    if public.td_role(uid) in ('owner', 'admin') then
      raise exception 'Protected account';
    end if;
    if item ? 'block' then
      update public.profiles set is_blocked = (item->>'block')::boolean, updated_at = now() where user_id = uid;
    elsif item ? 'days' then
      qty := (item->>'days')::int;
      if qty not between 1 and 3650 then raise exception 'Invalid extension'; end if;
      update public.subscriptions
      set plan = 'pro', status = 'active',
          billing_cycle = case when qty >= 365 then 'yearly' else 'quarterly' end,
          current_period_end = greatest(now(), current_period_end, case when status = 'trialing' then trial_ends_at end) + make_interval(days => qty),
          updated_at = now()
      where user_id = uid;
    elsif item->>'status' = 'trialing' then
      update public.subscriptions
      set plan = 'free', status = 'trialing', billing_cycle = null, current_period_end = null,
          trial_ends_at = now() + make_interval(days => (select trial_days from public.platform_pricing where id = 'default')),
          updated_at = now()
      where user_id = uid;
    elsif item->>'status' = 'expired' then
      update public.subscriptions set plan = 'free', status = 'expired', billing_cycle = null, current_period_end = null, updated_at = now() where user_id = uid;
    else
      raise exception 'Unknown customer action';
    end if;

  elsif category = 'Coupon' then
    if operation = 'create' then
      if (item->>'discountType' = 'percent' and (item->>'discountValue')::integer > 100)
         or (item->>'maxUses')::integer < 1
         or length(trim(item->>'code')) not between 2 and 64 then
        raise exception 'Invalid coupon';
      end if;
      insert into public.coupons(code, discount_type, discount_value, max_uses, expires_at)
      values (upper(trim(item->>'code')), item->>'discountType', (item->>'discountValue')::int, (item->>'maxUses')::int, (item->>'expiresAt')::timestamptz)
      returning id into target_id;
    else
      update public.coupons
      set is_active = operation <> 'archive' and (item->>'isActive')::boolean,
          archived = operation = 'archive'
      where id = target_id::uuid and not archived;
    end if;

  elsif category = 'Announcement' then
    if operation = 'create' then
      insert into public.announcements(title, message, severity, is_active)
      values (item->>'title', item->>'message', item->>'severity', (item->>'isActive')::boolean)
      returning id into target_id;
    else
      update public.announcements
      set is_active = operation <> 'archive' and (item->>'isActive')::boolean,
          archived = operation = 'archive'
      where id = target_id::uuid and not archived;
    end if;

  elsif category = 'Inquiry' then
    update public.inquiries set status = item->>'status', archived = operation = 'archive' where id = target_id::uuid and not archived;

  elsif category = 'Pricing' then
    qtr_inr := coalesce((item->>'proQuarterlyInr')::integer, 499);
    yr_inr := coalesce((item->>'proYearlyInr')::integer, 1599);
    if least(qtr_inr, yr_inr, coalesce((item->>'trialDays')::integer, 30)) < 1
       or coalesce((item->>'trialDays')::integer, 30) > 365 then
      raise exception 'Invalid pricing';
    end if;
    update public.platform_pricing
    set
      quarterly_months = coalesce((item->>'quarterlyMonths')::int, quarterly_months),
      yearly_months = coalesce((item->>'yearlyMonths')::int, yearly_months),
      pro_quarterly_inr = qtr_inr,
      pro_yearly_inr = yr_inr,
      yearly_free_months = coalesce((item->>'yearlyFreeMonths')::integer, yearly_free_months),
      auto_calculate_yearly = coalesce((item->>'autoCalculateYearly')::boolean, auto_calculate_yearly),
      yearly_manual_override_inr = yr_inr,
      trial_days = coalesce((item->>'trialDays')::integer, trial_days),
      trial_enabled = coalesce((item->>'trialEnabled')::boolean, trial_enabled),
      payment_gateway_enabled = coalesce((item->>'paymentGatewayEnabled')::boolean, payment_gateway_enabled),
      enforcement_enabled = coalesce((item->>'enforcementEnabled')::boolean, enforcement_enabled),
      plan_switch_policy = coalesce(nullif(item->>'planSwitchPolicy', ''), plan_switch_policy),
      reminder_days = case
        when item ? 'reminderDays' and jsonb_typeof(item->'reminderDays') = 'array'
        then array(select jsonb_array_elements_text(item->'reminderDays')::integer)
        else reminder_days
      end,
      free_max_monthly_trades = coalesce((item->>'freeMaxMonthlyTrades')::integer, free_max_monthly_trades),
      free_max_broker_accounts = coalesce((item->>'freeMaxBrokerAccounts')::integer, free_max_broker_accounts),
      updated_at = now()
    where id = 'default';
  end if;

  get diagnostics affected = row_count;
  if affected <> 1 then
    raise exception 'Record changed or missing';
  end if;

  if category='Pricing' and exists(select 1 from public.platform_pricing where id='default' and
    (yearly_months<quarterly_months or yearly_free_months>=yearly_months or 0>any(reminder_days)))
    then raise exception 'Invalid pricing duration'; end if;
  insert into public.admin_audit_logs(actor, category, target, summary, reason)
  values (auth.uid(), category, target_id, operation || ' ' || category || ' ' || (item - 'email' - 'message' - 'name')::text, coalesce(reason, ''));
end $$;
revoke all on function public.td_admin_change(text, jsonb, text, text) from public, anon;
grant execute on function public.td_admin_change(text, jsonb, text, text) to authenticated;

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


do $$
begin
  if to_regprocedure('public.td_access_base(text,text)') is null
     and to_regprocedure('public.td_access(text,text)') is not null then
    alter function public.td_access(text,text) rename to td_access_base;
    revoke all on function public.td_access_base(text,text) from public,anon,authenticated;
  end if;
end $$;

create or replace function public.td_access(p_device text,p_label text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  result:=public.td_access_base(p_device,p_label);
  if result ? 'isOwnerLifetime' and (result->>'isOwnerLifetime')::boolean then
    result:=result || '{"accessState":"OWNER_LIFETIME"}'::jsonb;
  elsif result ? 'plan' and exists(select 1 from public.subscriptions where user_id=auth.uid()
    and (grandfathered_access or complimentary_access)) then
    result:=result || '{"accessState":"COMPLIMENTARY_ACCESS"}'::jsonb;
  end if;
  return result;
end $$;
revoke all on function public.td_access(text,text) from public,anon;
grant execute on function public.td_access(text,text) to authenticated;
commit;
