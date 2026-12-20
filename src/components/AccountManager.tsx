import { selectableRow, SelectionActions } from './ui/SelectionActions';
import { assertWriteAllowed } from '../utils/subscriptionEntitlements';
import { exitDialog, slideSelection } from '../utils/motion';
import { formatLocalYYYYMMDD } from '../utils/fyHelper';
import React, { useState } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { 
  Plus, Briefcase, BarChart2, ArrowUpRight,
  Save
} from 'lucide-react';
import logoImg from '../assets/tradediary_logo.webp';
import { brokerOption, BROKER_LOGOS } from '../utils/brandLogos';
import { toast } from '../utils/toast';
import { isMatchAccount as isMatchAccountUtil } from '../utils/accountScope';

interface AccountManagerProps {
  activeAccountId?: string;
}

export function AccountManager({ activeAccountId }: AccountManagerProps) {
  const { 
    trades, 
    baseCapital, 
    capitalAdjustments,
    investments,
    addInvestment,
    editInvestment,
    deleteInvestment,
    exitInvestment,
    isPnlVisible,
    brokerAccounts
  } = useTradeStore();

  const canWrite = () => {
    const guard = assertWriteAllowed(useTradeStore.getState().access, 'modify_investments');
    if (!guard.allowed) toast.error(guard.reason || 'Read-Only Mode');
    return guard.allowed;
  };

  // Investment Form States
  const [isInvFormOpen, setIsInvFormOpen] = useState(false);
  const [editInvId, setEditInvId] = useState<string | null>(null);
  const [invType, setInvType] = useState<'ETF' | 'BOND' | 'EQUITY'>('ETF');
  const [invSymbol, setInvSymbol] = useState('');
  const [invQty, setInvQty] = useState('');
  const [invBuyPrice, setInvBuyPrice] = useState('');
  const [invCurrentPrice, setInvCurrentPrice] = useState('');
  const [invDate, setInvDate] = useState('');
  const [invNotes, setInvNotes] = useState('');
  const [accountChoice, setAccountChoice] = useState('');
  const original = investments.find(i => i.id === editInvId);
  const originalName = brokerAccounts.find(a => a.id === original?.brokerAccountId)?.accountName || original?.broker || 'External';

  // Exit Asset form states
  const [isExitFormOpen, setIsExitFormOpen] = useState(false);
  const [exitInvId, setExitInvId] = useState<string | null>(null);
  const [exitInv, setExitInv] = useState<import('../types').Investment | null>(null);
  const [exitQty, setExitQty] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  const [exitDate, setExitDate] = useState('');
  const [exitNotes, setExitNotes] = useState('');

  // Sub-navigation tab for ledger view
  const [ledgerSubTab, setLedgerSubTab] = useState<'active' | 'exited'>('active');

  const isMatchAccount = (accId?: string, brokerName?: string) => {
    return isMatchAccountUtil(activeAccountId, brokerAccounts, accId, brokerName);
  };

  // Filtered store data based on activeAccountId
  const filteredTrades = activeAccountId && activeAccountId !== 'Combined'
    ? trades.filter((t) => isMatchAccount(t.brokerAccountId, t.broker))
    : trades;

  const filteredAdjustments = activeAccountId && activeAccountId !== 'Combined'
    ? capitalAdjustments.filter((a) => isMatchAccount(a.brokerAccountId, a.broker))
    : capitalAdjustments;

  const filteredBaseCapital = activeAccountId && activeAccountId !== 'Combined'
    ? brokerAccounts.filter(a => isMatchAccount(a.id, a.broker)).reduce((sum, a) => sum + (a.startingCapital || 0), 0)
    : baseCapital;

  const filteredInvestments = activeAccountId && activeAccountId !== 'Combined'
    ? investments.filter(i => isMatchAccount(i.brokerAccountId, i.broker))
    : investments;

  // Calculations: Trading Portfolio
  const totalTradingNetPnL = filteredTrades.reduce((acc, t) => acc + t.netPnL, 0);
  const totalDeposits = filteredAdjustments.filter((a) => a.type === 'DEPOSIT').reduce((acc, a) => acc + a.amount, 0);
  const totalWithdrawals = filteredAdjustments.filter((a) => a.type === 'WITHDRAWAL').reduce((acc, a) => acc + a.amount, 0);

  const totalInvPurchasedCost = filteredInvestments.reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);
  const totalInvExitedCredit = filteredInvestments
    .filter(i => i.status === 'EXITED' && i.exitPrice)
    .reduce((sum, i) => sum + (i.qty * i.exitPrice!), 0);

  const currentCapital = filteredBaseCapital + totalTradingNetPnL + totalDeposits - totalWithdrawals - totalInvPurchasedCost + totalInvExitedCredit;

  // Calculations: Investments Ledger
  const activeInvestments = filteredInvestments.filter(inv => inv.status !== 'EXITED');
  const exitedInvestments = filteredInvestments.filter(inv => inv.status === 'EXITED');

  const [pickedId, pick] = useState<string | null>(null);
  const picked = (ledgerSubTab === 'active' ? activeInvestments : exitedInvestments).find(i => i.id === pickedId);
  const totalInvInvested = activeInvestments.reduce((acc, inv) => acc + (inv.buyPrice * inv.qty), 0);
  const totalInvCurrent = activeInvestments.reduce((acc, inv) => acc + ((inv.currentPrice ?? inv.buyPrice) * inv.qty), 0);
  const activeReturns = totalInvCurrent - totalInvInvested;
  
  const realizedInvReturns = exitedInvestments.reduce((acc, inv) => acc + (((inv.exitPrice || 0) - inv.buyPrice) * inv.qty), 0);
  const totalInvReturnsPct = totalInvInvested > 0 ? (activeReturns / totalInvInvested) * 100 : 0;

  // Calculations: Combined Wealth Portfolio
  const combinedWealth = currentCapital + totalInvCurrent;

  // Handlers: Investments form
  const handleAddOrEditInvestment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite()) return;
    const qty = Number(invQty);
    const buyPrice = parseFloat(invBuyPrice);
    const currentPrice = invCurrentPrice.trim() ? Number(invCurrentPrice) : buyPrice;
    if (!Number.isFinite(currentPrice) || currentPrice < 0) {
      toast.warning('Current price cannot be negative.');
      return;
    }
    
    if (!invSymbol.trim()) {
      toast.warning('Please enter an asset symbol.');
      return;
    }
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.warning('Quantity must be greater than zero.');
      return;
    }
    if (isNaN(buyPrice) || buyPrice <= 0) {
      toast.warning('Buy Price must be greater than zero.');
      return;
    }

    const existing = useTradeStore.getState().investments.find(inv => inv.id === editInvId);
    const targetAcc = brokerAccounts.find(a => a.id === accountChoice);
    if (!accountChoice || (!targetAcc && !['external', 'original'].includes(accountChoice))) {
      toast.warning('Select a broker account or Other / External.');
      return;
    }
    if (editInvId && (!existing || existing.status === 'EXITED')) {
      toast.warning('This holding is no longer active.');
      return;
    }
    const keepOriginal = accountChoice === 'original';

    const payload = {
      type: invType,
      symbol: invSymbol.trim().toUpperCase(),
      qty,
      buyPrice,
      currentPrice,
      date: invDate || formatLocalYYYYMMDD(),
      notes: invNotes.trim(),
      status: 'ACTIVE' as const,
      broker: keepOriginal ? existing?.broker : targetAcc?.broker ?? ('Other' as const),
      brokerAccountId: keepOriginal ? existing?.brokerAccountId : targetAcc?.id
    };

    if (editInvId) {
      editInvestment(editInvId, payload);
      toast.success('Investment updated successfully!');
    } else {
      addInvestment(payload);
      toast.success('Investment logged successfully!');
    }
    resetInvForm();
  };

  const handleEditInvClick = (inv: import('../types').Investment) => {
    setEditInvId(inv.id);
    setInvType(inv.type);
    setInvSymbol(inv.symbol);
    setInvQty(inv.qty.toString());
    setInvBuyPrice(inv.buyPrice.toString());
    setInvCurrentPrice((inv.currentPrice ?? inv.buyPrice).toString());
    setInvDate(inv.date);
    setInvNotes(inv.notes || '');
    setAccountChoice('original');
    setIsInvFormOpen(true);
  };

  const handleDeleteInvClick = (id: string) => {
    if (!canWrite()) return;
    if (window.confirm('Are you sure you want to permanently delete this investment log?')) {
      deleteInvestment(id);
      toast.info('Record deleted.');
    }
  };

  const handleExitInvClick = (inv: import('../types').Investment) => {
    setExitInvId(inv.id);
    setExitInv(inv);
    setExitQty(inv.qty.toString());
    setExitPrice((inv.currentPrice ?? inv.buyPrice).toString());
    setExitDate(formatLocalYYYYMMDD());
    setExitNotes('');
    setIsExitFormOpen(true);
  };

  const handleExitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite()) return;
    if (!exitInvId || !exitInv) return;

    const current = useTradeStore.getState().investments.find(inv => inv.id === exitInvId);
    if (!current || current.status === 'EXITED' || current.qty !== exitInv.qty || current.date !== exitInv.date) {
      toast.warning('Holding changed. Reopen the exit form.');
      return;
    }
    const parsedPrice = parseFloat(exitPrice);
    const parsedQty = Number(exitQty);
    if (exitDate && exitDate < exitInv.date) {
      toast.warning('Exit date cannot be before purchase.');
      return;
    }
    
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      toast.warning('Please enter a valid exit price.');
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty <= 0 || parsedQty > exitInv.qty) {
      toast.warning(`Please enter a valid quantity between 1 and ${exitInv.qty}.`);
      return;
    }

    if (!window.confirm(`Log sale exit for ${parsedQty} units of ${exitInv.symbol} at ₹${parsedPrice}?`)) {
      return;
    }

    exitInvestment(exitInvId, parsedPrice, exitDate || formatLocalYYYYMMDD(), exitNotes.trim() || 'Exited investment.', parsedQty);
    toast.success('Asset exit logged successfully!');
    resetExitForm();
  };

  const resetInvForm = () => {
    setEditInvId(null);
    setInvSymbol('');
    setInvQty('');
    setInvBuyPrice('');
    setInvCurrentPrice('');
    setInvDate('');
    setInvNotes('');
    setAccountChoice('');
    setIsInvFormOpen(false);
  };

  const resetExitForm = () => {
    setExitInvId(null);
    setExitInv(null);
    setExitQty('');
    setExitPrice('');
    setExitDate('');
    setExitNotes('');
    setIsExitFormOpen(false);
  };

  const signedReturn = (value: number) => isPnlVisible
    ? value.toLocaleString('en-IN', {style:'currency', currency:'INR', signDisplay:'exceptZero'})
    : '••••';
  const pieChartData = [
    { name: 'Trading Cash', value: Math.max(0, currentCapital), color: 'var(--profit)' },
    { name: 'ETFs', value: activeInvestments.filter(i => i.type === 'ETF').reduce((acc, i) => acc + ((i.currentPrice ?? i.buyPrice) * i.qty), 0), color: '#007aff' },
    { name: 'Bonds', value: activeInvestments.filter(i => i.type === 'BOND').reduce((acc, i) => acc + ((i.currentPrice ?? i.buyPrice) * i.qty), 0), color: '#8b5cf6' },
    { name: 'Stocks', value: activeInvestments.filter(i => i.type === 'EQUITY').reduce((acc, i) => acc + ((i.currentPrice ?? i.buyPrice) * i.qty), 0), color: '#ff9500' }
  ].filter(item => item.value > 0);

  const totalAllocationWealth = pieChartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="animate-tab-panel grid-2col-12-2 investment-layout" style={{ alignItems: 'start', gap: '14px' }}>
      
      {/* Left Column: Wealth Metrics, Allocation Pie Chart & Calculators */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        
        {/* Wealth overview */}
        <div className="glass-card" style={{ padding: '12px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <div style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              padding: '1.5px',
              background: 'linear-gradient(135deg, rgba(255, 215, 0, 0.4), rgba(255, 255, 255, 0.12))',
              boxShadow: '0 3px 10px rgba(0, 0, 0, 0.4), 0 0 10px rgba(234, 179, 8, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <img src={logoImg} alt="Logo" style={{ width: '100%', height: '100%', borderRadius: '8px', objectFit: 'cover', filter: 'brightness(1.15) contrast(1.1)' }} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--text-main)' }}>Portfolio Overview</h2>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>Long-Term & Trading Assets Balance</span>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>Trading Capital:</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>₹{isPnlVisible ? Math.round(currentCapital).toLocaleString('en-IN') : '••••'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>Investment Value:</span>
              <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>₹{isPnlVisible ? Math.round(totalInvCurrent).toLocaleString('en-IN') : '••••'}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', borderTop: '1px dashed var(--border-color)', paddingTop: '8px', marginTop: '2px' }}>
              <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>Combined Portfolio Wealth:</span>
              <strong style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-win)', fontSize: '0.9rem' }}>
                ₹{isPnlVisible ? Math.round(combinedWealth).toLocaleString('en-IN') : '••••'}
              </strong>
            </div>
          </div>
        </div>

        {/* Allocation Pie Chart */}
        <div className="glass-card" style={{ padding: '12px 14px', position: 'relative', overflow: 'hidden' }}>
          <h3 style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: '12px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <BarChart2 size={15} color="var(--primary)" />
            Asset Allocation Ratio
          </h3>
          <div style={{ height: pieChartData.length ? '126px' : 'auto' }}>
            {pieChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    isAnimationActive={false}
                    data={pieChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={36}
                    outerRadius={52}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  {isPnlVisible && <Tooltip formatter={(value) => `₹${Number(value).toLocaleString('en-IN')}`} />}
                  <Legend iconSize={7} iconType="circle" wrapperStyle={{ fontSize: '0.7rem' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '0.72rem', color: 'var(--text-dim)', border: '1px dashed var(--border-color)', borderRadius: '6px' }}>
                No active investments recorded.
              </div>
            )}
          </div>

          {pieChartData.length > 0 && (
            <div style={{ marginTop: '14px', borderTop: '1px solid var(--border-color)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {pieChartData.map((item) => {
                const pct = totalAllocationWealth > 0 ? (item.value / totalAllocationWealth) * 100 : 0;
                return (
                  <div key={item.name} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem' }}>
                      <span style={{ color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.color, boxShadow: `0 0 6px ${item.color}` }} />
                        {item.name}
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', fontWeight: 650 }}>
                        {isPnlVisible ? `₹${Math.round(item.value).toLocaleString('en-IN')}` : '••••'}
                        <span style={{ marginLeft: '4px', color: item.color, fontWeight: 700 }}>({pct.toFixed(1)}%)</span>
                      </span>
                    </div>
                    <div style={{ width: '100%', height: '4px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '9999px', overflow: 'hidden' }}>
                      <div 
                        style={{ 
                          width: `${pct}%`, 
                          height: '100%', 
                          background: item.color,
                          borderRadius: '9999px',
                          boxShadow: `0 0 8px ${item.color}88`,
                          transition: 'width 0.4s ease'
                        }} 
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* Right Column: Long-Term Investments Assets Ledger */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
        
        {/* Form Drawer (Add/Edit Investment) */}
        {isInvFormOpen && (
          <div className="glass-card animate-tab-panel" style={{ padding: '20px', border: '1px solid var(--border-color-active)' }}>
            <h4 style={{ fontSize: '0.92rem', fontWeight: 700, marginBottom: '12px', color: 'var(--text-main)', marginTop: 0 }}>
              {editInvId ? 'Edit Asset Purchase Log' : 'Record New Investment Purchase'}
            </h4>
            <form onSubmit={handleAddOrEditInvestment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="grid-3col-equal-small">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Asset Class Type</label>
                  <select value={invType} onChange={(e) => setInvType(e.target.value as typeof invType)} className="form-input" style={{ height: '32px', padding: '0 8px' }}>
                    <option value="EQUITY">Equity (Stocks / Shares)</option>
                    <option value="ETF">ETF (Exchange Traded Fund)</option>
                    <option value="BOND">Government Bond / Debt</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Broker / Account</label>
                  <select required value={accountChoice} onChange={(e) => setAccountChoice(e.target.value)} className="form-input" style={{ height: '32px', padding: '0 8px' }}>
                    <option value="" disabled>Select account</option>
                    {editInvId && <option value="original">Keep current account · {originalName}</option>}
                    <option value="external">Other / External</option>
                    {brokerAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id} {...brokerOption(acc.broker)}>
                        {acc.broker} ({acc.accountName})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Asset Symbol / Name</label>
                  <input type="text" placeholder="e.g. NIFTYBEES" value={invSymbol} onChange={(e) => setInvSymbol(e.target.value)} className="form-input" style={{ height: '32px' }} required />
                </div>
              </div>

              <div className="grid-3col-equal-small">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Quantity</label>
                  <input type="number" placeholder="e.g. 10" value={invQty} onChange={(e) => setInvQty(e.target.value)} className="form-input" style={{ height: '32px' }} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Avg. Buy Price (₹)</label>
                  <input type="number" step="0.01" placeholder="e.g. 215.50" value={invBuyPrice} onChange={(e) => { setInvBuyPrice(e.target.value); if(!editInvId) setInvCurrentPrice(e.target.value); }} className="form-input" style={{ height: '32px' }} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Current Price (₹)</label>
                  <input type="number" step="0.01" placeholder="e.g. 235.00" value={invCurrentPrice} onChange={(e) => setInvCurrentPrice(e.target.value)} className="form-input" style={{ height: '32px' }} />
                </div>
              </div>

              <div className="grid-2col-1-2-small">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Purchase Date</label>
                  <input type="date" value={invDate} onChange={(e) => setInvDate(e.target.value)} className="form-input" style={{ height: '32px' }} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Notes / Remarks</label>
                  <input type="text" placeholder="e.g. Sip investment via Groww" value={invNotes} onChange={(e) => setInvNotes(e.target.value)} className="form-input" style={{ height: '32px' }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '6px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={resetInvForm} style={{ height: '32px' }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ height: '32px' }}>
                  <Save size={13} />
                  <span>{editInvId ? 'Update Record' : 'Record Purchase'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Asset Ledger Main Card */}
        <div className="glass-card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Briefcase size={16} color="var(--primary)" />
              Delivery Investments Assets Ledger
            </h3>
            {!isInvFormOpen && (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: '0.75rem' }} onClick={() => { setAccountChoice(brokerAccounts.find(a => a.id === activeAccountId)?.id || '');
                  setInvDate(formatLocalYYYYMMDD()); setIsInvFormOpen(true); }}>
                  <Plus size={11} />
                  <span>Log Purchase</span>
                </button>
              </div>
            )}
          </div>

          {/* Subtabs active vs closed */}
          <div style={{ display: 'flex', gap: '14px', borderBottom: '1px solid var(--border-color)', marginBottom: '16px' }}>
            <button ref={ledgerSubTab === 'active' ? slideSelection : undefined} data-slide="line" onClick={() => {pick(null); setLedgerSubTab('active');}} style={{ background: 'none', border: 'none', padding: '6px 2px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', color: ledgerSubTab === 'active' ? 'var(--primary)' : 'var(--text-dim)', borderBottom: ledgerSubTab === 'active' ? '2px solid var(--primary)' : '2px solid transparent', outline: 'none' }}>
              Active Holdings ({activeInvestments.length})
            </button>
            <button ref={ledgerSubTab === 'exited' ? slideSelection : undefined} data-slide="line" onClick={() => {pick(null); setLedgerSubTab('exited');}} style={{ background: 'none', border: 'none', padding: '6px 2px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', color: ledgerSubTab === 'exited' ? 'var(--primary)' : 'var(--text-dim)', borderBottom: ledgerSubTab === 'exited' ? '2px solid var(--primary)' : '2px solid transparent', outline: 'none' }}>
              Closed Portfolio ({exitedInvestments.length})
            </button>
          </div>

          <SelectionActions label={picked ? [picked.symbol, picked.date, brokerAccounts.find(a => a.id === picked.brokerAccountId)?.accountName, picked.qty + ' units'].filter(Boolean).join(' · ') : undefined}
            hint="Select a holding" edit={ledgerSubTab === 'active' ? () => picked && handleEditInvClick(picked) : undefined}
            remove={() => picked && handleDeleteInvClick(picked.id)}>
            {ledgerSubTab === 'active' && <button type="button" className="btn btn-secondary" disabled={!picked}
              onClick={() => picked && handleExitInvClick(picked)}><ArrowUpRight size={14}/>Exit</button>}
          </SelectionActions>
          {ledgerSubTab === 'active' ? (
            <>
              {/* Active metrics */}
              <div className="grid-3col-1-1-12" style={{ marginBottom: '16px', gap: '10px' }}>
                <div style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)' }}>Active Cost</div>
                  <strong style={{ fontSize: '0.9rem', fontFamily: 'var(--font-mono)' }}>₹{isPnlVisible ? Math.round(totalInvInvested).toLocaleString('en-IN') : '••••'}</strong>
                </div>
                <div style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)' }}>Valuation</div>
                  <strong style={{ fontSize: '0.9rem', fontFamily: 'var(--font-mono)', color: 'var(--primary)' }}>₹{isPnlVisible ? Math.round(totalInvCurrent).toLocaleString('en-IN') : '••••'}</strong>
                </div>
                <div style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)' }}>Returns / ROI</div>
                  <strong style={{ fontSize: '0.9rem', fontFamily: 'var(--font-mono)', color: !isPnlVisible ? 'var(--text-dim)' : activeReturns >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                    {signedReturn(activeReturns)} {isPnlVisible && `(${totalInvReturnsPct.toFixed(1)}%)`}
                  </strong>
                </div>
              </div>

              {activeInvestments.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-dim)', fontSize: '0.78rem' }}>No active asset holdings. Log a purchase above!</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-dim)', textAlign: 'left' }}>
                        <th style={{ padding: '6px' }}>Asset</th>
                        <th style={{ padding: '6px' }}>Type</th>
                        <th style={{ padding: '6px' }}>Broker</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>Qty</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>Buy Avg</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>LTP</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>Unrealized P&L</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeInvestments.map((inv) => {
                        const displayLtp = inv.currentPrice ?? inv.buyPrice;
                        const cost = inv.buyPrice * inv.qty;
                        const currentVal = displayLtp * inv.qty;
                        const gain = currentVal - cost;
                        const gainPct = cost > 0 ? (gain / cost) * 100 : 0;
                        const acc = brokerAccounts.find(a => a.id === inv.brokerAccountId);
                        const brokerName = inv.broker || 'Other';
                        return (
                          <tr key={inv.id} {...selectableRow(inv.id, pickedId, pick)} className="table-row" style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px 6px', fontWeight: 600, color: 'var(--text-main)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span>{inv.symbol}</span>
                                <span
                                  className="badge"
                                  style={{
                                    fontSize: '0.56rem',
                                    padding: '1px 5px',
                                    background: 'var(--surface-subtle)',
                                    color: 'var(--text-dim)',
                                  }}
                                  title="Manual price (edit holding to update LTP)"
                                >
                                  Manual
                                </span>
                              </div>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 400 }}>{inv.date}</span>
                            </td>
                            <td style={{ padding: '8px 6px' }}>
                              <span className="badge badge-neutral" style={{ fontSize: '0.58rem', padding: '2px 4px' }}>{inv.type}</span>
                            </td>
                            <td style={{ padding: '8px 6px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <img 
                                  src={BROKER_LOGOS[brokerName] || BROKER_LOGOS['Other']} 
                                  alt={brokerName} 
                                  style={{ width: '15px', height: '15px', borderRadius: '20%', objectFit: 'contain', background: '#fff', padding: '1px', border: '1px solid var(--border-color)' }}
                                />
                                <span>{acc ? `${acc.accountName} (${brokerName})` : brokerName}</span>
                              </span>
                            </td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{inv.qty}</td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>₹{isPnlVisible ? inv.buyPrice.toLocaleString('en-IN') : '••••'}</td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                              {isPnlVisible ? `₹${displayLtp.toLocaleString('en-IN')}` : '••••'}
                            </td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: !isPnlVisible ? 'var(--text-dim)' : gain >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                              <div>{signedReturn(gain)}</div>
                              {isPnlVisible && <span style={{ fontSize: '0.74rem' }}>({gainPct.toFixed(1)}%)</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Closed metrics */}
              <div className="grid-2col-1-12" style={{ marginBottom: '16px', gap: '10px' }}>
                <div style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)' }}>Closed Volume</div>
                  <strong style={{ fontSize: '0.9rem', fontFamily: 'var(--font-mono)' }}>{exitedInvestments.length} Assets Exited</strong>
                </div>
                <div style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '8px 12px' }}>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)' }}>Realized Returns</div>
                  <strong style={{ fontSize: '0.9rem', fontFamily: 'var(--font-mono)', color: !isPnlVisible ? 'var(--text-dim)' : realizedInvReturns >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                    {signedReturn(realizedInvReturns)}
                  </strong>
                </div>
              </div>

              {exitedInvestments.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-dim)', fontSize: '0.78rem' }}>No exited investments. Log an asset sale to record exited history!</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-dim)', textAlign: 'left' }}>
                        <th style={{ padding: '6px' }}>Asset</th>
                        <th style={{ padding: '6px' }}>Type</th>
                        <th style={{ padding: '6px' }}>Broker</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>Qty</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>Cost Avg</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>Exit Avg</th>
                        <th style={{ padding: '6px', textAlign: 'right' }}>Realized Return</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exitedInvestments.map((inv) => {
                        const cost = inv.buyPrice * inv.qty;
                        const exitVal = (inv.exitPrice || 0) * inv.qty;
                        const gain = exitVal - cost;
                        const gainPct = cost > 0 ? (gain / cost) * 100 : 0;
                        const acc = brokerAccounts.find(a => a.id === inv.brokerAccountId);
                        const brokerName = inv.broker || 'Other';
                        return (
                          <tr key={inv.id} {...selectableRow(inv.id, pickedId, pick)} className="table-row" style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px 6px', fontWeight: 600, color: 'var(--text-main)' }}>
                              <div>{inv.symbol}</div>
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 400 }}>Exit: {inv.exitDate || inv.date}</span>
                            </td>
                            <td style={{ padding: '8px 6px' }}>
                              <span className="badge badge-neutral" style={{ fontSize: '0.58rem', padding: '2px 4px' }}>{inv.type}</span>
                            </td>
                            <td style={{ padding: '8px 6px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <img 
                                  src={BROKER_LOGOS[brokerName] || BROKER_LOGOS['Other']} 
                                  alt={brokerName} 
                                  style={{ width: '15px', height: '15px', borderRadius: '20%', objectFit: 'contain', background: '#fff', padding: '1px', border: '1px solid var(--border-color)' }}
                                />
                                <span>{acc ? `${acc.accountName} (${brokerName})` : brokerName}</span>
                              </span>
                            </td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{inv.qty}</td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? `₹${inv.buyPrice.toLocaleString('en-IN')}` : '••••'}</td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? `₹${(inv.exitPrice || 0).toLocaleString('en-IN')}` : '••••'}</td>
                            <td style={{ padding: '8px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: !isPnlVisible ? 'var(--text-dim)' : gain >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                              <div>{signedReturn(gain)}</div>
                              {isPnlVisible && <span style={{ fontSize: '0.74rem' }}>({gainPct.toFixed(1)}%)</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

      </div>

      {/* Record Asset Sale Exit Overlay Form Modal */}
      {isExitFormOpen && (
        <div ref={exitDialog} className="motion-dialog" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.45)', backdropFilter: 'blur(12px)', zIndex: 3100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div className="glass-card animate-tab-panel" style={{ width: '100%', maxWidth: '400px', padding: '20px', border: '1.5px solid var(--border-color-active)', boxShadow: 'var(--shadow-glow)' }}>
            <h4 style={{ fontSize: '0.98rem', fontWeight: 700, marginBottom: '14px', color: 'var(--text-main)', marginTop: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ArrowUpRight size={16} color="var(--primary)" />
              Record Asset Sale Exit
            </h4>
            <form onSubmit={handleExitSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.02)', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                Asset: <strong>{exitInv?.symbol}</strong> | Holding Qty: <strong>{exitInv?.qty}</strong>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.72rem' }}>Exit Qty (Max: {exitInv?.qty})</label>
                <input type="number" min="1" max={exitInv?.qty} value={exitQty} onChange={(e) => setExitQty(e.target.value)} className="form-input" style={{ height: '30px' }} required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.72rem' }}>Sale Exit Price (₹)</label>
                <input type="number" step="0.01" value={exitPrice} onChange={(e) => setExitPrice(e.target.value)} className="form-input" style={{ height: '30px' }} required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.72rem' }}>Exit Date</label>
                <input type="date" value={exitDate} onChange={(e) => setExitDate(e.target.value)} className="form-input" style={{ height: '30px' }} required />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ fontSize: '0.72rem' }}>Exit Notes</label>
                <input type="text" placeholder="Target reached, booked profit." value={exitNotes} onChange={(e) => setExitNotes(e.target.value)} className="form-input" style={{ height: '30px' }} />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginTop: '8px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={resetExitForm} style={{ height: '30px' }}>Cancel</button>
                <button type="submit" className="btn btn-danger" style={{ height: '30px' }}>Confirm Sale</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
