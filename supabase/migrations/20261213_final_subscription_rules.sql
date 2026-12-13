-- Finalized Pricing (₹499 Quarterly / ₹1,599 Yearly), 30-Day Free Trial, Calendar-Month Validity & Pre-Razorpay Controls
-- Non-destructive migration: preserves all existing trading records, accounts, and grandfathered users.
-- DO NOT execute against live database without explicit owner review and approval.
begin;

alter table public.platform_pricing
  add column if not exists quarterly_months integer not null default 3 check (quarterly_months >= 1),
  add column if not exists yearly_months integer not null default 12 check (yearly_months >= 1),
  add column if not exists yearly_free_months integer not null default 0 check (yearly_free_months >= 0),
  add column if not exists auto_calculate_yearly boolean not null default false,
  add column if not exists yearly_manual_override_inr integer default 1599,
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
where id = 'default';

alter table public.subscriptions
  add column if not exists grandfathered_access boolean not null default false,
  add column if not exists trial_consumed boolean not null default true,
  add column if not exists complimentary_access boolean not null default false;

-- Preserve existing users as grandfathered unless admin migrates them explicitly
update public.subscriptions
set grandfathered_access = true
where grandfathered_access = false and plan = 'free' and status = 'trialing';

-- Exact calendar-month addition (month-end & leap-year safe)
create or replace function public.td_add_calendar_months(p_base timestamptz, p_months integer)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select p_base + make_interval(months => greatest(1, p_months));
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
      pro_quarterly_inr = qtr_inr,
      pro_yearly_inr = yr_inr,
      yearly_free_months = coalesce((item->>'yearlyFreeMonths')::integer, yearly_free_months),
      auto_calculate_yearly = coalesce((item->>'autoCalculateYearly')::boolean, auto_calculate_yearly),
      yearly_manual_override_inr = case when item ? 'yearlyManualOverrideInr' then (item->>'yearlyManualOverrideInr')::integer else yearly_manual_override_inr end,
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

  insert into public.admin_audit_logs(actor, category, target, summary, reason)
  values (auth.uid(), category, target_id, operation || ' ' || category || ' ' || (item - 'email' - 'message' - 'name')::text, coalesce(reason, ''));
end $$;
revoke all on function public.td_admin_change(text, jsonb, text, text) from public, anon;
grant execute on function public.td_admin_change(text, jsonb, text, text) to authenticated;

commit;
