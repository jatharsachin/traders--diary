import { applyFillToPosition, getIstFinancialYear, toIstDateString } from './calculations';
import { addDec, subDec, toDecimalString as str, cmpDec, divDec, mulDec, isValidDecimalString } from './decimal';
import type { PositionRecord, FillRecord, CashEvent, FxRateEntry } from './types';

const sum = (a:string,b:string) => str(addDec(a,b));
const diff = (a:string,b:string) => str(subDec(a,b));
const year = (date:string) => getIstFinancialYear(toIstDateString(date));
const amounts = ['realizedGross','realizedFees','realizedTaxes','realizedFunding','realizedRebates','realizedOtherCosts','realizedSwaps','realizedNet'] as const;
const zero = { realizedGross:'0',realizedFees:'0',realizedTaxes:'0',realizedFunding:'0',realizedRebates:'0',realizedOtherCosts:'0',realizedSwaps:'0',realizedNet:'0' };

// Read-only attribution. Preserve original lifetime totals, even for legacy records missing executions.
export function splitYears(positions:PositionRecord[], fills:FillRecord[], cash:CashEvent[], bucket=year) {
  const byId = new Map(positions.map(p => [p.id, {p, fills:[] as FillRecord[], funding:[] as CashEvent[]}]));
  for (const f of fills) {
    const group = byId.get(f.positionId);
    if (group && group.p.userId === f.userId && group.p.accountId === f.accountId) group.fills.push(f);
  }
  for (const c of cash) {
    const group = c.positionId && byId.get(c.positionId);
    if (group && c.type.startsWith('funding_') && group.p.userId === c.userId &&
      group.p.accountId === c.accountId && group.p.currency === c.currency) group.funding.push(c);
  }
  const parts: {fy:string; position:PositionRecord; fallback:boolean}[] = [];
  for (const {p,fills:trades,funding} of byId.values()) {
    const years = new Map<string,PositionRecord>();
    const end = p.closedAtUtc || p.openedAtUtc;
    function row(time:string) {
      const fy = bucket(time);
      let r = years.get(fy);
      if (!r) {
        r = {...p,...zero, status:fy === bucket(end) ? p.status : 'open', closedAtUtc:fy === bucket(end) ? p.closedAtUtc : undefined};
        years.set(fy,r);
      }
      return r;
    }
    let state = {...p,...zero,status:'open' as PositionRecord['status'],remainingUnits:'0',totalOpenedUnits:'0',avgEntryPrice:'0'};
    let fallback = !trades.length;
    // Same timestamps must retain the original entry before the exit.
    trades.sort((a,b) => Date.parse(a.executedAtUtc)-Date.parse(b.executedAtUtc) ||
      Number(b.effect==='open')-Number(a.effect==='open') || Date.parse(a.createdAt)-Date.parse(b.createdAt));
    for (const f of trades) {
      const next = applyFillToPosition(state,f);
      if (next.error) { fallback=true; break; }
      const r = row(f.executedAtUtc);
      const updated = {...state,...next.position};
      for (const k of amounts) r[k]=sum(r[k],diff(updated[k],state[k]));
      state=updated;
    }
    if (fallback || cmpDec(state.totalOpenedUnits,p.totalOpenedUnits) || cmpDec(state.remainingUnits,p.remainingUnits)) {
      years.clear(); fallback=true;
    }
    for (const e of funding) {
      const r=row(e.occurredAtUtc);
      r.realizedFunding=sum(r.realizedFunding,e.amount);
      r.realizedNet=sum(r.realizedNet,e.amount);
    }
    const last=row(end);
    for (const k of amounts) last[k]=sum(last[k],diff(p[k],[...years.values()].reduce((v,r)=>sum(v,r[k]),'0')));
    for (const [fy,position] of years) parts.push({fy,position,fallback});
  }
  return parts;
}

export function totals(positions:PositionRecord[], cash:CashEvent[]) {
  const results = new Map<string,{cur:string;count:number;gross:string;fees:string;tax:string;funding:string;net:string;rebates:string}>();
  function row(cur:string) {
    const r=results.get(cur) ?? {cur,count:0,gross:'0',fees:'0',tax:'0',funding:'0',net:'0',rebates:'0'};
    results.set(cur,r); return r;
  }
  for (const p of positions) {
    const r=row(p.currency);
    r.count++;
    r.gross=sum(r.gross,p.realizedGross); r.fees=sum(r.fees,p.realizedFees); r.tax=sum(r.tax,p.realizedTaxes);
    r.net=sum(r.net,p.realizedNet); r.funding=sum(r.funding,p.realizedFunding); r.rebates=sum(r.rebates,p.realizedRebates);
  }
  for (const e of cash) if (!e.positionId && e.type.startsWith('funding_')) {
    const r=row(e.currency);
    r.funding=sum(r.funding,e.amount); r.net=sum(r.net,e.amount);
  }
  return [...results.values()];
}

export function planError(direction:string, entry:string, stop?:string, target?:string) {
  if (!isValidDecimalString(entry)) return 'Enter a valid entry price.';
  const sign=direction==='long' ? 1 : -1;
  if (stop && (!isValidDecimalString(stop) || cmpDec(stop,'0')<=0 || sign*cmpDec(entry,stop)<=0)) return 'Stop must be on the loss side of entry.';
  if (target && (!isValidDecimalString(target) || cmpDec(target,'0')<=0 || sign*cmpDec(entry,target)>=0)) return 'Target must be on the profit side of entry.';
}

export function riskMetrics(entry:string,stop?:string,target?:string,net?:string,margin?:string,risk?:string) {
  const ratio=(a:string,b:string)=>str(divDec(a,b,2));
  if (stop && !isValidDecimalString(stop)) stop=undefined;
  if (target && !isValidDecimalString(target)) target=undefined;
  return {
    rr:stop && target && cmpDec(entry,stop) ? ratio(diff(target,entry),diff(entry,stop)) : undefined,
    roi:net && margin && isValidDecimalString(margin) && cmpDec(margin,'0')>0 ? ratio(str(mulDec(net,'100')),margin) : undefined,
    r:net && risk && isValidDecimalString(risk) && cmpDec(risk,'0')>0 ? ratio(net,risk) : undefined,
  };
}

export async function fetchReportingRate(currency:'USD'|'USDT',signal:AbortSignal):Promise<FxRateEntry> {
  const code=currency.toLowerCase();
  const options={signal,credentials:'omit',referrerPolicy:'no-referrer'} as const;
  let response=await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/'+code+'.min.json',options).catch(()=>null);
  if (!response?.ok && !signal.aborted) response=await fetch('https://latest.currency-api.pages.dev/v1/currencies/'+code+'.json',options);
  if (!response?.ok) throw Error('Rate service unavailable');
  const body=await response.json();
  const rate=body[code]?.inr;
  const asOfUtc=body.date+'T00:00:00Z';
  const age=Date.now()-Date.parse(asOfUtc);
  if (!Number.isFinite(rate) || rate<=0 || !Number.isFinite(age) || age < -86400000 || age>4*86400000) throw Error('Missing or stale rate');
  return {id:'live-'+code,fromCurrency:currency,toCurrency:'INR',rate:String(rate),asOfUtc,source:'Currency API',kind:'reporting'};
}

// Ledger-only funding is linked at read time, never written over a stored trade.
export function includeFunding(positions:PositionRecord[],cash:CashEvent[]) {
  const byId = new Map(positions.map(p=>[p.id,p]));
  for (const e of cash) {
    const p=e.positionId && byId.get(e.positionId);
    if (!p || !e.separateFunding || !e.type.startsWith('funding_') || p.accountId!==e.accountId ||
        p.userId!==e.userId || p.currency!==e.currency) continue;
    byId.set(p.id,{...p,realizedFunding:sum(p.realizedFunding,e.amount),realizedNet:sum(p.realizedNet,e.amount)});
  }
  return [...byId.values()];
}

export function matchFunding(positions:PositionRecord[],symbol:string,instant:string) {
  const time=Date.parse(instant);
  const matches=positions.filter(p=>p.contractSnapshot.venueSymbol.toUpperCase()===symbol.toUpperCase() &&
    Date.parse(p.openedAtUtc)<=time && (!p.closedAtUtc || Date.parse(p.closedAtUtc)>=time));
  return matches.length===1 ? matches[0].id : undefined;
}
