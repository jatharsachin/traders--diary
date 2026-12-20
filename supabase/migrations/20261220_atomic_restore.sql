-- Only the confirmed overwrite flow calls this function. Keep existing RLS and subscription triggers.
create or replace function public.restore_diary_trades(owner_id uuid, rows_json jsonb, metadata_json jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  inserted integer;
begin
  if owner_id is null or auth.uid() is distinct from owner_id
     or jsonb_typeof(rows_json) is distinct from 'array'
     or jsonb_typeof(metadata_json) is distinct from 'object' then
    raise exception 'Invalid restore request';
  end if;
  if exists (select from jsonb_array_elements(rows_json) r where r->>'user_id' is distinct from owner_id::text) then
    raise exception 'Wrong account';
  end if;

  delete from public.trades where user_id = owner_id;
  if exists (select from public.trades where user_id = owner_id) then
    raise exception 'Could not replace all trades';
  end if;
  insert into public.trades (id,user_id,date,entrytime,exittime,segment,product,action,symbol,qty,entryprice,exitprice,slippagepoints,stoploss,target,strategy,rulesfollowed,emotion,mistake,notes,isexpiryday,durationminutes,grosspnl,brokerage,taxes,netpnl,roi,actualrr,tags)
    select id,user_id,date,entrytime,exittime,segment,product,action,symbol,qty,entryprice,exitprice,slippagepoints,stoploss,target,strategy,rulesfollowed,emotion,mistake,notes,isexpiryday,durationminutes,grosspnl,brokerage,taxes,netpnl,roi,actualrr,tags from jsonb_populate_recordset(null::public.trades, rows_json);
  get diagnostics inserted = row_count;
  if inserted <> jsonb_array_length(rows_json) then raise exception 'Incomplete restore'; end if;

  insert into public.traders_diary_meta (user_id, key, value)
    select owner_id, item.key, item.value from jsonb_each(metadata_json) as item
    on conflict (user_id, key) do update set value = excluded.value;
  return inserted;
end;
$$;
revoke all on function public.restore_diary_trades(uuid,jsonb,jsonb) from public, anon;
grant execute on function public.restore_diary_trades(uuid,jsonb,jsonb) to authenticated;
