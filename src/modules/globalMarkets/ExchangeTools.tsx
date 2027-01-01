import {useState} from 'react';
import {useGlobalMarketsStore} from './useGlobalMarketsStore';
import type {GlobalAccount, PositionRecord, CashEvent} from './types';
import {cmpDec,isValidDecimalString} from './decimal';
import {totals} from './reporting';
import {VenueLogo} from './VenueLogo';

export function FeeEditor({account}:{account:GlobalAccount}) {
  const save=useGlobalMarketsStore(s=>s.addFeeScheduleVersion);
  const fee=account.feeHistory.find(f=>f.id===account.activeFeeScheduleId);
  const [message,setMessage]=useState('');
  if (!fee || account.archived) return null;
  const fields=['makerPct','takerPct','feeTaxPct',...(fee.metalMakerPct?['metalMakerPct','metalTakerPct']:[])] as const;
  const names=['Maker','Taker','Fee tax','Metal maker','Metal taker'];
  return <details style={{marginTop:10}}>
    <summary style={{cursor:'pointer'}}>Fees · {fee.makerPct}% maker / {fee.takerPct}% taker · v{fee.version}</summary>
    <form key={fee.id} style={{display:'grid',gap:8,marginTop:10}} onSubmit={e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const next={...fee};
      for(const key of fields) {
        const value=String(data.get(key)).trim();
        if (!isValidDecimalString(value)||cmpDec(value,'0')<0||cmpDec(value,'100')>0) return setMessage('Enter 0 to 100 for each percentage.');
        Object.assign(next,{[key]:value});
      }
      save(account.id,{...next, label:'Account rates',verified:true,sourceUrl:undefined,notes:'User-entered rates',
        effectiveFrom:new Date().toISOString(),taxInclusive:data.has('inclusive')});
      setMessage(useGlobalMarketsStore.getState().lastActionError || 'Saved for new fills only.');
    }}>
      {fields.map((key,i)=><label className="tdp-label" key={key}>{names[i]} %
        <input name={key} className="tdp-input" defaultValue={fee[key as keyof typeof fee] as string} required inputMode="decimal"/>
      </label>)}
      <label><input type="checkbox" name="inclusive" defaultChecked={fee.taxInclusive}/> Fees include tax</label>
      <button className="btn btn-secondary">Save rates for new fills</button>
    </form>
    <small role="status">{message}</small>
  </details>;
}

export function Comparison({accounts,positions,cash,mask}:{accounts:GlobalAccount[];positions:PositionRecord[];cash:CashEvent[];mask:(v:string)=>string}) {
  const groups=new Map<string,GlobalAccount[]>();
  for (const a of accounts) {
    const key=a.venueName.trim().toLowerCase();
    groups.set(key,[...(groups.get(key)??[]),a]);
  }
  return <div className="glass-card table-container">
    <strong>Broker performance · realized amounts</strong>
    <table className="custom-table" style={{width:'100%'}}>
      <thead><tr>{['Exchange','Currency','Positions','Gross','Fees + tax','Funding','Net'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{[...groups].map(([key,group])=>{
        const ids=new Set(group.map(a=>a.id));
        return totals(positions.filter(p=>ids.has(p.accountId)),cash.filter(c=>ids.has(c.accountId))).map(r=>
          <tr key={key+r.cur}><td><VenueLogo venue={group[0]}/> {group[0].venueName}</td><td>{r.cur}</td><td>{r.count}</td>
            <td>{mask(r.gross)}</td><td>{mask(r.fees+' + '+r.tax)}</td><td>{mask(r.funding)}</td><td>{mask(r.net)}</td></tr>);
      })}</tbody>
    </table>
  </div>;
}
