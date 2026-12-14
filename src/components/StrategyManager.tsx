import { selectableRow, SelectionActions } from './ui/SelectionActions';
import React, { useState, useMemo } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import { isMatchAccount as isMatchAccountUtil } from '../utils/accountScope';
import { filterTradesByFY } from '../utils/fyHelper';
import { Plus, Search, X, Layers, Activity, Target, Wallet, ArrowUpDown, Star } from 'lucide-react';
import { JournalMetric } from './ui/JournalMetric';
import type { Setup } from '../types';
import './StrategyManager.css';
import { toast } from '../utils/toast';
import { buildSetupBrokerMatrix } from '../utils/setupMatrix';
import { assertWriteAllowed } from '../utils/subscriptionEntitlements';
import { BrokerBadge } from './BrokerBadge';
import type { Broker } from '../types';
interface StrategyManagerProps {
  activeAccountId?: string;
}

export function StrategyManager({ activeAccountId = 'Combined' }: StrategyManagerProps) {
  const { setups, addSetup, editSetup, deleteSetup, isPnlVisible, trades, selectedFY, brokerAccounts } = useTradeStore();
  const [newSetupName, setNewSetupName] = useState('');
  const [newSetupDesc, setNewSetupDesc] = useState('');
  const [editOldName, setEditOldName] = useState<string | null>(null);
  const dialog = React.useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'default' | 'net' | 'count' | 'win' | 'name'>('default');
  const [error, setError] = useState('');

  // Scoped trades matching selected FY and active account(s)
  const scopedTrades = useMemo(() => {
    const fyTrades = filterTradesByFY(trades, selectedFY);
    return fyTrades.filter(t => isMatchAccountUtil(activeAccountId, brokerAccounts, t.brokerAccountId, t.broker));
  }, [trades, selectedFY, activeAccountId, brokerAccounts]);

  const handleAddSetup = (e: React.FormEvent) => {
    e.preventDefault();
    const guard = assertWriteAllowed(useTradeStore.getState().access, 'modify_strategies');
    if (!guard.allowed) return setError(guard.reason || 'Read-Only Mode');
    setError('');

    const nameClean = newSetupName.trim();
    const descClean = newSetupDesc.trim() || 'No description provided.';

    if (!nameClean) {
      setError('Strategy name cannot be empty.');
      return;
    }

    // Check duplicate
    const isDuplicate = setups.some(
      (s) => s.name.toLowerCase() === nameClean.toLowerCase() && s.name !== editOldName
    );
    if (isDuplicate) {
      setError('A strategy with this name already exists.');
      return;
    }

    if (editOldName) {
      if (!window.confirm(`Are you sure you want to update strategy "${editOldName}"? This will also rename all associated trades.`)) {
        return;
      }
      editSetup(editOldName, { name: nameClean, description: descClean });
      setEditOldName(null);
      toast.success('Strategy updated successfully!');
    } else {
      if (!window.confirm('Are you sure you want to add this strategy setup tag?')) {
        return;
      }
      addSetup({ name: nameClean, description: descClean });
      toast.success('Strategy tag added successfully!');
    }

    dialog.current?.close();
    select(null);
    setSearch('');
    setNewSetupName('');
    setNewSetupDesc('');
  };

  const openEditor = (setup?: Setup) => {
    setEditOldName(setup?.name ?? null);
    setNewSetupName(setup?.name ?? '');
    setNewSetupDesc(setup?.description ?? '');
    setError('');
    dialog.current?.showModal();
  };

  const remove = (name: string) => {
    const guard = assertWriteAllowed(useTradeStore.getState().access, 'modify_strategies');
    if (!guard.allowed) return void toast.error(guard.reason || 'Read-Only Mode');
    if (window.confirm(`Delete setup "${name}"? Existing trades will keep their tags.`)) deleteSetup(name);
  };

  const { columns, rows } = useMemo(() => buildSetupBrokerMatrix(scopedTrades, brokerAccounts), [scopedTrades, brokerAccounts]);
  const byName = new Map(rows.map(row => [row.setup, row.total]));
  const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
  const formatCurrency = currency.format;
  const amount = (v: number) => isPnlVisible ? formatCurrency(v) : '••••';
  const tone = (v: number) => !isPnlVisible || !v ? 'neutral' : v > 0 ? 'profit' : 'loss';
  const count = scopedTrades.length;
  const net = rows.reduce((sum, row) => sum + row.total.netPnL, 0);
  const wins = rows.reduce((sum, row) => sum + row.total.wins, 0);
  const query = search.trim().toLowerCase();
  const matches = (name: string, desc = '') => (name + ' ' + desc).toLowerCase().includes(query);
  const list = setups.map(setup => ({ setup, stats: byName.get(setup.name.trim()) }));
  const visible = list.filter(({setup}) => matches(setup.name, setup.description));
  const picked = visible.find(x => x.setup.name === selected)?.setup;
  const ranked = isPnlVisible && sort === 'net' ? 'net' : sort;
  if (ranked !== 'default') visible.sort((a, b) => {
    if (ranked === 'name') return a.setup.name.localeCompare(b.setup.name);
    if (!a.stats || !b.stats) return Number(!!b.stats) - Number(!!a.stats);
    const key = ranked === 'net' ? 'netPnL' : ranked === 'win' ? 'winRate' : 'trades';
    return b.stats[key] - a.stats[key];
  });
  const best = isPnlVisible ? rows.find(row => row.total.netPnL > 0 && setups.some(s => s.name.trim() === row.setup)) : undefined;
  const max = Math.max(1, ...list.map(({stats}) => Math.abs(stats?.netPnL ?? 0)));

  return (
    <div className="animate-tab-panel setup-layout">
      <header className="st-header">
        <div><h2>Trading setups</h2><small>{selectedFY} · Selected accounts · Trades by exit date</small></div>
        <button className="btn btn-primary" onClick={() => openEditor()}><Plus size={16}/>New setup</button>
      </header>
      <section className="summary-grid summary-four" aria-label="Performance across all trades">
        <JournalMetric icon={Layers} label="Saved setups" value={setups.length} detail={list.filter(x => x.stats).length + ' with trades'} />
        <JournalMetric icon={Activity} label="Total trades" value={count} detail="Includes untagged trades" />
        <JournalMetric icon={Target} label="Win rate" value={count ? (wins * 100 / count).toFixed(1) + '%' : '—'} detail={wins + ' winning trades'}/>
        <JournalMetric icon={Wallet} label="Net P&L" value={amount(net)} tone={tone(net)} detail="After recorded charges"/>
      </section>
      <section className="glass-card st-panel">
        <div className="st-toolbar">
          <h3>Setup performance</h3>
          <label className="st-search"><Search size={15}/><input type="search" aria-label="Search saved setups" placeholder="Search saved setups" value={search} onChange={e => { select(null); setSearch(e.target.value); }}/></label>
          <label className="st-order"><ArrowUpDown size={14}/><select aria-label="Order setups" value={ranked} onChange={e => setSort(e.target.value as typeof sort)}>
            <option value="default">Saved order</option><option value="name">Name A–Z</option>
            {isPnlVisible && <option value="net">Highest P&amp;L</option>}<option value="count">Most trades</option><option value="win">Highest win rate</option>
          </select></label>
        <SelectionActions label={picked?.name} hint="Select a setup to edit or delete"
          edit={() => picked && openEditor(picked)} remove={() => picked && remove(picked.name)} />
        </div>
        <div className="table-container">
          <table className="custom-table st-table">
            <thead><tr><th>Setup</th><th>Trades</th><th>Trade share</th><th>Win rate</th><th>Net P&amp;L</th><th>Avg / trade</th></tr></thead>
            <tbody>
              {visible.map(({setup, stats}) => {
                const share = stats && count ? stats.trades / count * 100 : 0;
                const pnl = stats?.netPnL ?? 0;
                return <tr key={setup.name} {...selectableRow(setup.name, selected, select)}>
                  <td><strong>{setup.name}</strong> {best?.setup === setup.name.trim() && <Star size={13} aria-label="Highest net profit" color="var(--warning)" fill="currentColor"/>}
                    <small>{setup.description}</small></td>
                  <td data-label="Trades" className="font-mono">{stats?.trades ?? 0}</td>
                  <td data-label="Trade share"><div className="st-share"><span><i style={{width:share+'%'}}/></span><span className="font-mono">{share.toFixed(1)}%</span></div></td>
                  <td data-label="Win rate" className="font-mono">{stats ? stats.winRate.toFixed(1)+'%' : '—'}</td>
                  <td data-label="Net P&L" className="font-mono" data-tone={tone(pnl)}>
                    <div className="st-net">{isPnlVisible && <span aria-hidden="true"><i style={{width:Math.abs(pnl)/max*50+'%',left:pnl < 0 ? 'auto':'50%',right:pnl < 0 ? '50%':'auto'}}/></span>}
                    <strong>{stats ? amount(pnl) : '—'}</strong></div>
                  </td>
                  <td data-label="Avg / trade" className="font-mono">{stats ? amount(stats.expectancy) : '—'}</td>
                </tr>;
              })}
              {!visible.length && <tr><td colSpan={6}>{query ? 'No matching setups.' : 'Create a setup to track its performance.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <dialog className="st-dialog" ref={dialog} aria-labelledby="setup-title">
        <form onSubmit={handleAddSetup}>
          <div className="st-header"><h3 id="setup-title">{editOldName ? 'Edit setup' : 'New setup'}</h3>
            <button type="button" className="st-action" aria-label="Close" onClick={() => dialog.current?.close()}><X size={17}/></button></div>
          <label>Setup name<input className="form-input" required value={newSetupName} onChange={e=>setNewSetupName(e.target.value)} placeholder="e.g. Opening range breakout"/></label>
          <label>Description<textarea className="form-input" rows={4} value={newSetupDesc} onChange={e=>setNewSetupDesc(e.target.value)} placeholder="Entry conditions, timeframe and exit rules"/></label>
          {error && <span role="alert">{error}</span>}
          <footer><button className="btn btn-secondary" type="button" onClick={()=>dialog.current?.close()}>Cancel</button>
          <button className="btn btn-primary" type="submit">{editOldName ? 'Save changes' : 'Create setup'}</button></footer>
        </form>
      </dialog>
      {isPnlVisible && rows.length > 0 && <section className="glass-card st-panel">
        <div className="st-toolbar"><h3>Performance by account</h3><small>All trades · Net P&amp;L, win rate, average and charges</small></div>
            <div className="table-scroll-box">
              <table className="custom-table" style={{ width: '100%', fontSize: '0.76rem' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left' }}>Setup / Strategy</th>
                    {columns.map((col) => (
                      <th key={col.key} style={{ textAlign: 'right' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <BrokerBadge broker={col.broker as Broker} />
                          <span>{col.label}</span>
                        </span>
                      </th>
                    ))}
                    <th style={{ textAlign: 'right' }}>All accounts</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.setup}>
                      <td style={{ fontWeight: 700 }}>{row.setup}</td>
                      {columns.map((col) => {
                        const cell = row.byAccount[col.key];
                        if (!cell || cell.trades === 0) {
                          return (
                            <td key={col.key} style={{ textAlign: 'right', color: 'var(--text-dim)' }}>
                              —
                            </td>
                          );
                        }
                        return (
                          <td key={col.key} style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                            <div style={{ fontWeight: 700, color: cell.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                              {formatCurrency(cell.netPnL)}
                            </div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
                              {cell.trades} trades · {cell.winRate.toFixed(0)}% · Avg {formatCurrency(cell.expectancy)} · Fees {formatCurrency(cell.charges)}
                            </div>
                          </td>
                        );
                      })}
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        <div style={{ fontWeight: 800, color: row.total.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                          {formatCurrency(row.total.netPnL)}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
                          {row.total.trades} trades · {row.total.winRate.toFixed(0)}% · Avg {formatCurrency(row.total.expectancy)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
      </section>}
    </div>
  );
}
