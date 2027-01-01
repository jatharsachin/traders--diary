import { VenueLogo } from './VenueLogo';
import { getIstFinancialYear, toIstDateString } from './calculations';
import { useGlobalMarketsStore } from './useGlobalMarketsStore';

export function GlobalMarketFilters({ owner }: { owner: string }) {
  const { loadedForUser, activeScope, accounts, positions, cashEvents, fills, filters, setFilters } = useGlobalMarketsStore();
  if (owner !== loadedForUser || activeScope === 'indian') return null;
  const years = new Set([getIstFinancialYear(toIstDateString(new Date().toISOString()))]);
  for (const p of positions) {
    if (p.userId === owner && p.marketType === activeScope) years.add(getIstFinancialYear(toIstDateString(p.closedAtUtc || p.openedAtUtc)));
  }
  const scoped = accounts.filter(a => a.marketType === activeScope && a.userId === owner);
  const ids = new Set(scoped.map(a => a.id));
  for (const fill of fills) {
    if (fill.userId === owner && ids.has(fill.accountId)) years.add(getIstFinancialYear(toIstDateString(fill.executedAtUtc)));
  }
  for (const event of cashEvents) {
    if (event.userId === owner && ids.has(event.accountId)) years.add(getIstFinancialYear(toIstDateString(event.occurredAtUtc)));
  }
  return <div className="header-filters"  style={{display:'flex', flexWrap:'wrap', gap:8}}>
    <div style={{display:'flex', gap:6, alignItems:'center', minWidth:0}}>
    <VenueLogo venue={scoped.find(a => a.id === filters.account)} />
    <select className="form-select" aria-label="Market account"  style={{width:'auto', maxWidth:220}}
      value={filters.account} onChange={e => setFilters({account:e.target.value})}>
      <option value="">All accounts</option>
      {scoped.map(a =>
        <option key={a.id} value={a.id}>{a.nickname} · {a.accountCurrency}{a.archived ? ' (archived)' : ''}</option>)}
    </select>
    </div>
    <select className="form-select" aria-label="Market financial year" style={{width:'auto'}}
      value={filters.fy} onChange={e => setFilters({fy:e.target.value})}>
      <option value="">All years</option>
      {[...years].sort().reverse().map(y => <option key={y}>{y}</option>)}
    </select>
  </div>;
}
