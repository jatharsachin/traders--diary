-- Additive commercial controls. Never import browser demo state or alter diary rows.
begin;
insert into public.platform_pricing(id) values('default') on conflict do nothing;
insert into public.coupons(code,discount_type,discount_value,is_active)
values('LAUNCH20','percent',20,true) on conflict(code) do nothing;
alter table public.coupons add column if not exists archived boolean not null default false;
alter table public.announcements add column if not exists archived boolean not null default false;
create table public.admin_audit_logs(
 id uuid primary key default gen_random_uuid(), occurred_at timestamptz not null default now(),
 actor uuid not null, category text not null, target text not null, summary text not null, reason text not null);
create table public.inquiries(
 id uuid primary key default gen_random_uuid(), name text not null, email text not null, trading_style text not null,
 message text not null, created_at timestamptz not null default now(), status text not null default 'New'
 check(status in ('New','Replied','Resolved')), archived boolean not null default false);
create table public.payment_orders(
 order_id text primary key, user_id uuid not null references auth.users, amount_paise integer not null check(amount_paise>0),
 cycle text not null check(cycle in ('quarterly','yearly')), coupon_id uuid references public.coupons,
 created_at timestamptz not null default now(), paid_id text unique, refund_id text unique,
 refund_status text check(refund_status in ('pending','processed','failed')), granted_until timestamptz, granted_days integer not null default 0);
create index payment_order_owner on public.payment_orders(user_id,created_at);
create index payment_order_coupon on public.payment_orders(coupon_id) where paid_id is null;
create index inquiry_rate on public.inquiries(email,created_at);
alter table public.admin_audit_logs enable row level security;
alter table public.inquiries enable row level security;
alter table public.payment_orders enable row level security;
revoke all on public.admin_audit_logs, public.inquiries, public.payment_orders from anon,authenticated;
revoke insert, update, delete on public.profiles,public.user_sessions from anon,authenticated;
grant select,insert,update on public.inquiries,public.payment_orders,public.admin_audit_logs to service_role;

-- Only the Auth admin API can assign app_metadata.role. Never authorize from email or user_metadata.
create or replace function public.td_role(uid uuid) returns text language sql stable security definer set search_path='' as $$
 select coalesce((select raw_app_meta_data->>'role' from auth.users where id=uid),'user')
$$;
revoke all on function public.td_role(uuid) from public, anon, authenticated;
create or replace function public.td_require_admin() returns void language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or public.td_role(auth.uid()) not in ('admin','owner')
    or coalesce(auth.jwt()->>'aal','') <> 'aal2'
    or exists(select 1 from public.profiles where user_id=auth.uid() and is_blocked)
 then raise exception 'Admin role and verified MFA required' using errcode='42501'; end if;
end $$;
revoke all on function public.td_require_admin() from public,anon;
grant execute on function public.td_require_admin() to authenticated;
create or replace function public.handle_new_user_saas() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(user_id,email,full_name) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',concat_ws(' ',new.raw_user_meta_data->>'first_name',new.raw_user_meta_data->>'last_name'))) on conflict do nothing;
 insert into public.subscriptions(user_id,trial_ends_at) select new.id,now()+make_interval(days=>trial_days) from public.platform_pricing where id='default' on conflict do nothing;
 return new;
end $$;
-- Existing accounts keep every existing subscription. Do not restart trials.
insert into public.profiles(user_id,email,full_name,created_at)
 select id,email,raw_user_meta_data->>'full_name',created_at from auth.users on conflict do nothing;
insert into public.subscriptions(user_id,trial_ends_at)
 select id,created_at+interval '30 days' from auth.users on conflict do nothing;

create or replace function public.td_pricing(p_code text default '') returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('proQuarterlyInr',p.pro_quarterly_inr,'proYearlyInr',p.pro_yearly_inr,
 'trialDays',p.trial_days,'freeMaxMonthlyTrades',p.free_max_monthly_trades,'freeMaxBrokerAccounts',p.free_max_broker_accounts,
 'coupon',(select jsonb_build_object('code',code,'discountType',discount_type,'discountValue',discount_value)
 from public.coupons where code=upper(trim(p_code)) and is_active and not archived and (expires_at is null or expires_at>now())
 and (max_uses is null or used_count<max_uses)))
 from public.platform_pricing p where id='default'
$$;
grant execute on function public.td_pricing(text) to anon,authenticated,service_role;

create or replace function public.td_submit_inquiry(p_name text,p_email text,p_style text,p_message text)
returns void language plpgsql security definer set search_path='' as $$
begin
 p_email:=lower(trim(p_email));
 if length(trim(p_name)) not between 2 and 100 or length(p_email)>254 or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
 or length(p_style)>60 or length(trim(p_message)) not between 8 and 2000 then raise exception 'Invalid inquiry'; end if;
 perform pg_advisory_xact_lock(hashtext(p_email));
 if (select count(*) from public.inquiries where email=p_email and created_at>now()-interval '1 hour')>=4 then raise exception 'Too many inquiries'; end if;
 insert into public.inquiries(name,email,trading_style,message) values(trim(p_name),p_email,p_style,trim(p_message));
end $$;
grant execute on function public.td_submit_inquiry(text,text,text,text) to anon,authenticated;

create or replace function public.td_admin_snapshot() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform public.td_require_admin();
 return jsonb_build_object(
 'pricing',public.td_pricing()-'coupon','databaseBytes',pg_database_size(current_database()),
 'customers',coalesce((select jsonb_agg(jsonb_build_object('userId',u.id,'email',coalesce(u.email,''),'fullName',coalesce(p.full_name,''),
 'isOwner',public.td_role(u.id) in ('owner','admin'),'plan',s.plan,'status',case when (s.status='active' and s.current_period_end<=now()) or
 (s.status='trialing' and s.trial_ends_at<=now()) then 'expired' else s.status end,'billingCycle',s.billing_cycle,
 'trialEndsAt',s.trial_ends_at,'currentPeriodEnd',s.current_period_end,'isBlocked',p.is_blocked,'joinedAt',u.created_at)
 order by u.created_at desc) from auth.users u join public.profiles p on p.user_id=u.id join public.subscriptions s on s.user_id=u.id),'[]'),
 'coupons',coalesce((select jsonb_agg(jsonb_build_object('id',id,'code',code,'discountType',discount_type,'discountValue',discount_value,
 'maxUses',max_uses,'usedCount',used_count,'isActive',is_active,'expiresAt',expires_at)) from public.coupons where not archived),'[]'),
 'payments',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'userEmail',u.email,'razorpayPaymentId',p.razorpay_payment_id,
 'amountInr',p.amount_paise/100.0,'plan',p.plan,'billingCycle',p.billing_cycle,'status',p.status,'createdAt',p.created_at,
 'refundable',o.paid_id is not null and o.refund_status is distinct from 'pending' and p.status='captured',
 'refundPending',coalesce(o.refund_status='pending',false)) order by p.created_at desc)
 from public.payments p join auth.users u on u.id=p.user_id left join public.payment_orders o on o.paid_id=p.razorpay_payment_id),'[]'),
 'announcements',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'message',message,'severity',severity,'isActive',is_active,'createdAt',created_at) order by created_at desc)
 from public.announcements where not archived),'[]'),
 'inquiries',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'email',email,'tradingStyle',trading_style,'message',message,'createdAt',created_at,'status',status)
 order by created_at desc) from public.inquiries where not archived),'[]'),
 'auditLogs',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'timestamp',a.occurred_at,'adminEmail',u.email,'category',category,'target',target,'actionSummary',summary,'reasonNote',reason)
 order by occurred_at desc) from (select * from public.admin_audit_logs order by occurred_at desc limit 500) a left join auth.users u on u.id=a.actor),'[]'));
end $$;
revoke all on function public.td_admin_snapshot() from public,anon;
grant execute on function public.td_admin_snapshot() to authenticated;

create or replace function public.td_admin_change(category text, item jsonb, operation text, reason text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid; affected int; target_id text; qty int;
begin
 perform public.td_require_admin();
 if operation not in ('create','edit','archive') or category not in ('Customer','Announcement','Coupon','Inquiry','Pricing')
 then raise exception 'Unsupported action'; end if;
 target_id:=coalesce(item->>'userId',item->>'id','default');
 if category='Customer' then
  uid:=target_id::uuid;
  if public.td_role(uid) in ('owner','admin') then raise exception 'Protected account'; end if;
  if item ? 'block' then
   update public.profiles set is_blocked=(item->>'block')::boolean,updated_at=now() where user_id=uid;
  elsif item ? 'days' then
   qty:=(item->>'days')::int;
   if qty not between 1 and 3650 then raise exception 'Invalid extension'; end if;
   update public.subscriptions set plan='pro',status='active',billing_cycle=case when qty>=365 then 'yearly' else 'quarterly' end,
    current_period_end=greatest(now(),current_period_end,case when status='trialing' then trial_ends_at end)+make_interval(days=>qty),updated_at=now()
    where user_id=uid;
  elsif item->>'status'='trialing' then
   update public.subscriptions set plan='free',status='trialing',billing_cycle=null,current_period_end=null,
    trial_ends_at=now()+make_interval(days=>(select trial_days from public.platform_pricing where id='default')),updated_at=now() where user_id=uid;
  elsif item->>'status'='expired' then
   update public.subscriptions set plan='free',status='expired',billing_cycle=null,current_period_end=null,updated_at=now() where user_id=uid;
  else raise exception 'Unknown customer action'; end if;
 elsif category='Coupon' then
  if operation='create' then
   if (item->>'discountType'='percent' and (item->>'discountValue')::integer>100) or (item->>'maxUses')::integer<1
    or length(trim(item->>'code')) not between 2 and 64 then raise exception 'Invalid coupon'; end if;
   insert into public.coupons(code,discount_type,discount_value,max_uses,expires_at)
    values(upper(trim(item->>'code')),item->>'discountType',(item->>'discountValue')::int,(item->>'maxUses')::int,(item->>'expiresAt')::timestamptz)
    returning id into target_id;
  else
   update public.coupons set is_active=operation<>'archive' and (item->>'isActive')::boolean,archived=operation='archive'
    where id=target_id::uuid and not archived;
  end if;
 elsif category='Announcement' then
  if operation='create' then
   insert into public.announcements(title,message,severity,is_active)
    values(item->>'title',item->>'message',item->>'severity',(item->>'isActive')::boolean) returning id into target_id;
  else
   update public.announcements set is_active=operation<>'archive' and (item->>'isActive')::boolean,archived=operation='archive'
    where id=target_id::uuid and not archived;
  end if;
 elsif category='Inquiry' then
  update public.inquiries set status=item->>'status',archived=operation='archive' where id=target_id::uuid and not archived;
 elsif category='Pricing' then
  if least((item->>'proQuarterlyInr')::integer,(item->>'proYearlyInr')::integer,(item->>'trialDays')::integer,
   (item->>'freeMaxMonthlyTrades')::integer,(item->>'freeMaxBrokerAccounts')::integer)<1
   or (item->>'trialDays')::integer>365 then raise exception 'Invalid pricing'; end if;
  update public.platform_pricing set pro_quarterly_inr=(item->>'proQuarterlyInr')::integer,pro_yearly_inr=(item->>'proYearlyInr')::integer,
    trial_days=(item->>'trialDays')::integer,free_max_monthly_trades=(item->>'freeMaxMonthlyTrades')::integer,
    free_max_broker_accounts=(item->>'freeMaxBrokerAccounts')::integer,updated_at=now() where id='default';
 end if;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'Record changed or missing'; end if;
 insert into public.admin_audit_logs(actor,category,target,summary,reason)
 values(auth.uid(),category,target_id,operation||' '||category||' '||(item-'email'-'message'-'name')::text,coalesce(reason,''));
end $$;
revoke all on function public.td_admin_change(text,jsonb,text,text) from public,anon;
grant execute on function public.td_admin_change(text,jsonb,text,text) to authenticated;

-- Serialize coupon reservations, including concurrent checkouts. Each order has one immutable owner.
create function public.td_reserve_order(p_order text,p_uid uuid,p_cycle text,p_amount int,p_code text) returns void
language plpgsql security definer set search_path='' as $$
declare c public.coupons; price integer;
begin
 select case when p_cycle='yearly' then pro_yearly_inr else pro_quarterly_inr end into strict price from public.platform_pricing where id='default';
 if p_code<>'' then
  select * into strict c from public.coupons where code=p_code and not archived and is_active and (expires_at is null or expires_at>now()) for update;
  if c.max_uses is not null and c.used_count+(select count(*) from public.payment_orders where coupon_id=c.id and paid_id is null and created_at>now()-interval '20 minutes')>=c.max_uses
   then raise exception 'Coupon unavailable'; end if;
  price:=greatest(1,case when c.discount_type='percent' then round(price*(100-c.discount_value)/100.0)::integer else price-c.discount_value end);
 end if;
 if p_amount<>price*100 then raise exception 'Quote changed'; end if;
 insert into public.payment_orders(order_id,user_id,amount_paise,cycle,coupon_id) values(p_order,p_uid,p_amount,p_cycle,c.id);
end $$;
revoke all on function public.td_reserve_order(text,uuid,text,int,text) from public,anon,authenticated;
grant execute on function public.td_reserve_order(text,uuid,text,int,text) to service_role;

create function public.td_capture(p_order text,p_payment text,p_amount int,p_uid uuid,p_event text default null)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare o public.payment_orders; until_date timestamptz; days int;
begin
 select * into strict o from public.payment_orders where order_id=p_order for update;
 if o.user_id is distinct from p_uid or o.amount_paise is distinct from p_amount or (o.paid_id is not null and o.paid_id<>p_payment)
 then raise exception 'Payment mismatch'; end if;
 if p_event is not null then
  insert into public.webhook_events(event_id,event_type,payload) values(p_event,'captured',jsonb_build_object('payment',p_payment)) on conflict do nothing;
 end if;
 if o.paid_id is null then
  days:=case when o.cycle='yearly' then 365 else 90 end;
  insert into public.payments(user_id,razorpay_payment_id,razorpay_order_id,amount_paise,currency,plan,billing_cycle,status)
  values(p_uid,p_payment,o.order_id,p_amount,'INR','pro',o.cycle,'captured');
  update public.subscriptions set current_period_end=greatest(now(),case when status='active' then current_period_end when status='trialing' then trial_ends_at end)
   +make_interval(days=>days),plan='pro',billing_cycle=o.cycle,status='active',autopay_enabled=false,updated_at=now()
   where user_id=p_uid returning current_period_end into strict until_date;
  update public.payment_orders set paid_id=p_payment,granted_days=days,granted_until=until_date where order_id=p_order;
  update public.coupons set used_count=used_count+1 where id=o.coupon_id;
 else
  if o.refund_status='processed' then raise exception 'Already refunded'; end if;
  select current_period_end into strict until_date from public.subscriptions where user_id=p_uid;
 end if;
 return until_date;
end $$;
revoke all on function public.td_capture(text,text,int,uuid,text) from public,anon,authenticated;
grant execute on function public.td_capture(text,text,int,uuid,text) to service_role;

create function public.td_refund(p_payment text,p_id text,p_status text,p_amount int,p_actor uuid default null,p_reason text default '')
returns void language plpgsql security definer set search_path='' as $$
declare o public.payment_orders; remaining interval;
begin
 select * into strict o from public.payment_orders where paid_id=p_payment for update;
 if o.amount_paise<>p_amount or p_status not in ('pending','processed','failed') then raise exception 'Review refund manually'; end if;
 if o.refund_status='processed' then return; end if;
 if p_actor is not null then
  if public.td_role(p_actor) not in ('admin','owner') or o.refund_status='pending' then raise exception 'Refund unavailable'; end if;
  insert into public.admin_audit_logs(actor,category,target,summary,reason) values(p_actor,'Payment',p_payment,'Full refund requested',p_reason);
 end if;
 update public.payment_orders set refund_id=p_id,refund_status=p_status where order_id=o.order_id;
 if p_status='processed' then
  update public.payments set status='refunded' where razorpay_payment_id=p_payment;
  -- Never consume a later renewal for days already used on the refunded order.
  remaining:=least(make_interval(days=>o.granted_days),greatest(interval '0',o.granted_until-now()));
  update public.subscriptions set current_period_end=current_period_end-remaining,
    status=case when current_period_end-remaining<=now() then 'expired' else status end,updated_at=now()
    where user_id=o.user_id and status='active' and current_period_end is not null and remaining>interval '0';
 end if;
end $$;
revoke all on function public.td_refund(text,text,text,int,uuid,text) from public,anon,authenticated;
grant execute on function public.td_refund(text,text,text,int,uuid,text) to service_role;

-- Register an authenticated session only after MFA. Replacing a login on the
-- same browser does not consume another slot. Removed Auth sessions no longer count.
alter table public.user_sessions add column if not exists auth_session uuid;
create or replace function public.td_access(p_device text,p_label text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); sid uuid:=(auth.jwt()->>'session_id')::uuid; n int; sub public.subscriptions; staff boolean;
begin
 if uid is null or sid is null or not exists(select 1 from auth.sessions where user_id=uid and id=sid) then raise exception 'Login required'; end if;
 if exists(select 1 from public.profiles where user_id=uid and is_blocked) then return '{"blocked":true}'; end if;
 if exists(select 1 from auth.mfa_factors where user_id=uid and status='verified') and coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'MFA required'; end if;
 perform pg_advisory_xact_lock(hashtext(uid::text));
 update public.user_sessions d set is_revoked=true where d.user_id=uid and not is_revoked and not exists(select 1 from auth.sessions a where a.id=d.auth_session and a.user_id=uid);
 select count(*) into n from public.user_sessions where user_id=uid and not is_revoked and device_id<>p_device and auth_session<>sid;
 if n>=2 then return '{"limit":true}'; end if;
 insert into public.user_sessions(user_id,device_id,device_label,auth_session) values(uid,p_device,left(p_label,60),sid)
 on conflict(user_id,device_id) do update set last_seen_at=now(),auth_session=sid,device_label=excluded.device_label,is_revoked=false;
 staff:=public.td_role(uid) in ('admin','owner');
 select * into sub from public.subscriptions where user_id=uid;
 return jsonb_build_object('staff',staff,'plan',case when staff then 'pro' else coalesce(sub.plan,'free') end,
 'status',case when staff then 'active' else coalesce(sub.status,'expired') end,
 'currentPeriodEnd',case when not staff then sub.current_period_end end,'billingCycle',sub.billing_cycle,
 'trialEndsAt',sub.trial_ends_at,'isOwnerLifetime',staff,'pricing',public.td_pricing()-'coupon');
end $$;
revoke all on function public.td_access(text,text) from public,anon;
grant execute on function public.td_access(text,text) to authenticated;
create function public.td_session_ok() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.user_sessions d join auth.sessions s on s.id=d.auth_session and s.user_id=d.user_id
 join public.profiles p on p.user_id=d.user_id where d.user_id=auth.uid() and not p.is_blocked and not d.is_revoked
 and d.auth_session=(auth.jwt()->>'session_id')::uuid and (auth.jwt()->>'aal'='aal2' or not exists(
 select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified')))
$$;
revoke all on function public.td_session_ok() from public,anon;
grant execute on function public.td_session_ok() to authenticated;
create policy diary_session on public.trades as restrictive for all to authenticated using ((select public.td_session_ok())) with check ((select public.td_session_ok()));
create policy meta_session on public.traders_diary_meta as restrictive for all to authenticated using ((select public.td_session_ok())) with check ((select public.td_session_ok()));
revoke all on function public.is_user_pro(uuid) from public,anon,authenticated;
grant execute on function public.td_role(uuid),public.is_user_pro(uuid) to service_role;
create function public.td_plan_guard() returns trigger language plpgsql security definer set search_path='' as $$
declare p public.platform_pricing; month_start date; old_count int:=0; entries jsonb;
begin
 if auth.uid() is null or public.td_role(new.user_id) in ('admin','owner') or public.is_user_pro(new.user_id) then return new; end if;
 select * into strict p from public.platform_pricing where id='default';
 if tg_table_name='trades' then
  if tg_op='UPDATE' and left(old.date::text,7)=left(new.date::text,7) then return new; end if;
  month_start:=date_trunc('month',new.date::date)::date;
  perform pg_advisory_xact_lock(hashtext(new.user_id::text||month_start::text));
  if (select count(*) from public.trades where user_id=new.user_id and date::date>=month_start and date::date<month_start+interval '1 month')>p.free_max_monthly_trades
  then raise exception 'Monthly trade allowance reached'; end if;
 elsif new.key='broker_accounts' then
  entries:=new.value::jsonb;
  if jsonb_typeof(entries)='string' then entries:=(entries#>>'{}')::jsonb; end if;
  if tg_op='UPDATE' then
   old_count:=jsonb_array_length(case when jsonb_typeof(old.value::jsonb)='string' then (old.value::jsonb#>>'{}')::jsonb else old.value::jsonb end);
  end if;
  if jsonb_array_length(entries)>greatest(old_count,p.free_max_broker_accounts) then raise exception 'Broker allowance reached'; end if;
 end if;
 return new;
end $$;
create trigger td_trade_limits after insert or update on public.trades for each row execute function public.td_plan_guard();
create trigger td_account_limits after insert or update on public.traders_diary_meta for each row execute function public.td_plan_guard();
commit;
