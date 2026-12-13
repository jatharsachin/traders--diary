# Live Migration Rollback Procedure

If any issue occurs after applying `20261214_final_subscription_rules.sql` and `20261215_readonly_hardening.sql`, run the following non-destructive rollback (never deletes user data):

```sql
begin;

-- 1. Immediately disable enforcement and payment gateway flags
update public.platform_pricing
set
  enforcement_enabled = false,
  payment_gateway_enabled = false,
  pro_quarterly_inr = 399,
  pro_yearly_inr = 1499,
  updated_at = now()
where id = 'default';

-- 2. Remove Read-Only diary triggers
drop trigger if exists td_trade_limits on public.trades;
drop trigger if exists td_account_limits on public.traders_diary_meta;

-- 3. Restore td_access from td_access_base if renamed
do $$
begin
  if to_regprocedure('public.td_access_base(text,text)') is not null then
    drop function if exists public.td_access(text,text);
    alter function public.td_access_base(text,text) rename to td_access;
    revoke all on function public.td_access(text,text) from public, anon;
    grant execute on function public.td_access(text,text) to authenticated;
  end if;
end $$;

commit;
```

- All existing `trades`, `traders_diary_meta`, `profiles`, and `subscriptions` rows remain 100% untouched.
