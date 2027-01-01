import { useEffect, useState } from 'react';
import type { FxRateEntry } from './types';
import { fetchReportingRate } from './reporting';

export function useRates(saved: FxRateEntry[]) {
  const [rates,setRates]=useState<FxRateEntry[]>([]);
  const [status,setStatus]=useState('Checking INR rates...');
  useEffect(()=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),10000);
    let mounted=true;
    Promise.allSettled((['USD','USDT'] as const).map(c=>fetchReportingRate(c,controller.signal))).then(results=>{
      if(!mounted) return;
      const valid=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
      setRates(valid);
      setStatus(valid.length===2?'Daily reference rates':'Some rates unavailable. Check manual rates in Accounts.');
    }).finally(()=>clearTimeout(timeout));
    return ()=>{mounted=false; clearTimeout(timeout); controller.abort();};
  },[]);
  const current=[...saved.filter(r=>r.kind==='reporting'),...rates].sort((a,b)=>b.asOfUtc.localeCompare(a.asOfUtc));
  return {current,status};
}

