import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Download,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { useGlobalMarketsStore } from './useGlobalMarketsStore';
import {
  FOREX_TEMPLATES,
  PERP_QUICK_PICK_TEMPLATES,
  SHARK_EXCHANGE_FEE_SCHEDULE,
  VENUE_TEMPLATES,
} from './templates';
import {
  classifyGlobalSession,
  computeUnrealizedPnL,
  computeWalletBalance,
  convertCurrencyTotalsToInr,
  estimateIsolatedLiquidationPrice,
  formatApproxInr,
  getIstFinancialYear,
  previewRoundTrip,
  summarizePositionsByCurrency,
  toIstDateString,
  type GlobalSessionBucket,
} from './calculations';
import {
  exportCashEventsToCsv,
  exportPositionsToCsv,
  GENERIC_SAMPLE_CSV,
  previewCsvImport,
  type CsvColumnMap,
} from './csv';
import { validateLogoUpload } from './storage';
import type {
  CashEventType,
  ContractSpec,
  GlobalMarketType,
  LiquidityRole,
  MarginMode,
  MarketScope,
  PositionDirection,
} from './types';

type WorkspaceTab = 'overview' | 'quick' | 'calendar' | 'daybook' | 'positions' | 'mistakes' | 'strategies' | 'wallet' | 'accounts' | 'taxation' | 'data';

const APP_TAB_TO_GM_TAB: Record<string, WorkspaceTab> = {
  dashboard: 'overview',
  calendar: 'calendar',
  daybook: 'daybook',
  dailyNotes: 'daybook',
  logs: 'positions',
  mistakes: 'mistakes',
  strategies: 'strategies',
  ledger: 'wallet',
  account: 'accounts',
  taxation: 'taxation',
  contractNotes: 'data',
};

interface GlobalMarketsWorkspaceProps {
  scope: Exclude<MarketScope, 'indian'>;
  userId: string;
  activeAppTab?: string;
  openQuickLogNonce?: number;
  indianSummary?: {
    tradeCount: number;
    netPnLInr: number;
    grossPnLInr: number;
    totalChargesInr: number;
  };
  isPnlVisible?: boolean;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const DEFAULT_CSV_MAP: CsvColumnMap = {
  timestamp: 'timestamp_utc',
  symbol: 'symbol',
  side: 'side',
  qty: 'qty',
  price: 'price',
  liquidity: 'liquidity',
  fee: 'fee',
  tax: 'tax',
  executionId: 'execution_id',
  rowType: 'row_type',
};

export function GlobalMarketsWorkspace({
  scope,
  activeAppTab,
  openQuickLogNonce = 0,
  indianSummary,
  isPnlVisible = true,
}: GlobalMarketsWorkspaceProps) {
  const store = useGlobalMarketsStore();
  const [tab, setTab] = useState<WorkspaceTab>(
    openQuickLogNonce > 0 && scope !== 'all'
      ? 'quick'
      : (activeAppTab && APP_TAB_TO_GM_TAB[activeAppTab]) || 'overview'
  );
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (activeAppTab && APP_TAB_TO_GM_TAB[activeAppTab]) {
      setTab(APP_TAB_TO_GM_TAB[activeAppTab]);
    }
  }, [activeAppTab]);

  useEffect(() => {
    if (openQuickLogNonce > 0 && scope !== 'all') {
      setTab('quick');
    }
  }, [openQuickLogNonce, scope]);

  const isAll = scope === 'all';
  const marketFilter: GlobalMarketType | null = isAll ? null : scope;

  const scopedAccounts = useMemo(
    () => (marketFilter ? store.accounts.filter((a) => a.marketType === marketFilter) : store.accounts),
    [store.accounts, marketFilter]
  );
  const activeAccounts = useMemo(() => scopedAccounts.filter((a) => !a.archived), [scopedAccounts]);
  const scopedPositions = useMemo(
    () => (marketFilter ? store.positions.filter((p) => p.marketType === marketFilter) : store.positions),
    [store.positions, marketFilter]
  );
  const scopedCashEvents = useMemo(() => {
    if (!marketFilter) return store.cashEvents;
    const accIds = new Set(scopedAccounts.map((a) => a.id));
    return store.cashEvents.filter((c) => accIds.has(c.accountId));
  }, [store.cashEvents, marketFilter, scopedAccounts]);

  const currencySummaries = useMemo(() => summarizePositionsByCurrency(scopedPositions), [scopedPositions]);
  const inrConversion = useMemo(
    () =>
      convertCurrencyTotalsToInr(
        currencySummaries.map((c) => ({ currency: c.currency, netPnL: c.netPnL })),
        store.fxRates
      ),
    [currencySummaries, store.fxRates]
  );

  // Quick Log form state
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const effectiveAccountId =
    selectedAccountId && activeAccounts.some((a) => a.id === selectedAccountId)
      ? selectedAccountId
      : activeAccounts.find((a) => a.isDefault)?.id || activeAccounts[0]?.id || '';
  const effectiveAccount = activeAccounts.find((a) => a.id === effectiveAccountId);
  const effectiveFee =
    effectiveAccount?.feeHistory.find((f) => f.id === effectiveAccount.activeFeeScheduleId) ||
    effectiveAccount?.feeHistory[0] ||
    SHARK_EXCHANGE_FEE_SCHEDULE;

  const quickTemplates = scope === 'forex' ? FOREX_TEMPLATES : PERP_QUICK_PICK_TEMPLATES;
  const [selectedContract, setSelectedContract] = useState<ContractSpec>(quickTemplates[0]);
  const [direction, setDirection] = useState<PositionDirection>('long');
  const [rawQty, setRawQty] = useState(scope === 'forex' ? '0.10' : '0.01');
  const [entryPrice, setEntryPrice] = useState(scope === 'forex' ? '1.1000' : '60000');
  const [exitPrice, setExitPrice] = useState(scope === 'forex' ? '1.1010' : '61000');
  const [entryLiq, setEntryLiq] = useState<LiquidityRole>(scope === 'forex' ? 'unknown' : 'maker');
  const [exitLiq, setExitLiq] = useState<LiquidityRole>(scope === 'forex' ? 'unknown' : 'taker');
  const [leverage, setLeverage] = useState('1');
  const [marginMode, setMarginMode] = useState<MarginMode>('isolated');
  const [stopLoss, setStopLoss] = useState('');
  const [actualEntryFee, setActualEntryFee] = useState('');
  const [actualExitFee, setActualExitFee] = useState('');
  const [signedFunding, setSignedFunding] = useState('');
  const [signedSwap, setSignedSwap] = useState('');
  const [strategy, setStrategy] = useState('');
  const [notes, setNotes] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [tradeDate, setTradeDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [customUnitsPerContract, setCustomUnitsPerContract] = useState('');
  const [customSymbol, setCustomSymbol] = useState('');

  // Open-position multi-fill & mark price state
  const [activeFillPosId, setActiveFillPosId] = useState<string | null>(null);
  const [fillEffect, setFillEffect] = useState<'add' | 'reduce' | 'close' | 'liquidation'>('reduce');
  const [fillQty, setFillQty] = useState('');
  const [fillPrice, setFillPrice] = useState('');
  const [fillLiq, setFillLiq] = useState<LiquidityRole>('taker');
  const [markInputs, setMarkInputs] = useState<Record<string, string>>({});

  // Keep selected contract synced when switching between Crypto Perps and Forex
  useEffect(() => {
    const nextTpl = scope === 'forex' ? FOREX_TEMPLATES[0] : PERP_QUICK_PICK_TEMPLATES[0];
    setSelectedContract(nextTpl);
    setCustomSymbol('');
    setCustomUnitsPerContract('');
    setRawQty(scope === 'forex' ? '0.10' : '0.01');
    setEntryPrice(scope === 'forex' ? '1.1000' : '60000');
    setExitPrice(scope === 'forex' ? '1.1010' : '61000');
    setEntryLiq(scope === 'forex' ? 'unknown' : 'maker');
    setExitLiq(scope === 'forex' ? 'unknown' : 'taker');
  }, [scope]);

  // Account creation form state
  const [venueTemplateId, setVenueTemplateId] = useState(
    scope === 'forex' ? 'custom_forex' : 'shark_exchange'
  );
  const [venueName, setVenueName] = useState(scope === 'forex' ? '' : 'Shark Exchange');
  const [nickname, setNickname] = useState('');
  const [accCurrency, setAccCurrency] = useState(scope === 'forex' ? 'USD' : 'USDT');
  const [accTimezone, setAccTimezone] = useState(scope === 'forex' ? 'UTC' : 'Asia/Kolkata');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);

  // Wallet event form
  const [walletType, setWalletType] = useState<CashEventType>('deposit');
  const [walletAmount, setWalletAmount] = useState('');
  const [walletReason, setWalletReason] = useState('');

  // FX rate form
  const [fxFrom, setFxFrom] = useState('USDT');
  const [fxRate, setFxRate] = useState('');

  // Backup / CSV state
  const [backupText, setBackupText] = useState('');
  const [backupPreviewMsg, setBackupPreviewMsg] = useState<string | null>(null);
  const [csvText, setCsvText] = useState(GENERIC_SAMPLE_CSV);
  const [confirmDeletePosId, setConfirmDeletePosId] = useState<string | null>(null);

  const resolvedContract: ContractSpec = useMemo(
    () => ({
      ...selectedContract,
      venueSymbol: customSymbol.trim() || selectedContract.venueSymbol,
      unitsPerContract: customUnitsPerContract.trim() || selectedContract.unitsPerContract,
    }),
    [selectedContract, customSymbol, customUnitsPerContract]
  );

  const livePreview = useMemo(
    () =>
      previewRoundTrip({
        contract: resolvedContract,
        feeSchedule: effectiveFee,
        direction,
        rawQty,
        entryPrice,
        exitPrice,
        entryLiquidity: entryLiq,
        exitLiquidity: exitLiq,
        leverage,
        stopLoss,
        actualEntryFee,
        actualExitFee,
        signedFunding: scope === 'forex' ? undefined : signedFunding,
        signedSwap: scope === 'forex' ? signedSwap : undefined,
      }),
    [
      resolvedContract,
      effectiveFee,
      direction,
      rawQty,
      entryPrice,
      exitPrice,
      entryLiq,
      exitLiq,
      leverage,
      stopLoss,
      actualEntryFee,
      actualExitFee,
      signedFunding,
      signedSwap,
      scope,
    ]
  );

  const maskVal = (val: string) => (isPnlVisible ? val : '••••••');

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = VENUE_TEMPLATES.find((v) => v.id === venueTemplateId) || VENUE_TEMPLATES[0];
    const targetMarket: GlobalMarketType = isAll ? tpl.marketType : scope;
    const res = store.saveAccount({
      venueId: tpl.id,
      venueName: venueName.trim() || tpl.name,
      nickname: nickname.trim(),
      marketType: targetMarket,
      accountCurrency: accCurrency.trim().toUpperCase() || tpl.defaultCurrency,
      timezone: accTimezone.trim() || tpl.defaultTimezone,
      isDefault: scopedAccounts.length === 0,
      archived: false,
      logoDataUrl,
      activeFeeScheduleId: tpl.defaultFeeSchedule.id,
      feeHistory: [{ ...tpl.defaultFeeSchedule, currency: accCurrency.trim().toUpperCase() || tpl.defaultCurrency }],
      legalNote: tpl.legalNote,
    });
    if (res.ok) {
      setNickname('');
      setLogoDataUrl(undefined);
      setFeedback({ kind: 'ok', text: 'Account created in isolated Global Markets storage.' });
    } else {
      setFeedback({ kind: 'err', text: res.error || 'Could not create account.' });
    }
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateLogoUpload(file);
    if (!check.valid) {
      setFeedback({ kind: 'err', text: check.error || 'Invalid logo file.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveQuickTrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAccountId) {
      setFeedback({ kind: 'err', text: 'Create a broker/exchange account first in Brokers & Accounts.' });
      return;
    }
    const tradeIso = tradeDate ? `${tradeDate}T${new Date().toISOString().slice(11, 19)}Z` : new Date().toISOString();
    const res = store.logSimpleRoundTrip({
      accountId: effectiveAccountId,
      contract: resolvedContract,
      feeSchedule: effectiveFee,
      direction,
      rawQty,
      entryPrice,
      exitPrice,
      entryLiquidity: entryLiq,
      exitLiquidity: exitLiq,
      leverage,
      marginMode,
      stopLoss: stopLoss || undefined,
      actualEntryFee: actualEntryFee || undefined,
      actualExitFee: actualExitFee || undefined,
      signedFunding: scope === 'forex' ? undefined : signedFunding || undefined,
      signedSwap: scope === 'forex' ? signedSwap || undefined : undefined,
      strategy: strategy || undefined,
      notes: notes || undefined,
      screenshotRefs: screenshotUrl.trim() ? [screenshotUrl.trim()] : [],
      openedAtUtc: tradeIso,
      closedAtUtc: tradeIso,
      sourceTimezone: effectiveAccount?.timezone || 'Asia/Kolkata',
    });
    if (res.ok) {
      setNotes('');
      setScreenshotUrl('');
      setActualEntryFee('');
      setActualExitFee('');
      setSignedFunding('');
      setSignedSwap('');
      setFeedback({ kind: 'ok', text: 'Trade saved to isolated Global Markets journal (zero legacy writes).' });
    } else {
      setFeedback({ kind: 'err', text: res.error || 'Could not save trade.' });
    }
  };

  const handleAddWalletEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveAccount) {
      setFeedback({ kind: 'err', text: 'Select or create an account first.' });
      return;
    }
    const res = store.addCashEvent({
      accountId: effectiveAccount.id,
      type: walletType,
      amount: walletAmount,
      currency: effectiveAccount.accountCurrency,
      occurredAtUtc: new Date().toISOString(),
      sourceTimezone: effectiveAccount.timezone,
      reason: walletReason.trim() || undefined,
      isActual: true,
    });
    if (res.ok) {
      setWalletAmount('');
      setWalletReason('');
      setFeedback({ kind: 'ok', text: 'Wallet ledger event recorded.' });
    }
  };

  const csvPreview = useMemo(
    () => previewCsvImport(csvText, DEFAULT_CSV_MAP, store.fills, store.cashEvents, effectiveAccountId),
    [csvText, store.fills, store.cashEvents, effectiveAccountId]
  );

  const scopeTitle =
    scope === 'perpetual_futures'
      ? 'Perpetual Futures Journal'
      : 'All Markets Summary (Read-Only)';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 1280, width: '100%' }}>
      {/* Header banner with isolation & sync badge */}
      <div
        className="glass-card"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Layers size={18} style={{ color: 'var(--accent)' }} />
            <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>{scopeTitle}</h2>
          </div>
          <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
            Strictly isolated namespace (<code>tdp_gm_v1_*</code>). Never reads, writes, or modifies Indian Markets logs.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11,
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: 9999,
              background: 'var(--accent-subtle)',
              color: 'var(--accent)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <ShieldCheck size={13} />
            {store.sync.status === 'synced'
              ? 'Cloud Synced (gm_*)'
              : store.sync.status === 'pending'
              ? 'Syncing...'
              : store.sync.status === 'failed'
              ? `Sync Failed (${store.sync.pendingOpsCount} pending)`
              : `Local-Only (${store.sync.pendingOpsCount} pending)`}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: 11, padding: '4px 10px', borderRadius: 9999 }}
            disabled={store.sync.status === 'pending'}
            onClick={() => void store.syncNow()}
          >
            Sync Now
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 14px',
            borderRadius: 10,
            fontSize: 13,
            background: feedback.kind === 'err' ? 'var(--loss-bg)' : 'var(--profit-bg)',
            color: feedback.kind === 'err' ? 'var(--loss)' : 'var(--profit)',
            border: `1px solid ${feedback.kind === 'err' ? 'var(--loss-border)' : 'var(--profit-border)'}`,
          }}
        >
          <span>{feedback.text}</span>
          <button type="button" className="btn btn-secondary" onClick={() => setFeedback(null)} style={{ padding: '2px 8px', fontSize: 12 }}>
            Dismiss
          </button>
        </div>
      )}

      {/* Workspace sub-tabs (synced 1:1 with the left sidebar!) */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            { id: 'overview', label: 'Dashboard' },
            ...(!isAll ? [{ id: 'quick', label: '+ Quick Log' }] : []),
            { id: 'calendar', label: 'Calendar' },
            { id: 'daybook', label: 'Day Book' },
            { id: 'positions', label: `Trade Logs (${scopedPositions.length})` },
            { id: 'mistakes', label: 'Mistakes' },
            { id: 'strategies', label: 'Strategies' },
            { id: 'wallet', label: 'Ledger' },
            { id: 'accounts', label: `Accounts (${scopedAccounts.length})` },
            { id: 'taxation', label: 'Taxation' },
            { id: 'data', label: 'Contract Notes & Backup' },
          ] as Array<{ id: WorkspaceTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={tab === t.id ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ fontSize: 12, padding: '6px 12px', borderRadius: 9999 }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {isAll && indianSummary && (
            <div className="glass-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--dim)', textTransform: 'uppercase' }}>
                  Indian Markets (Read-Only)
                </div>
                <div style={{ fontSize: 20, fontWeight: 700, color: indianSummary.netPnLInr >= 0 ? 'var(--profit)' : 'var(--loss)', marginTop: 4 }}>
                  {maskVal(`₹${indianSummary.netPnLInr.toLocaleString('en-IN')}`)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {indianSummary.tradeCount} trades • Source: Legacy Indian diary
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--dim)', textTransform: 'uppercase' }}>
                  Global Markets INR Total
                </div>
                <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', marginTop: 4 }}>
                  {inrConversion.complete ? maskVal(`₹${Number(inrConversion.totalInr).toLocaleString('en-IN')}`) : 'Incomplete INR'}
                </div>
                <div style={{ fontSize: 12, color: inrConversion.complete ? 'var(--muted)' : 'var(--warning)' }}>
                  {inrConversion.complete
                    ? 'All native currencies converted using saved FX rates.'
                    : `Missing FX rate for: ${inrConversion.excludedCurrencies.join(', ')} (${inrConversion.excludedCount} excluded).`}
                </div>
              </div>
            </div>
          )}

          {currencySummaries.length === 0 ? (
            <div className="glass-card" style={{ padding: 28, textAlign: 'center' }}>
              <p style={{ color: 'var(--muted)', fontSize: 14 }}>
                No {isAll ? 'Global Markets' : scope.replace('_', ' ')} trades recorded yet.
              </p>
              {!isAll && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" onClick={() => setTab('accounts')}>
                    <Plus size={14} /> Add Broker / Exchange Account
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setTab('quick')}>
                    Open Quick Log
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
              {currencySummaries.map((cs) => (
                <div key={cs.currency} className="glass-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{cs.currency} Native Subtotal</span>
                    <span style={{ fontSize: 11, color: 'var(--dim)' }}>
                      {cs.closedCount} closed • {cs.openCount} open
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      marginTop: 6,
                      color: Number(cs.netPnL) >= 0 ? 'var(--profit)' : 'var(--loss)',
                    }}
                  >
                    {maskVal(`${cs.netPnL} ${cs.currency}`)}
                  </div>
                  {(() => {
                    const approx = formatApproxInr(cs.netPnL, cs.currency, store.fxRates);
                    return approx ? (
                      <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 2 }}>{maskVal(approx)}</div>
                    ) : cs.currency !== 'INR' ? (
                      <div style={{ fontSize: 11, color: 'var(--warning)', marginTop: 2 }}>Add {cs.currency}→INR rate below for ₹ view</div>
                    ) : null;
                  })()}
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 8, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    <span>Gross: {maskVal(cs.grossPnL)}</span>
                    <span>Win Rate: {cs.winRatePct}%</span>
                    <span>Fees: {cs.fees}</span>
                    <span>Tax: {cs.taxes}</span>
                    <span>Funding: {cs.funding}</span>
                    <span>PF: {cs.profitFactor ?? '∞ (0 losses)'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 24x7 Session Analytics & Symbol Comparison */}
          {scopedPositions.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
              <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13 }}>24×7 Session Analytics</strong>
                {(() => {
                  const sessions = new Map<GlobalSessionBucket, { count: number; wins: number; net: number; cur: string }>();
                  for (const p of scopedPositions) {
                    const bucket = classifyGlobalSession(p.openedAtUtc);
                    const row = sessions.get(bucket) || { count: 0, wins: 0, net: 0, cur: p.currency };
                    row.count += 1;
                    if (Number(p.realizedNet) > 0) row.wins += 1;
                    row.net += Number(p.realizedNet);
                    sessions.set(bucket, row);
                  }
                  return [...sessions.entries()].map(([bucket, s]) => (
                    <div key={bucket} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '6px 8px', borderRadius: 8, background: 'var(--surface-elevated)' }}>
                      <span>{bucket} <span style={{ color: 'var(--dim)' }}>({s.count}, {((s.wins / s.count) * 100).toFixed(0)}% W)</span></span>
                      <strong style={{ color: s.net >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                        {maskVal(`${s.net.toFixed(4).replace(/\.?0+$/, '')} ${s.cur}`)}
                      </strong>
                    </div>
                  ));
                })()}
              </div>
              <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13 }}>Symbol Comparison</strong>
                {(() => {
                  const syms = new Map<string, { sym: string; cur: string; count: number; wins: number; net: number }>();
                  for (const p of scopedPositions) {
                    const key = `${p.contractSnapshot.venueSymbol}|${p.currency}`;
                    const row = syms.get(key) || { sym: p.contractSnapshot.venueSymbol, cur: p.currency, count: 0, wins: 0, net: 0 };
                    row.count += 1;
                    if (Number(p.realizedNet) > 0) row.wins += 1;
                    row.net += Number(p.realizedNet);
                    syms.set(key, row);
                  }
                  return [...syms.values()].sort((a, b) => b.net - a.net).map((s) => (
                    <div key={`${s.sym}|${s.cur}`} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '6px 8px', borderRadius: 8, background: 'var(--surface-elevated)' }}>
                      <span><strong>{s.sym}</strong> <span style={{ color: 'var(--dim)' }}>({s.count}, {((s.wins / s.count) * 100).toFixed(0)}% W)</span></span>
                      <strong style={{ color: s.net >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                        {maskVal(`${s.net.toFixed(4).replace(/\.?0+$/, '')} ${s.cur}`)}
                      </strong>
                    </div>
                  ));
                })()}
              </div>
            </div>
          )}

          {/* FX rate quick adder */}
          <div className="glass-card" style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
            <div>
              <label className="tdp-label">Currency to INR</label>
              <input className="tdp-input" value={fxFrom} onChange={(e) => setFxFrom(e.target.value)} style={{ width: 100 }} />
            </div>
            <div>
              <label className="tdp-label">Rate (INR per 1 unit)</label>
              <input className="tdp-input" placeholder="e.g. 88.00" value={fxRate} onChange={(e) => setFxRate(e.target.value)} style={{ width: 140 }} />
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (!fxRate.trim()) return;
                store.addFxRate({
                  fromCurrency: fxFrom.trim().toUpperCase(),
                  toCurrency: 'INR',
                  rate: fxRate.trim(),
                  asOfUtc: new Date().toISOString(),
                  source: 'Manual reporting rate',
                  kind: 'reporting',
                });
                setFxRate('');
                setFeedback({ kind: 'ok', text: `Saved manual ${fxFrom.toUpperCase()}→INR reporting rate.` });
              }}
            >
              Save Reporting FX Rate
            </button>
          </div>
        </div>
      )}

      {/* QUICK LOG */}
      {tab === 'quick' && !isAll && (
        <form onSubmit={handleSaveQuickTrade} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {scope === 'perpetual_futures' && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>
                Perpetual Contracts:
              </span>
              {PERP_QUICK_PICK_TEMPLATES.map((tpl) => {
                const label =
                  tpl.underlying === 'XAU'
                    ? 'XAUUSDT (Gold)'
                    : tpl.underlying === 'XAG'
                    ? 'XAGUSDT (Silver)'
                    : `${tpl.underlying}USDT`;
                const active = selectedContract.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    className={active ? 'btn btn-primary' : 'btn btn-secondary'}
                    style={{ borderRadius: 9999, padding: '5px 12px', fontSize: 12 }}
                    onClick={() => {
                      setSelectedContract(tpl);
                      setCustomSymbol(tpl.venueSymbol === 'CONFIRM_SYMBOL' ? `${tpl.underlying}USDT` : tpl.venueSymbol);
                      setCustomUnitsPerContract(tpl.unitsPerContract);
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {!effectiveAccountId && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--accent-subtle)',
                border: '1px solid var(--border-strong)',
                fontSize: 12,
              }}
            >
              <span>No Perpetual Futures exchange account yet. Create one to save trades.</span>
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  const tpl = VENUE_TEMPLATES[0];
                  const res = store.saveAccount({
                    venueId: tpl.id,
                    venueName: tpl.name,
                    nickname: 'Primary Perps',
                    marketType: 'perpetual_futures',
                    accountCurrency: tpl.defaultCurrency,
                    timezone: tpl.defaultTimezone,
                    isDefault: true,
                    archived: false,
                    activeFeeScheduleId: tpl.defaultFeeSchedule.id,
                    feeHistory: [tpl.defaultFeeSchedule],
                    legalNote: tpl.legalNote,
                  });
                  if (res.ok) {
                    setSelectedAccountId(res.id!);
                    setFeedback({ kind: 'ok', text: `Created ${tpl.name} account in isolated Perpetual Futures storage.` });
                  }
                }}
              >
                <Plus size={13} /> Quick Add Shark Exchange
              </button>
            </div>
          )}

          {selectedContract.missingFields.length > 0 && (
            <div
              style={{
                display: 'flex',
                gap: 8,
                alignItems: 'center',
                fontSize: 12,
                padding: '8px 12px',
                borderRadius: 8,
                background: 'var(--warning-bg)',
                color: 'var(--warning)',
                border: '1px solid var(--warning-border)',
              }}
            >
              <AlertTriangle size={14} />
              <span>
                Contract draft: confirm exact symbol & multiplier ({selectedContract.missingFields.join(', ')}) before auto-calc.
              </span>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <div>
              <label className="tdp-label">Trade Date</label>
              <input className="tdp-input" type="date" value={tradeDate} onChange={(e) => setTradeDate(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Account</label>
              <select className="tdp-select" value={effectiveAccountId} onChange={(e) => setSelectedAccountId(e.target.value)}>
                {activeAccounts.length === 0 && <option value="">No account — create one first</option>}
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.venueName} — {a.nickname} ({a.accountCurrency})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="tdp-label">Venue Symbol</label>
              <input className="tdp-input" value={customSymbol || selectedContract.venueSymbol} onChange={(e) => setCustomSymbol(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Direction</label>
              <select className="tdp-select" value={direction} onChange={(e) => setDirection(e.target.value as PositionDirection)}>
                <option value="long">Long</option>
                <option value="short">Short</option>
              </select>
            </div>
            <div>
              <label className="tdp-label">Quantity ({selectedContract.quantityMode})</label>
              <input className="tdp-input tdp-input--mono" value={rawQty} onChange={(e) => setRawQty(e.target.value)} />
            </div>
            {selectedContract.quantityMode !== 'base_units' && (
              <div>
                <label className="tdp-label">Units per {selectedContract.quantityMode === 'lots' ? 'Lot' : 'Contract'}</label>
                <input
                  className="tdp-input tdp-input--mono"
                  placeholder="Required"
                  value={customUnitsPerContract || selectedContract.unitsPerContract}
                  onChange={(e) => setCustomUnitsPerContract(e.target.value)}
                />
              </div>
            )}
            <div>
              <label className="tdp-label">Entry Price</label>
              <input className="tdp-input tdp-input--mono" value={entryPrice} onChange={(e) => setEntryPrice(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Exit Price</label>
              <input className="tdp-input tdp-input--mono" value={exitPrice} onChange={(e) => setExitPrice(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Entry Liquidity</label>
              <select className="tdp-select" value={entryLiq} onChange={(e) => setEntryLiq(e.target.value as LiquidityRole)}>
                <option value="maker">Maker</option>
                <option value="taker">Taker</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
            <div>
              <label className="tdp-label">Exit Liquidity</label>
              <select className="tdp-select" value={exitLiq} onChange={(e) => setExitLiq(e.target.value as LiquidityRole)}>
                <option value="maker">Maker</option>
                <option value="taker">Taker</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
            <div>
              <label className="tdp-label">Leverage (Margin Only)</label>
              <input className="tdp-input tdp-input--mono" value={leverage} onChange={(e) => setLeverage(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Margin Mode</label>
              <select className="tdp-select" value={marginMode} onChange={(e) => setMarginMode(e.target.value as MarginMode)}>
                <option value="isolated">Isolated</option>
                <option value="cross">Cross</option>
              </select>
            </div>
            <div>
              <label className="tdp-label">Optional Stop Loss</label>
              <input className="tdp-input tdp-input--mono" value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Actual Entry Fee (Override)</label>
              <input className="tdp-input tdp-input--mono" placeholder="Auto" value={actualEntryFee} onChange={(e) => setActualEntryFee(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Actual Exit Fee (Override)</label>
              <input className="tdp-input tdp-input--mono" placeholder="Auto" value={actualExitFee} onChange={(e) => setActualExitFee(e.target.value)} />
            </div>
            {scope === 'forex' ? (
              <div>
                <label className="tdp-label">Signed Swap (- paid / + recv)</label>
                <input className="tdp-input tdp-input--mono" placeholder="e.g. -1" value={signedSwap} onChange={(e) => setSignedSwap(e.target.value)} />
              </div>
            ) : (
              <div>
                <label className="tdp-label">Signed Funding (- paid / + recv)</label>
                <input className="tdp-input tdp-input--mono" placeholder="e.g. -0.50" value={signedFunding} onChange={(e) => setSignedFunding(e.target.value)} />
              </div>
            )}
            <div>
              <label className="tdp-label">Strategy</label>
              <input className="tdp-input" value={strategy} onChange={(e) => setStrategy(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Notes</label>
              <input className="tdp-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div>
              <label className="tdp-label">Chart Screenshot URL (Optional)</label>
              <input className="tdp-input" type="url" placeholder="https://..." value={screenshotUrl} onChange={(e) => setScreenshotUrl(e.target.value)} />
            </div>
          </div>

          {/* Live decimal preview */}
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: 'var(--surface-elevated)',
              border: '1px solid var(--border)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 8,
              fontSize: 12,
            }}
          >
            {livePreview.valid ? (
              <>
                <div><span style={{ color: 'var(--dim)' }}>Base Units:</span> <strong>{livePreview.baseUnits}</strong></div>
                <div><span style={{ color: 'var(--dim)' }}>Gross P&L:</span> <strong>{livePreview.grossPnL}</strong></div>
                <div><span style={{ color: 'var(--dim)' }}>Fees:</span> <strong>{livePreview.totalFees}</strong></div>
                <div><span style={{ color: 'var(--dim)' }}>Fee Tax:</span> <strong>{livePreview.feeTax}</strong></div>
                <div><span style={{ color: 'var(--dim)' }}>Est. Margin:</span> <strong>{livePreview.estimatedMargin ?? '—'}</strong></div>
                {(() => {
                  const liq = estimateIsolatedLiquidationPrice(direction, entryPrice, leverage, marginMode);
                  return liq ? (
                    <div><span style={{ color: 'var(--dim)' }}>Est. Liq Price:</span> <strong style={{ color: 'var(--warning)' }}>{liq.price} ({liq.distancePct}%)</strong></div>
                  ) : null;
                })()}
                {livePreview.plannedRisk && (
                  <div><span style={{ color: 'var(--dim)' }}>Max Loss @ SL:</span> <strong style={{ color: 'var(--loss)' }}>-{livePreview.plannedRisk}</strong></div>
                )}
                {livePreview.estimatedMargin && Number(livePreview.estimatedMargin) > 0 && (
                  <div>
                    <span style={{ color: 'var(--dim)' }}>ROI on Margin:</span>{' '}
                    <strong style={{ color: Number(livePreview.netPnL) >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                      {((Number(livePreview.netPnL) / Number(livePreview.estimatedMargin)) * 100).toFixed(2)}%
                    </strong>
                  </div>
                )}
                <div>
                  <span style={{ color: 'var(--dim)' }}>Net P&L:</span>{' '}
                  <strong style={{ color: Number(livePreview.netPnL) >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                    {livePreview.netPnL} {resolvedContract.settlementCurrency}
                  </strong>
                </div>
                {livePreview.realizedR && <div><span style={{ color: 'var(--dim)' }}>Realized R:</span> <strong>{livePreview.realizedR}R</strong></div>}
              </>
            ) : (
              <div style={{ color: 'var(--warning)', gridColumn: '1 / -1' }}>{livePreview.errors.join(' ')}</div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!effectiveAccountId || !rawQty || !entryPrice}
              onClick={() => {
                if (!effectiveAccountId) return;
                const tradeIso = tradeDate ? `${tradeDate}T${new Date().toISOString().slice(11, 19)}Z` : new Date().toISOString();
                const res = store.openPositionWithFill({
                  accountId: effectiveAccountId,
                  contract: resolvedContract,
                  direction,
                  rawQty,
                  price: entryPrice,
                  executedAtUtc: tradeIso,
                  sourceTimezone: effectiveAccount?.timezone || 'Asia/Kolkata',
                  liquidity: entryLiq,
                  leverage,
                  marginMode,
                  actualFee: actualEntryFee || undefined,
                  stopLoss: stopLoss || undefined,
                  strategy: strategy || undefined,
                  notes: notes || undefined,
                });
                if (res.ok) {
                  setFeedback({ kind: 'ok', text: 'Open position logged! You can scale-in, partially close, or set Mark Price in Trade Logs.' });
                  setTab('positions');
                } else {
                  setFeedback({ kind: 'err', text: res.error || 'Could not open position.' });
                }
              }}
            >
              Open Position Only (1 Fill)
            </button>
            <button type="submit" className="btn btn-primary" disabled={!livePreview.valid || !effectiveAccountId}>
              Save Round-Trip Trade
            </button>
          </div>
        </form>
      )}

      {/* POSITIONS & HISTORY */}
      {tab === 'positions' && (
        <div className="glass-card" style={{ overflowX: 'auto' }}>
          {scopedPositions.length === 0 ? (
            <p style={{ color: 'var(--muted)', fontSize: 13 }}>No positions recorded in this scope yet.</p>
          ) : (
            <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr>
                  <th>IST Date (FY)</th>
                  <th>Symbol</th>
                  <th>Dir</th>
                  <th>Units</th>
                  <th>Avg Entry</th>
                  <th>Gross</th>
                  <th>Fees+Tax</th>
                  <th>Fund/Swap</th>
                  <th>Net</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {scopedPositions.map((p) => {
                  const ist = toIstDateString(p.closedAtUtc || p.openedAtUtc);
                  const fy = getIstFinancialYear(ist);
                  return (
                    <tr key={p.id}>
                      <td>{ist} <span style={{ color: 'var(--dim)' }}>({fy})</span></td>
                      <td><strong>{p.contractSnapshot.venueSymbol}</strong></td>
                      <td style={{ textTransform: 'uppercase' }}>{p.direction}</td>
                      <td>{p.totalOpenedUnits}</td>
                      <td>{p.avgEntryPrice}</td>
                      <td>{maskVal(p.realizedGross)}</td>
                      <td>{p.realizedFees} / {p.realizedTaxes}</td>
                      <td>{p.realizedFunding} / {p.realizedSwaps}</td>
                      <td style={{ color: Number(p.realizedNet) >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                        {maskVal(`${p.realizedNet} ${p.currency}`)}
                        {(() => {
                          const approx = formatApproxInr(p.realizedNet, p.currency, store.fxRates);
                          return approx ? <div style={{ fontSize: 10, color: 'var(--dim)', fontWeight: 400 }}>{maskVal(approx)}</div> : null;
                        })()}
                      </td>
                      <td>
                        <div>{p.status}</div>
                        {p.status === 'open' && (() => {
                          const unreal = computeUnrealizedPnL(p);
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
                              {unreal && (
                                <span style={{ fontSize: 10, color: Number(unreal) >= 0 ? 'var(--profit)' : 'var(--loss)' }}>
                                  Unreal: {maskVal(unreal)}
                                </span>
                              )}
                              <div style={{ display: 'flex', gap: 3 }}>
                                <input
                                  className="tdp-input tdp-input--mono"
                                  placeholder="Mark"
                                  style={{ width: 68, height: 22, fontSize: 10, padding: '0 4px' }}
                                  value={markInputs[p.id] ?? p.markPrice ?? ''}
                                  onChange={(e) => setMarkInputs((prev) => ({ ...prev, [p.id]: e.target.value }))}
                                />
                                <button
                                  type="button"
                                  className="btn btn-secondary"
                                  style={{ fontSize: 10, padding: '1px 5px' }}
                                  onClick={() => store.updatePositionMarkPrice(p.id, markInputs[p.id] ?? '')}
                                >
                                  Set
                                </button>
                              </div>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ fontSize: 10, padding: '2px 6px' }}
                                onClick={() => {
                                  setActiveFillPosId(activeFillPosId === p.id ? null : p.id);
                                  setFillQty(p.remainingUnits);
                                  setFillPrice(p.markPrice || p.avgEntryPrice);
                                }}
                              >
                                {activeFillPosId === p.id ? 'Close Fill Form' : '+ Fill / Close'}
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                      <td>
                        {confirmDeletePosId === p.id ? (
                          <span style={{ display: 'inline-flex', gap: 4 }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ fontSize: 11, color: 'var(--loss)' }}
                              onClick={() => {
                                store.deletePosition(p.id);
                                setConfirmDeletePosId(null);
                              }}
                            >
                              Confirm
                            </button>
                            <button type="button" className="btn btn-secondary" style={{ fontSize: 11 }} onClick={() => setConfirmDeletePosId(null)}>
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button type="button" className="btn btn-secondary" style={{ padding: 4 }} onClick={() => setConfirmDeletePosId(p.id)} aria-label="Delete position">
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activeFillPosId && (() => {
            const target = scopedPositions.find((p) => p.id === activeFillPosId);
            if (!target) return null;
            return (
              <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'var(--surface-elevated)', border: '1px solid var(--border-strong)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' }}>
                <div style={{ width: '100%', fontSize: 12 }}>
                  <strong>Add Fill / Partial Exit:</strong> {target.contractSnapshot.venueSymbol} (Remaining: <strong>{target.remainingUnits}</strong> @ Avg <strong>{target.avgEntryPrice}</strong>)
                </div>
                <div>
                  <label className="tdp-label">Action</label>
                  <select className="tdp-select" value={fillEffect} onChange={(e) => setFillEffect(e.target.value as 'add' | 'reduce' | 'close' | 'liquidation')}>
                    <option value="add">Scale-In (Add)</option>
                    <option value="reduce">Partial Close</option>
                    <option value="close">Close Full</option>
                    <option value="liquidation">Liquidation</option>
                  </select>
                </div>
                <div>
                  <label className="tdp-label">Quantity</label>
                  <input className="tdp-input tdp-input--mono" value={fillQty} onChange={(e) => setFillQty(e.target.value)} style={{ width: 110 }} />
                </div>
                <div>
                  <label className="tdp-label">Fill Price</label>
                  <input className="tdp-input tdp-input--mono" value={fillPrice} onChange={(e) => setFillPrice(e.target.value)} style={{ width: 120 }} />
                </div>
                <div>
                  <label className="tdp-label">Liquidity</label>
                  <select className="tdp-select" value={fillLiq} onChange={(e) => setFillLiq(e.target.value as LiquidityRole)}>
                    <option value="maker">Maker</option>
                    <option value="taker">Taker</option>
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const res = store.addFillToPosition({
                      positionId: target.id,
                      effect: fillEffect,
                      rawQty: fillQty,
                      price: fillPrice,
                      executedAtUtc: new Date().toISOString(),
                      sourceTimezone: 'Asia/Kolkata',
                      liquidity: fillLiq,
                    });
                    if (res.ok) {
                      setActiveFillPosId(null);
                      setFeedback({ kind: 'ok', text: `Applied ${fillEffect} fill to ${target.contractSnapshot.venueSymbol}.` });
                    } else {
                      setFeedback({ kind: 'err', text: res.error || 'Could not apply fill.' });
                    }
                  }}
                >
                  Apply Fill
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {/* CALENDAR (IST Daily P&L Drill-Down) */}
      {tab === 'calendar' && (() => {
        const byDay = new Map<string, { date: string; count: number; netByCur: Record<string, number> }>();
        for (const p of scopedPositions) {
          const d = toIstDateString(p.closedAtUtc || p.openedAtUtc);
          const row = byDay.get(d) || { date: d, count: 0, netByCur: {} };
          row.count += 1;
          row.netByCur[p.currency] = (row.netByCur[p.currency] || 0) + Number(p.realizedNet);
          byDay.set(d, row);
        }
        const days = [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date));
        return (
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>IST Daily P&L Calendar ({days.length} active days)</strong>
              <span style={{ fontSize: 11, color: 'var(--dim)' }}>Grouped by IST closing date</span>
            </div>
            {days.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>No trading days recorded yet in this market.</p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 8 }}>
                {days.map((d) => {
                  const entries = Object.entries(d.netByCur);
                  const firstVal = entries[0]?.[1] ?? 0;
                  return (
                    <div
                      key={d.date}
                      style={{
                        padding: 10,
                        borderRadius: 10,
                        background: firstVal >= 0 ? 'var(--profit-bg)' : 'var(--loss-bg)',
                        border: `1px solid ${firstVal >= 0 ? 'var(--profit-border)' : 'var(--loss-border)'}`,
                      }}
                    >
                      <div style={{ fontSize: 11, color: 'var(--dim)' }}>{d.date} ({getIstFinancialYear(d.date)})</div>
                      {entries.map(([cur, val]) => (
                        <div key={cur} style={{ fontSize: 15, fontWeight: 700, color: val >= 0 ? 'var(--profit)' : 'var(--loss)', marginTop: 2 }}>
                          {maskVal(`${val >= 0 ? '+' : ''}${val.toFixed(4).replace(/\.?0+$/, '')} ${cur}`)}
                        </div>
                      ))}
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>{d.count} position{d.count === 1 ? '' : 's'}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* DAY BOOK */}
      {tab === 'daybook' && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong>Day Book & Session Notes</strong>
          {scopedPositions.filter((p) => p.notes || p.psychology).length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>
              Add notes or psychology remarks when logging a Perpetual Futures trade — they automatically appear here grouped by IST date.
            </p>
          ) : (
            scopedPositions
              .filter((p) => p.notes || p.psychology)
              .map((p) => (
                <div key={p.id} style={{ padding: 10, borderRadius: 10, background: 'var(--surface-elevated)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <strong>{toIstDateString(p.closedAtUtc || p.openedAtUtc)} — {p.contractSnapshot.venueSymbol} ({p.direction.toUpperCase()})</strong>
                    <span style={{ color: Number(p.realizedNet) >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                      {maskVal(`${p.realizedNet} ${p.currency}`)}
                    </span>
                  </div>
                  {p.notes && <p style={{ fontSize: 12, color: 'var(--text)', marginTop: 4 }}>{p.notes}</p>}
                  {p.psychology && <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>Psychology: {p.psychology}</p>}
                </div>
              ))
          )}
        </div>
      )}

      {/* MISTAKES JOURNAL */}
      {tab === 'mistakes' && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong>Mistakes & Discipline Review</strong>
          {scopedPositions.filter((p) => p.tags.length > 0 || Number(p.realizedNet) < 0).length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>No tagged mistakes or losing Perpetual Futures trades yet.</p>
          ) : (
            scopedPositions
              .filter((p) => p.tags.length > 0 || Number(p.realizedNet) < 0)
              .map((p) => (
                <div key={p.id} style={{ padding: 10, borderRadius: 10, background: 'var(--surface-elevated)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: 13 }}>{p.contractSnapshot.venueSymbol}</strong>{' '}
                    <span style={{ fontSize: 11, color: 'var(--dim)' }}>{toIstDateString(p.closedAtUtc || p.openedAtUtc)}</span>
                    {p.notes && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{p.notes}</div>}
                  </div>
                  <div style={{ color: Number(p.realizedNet) >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600, fontSize: 13 }}>
                    {maskVal(`${p.realizedNet} ${p.currency}`)}
                  </div>
                </div>
              ))
          )}
        </div>
      )}

      {/* STRATEGIES */}
      {tab === 'strategies' && (() => {
        const byStrat = new Map<string, { name: string; count: number; wins: number; cur: string; net: number }>();
        for (const p of scopedPositions) {
          const name = p.strategy?.trim() || 'Untagged';
          const key = `${name}|${p.currency}`;
          const row = byStrat.get(key) || { name, count: 0, wins: 0, cur: p.currency, net: 0 };
          row.count += 1;
          if (Number(p.realizedNet) > 0) row.wins += 1;
          row.net += Number(p.realizedNet);
          byStrat.set(key, row);
        }
        const rows = [...byStrat.values()].sort((a, b) => b.net - a.net);
        return (
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong>Performance by Strategy</strong>
            {rows.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>Log trades with a Strategy name to compare win rate and net P&L.</p>
            ) : (
              <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr><th>Strategy</th><th>Currency</th><th>Trades</th><th>Win Rate</th><th>Net P&L</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.name}|${r.cur}`}>
                      <td><strong>{r.name}</strong></td>
                      <td>{r.cur}</td>
                      <td>{r.count}</td>
                      <td>{((r.wins / r.count) * 100).toFixed(1)}%</td>
                      <td style={{ color: r.net >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                        {maskVal(`${r.net.toFixed(4).replace(/\.?0+$/, '')} ${r.cur}`)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })()}

      {/* TAXATION (Accountant-Ready FY Summary) */}
      {tab === 'taxation' && (() => {
        const fyMap = new Map<string, { fy: string; cur: string; gross: number; fees: number; tax: number; funding: number; net: number; count: number }>();
        for (const p of scopedPositions) {
          const fy = getIstFinancialYear(toIstDateString(p.closedAtUtc || p.openedAtUtc));
          const key = `${fy}|${p.currency}`;
          const row = fyMap.get(key) || { fy, cur: p.currency, gross: 0, fees: 0, tax: 0, funding: 0, net: 0, count: 0 };
          row.gross += Number(p.realizedGross);
          row.fees += Number(p.realizedFees);
          row.tax += Number(p.realizedTaxes);
          row.funding += Number(p.realizedFunding);
          row.net += Number(p.realizedNet);
          row.count += 1;
          fyMap.set(key, row);
        }
        const rows = [...fyMap.values()].sort((a, b) => b.fy.localeCompare(a.fy));
        return (
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong>Accountant-Ready FY Summary (Informational Export Only)</strong>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: 12 }}
                onClick={() => downloadTextFile('perpetual-futures-tax-export.csv', exportPositionsToCsv(scopedPositions), 'text/csv;charset=utf-8')}
              >
                <Download size={13} /> Export FY CSV
              </button>
            </div>
            <p style={{ fontSize: 11, color: 'var(--warning)' }}>
              Informational statement for your CA/accountant review — does NOT claim tax classification, Indian legality, or fixed tax liability. TDS/withholding is tracked separately in Ledger.
            </p>
            {rows.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>No Perpetual Futures positions recorded yet.</p>
            ) : (
              <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr><th>Financial Year (IST)</th><th>Currency</th><th>Positions</th><th>Gross</th><th>Fees</th><th>Fee GST</th><th>Funding</th><th>Net</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.fy}|${r.cur}`}>
                      <td><strong>{r.fy}</strong></td>
                      <td>{r.cur}</td>
                      <td>{r.count}</td>
                      <td>{maskVal(r.gross.toFixed(4).replace(/\.?0+$/, ''))}</td>
                      <td>{r.fees.toFixed(4).replace(/\.?0+$/, '')}</td>
                      <td>{r.tax.toFixed(4).replace(/\.?0+$/, '')}</td>
                      <td>{r.funding.toFixed(4).replace(/\.?0+$/, '')}</td>
                      <td style={{ color: r.net >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                        {maskVal(`${r.net.toFixed(4).replace(/\.?0+$/, '')} ${r.cur}`)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })()}

      {/* WALLET LEDGER */}
      {tab === 'wallet' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {effectiveAccount && (
            <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Wallet size={16} style={{ color: 'var(--accent)' }} />
                <strong>{effectiveAccount.venueName} — {effectiveAccount.nickname}</strong>
              </div>
              {(() => {
                const wb = computeWalletBalance(
                  scopedCashEvents.filter((c) => c.accountId === effectiveAccount.id),
                  effectiveAccount.accountCurrency
                );
                return (
                  <div style={{ fontSize: 13, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                    <span>Balance: <strong>{maskVal(`${wb.balance} ${effectiveAccount.accountCurrency}`)}</strong></span>
                    <span>Funding: {wb.fundingNet}</span>
                    <span>Swap: {wb.swapNet}</span>
                    <span>TDS (Separate): {wb.tdsWithheld}</span>
                  </div>
                );
              })()}
            </div>
          )}

          {!isAll && (
            <form onSubmit={handleAddWalletEvent} className="glass-card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
              <div>
                <label className="tdp-label">Event Type</label>
                <select className="tdp-select" value={walletType} onChange={(e) => setWalletType(e.target.value as CashEventType)}>
                  <option value="opening_balance">Opening Balance</option>
                  <option value="deposit">Deposit</option>
                  <option value="withdrawal">Withdrawal</option>
                  <option value="funding_received">Funding Received</option>
                  <option value="funding_paid">Funding Paid</option>
                  <option value="swap_received">Swap Received</option>
                  <option value="swap_paid">Swap Paid</option>
                  <option value="tds_withholding">TDS / Withholding</option>
                  <option value="manual_adjustment">Subscription / Tool Expense / Adjustment</option>
                </select>
              </div>
              <div>
                <label className="tdp-label">Signed Amount</label>
                <input className="tdp-input tdp-input--mono" placeholder="e.g. 1000 or -50" value={walletAmount} onChange={(e) => setWalletAmount(e.target.value)} />
              </div>
              <div>
                <label className="tdp-label">Reason / Note</label>
                <input className="tdp-input" value={walletReason} onChange={(e) => setWalletReason(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={!effectiveAccount}>
                Add Event
              </button>
            </form>
          )}
        </div>
      )}

      {/* BROKERS & ACCOUNTS */}
      {tab === 'accounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <form onSubmit={handleCreateAccount} className="glass-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <div>
              <label className="tdp-label">Venue Template</label>
              <select
                className="tdp-select"
                value={venueTemplateId}
                onChange={(e) => {
                  const id = e.target.value;
                  setVenueTemplateId(id);
                  const tpl = VENUE_TEMPLATES.find((v) => v.id === id);
                  if (tpl) {
                    setVenueName(tpl.name);
                    setAccCurrency(tpl.defaultCurrency);
                    setAccTimezone(tpl.defaultTimezone);
                  }
                }}
              >
                {VENUE_TEMPLATES.filter((v) => v.marketType === 'perpetual_futures').map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} (Perpetual Futures)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="tdp-label">Display Name</label>
              <input className="tdp-input" value={venueName} onChange={(e) => setVenueName(e.target.value)} required />
            </div>
            <div>
              <label className="tdp-label">Account Nickname</label>
              <input className="tdp-input" placeholder="e.g. Main Futures" value={nickname} onChange={(e) => setNickname(e.target.value)} required />
            </div>
            <div>
              <label className="tdp-label">Currency</label>
              <input className="tdp-input" value={accCurrency} onChange={(e) => setAccCurrency(e.target.value)} required />
            </div>
            <div>
              <label className="tdp-label">Timezone</label>
              <input className="tdp-input" value={accTimezone} onChange={(e) => setAccTimezone(e.target.value)} required />
            </div>
            <div>
              <label className="tdp-label">Logo (PNG/WebP/JPEG, &lt;128KB)</label>
              <input className="tdp-input" type="file" accept="image/png,image/webp,image/jpeg" onChange={handleLogoFile} style={{ paddingTop: 6 }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'end' }}>
              <button type="submit" className="btn btn-primary">
                <Plus size={14} /> Add Account
              </button>
            </div>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
            {scopedAccounts.map((acc) => (
              <div key={acc.id} className="glass-card" style={{ opacity: acc.archived ? 0.65 : 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {acc.logoDataUrl ? (
                      <img src={acc.logoDataUrl} alt="" style={{ width: 28, height: 28, borderRadius: 6, objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: 28, height: 28, borderRadius: 6, background: 'var(--accent-subtle)', color: 'var(--accent)', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700 }}>
                        {acc.venueName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{acc.venueName} — {acc.nickname}</div>
                      <div style={{ fontSize: 11, color: 'var(--dim)' }}>{acc.marketType} • {acc.accountCurrency} • {acc.timezone}</div>
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => store.archiveAccount(acc.id, !acc.archived)}>
                    <Archive size={12} /> {acc.archived ? 'Restore' : 'Archive'}
                  </button>
                </div>
                {acc.legalNote && <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>{acc.legalNote}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* IMPORT / EXPORT & BACKUP */}
      {tab === 'data' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="glass-card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => downloadTextFile('global-markets-positions.csv', exportPositionsToCsv(scopedPositions), 'text/csv;charset=utf-8')}
            >
              <Download size={14} /> Export Positions CSV
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => downloadTextFile('global-markets-wallet.csv', exportCashEventsToCsv(scopedCashEvents), 'text/csv;charset=utf-8')}
            >
              <Download size={14} /> Export Wallet CSV
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => downloadTextFile('global-markets-backup-v1.json', store.exportBackupJson(), 'application/json')}
            >
              <Download size={14} /> Export JSON Backup (Module Only)
            </button>
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>CSV Import Preview (Sample Template Loaded)</strong>
            <textarea
              className="tdp-input"
              rows={5}
              style={{ height: 'auto', padding: 10, fontFamily: 'var(--font-mono)', fontSize: 12 }}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                Valid: <strong>{csvPreview.validCount}</strong> • Duplicates: <strong>{csvPreview.duplicateCount}</strong> • Errors: <strong>{csvPreview.errorCount}</strong>
              </span>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!effectiveAccount || csvPreview.validCount === 0}
                onClick={() => {
                  if (!effectiveAccount) return;
                  const now = new Date().toISOString();
                  const newCash = csvPreview.rows
                    .filter((r) => !r.error && !r.duplicate && r.rowType === 'funding')
                    .map((r, idx) => ({
                      id: `gm_imp_ce_${Date.now()}_${idx}`,
                      accountId: effectiveAccount.id,
                      userId: store.userId,
                      type: (Number(r.qty) >= 0 ? 'funding_received' : 'funding_paid') as CashEventType,
                      amount: r.qty,
                      currency: effectiveAccount.accountCurrency,
                      occurredAtUtc: r.timestampUtc,
                      sourceTimezone: effectiveAccount.timezone,
                      executionId: r.executionId,
                      reason: `CSV import (${r.symbol})`,
                      isActual: true,
                      createdAt: now,
                      version: 1,
                    }));
                  const newFills = csvPreview.rows
                    .filter((r) => !r.error && !r.duplicate && r.rowType === 'fill')
                    .map((r, idx) => ({
                      id: `gm_imp_f_${Date.now()}_${idx}`,
                      positionId: `gm_imp_pos_${r.symbol}`,
                      accountId: effectiveAccount.id,
                      userId: store.userId,
                      executionId: r.executionId,
                      executedAtUtc: r.timestampUtc,
                      sourceTimezone: effectiveAccount.timezone,
                      side: (r.side || 'buy') as 'buy' | 'sell',
                      effect: 'open' as const,
                      rawQty: r.qty,
                      baseUnits: r.qty,
                      price: r.price || '0',
                      notional: String(Number(r.qty) * Number(r.price || 0)),
                      liquidity: r.liquidity,
                      feeEstimated: r.fee || '0',
                      feeActual: r.fee,
                      feeCurrency: effectiveAccount.accountCurrency,
                      feeSource: (r.fee ? 'confirmed' : 'estimated') as 'confirmed' | 'estimated',
                      feeTaxEstimated: r.tax || '0',
                      feeTaxActual: r.tax,
                      contractSnapshot: PERP_QUICK_PICK_TEMPLATES[0],
                      feeSnapshot: effectiveFee,
                      createdAt: now,
                      updatedAt: now,
                      version: 1,
                    }));
                  store.recordImportBatch(
                    {
                      accountId: effectiveAccount.id,
                      fileName: 'pasted-statement.csv',
                      fillCount: newFills.length,
                      cashEventCount: newCash.length,
                      skippedDuplicates: csvPreview.duplicateCount,
                    },
                    newFills,
                    newCash
                  );
                  setFeedback({ kind: 'ok', text: `Imported ${newFills.length} fills & ${newCash.length} funding rows (${csvPreview.duplicateCount} duplicates skipped).` });
                }}
              >
                Import Valid Rows
              </button>
            </div>
            {store.importBatches.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                <strong style={{ fontSize: 12 }}>Recent Import Batches</strong>
                {store.importBatches.map((b) => (
                  <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, padding: '5px 8px', borderRadius: 6, background: 'var(--surface-elevated)' }}>
                    <span>{b.fileName} — {b.fillCount} fills, {b.cashEventCount} funding ({b.skippedDuplicates} dupes skipped)</span>
                    <button type="button" className="btn btn-secondary" style={{ fontSize: 10, padding: '2px 6px' }} onClick={() => store.undoImportBatch(b.id)}>
                      Undo Batch
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>Restore Global Markets Backup (Rejects Legacy / Cross-User Files)</strong>
            <textarea
              className="tdp-input"
              rows={4}
              placeholder="Paste global-markets-backup-v1.json contents here..."
              style={{ height: 'auto', padding: 10, fontFamily: 'var(--font-mono)', fontSize: 12 }}
              value={backupText}
              onChange={(e) => setBackupText(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const res = store.previewBackup(backupText);
                  setBackupPreviewMsg(
                    res.valid && res.summary
                      ? `Valid backup: ${res.summary.accounts} accounts, ${res.summary.positions} positions, ${res.summary.fills} fills.`
                      : `Rejected: ${res.error}`
                  );
                }}
              >
                <CheckCircle2 size={14} /> Preview Backup
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const res = store.restoreFromBackup(backupText, 'merge');
                  setFeedback(res.ok ? { kind: 'ok', text: 'Merged Global Markets backup cleanly.' } : { kind: 'err', text: res.error || 'Restore failed.' });
                }}
              >
                <Upload size={14} /> Merge Into Global Markets
              </button>
            </div>
            {backupPreviewMsg && <div style={{ fontSize: 12, color: 'var(--muted)' }}>{backupPreviewMsg}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
