import { Comparison, FeeEditor } from './ExchangeTools';
import { useRates } from './useRates';
import { includeFunding, matchFunding, splitYears, totals, riskMetrics, planError } from './reporting';
import { productFee } from './calculations';
import { VenueLogo } from './VenueLogo';
import { GlobalMarketsCalendar } from './GlobalMarketsCalendar';
import './journal.css';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowUpRight, ArrowDownRight, Bitcoin, Gem, Layers3, SlidersHorizontal, NotebookPen, ChevronDown, Calculator, Check,
  Archive,
  Download,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { useGlobalMarketsStore } from './useGlobalMarketsStore';
import {
  venueContracts,
  CUSTOM_PERPETUAL,
  VENUE_TEMPLATES,
} from './templates';
import {
  classifyGlobalSession,
  computeUnrealizedPnL,
  computeWalletBalance,
  estimateIsolatedLiquidationPrice,
  formatApproxInr,
  getIstFinancialYear,
  previewRoundTrip, calculateFillCharges,
  summarizePositionsByCurrency,
  toIstDateString,
} from './calculations';
import {
  buildStatement,
  exportCashEventsToCsv, csvEscapeCell,
  exportPositionsToCsv,
  GENERIC_SAMPLE_CSV,
  DEFAULT_CSV_MAP,
  previewCsvImport,
} from './csv';
import { divDec, toDecimalString, addDec } from './decimal';
import { validateLogoUpload } from './storage';
import type {
  CashEventType,
  ContractSpec,
  GlobalMarketType,
  LiquidityRole,
  MarginMode,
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
  scope: 'perpetual_futures';
  userId: string;
  activeAppTab?: string;
  openQuickLogNonce?: number;
  onLogs: () => void;
  onQuickLog: () => void;
  onBack: () => void;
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

export function GlobalMarketsWorkspace(props: GlobalMarketsWorkspaceProps) {
  const selected = useGlobalMarketsStore(s=>s.filters.account || s.accounts.filter(a=>!a.archived && a.marketType===props.scope).map(a=>a.id).join('|'));
  const owner = useGlobalMarketsStore(s => s.loadedForUser);
  const error = useGlobalMarketsStore(s => s.lastActionError);
  if (owner !== props.userId) return error ? <div role="alert">{error}</div> : null;
  return <MarketJournal key={props.userId + props.scope + selected} {...props} />;
}

function MarketJournal({
  scope,
  activeAppTab,
  openQuickLogNonce = 0,
  onLogs, onQuickLog, onBack,
  isPnlVisible = true,
}: GlobalMarketsWorkspaceProps) {
  const store = useGlobalMarketsStore();
  const tab = openQuickLogNonce > 0 ? 'quick' : (activeAppTab && APP_TAB_TO_GM_TAB[activeAppTab]) || 'overview';
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const marketLabel = 'Perpetual Futures';
  const defaultVenue = VENUE_TEMPLATES[0];
  const { account, fy } = store.filters;

  const scopedAccounts = useMemo(() => store.accounts.filter(a => a.userId === store.userId &&
    a.marketType === scope), [store.accounts, store.userId, scope]);
  const activeAccounts = scopedAccounts.filter(a => !a.archived && ['USDT','USD','INR'].includes(a.accountCurrency));
  const accountMap = useMemo(() => new Map(scopedAccounts.map(a => [a.id, a])), [scopedAccounts]);
  const rawPositions = useMemo(() => store.positions.filter(p => p.userId === store.userId &&
    p.contractSnapshot.contractType === 'linear_perpetual' && accountMap.get(p.accountId)?.marketType === p.marketType &&
    (!account || p.accountId === account)), [store.positions,store.userId,accountMap,account]);
  const allEvents = useMemo(() => store.cashEvents.filter(c => c.userId === store.userId &&
    accountMap.has(c.accountId) && (!account || c.accountId === account)), [store.cashEvents,store.userId,accountMap,account]);
  const allPositions=useMemo(()=>includeFunding(rawPositions,allEvents),[rawPositions,allEvents]);
  const scopedCashEvents=useMemo(()=>allEvents.filter(c=>!fy || getIstFinancialYear(toIstDateString(c.occurredAtUtc))===fy),[allEvents,fy]);
  const years=useMemo(()=>splitYears(allPositions,store.fills,allEvents),[allPositions,store.fills,allEvents]);
  const period=useMemo(()=>fy ? years.filter(r=>r.fy===fy).map(r=>r.position) : allPositions,[fy,years,allPositions]);
  const periodById=useMemo(()=>new Map(period.map(p=>[p.id,p])),[period]);
  const scopedPositions=useMemo(()=>allPositions.filter(p=>periodById.has(p.id)),[allPositions,periodById]);
  const summaries=useMemo(()=>totals(period,scopedCashEvents).map(t=>{
    const stats=summarizePositionsByCurrency(scopedPositions.filter(p=>p.currency===t.cur &&
      (!fy || getIstFinancialYear(toIstDateString(p.closedAtUtc || p.openedAtUtc))===fy)))[0];
    return {currency:t.cur,grossPnL:t.gross,netPnL:t.net,fees:t.fees,taxes:t.tax,funding:t.funding,rebates:t.rebates,
      wins:stats?.wins??0,losses:stats?.losses??0,winRatePct:stats?.winRatePct??'0',profitFactor:stats?.profitFactor,
      maxRealizedDrawdown:stats?.maxRealizedDrawdown??'0',closedCount:stats?.closedCount??0,openCount:stats?.openCount??0};
  }),[period,scopedCashEvents,scopedPositions,fy]);
  const rates=useRates(store.fxRates);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [side, setSide] = useState('');
  const [date, setDate] = useState('');
  const [newest, setNewest] = useState(true);
  const resetLogs = () => { setSearch(''); setStatus(''); setSide(''); setDate(''); setNewest(true); };
  const daily = useMemo(()=>tab==='calendar' || date ?
    splitYears(allPositions,store.fills,allEvents,toIstDateString).filter(d=>!fy||getIstFinancialYear(d.fy)===fy) : [],
    [tab,date,allPositions,store.fills,allEvents,fy]);
  const dayValues=useMemo(()=>new Map(daily.filter(r=>r.fy===date).map(r=>[r.position.id,r.position])),[daily,date]);
  const {fills, userId:fillOwner}=store;
  const entriesById=useMemo(()=>{
    const grouped=new Map<string,typeof fills>();
    for(const f of fills) if (f.userId===fillOwner && (f.effect==='open'||f.effect==='add')) {
      const entries=grouped.get(f.positionId) ?? [];
      entries.push(f); grouped.set(f.positionId,entries);
    }
    return grouped;
  },[fills,fillOwner]);
  const logs = useMemo(() => scopedPositions.filter(p =>
    (!status || status === p.status) && (!side || side === p.direction) &&
    (!date || dayValues.has(p.id)) &&
    [p.contractSnapshot.venueSymbol, p.strategy, p.notes, p.psychology, accountMap.get(p.accountId)?.nickname, ...p.tags]
      .join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => (newest ? -1 : 1) * (Date.parse(a.closedAtUtc || a.openedAtUtc) - Date.parse(b.closedAtUtc || b.openedAtUtc))),
    [scopedPositions, status, side, date, dayValues, accountMap, search, newest]);

  // Quick Log form state
  const setSelectedAccountId = (id: string) => store.setFilters({ account: id });
  const effectiveAccount = account ? activeAccounts.find(a => a.id === account)
    : activeAccounts.length === 1 ? activeAccounts[0] : undefined;
  const effectiveAccountId = effectiveAccount?.id ?? '';
  const effectiveFee =
    effectiveAccount?.feeHistory.find((f) => f.id === effectiveAccount.activeFeeScheduleId) ||
    effectiveAccount?.feeHistory[0] ||
    defaultVenue.defaultFeeSchedule;

  const venueId=effectiveAccount?.venueId ?? defaultVenue.id;
  const settlement=effectiveAccount?.accountCurrency ?? defaultVenue.defaultCurrency;
  const latestMasterUsdtRate = store.fxRates
    .filter((r) => r.fromCurrency.toUpperCase() === 'USDT' && r.toCurrency.toUpperCase() === 'INR')
    .sort((a, b) => b.asOfUtc.localeCompare(a.asOfUtc))[0]?.rate;
  const [conversion,setConversion]=useState(
    venueId==='delta_india' ? '85' : latestMasterUsdtRate || '106'
  );
  const quickTemplates=venueContracts(venueId,settlement,conversion);
  const [contractId,setContractId]=useState(quickTemplates[0].id);
  const selectedContract=quickTemplates.find(t=>t.id===contractId) ?? quickTemplates[0];
  const [targetPrice,setTargetPrice]=useState('');
  const [direction, setDirection] = useState<PositionDirection>('long');
  const [rawQty, setRawQty] = useState('');
  const [entryPrice, setEntryPrice] = useState('');
  const [exitPrice, setExitPrice] = useState('');
  // Isolated Setups & Bank Ledger state (strictly under tdp_gm_v1_<userId>_*)
  const setupsKey = store.userId ? `tdp_gm_v1_${store.userId}_setups` : '';
  const bankKey = store.userId ? `tdp_gm_v1_${store.userId}_bank_ledger` : '';
  const [gmSetups, setGmSetups] = useState<Array<{ id: string; name: string; rules?: string }>>([]);
  const [newSetupName, setNewSetupName] = useState('');
  const [newSetupRules, setNewSetupRules] = useState('');

  type BankEntry = { id: string; date: string; type: 'deposit' | 'withdrawal' | 'expense'; amountInr: number; note: string };
  const [bankEntries, setBankEntries] = useState<BankEntry[]>([]);
  const [ledgerView, setLedgerView] = useState<'broker' | 'bank'>('broker');
  const [bankDate, setBankDate] = useState(() => toIstDateString(new Date().toISOString()));
  const [bankType, setBankType] = useState<'deposit' | 'withdrawal' | 'expense'>('deposit');
  const [bankAmount, setBankAmount] = useState('');
  const [bankNote, setBankNote] = useState('');
  const [confirmDeleteBankId, setConfirmDeleteBankId] = useState<string | null>(null);
  const [confirmDeleteWalletId, setConfirmDeleteWalletId] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== 'quick') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, onBack]);

  useEffect(() => {
    if (!store.userId) return;
    try {
      const sRaw = localStorage.getItem(setupsKey);
      setGmSetups(sRaw ? JSON.parse(sRaw) : []);
    } catch {
      setGmSetups([]);
    }
    try {
      const bRaw = localStorage.getItem(bankKey);
      setBankEntries(bRaw ? JSON.parse(bRaw) : []);
    } catch {
      setBankEntries([]);
    }
  }, [store.userId, setupsKey, bankKey]);

  const saveGmSetups = (next: Array<{ id: string; name: string; rules?: string }>) => {
    setGmSetups(next);
    if (setupsKey) {
      try { localStorage.setItem(setupsKey, JSON.stringify(next)); } catch { /* non-fatal */ }
    }
  };
  const saveBankEntries = (next: BankEntry[]) => {
    setBankEntries(next);
    if (bankKey) {
      try { localStorage.setItem(bankKey, JSON.stringify(next)); } catch { /* non-fatal */ }
    }
  };

  const [entryLiq, setEntryLiq] = useState<LiquidityRole>('maker');
  const [exitLiq, setExitLiq] = useState<LiquidityRole>('taker');
  const [holdingType, setHoldingType] = useState<'Intraday' | 'Positional'>('Intraday');
  const [leverage, setLeverage] = useState('1');
  const [marginMode, setMarginMode] = useState<MarginMode>('isolated');
  const [stopLoss, setStopLoss] = useState('');
  const [actualEntryFee, setActualEntryFee] = useState('');
  const [actualExitFee, setActualExitFee] = useState('');
  const [signedFunding, setSignedFunding] = useState('');
  const [strategy, setStrategy] = useState('');
  const [notes, setNotes] = useState('');
  const [pendingVenue,setPendingVenue]=useState('');
  const chosenVenue=VENUE_TEMPLATES.find(v=>v.id===pendingVenue);
  const [newAccountName,setNewAccountName]=useState('');
  const [newCurrency,setNewCurrency]=useState('USDT');
  const [closedTrade,setClosedTrade]=useState(true);
  // Restore last-used form selections from isolated GM namespace (saves time on daily entry)
  useEffect(() => {
    if (!store.userId) return;
    try {
      const raw = localStorage.getItem(`tdp_gm_v1_${store.userId}_last_form`);
      if (!raw) return;
      const saved = JSON.parse(raw) as Record<string, string | boolean>;
      if (typeof saved.accountId === 'string') setSelectedAccountId(saved.accountId);
      if (typeof saved.contractId === 'string') setContractId(saved.contractId);
      if (saved.direction === 'long' || saved.direction === 'short') setDirection(saved.direction);
      if (typeof saved.leverage === 'string' && saved.leverage) setLeverage(saved.leverage);
      if (saved.marginMode === 'isolated' || saved.marginMode === 'cross') setMarginMode(saved.marginMode);
      if (saved.entryLiq === 'maker' || saved.entryLiq === 'taker') setEntryLiq(saved.entryLiq);
      if (saved.exitLiq === 'maker' || saved.exitLiq === 'taker') setExitLiq(saved.exitLiq);
      if (saved.holdingType === 'Intraday' || saved.holdingType === 'Positional') setHoldingType(saved.holdingType);
      if (typeof saved.strategy === 'string') setStrategy(saved.strategy);
      if (typeof saved.closedTrade === 'boolean') setClosedTrade(saved.closedTrade);
    } catch {
      // ignore invalid stored prefs
    }
  }, [store.userId]);
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [tradeDate, setTradeDate] = useState(() => toIstDateString(new Date().toISOString()));
  const [tradeTime, setTradeTime] = useState(() => new Date(Date.now() + 330 * 60000).toISOString().slice(11, 16));
  const tradeInstant = () => {
    const ms = Date.parse(tradeDate + 'T' + tradeTime + ':00+05:30');
    if (!Number.isFinite(ms)) {
      setFeedback({ kind: 'err', text: 'Enter a valid IST date and time.' });
      return;
    }
    return new Date(ms).toISOString();
  };
  const [useContracts, setUseContracts] = useState(selectedContract.quantityMode==='contracts');
  const [actualTotalTax, setActualTotalTax] = useState('');
  const [exitAt, setExitAt] = useState('');
  const [customUnitsPerContract, setCustomUnitsPerContract] = useState(selectedContract.unitsPerContract);
  const [customSymbol, setCustomSymbol] = useState('');

  // Open-position multi-fill & mark price state
  const [activeFillPosId, setActiveFillPosId] = useState<string | null>(null);
  const [fillEffect, setFillEffect] = useState<'add' | 'reduce' | 'close' | 'liquidation'>('reduce');
  const [fillQty, setFillQty] = useState('');
  const [fillFee, setFillFee] = useState('');
  const [fillFunding, setFillFunding] = useState('');
  const [fillAt, setFillAt] = useState('');
  const [fillTax, setFillTax] = useState('');
  const [fillPrice, setFillPrice] = useState('');
  const [fillLiq, setFillLiq] = useState<LiquidityRole>('taker');
  const [markInputs, setMarkInputs] = useState<Record<string, string>>({});

    const [venueTemplateId, setVenueTemplateId] = useState(
    'shark_exchange'
  );
  const [venueName, setVenueName] = useState('Shark Exchange');
  const [nickname, setNickname] = useState('');
  const [accCurrency, setAccCurrency] = useState('USDT');
  const [accTimezone, setAccTimezone] = useState('Asia/Kolkata');
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);

  // Wallet event form
  const [walletTime,setWalletTime]=useState('12:00');
  const [fundingId,setFundingId]=useState('');
  const [walletDate, setWalletDate] = useState(() => toIstDateString(new Date().toISOString()));
  const [walletType, setWalletType] = useState<CashEventType>('deposit');
  const isFunding=walletType.startsWith('funding_');
  const [walletAmount, setWalletAmount] = useState('');
  const [walletReason, setWalletReason] = useState('');

  // FX rate form
  const [fxFrom, setFxFrom] = useState('USDT');
  const [fxRate, setFxRate] = useState('');

  // Backup / CSV state
  const [backupText, setBackupText] = useState('');
  const [backupPreviewMsg, setBackupPreviewMsg] = useState<string | null>(null);
  const [confirmedAccount, setConfirmedAccount] = useState('');
  const [csvText, setCsvText] = useState('');
  const [confirmDeletePosId, setConfirmDeletePosId] = useState<string | null>(null);

  const resolvedContract: ContractSpec = {
      ...selectedContract,
      id: selectedContract.venueSymbol === 'CONFIRM_SYMBOL' ? selectedContract.id + '-' + customSymbol.trim().toUpperCase() : selectedContract.id,
      venueId: effectiveAccount?.venueId ?? selectedContract.venueId,
      quantityMode: useContracts ? 'contracts' : selectedContract.quantityMode,
      underlying: selectedContract.id === CUSTOM_PERPETUAL.id ? customSymbol.trim().toUpperCase() : selectedContract.underlying,
      settlementMethod: selectedContract.contractType === 'linear_perpetual' && customUnitsPerContract.trim() && customSymbol.trim()
        ? 'cash_linear' : selectedContract.settlementMethod,
      venueSymbol: customSymbol.trim().toUpperCase() || selectedContract.venueSymbol,
      unitsPerContract: useContracts ? customUnitsPerContract.trim() : selectedContract.unitsPerContract,
  };

  const livePreview = previewRoundTrip({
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
        signedFunding, actualTotalTax,
      });

  const planIssue=entryPrice ? planError(direction,entryPrice,stopLoss,targetPrice) : undefined;
  const metrics:Partial<ReturnType<typeof riskMetrics>>=!planIssue && livePreview.valid ? riskMetrics(entryPrice,stopLoss,targetPrice,livePreview.netPnL,livePreview.estimatedMargin,livePreview.plannedRisk) : {};
  const opening=calculateFillCharges({contract:resolvedContract,feeSchedule:effectiveFee,rawQty,price:entryPrice,
    liquidity:entryLiq,leverage,actualFee:actualEntryFee,actualTax:closedTrade?undefined:actualTotalTax});
  const exitTime=exitAt ? Date.parse(exitAt+':00+05:30') : undefined;
  const timeIssue=!tradeTime || !tradeDate ? 'Choose an entry date and time.' :
    closedTrade && exitTime!==undefined && (!Number.isFinite(exitTime) || exitTime<Date.parse(tradeDate+'T'+tradeTime+':00+05:30'))
    ? 'Exit must be at or after entry.' : '';
  const issue=chosenVenue ? 'Finish account setup or cancel.' : !effectiveAccount ? 'Select an exchange account.' :
    !rawQty || !entryPrice ? 'Enter quantity and entry price.' :
    timeIssue || planIssue || (!opening.valid ? opening.errors[0] : '') ||
    (closedTrade ? !exitPrice ? 'Add the exit price or select Open.' : livePreview.errors[0] : '');
  const ready=!issue && (closedTrade ? livePreview.valid : opening.valid);
  const previewReady=closedTrade ? livePreview.valid : opening.valid;
  const fees=closedTrade ? livePreview.totalFees : opening.feeEffective;
  const feeTax=closedTrade ? livePreview.feeTax : opening.feeTaxEffective;
  const liquidation=opening.valid ? estimateIsolatedLiquidationPrice(direction,entryPrice,leverage,marginMode) : undefined;
  const ticketRR=!planIssue && opening.valid ? riskMetrics(entryPrice,stopLoss,targetPrice).rr : undefined;
  const appliedFee=productFee(effectiveFee,resolvedContract);
  const maskVal = (val: string) => (isPnlVisible ? val : '••••••');

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = VENUE_TEMPLATES.find((v) => v.id === venueTemplateId) || VENUE_TEMPLATES[0];
    const targetMarket: GlobalMarketType = tpl.marketType;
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

  const numberField = (label:string, value:string, change:(v:string)=>void, placeholder='0.00', suffix='') =>
    <label className="pt-field"><span>{label}</span><span className="pt-input">
      <input inputMode="decimal" className="tdp-input tdp-input--mono" value={value} placeholder={placeholder}
        onChange={e=>change(e.target.value)} aria-label={label} />
      {suffix && <small>{suffix}</small>}</span></label>;
  const liquidityField = (label:string, value:LiquidityRole, change:(v:LiquidityRole)=>void) =>
    <label className="pt-field"><span>{label}</span>
      <select className="tdp-select" value={value} onChange={e=>change(e.target.value as LiquidityRole)}>
        <option value="maker">Maker</option><option value="taker">Taker</option>
      </select>
    </label>;
  const clearExecution = () => {
    setActualEntryFee(''); setActualExitFee(''); setSignedFunding(''); setActualTotalTax('');
    setExitAt(''); setRawQty(''); setEntryPrice(''); setExitPrice(''); setStopLoss(''); setTargetPrice('');
  };
  const handleSaveQuickTrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    if (!effectiveAccountId) {
      setFeedback({ kind: 'err', text: 'Select a perpetual exchange account first.' });
      return;
    }
    const tradeIso = tradeInstant();
    if (!tradeIso) return;
    if (closedTrade && exitAt && !Number.isFinite(Date.parse(exitAt + ':00+05:30'))) {
      setFeedback({kind:'err', text:'Enter a valid exit time.'});
      return;
    }
    const res = !closedTrade ? store.openPositionWithFill({
      accountId:effectiveAccountId,contract:resolvedContract,direction,rawQty,price:entryPrice,
      executedAtUtc:tradeIso,sourceTimezone:'Asia/Kolkata',liquidity:entryLiq,leverage,marginMode,
      actualFee:actualEntryFee||undefined,actualTax:actualTotalTax||undefined,stopLoss:stopLoss||undefined,
      target:targetPrice||undefined,strategy:strategy||undefined,tags:[holdingType],notes:notes||undefined,
      screenshotRefs:screenshotUrl.trim()?[screenshotUrl.trim()]:[],
    }) : store.logSimpleRoundTrip({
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
      stopLoss: stopLoss || undefined, target: targetPrice || undefined,
      actualEntryFee: actualEntryFee || undefined,
      actualExitFee: actualExitFee || undefined,
      actualTotalTax: actualTotalTax || undefined,
      signedFunding: signedFunding || undefined,
      strategy: strategy || undefined,
      tags: [holdingType],
      notes: notes || undefined,
      screenshotRefs: screenshotUrl.trim() ? [screenshotUrl.trim()] : [],
      openedAtUtc: tradeIso,
      closedAtUtc: exitAt ? new Date(exitAt + ':00+05:30').toISOString() : tradeIso,
      sourceTimezone: 'Asia/Kolkata',
    });
    if (res.ok) {
      try {
        localStorage.setItem(
          `tdp_gm_v1_${store.userId}_last_form`,
          JSON.stringify({
            accountId: effectiveAccountId,
            contractId,
            direction,
            leverage,
            marginMode,
            entryLiq,
            exitLiq,
            holdingType,
            strategy,
            closedTrade,
          })
        );
      } catch {
        // non-fatal
      }
      setNotes('');
      setScreenshotUrl('');
      clearExecution();
      resetLogs(); onLogs();
      setFeedback({ kind: 'ok', text: 'Perpetual trade saved.' });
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
      positionId:isFunding && fundingId ? fundingId : undefined,
      occurredAtUtc: new Date(walletDate + 'T' + walletTime + ':00+05:30').toISOString(),
      sourceTimezone: 'Asia/Kolkata',
      reason: walletReason.trim() || undefined,
      isActual: true,
    });
    if (res.ok) {
      setWalletAmount('');
      setWalletReason('');
      setFeedback({ kind: 'ok', text: 'Wallet ledger event recorded.' });
    } else setFeedback({ kind: 'err', text: res.error || 'Invalid wallet event.' });
  };

  const statementKey = JSON.stringify([effectiveAccountId, resolvedContract.id, conversion, effectiveFee.id, resolvedContract.unitsPerContract, resolvedContract.quantityMode]);
  const csvPreview = tab === 'data' ? previewCsvImport(csvText, DEFAULT_CSV_MAP, store.fills, store.cashEvents, effectiveAccountId)
    : { rows: [], validCount: 0, duplicateCount: 0, errorCount: 0 };

  const scopeTitle = 'Perpetual Futures Journal';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
      {/* Clean native view header — matches Indian Markets workspace style */}
      {tab!=='quick' && (
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '2px 2px 6px',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', letterSpacing: '-0.01em', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Layers size={16} style={{ color: 'var(--accent)' }} />
            <span>{scopeTitle}</span>
            <span style={{fontSize:12,color:'var(--muted)'}}>{({overview:'Dashboard',positions:'Trade Logs',wallet:'Ledger',calendar:'Calendar',daybook:'Day Book',quick:'Log Trade',accounts:'Accounts',data:'Import / Export',strategies:'Setups',taxation:'Taxation',mistakes:'Journal & Notes'})[tab]}</span>
          </h2>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 11,
              fontWeight: 500,
              padding: '2px 9px',
              borderRadius: 9999,
              background: store.sync.status === 'synced' ? 'var(--profit-bg)' : 'var(--surface-elevated)',
              color: store.sync.status === 'synced' ? 'var(--profit)' : store.sync.status === 'failed' ? 'var(--loss)' : 'var(--dim)',
              border: `1px solid ${store.sync.status === 'synced' ? 'var(--profit-border)' : 'var(--border)'}`,
            }}
            title="Isolated Global Markets storage (separate from Indian Markets)"
          >
            <ShieldCheck size={12} />
            {store.sync.status === 'synced'
              ? 'Synced'
              : store.sync.status === 'pending'
              ? 'Syncing…'
              : store.sync.status === 'failed'
              ? `Sync failed (${store.sync.pendingOpsCount})`
              : `Local (${store.sync.pendingOpsCount})`}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: 11, padding: '4px 10px', borderRadius: 9999, height: 28 }}
            disabled={store.sync.status === 'pending'}
            onClick={() => void store.syncNow()}
          >
            Sync
          </button>
        </div>
      </div>
      )}
      {(store.lastActionError || store.sync.lastError) && <div role="alert">{store.lastActionError || store.sync.lastError}</div>}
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

      {/* Navigation is driven directly by the original left sidebar for full uniformity */}

      {(tab === 'wallet' || tab === 'data') && activeAccounts.length > 1 && (
        <div style={{display:'flex', gap:8, alignItems:'center'}}>
        <VenueLogo venue={effectiveAccount} size={22} />
        <select aria-label="Perpetual futures account" className="tdp-select" style={{width:'auto',maxWidth:320}} value={effectiveAccountId}
          onChange={e => setSelectedAccountId(e.target.value)}>
          {!effectiveAccountId && <option value=''>Select an account</option>}
          {activeAccounts.map(a => <option key={a.id} value={a.id}>{a.venueName} - {a.nickname} ({a.accountCurrency})</option>)}
        </select>
        </div>
      )}
      {tab==='data' && <div className="glass-card" style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:12}}>
        <span>Quote {resolvedContract.priceCurrency} / settlement {settlement}</span>
        {settlement==='INR' && <label>Exchange INR per {resolvedContract.priceCurrency}
          <input className="tdp-input" style={{width:110}} value={conversion} onChange={e=>setConversion(e.target.value)} placeholder="Required"/>
          <small> Confirm the statement rate. Fixed for the position. Fees and funding in INR.</small>
        </label>}
        <small>{appliedFee.makerPct}% maker / {appliedFee.takerPct}% taker · {appliedFee.taxInclusive?'Includes tax':appliedFee.feeTaxPct+'% fee tax'} · Check tier and lot size</small>
      </div>}
      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <section style={{display:'grid',gap:10}}>
              {!summaries.length && <div className="glass-card" style={{padding:24,textAlign:'center'}}>
                <p style={{color:'var(--text-muted)',marginBottom:12}}>No {marketLabel} trades for this selection.</p>
                {<button className="btn btn-primary" type="button" onClick={onQuickLog}><Plus size={14}/> Log Trade</button>}
              </div>}
              {summaries.map(cs => {
                const approx = formatApproxInr(cs.netPnL, cs.currency, rates.current);
                const cards = [
                  ['Realized Net P&L', maskVal(cs.netPnL + ' ' + cs.currency), cs.currency==='INR'?'Settled in INR':approx ? maskVal(approx) : 'Set INR rate in Accounts', Number(cs.netPnL)],
                  ['Gross P&L', maskVal(cs.grossPnL), cs.closedCount + ' closed · ' + cs.openCount + ' open', Number(cs.grossPnL)],
                  ['Win Rate', cs.winRatePct + '%', cs.wins + ' wins · ' + cs.losses + ' losses'],
                  ['Profit Factor', cs.profitFactor ?? (cs.wins ? '∞' : '—'), 'Max drawdown ' + maskVal(cs.maxRealizedDrawdown)],
                  ['Fees', maskVal(cs.fees), 'Fee tax ' + maskVal(cs.taxes)],
                  ['Funding', maskVal(cs.funding), 'Rebates ' + maskVal(cs.rebates)],
                ] as const;
                return <div key={cs.currency} className="dashboard-metric-group-grid">
                  {cards.map(([title,value,detail,sign]) => <div key={title} className="glass-card metric-card">
                    <div className="metric-title">{title} · {cs.currency}</div>
                    <div className="metric-value" style={{fontVariantNumeric:'tabular-nums',overflowWrap:'anywhere',color:sign === undefined || !isPnlVisible ? 'var(--text-main)' : sign < 0 ? 'var(--color-loss)' : 'var(--color-win)'}}>{value}</div>
                    <div className="metric-subtext">{detail}</div>
                  </div>)}
                </div>;
              })}
            </section>

          {summaries.length>0 && <Comparison accounts={scopedAccounts} positions={period} cash={scopedCashEvents} mask={maskVal}/>}
          <small>{rates.status} {['USD','USDT'].map(c=>{
            const r=rates.current.find(v=>v.fromCurrency===c && v.toCurrency==='INR');
            return r && <span key={c}> {c} {r.rate} INR ({r.source}, {r.asOfUtc.slice(0,10)}) </span>;
          })}</small>
          <small>Win rate, profit factor and drawdown use complete trades by closing date. Realized totals include partial exits and wallet funding.</small>
          {/* 24x7 Session Analytics & Symbol Comparison */}
          {scopedPositions.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
              <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13 }}>24×7 Session Analytics</strong>
                {(() => {
                  const sessions = new Map<string, { count: number; wins: number; net: number; cur: string }>();
                  for (const p of period) {
                    const bucket = classifyGlobalSession(p.openedAtUtc) + ' / ' + p.currency;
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
                  for (const p of period) {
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

        </div>
      )}

      {/* QUICK LOG */}
      {tab==='quick' && <form className="pt-ticket" onSubmit={handleSaveQuickTrade}>
        <header className="pt-heading">
          <div className="pt-title">
            <button type="button" className="btn btn-secondary" aria-label="Back" onClick={onBack}><ArrowLeft size={17}/></button>
            <div><small>{scopeTitle}</small><h2>Log trade</h2></div>
          </div>
          <div className="pt-switch" role="group" aria-label="Trade status">
            <button type="button" aria-pressed={!closedTrade} onClick={()=>setClosedTrade(false)}>Open</button>
            <button type="button" aria-pressed={closedTrade} onClick={()=>setClosedTrade(true)}>Closed</button>
          </div>
        </header>
        <div className="pt-layout">
          <div className="pt-main glass-card">
            <section>
              <div className="pt-row">
                <h3>Contract</h3>
                {activeAccounts.length>0 && <div className="pt-account">
                  <VenueLogo venue={effectiveAccount} size={24}/>
                  <select aria-label="Perpetual futures account" className="tdp-select" value={effectiveAccountId}
                    onChange={e=>{ setPendingVenue(''); setSelectedAccountId(e.target.value); }}>
                    {!effectiveAccountId && <option value="">Select account</option>}
                    {activeAccounts.map(a=><option key={a.id} value={a.id}>{a.venueName} / {a.nickname} ({a.accountCurrency})</option>)}
                  </select>
                </div>}
              </div>
              {activeAccounts.length === 0 && <div className="pt-venues" role="group" aria-label="Exchange">
                {VENUE_TEMPLATES.map(v=>{
                  const accounts=activeAccounts.filter(a=>a.venueId===v.id);
                  const name=v.id==='custom_perp'?'Other exchange':v.name;
                  return <button key={v.id} type="button" aria-pressed={(pendingVenue||effectiveAccount?.venueId)===v.id}
                    onClick={()=>{
                      if (accounts.length===1) {setPendingVenue(''); setSelectedAccountId(accounts[0].id); return;}
                      setPendingVenue(v.id); setNewCurrency(v.defaultCurrency); setNewAccountName(v.name);
                    }}>
                    <VenueLogo venue={{venueName:v.name}} size={20}/>{name}
                    {!accounts.length && <Plus size={13}/>}
                  </button>;
                })}
              </div>}
              {chosenVenue && <div className="pt-new">
                {activeAccounts.some(a=>a.venueId===pendingVenue) ?
                  activeAccounts.filter(a=>a.venueId===pendingVenue).map(a=><button type="button" className="btn btn-secondary" key={a.id}
                    onClick={()=>{setPendingVenue('');setSelectedAccountId(a.id);}}>{a.nickname} ({a.accountCurrency})</button>) :
                  <>
                    <label className="pt-field">Account name<input className="tdp-input" value={newAccountName} onChange={e=>setNewAccountName(e.target.value)}/></label>
                    <label className="pt-field">Settlement<select className="tdp-select" value={newCurrency} onChange={e=>setNewCurrency(e.target.value)}>
                      {pendingVenue!=='delta_india' && <option>USDT</option>}<option>INR</option>
                      {pendingVenue==='custom_perp' && <option>USD</option>}
                    </select></label>
                    <button type="button" disabled={!newAccountName.trim()} className="btn btn-primary" onClick={()=>{
                      const fee=chosenVenue.defaultFeeSchedule;
                      const res=store.saveAccount({venueId:chosenVenue.id,venueName:chosenVenue.id==='custom_perp'?newAccountName.trim():chosenVenue.name,
                        nickname:newAccountName.trim(), marketType:chosenVenue.marketType,accountCurrency:newCurrency,
                        timezone:chosenVenue.defaultTimezone,isDefault:!activeAccounts.length,archived:false,
                        activeFeeScheduleId:fee.id,feeHistory:[{...fee,currency:newCurrency}],legalNote:chosenVenue.legalNote});
                      if(res.ok && res.id){setPendingVenue('');setSelectedAccountId(res.id);}
                      else setFeedback({kind:'err',text:res.error||'Could not create account.'});
                    }}>Add account</button>
                  </>}
                <button type="button" className="btn btn-secondary" onClick={()=>setPendingVenue('')}>Cancel</button>
              </div>}
                            <div className="pt-contracts" role="group" aria-label="Perpetual contract">
                {quickTemplates.map((tpl,i)=>{
                  const Icon=[Bitcoin,Gem,Layers3,SlidersHorizontal][i];
                  const active=contractId===tpl.id;
                  return <button type="button" key={tpl.id} aria-pressed={active} onClick={()=>{
                    if(active) return;
                    clearExecution(); setContractId(tpl.id); setCustomSymbol('');
                    setUseContracts(tpl.quantityMode==='contracts'); setCustomUnitsPerContract(tpl.unitsPerContract);
                  }}>
                    <Icon size={19}/><span><b>{['Bitcoin','Gold','Silver','Custom'][i]}</b>
                    <small>{tpl.id===CUSTOM_PERPETUAL.id?'FX / Other':tpl.venueSymbol}</small></span>
                  </button>;
                })}
              </div>
              {(contractId===CUSTOM_PERPETUAL.id || settlement==='INR') && <div className="pt-grid">
                {contractId===CUSTOM_PERPETUAL.id && <label className="pt-field">Exchange symbol
                  <input className="tdp-input" placeholder="Exact perpetual symbol" value={customSymbol} onChange={e=>setCustomSymbol(e.target.value.toUpperCase())}/>
                </label>}
                {settlement==='INR' && numberField('INR per '+resolvedContract.priceCurrency,conversion,setConversion,'Statement rate')}
                {settlement==='INR' && <small>Confirm the exchange rate on your statement. It stays fixed for this position.</small>}
              </div>}
            </section>
            <section>
              <div className="pt-row" style={{flexWrap:'wrap',gap:8}}>
                <h3>Execution <small>IST</small></h3>
                <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
                  <div className="pt-switch" role="group" aria-label="Holding type">
                    <button type="button" aria-pressed={holdingType==='Intraday'} onClick={()=>setHoldingType('Intraday')}>Intraday</button>
                    <button type="button" aria-pressed={holdingType==='Positional'} onClick={()=>setHoldingType('Positional')}>Positional</button>
                  </div>
                  <div className="pt-switch pt-side" role="group" aria-label="Direction">
                    <button type="button" aria-pressed={direction==='long'} onClick={()=>setDirection('long')}><ArrowUpRight size={16}/> Long</button>
                  <button type="button" aria-pressed={direction==='short'} onClick={()=>setDirection('short')}><ArrowDownRight size={16}/> Short</button>
                  </div>
                </div>
              </div>
              <div className="pt-grid">
                <label className="pt-field">Entry date<input className="tdp-input" type="date" value={tradeDate} onChange={e=>setTradeDate(e.target.value)} required/></label>
                <label className="pt-field">Entry time<input className="tdp-input" type="time" value={tradeTime} onChange={e=>setTradeTime(e.target.value)} required/></label>
                {closedTrade && <label className="pt-field">Exit time (optional)<input className="tdp-input" type="datetime-local" value={exitAt} onChange={e=>setExitAt(e.target.value)}/></label>}
                {numberField('Quantity',rawQty,setRawQty,'0',useContracts?'lots':selectedContract.baseUnit)}
                {selectedContract.quantityMode==='base_units' && <label className="pt-field">Quantity unit
                  <select className="tdp-select" value={useContracts?'contracts':'units'} onChange={e=>{
                    setUseContracts(e.target.value==='contracts'); setRawQty(''); setCustomUnitsPerContract('');
                  }}><option value="units">{selectedContract.baseUnit}</option><option value="contracts">Contracts</option></select>
                </label>}
                {useContracts && numberField('Units per contract',customUnitsPerContract,setCustomUnitsPerContract,'Required')}
                {numberField('Leverage',leverage,setLeverage,'1','x')}
              </div>
              <div className="pt-grid pt-prices">
                {numberField('Entry price',entryPrice,setEntryPrice,'0.00',resolvedContract.priceCurrency)}
                {closedTrade && numberField('Exit price',exitPrice,setExitPrice,'0.00',resolvedContract.priceCurrency)}
                <label className="pt-field">Margin mode<select className="tdp-select" value={marginMode} onChange={e=>setMarginMode(e.target.value as MarginMode)}>
                  <option value="isolated">Isolated</option><option value="cross">Cross</option></select></label>
              </div>
            </section>
            <section>
              <h3>Trade plan <small>Optional</small></h3>
              <div className="pt-grid">
                {numberField('Stop loss',stopLoss,setStopLoss,'SL')}
                {numberField('Target price',targetPrice,setTargetPrice,'TP')}
                <label className="pt-field">Strategy / Setup
                  <input className="tdp-input" list="gm-setups-list" placeholder="Setup name" value={strategy} onChange={e=>setStrategy(e.target.value)}/>
                  <datalist id="gm-setups-list">
                    {gmSetups.map((s) => <option key={s.id} value={s.name} />)}
                  </datalist>
                </label>
              </div>
            </section>
            <details open>
              <summary><SlidersHorizontal size={16}/> Fees &amp; funding <small>{entryLiq}{closedTrade?' / '+exitLiq:''}</small><ChevronDown size={16}/></summary>
              <div className="pt-grid">
                {liquidityField('Entry liquidity',entryLiq,setEntryLiq)}
                {closedTrade && liquidityField('Exit liquidity',exitLiq,setExitLiq)}
                {closedTrade && numberField('Funding (- paid, + received)',signedFunding,setSignedFunding,'0')}
                {numberField('Entry fee (editable)',actualEntryFee,setActualEntryFee,opening.valid ? `Auto: ${opening.feeEstimated}` : 'Auto')}
                {closedTrade && numberField('Exit fee (editable)',actualExitFee,setActualExitFee,livePreview.valid ? `Auto: ${livePreview.exitFee}` : 'Auto')}
                {numberField('Fee tax (editable)',actualTotalTax,setActualTotalTax,previewReady ? `Auto: ${closedTrade ? livePreview.feeTax : opening.feeTaxEstimated}` : 'Auto')}
              </div>
              <small>Use {settlement} for charges. Leave blank for auto Maker/Taker calculation, or type to override (0 for waived). Master rate changes affect future trades only.</small>
            </details>
            <details>
              <summary><NotebookPen size={16}/> Notes &amp; chart <small>{notes||screenshotUrl?'Added':'Optional'}</small><ChevronDown size={16}/></summary>
              <label className="pt-field">Trade notes<textarea rows={3} className="tdp-input" placeholder="What did you notice?" value={notes} onChange={e=>setNotes(e.target.value)}/></label>
              <label className="pt-field">Chart screenshot URL<input className="tdp-input" type="url" placeholder="https://" value={screenshotUrl} onChange={e=>setScreenshotUrl(e.target.value)}/></label>
            </details>
          </div>
          <aside className="pt-summary glass-card" aria-label="Trade summary">
            <h3><Calculator size={17}/> Trade summary <small>{settlement}</small></h3>
            <div className="pt-pnl" aria-live="polite">
              <span>{closedTrade?'Net P&L':'Estimated entry margin'}</span>
              <strong className={isPnlVisible && closedTrade && previewReady ? Number(livePreview.netPnL)<0?'pt-down':'pt-up':''}>
                {previewReady ? maskVal(closedTrade?livePreview.netPnL:opening.estimatedMargin??'—'):'—'}
              </strong>
              <small>{resolvedContract.venueSymbol==='CONFIRM_SYMBOL'?'Custom perpetual':resolvedContract.venueSymbol} / {direction==='long'?'Long':'Short'} / {leverage||'1'}x</small>
            </div>
            <dl>
              <div><dt>Position value</dt><dd>{opening.valid?maskVal(opening.notional):'—'}</dd></div>
              {closedTrade && <div><dt>Entry margin</dt><dd>{opening.valid?maskVal(opening.estimatedMargin??'—'):'—'}</dd></div>}
              {closedTrade && <div><dt>Gross P&amp;L</dt><dd>{previewReady?maskVal(livePreview.grossPnL):'—'}</dd></div>}
              <div><dt>Trading fees</dt><dd>{previewReady?maskVal(fees):'—'}</dd></div>
              <div><dt>Fee tax</dt><dd>{previewReady?maskVal(feeTax):'—'}</dd></div>
              {closedTrade && <div><dt>Funding</dt><dd>{previewReady?maskVal(livePreview.funding):'—'}</dd></div>}
              {!closedTrade && <div><dt>Entry cost incl. tax</dt><dd>{opening.valid?maskVal(toDecimalString(addDec(fees,feeTax))):'—'}</dd></div>}
            </dl>
            <div className="pt-ratios">
              <span>ROI<b>{closedTrade && metrics.roi?maskVal(metrics.roi+'%'):'—'}</b></span>
              <span>Risk / reward<b>{ticketRR?'1 : '+ticketRR:'—'}</b></span>
              <span>Net R<b>{closedTrade && metrics.r?maskVal(metrics.r+'R'):'—'}</b></span>
            </div>
            {closedTrade && livePreview.plannedRisk && !planIssue && <small>Planned risk {maskVal(livePreview.plannedRisk)} {settlement}</small>}
            {liquidation && <small>Est. liquidation {liquidation.price} {resolvedContract.priceCurrency} ({liquidation.distancePct}%)</small>}
            <div className="pt-rate">
              <span>{effectiveAccount?.venueName??'Select account'} · {settlement}</span>
              <small>Maker {appliedFee.makerPct}% / Taker {appliedFee.takerPct}% / {appliedFee.taxInclusive?'Tax included':appliedFee.feeTaxPct+'% fee tax'}</small>
              {venueId==='delta_india' && <small>Check the lot size and INR rate on the exchange statement.</small>}
              {!appliedFee.verified && <small>Configure rates in Accounts or enter actual charges.</small>}
            </div>
            <div className="pt-save">
              {issue && <small role="status">{issue}</small>}
              <button className="btn btn-primary" type="submit" disabled={!ready || store.inFlightSave}>
                <Check size={17}/> {closedTrade?'Save closed trade':'Save open position'}
              </button>
              <button type="button" className="btn btn-secondary" disabled={store.sync.status==='pending'} onClick={()=>void store.syncNow()}>
                {store.sync.status==='pending'?'Syncing...':'Sync'} ({store.sync.pendingOpsCount})
              </button>
            </div>
          </aside>
        </div>
      </form>}

      {/* POSITIONS & HISTORY */}
      {tab === 'positions' && (() => {
        const logTotals = new Map<string, { net: number; charges: number }>();
        for (const p of logs) {
          const val = dayValues.get(p.id) ?? periodById.get(p.id) ?? p;
          const prev = logTotals.get(p.currency) ?? { net: 0, charges: 0 };
          prev.net += Number(val.realizedNet) || 0;
          prev.charges += (Number(val.realizedFees) || 0) + (Number(val.realizedTaxes) || 0);
          logTotals.set(p.currency, prev);
        }
        const netLabel = logTotals.size
          ? [...logTotals.entries()].map(([cur, t]) => `${t.net >= 0 ? '+' : ''}${t.net.toFixed(2).replace(/\.?0+$/, '')} ${cur}`).join(' · ')
          : `0 ${settlement}`;
        const chgLabel = logTotals.size
          ? [...logTotals.entries()].map(([cur, t]) => `${t.charges.toFixed(2).replace(/\.?0+$/, '')} ${cur}`).join(' · ')
          : `0 ${settlement}`;
        const primaryNet = logTotals.size ? [...logTotals.values()][0].net : 0;
        return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
          <div className="dashboard-metric-group-grid">
            <div className="glass-card metric-card">
              <div className="metric-title">Filtered Trades</div>
              <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{logs.length}</div>
              <div className="metric-subtext">{logs.filter((p) => p.status === 'open').length} open · {logs.filter((p) => p.status !== 'open').length} closed</div>
            </div>
            <div className="glass-card metric-card">
              <div className="metric-title">Net Realized P&amp;L</div>
              <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums', color: !isPnlVisible ? 'var(--text-main)' : primaryNet >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>{maskVal(netLabel)}</div>
              <div className="metric-subtext">Selected filters</div>
            </div>
            <div className="glass-card metric-card">
              <div className="metric-title">Total Charges</div>
              <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{maskVal(chgLabel)}</div>
              <div className="metric-subtext">Fees + fee tax</div>
            </div>
          </div>
          <div className="glass-card" style={{ minWidth: 0 }}>
          <div className="gm-log-filters">
            <input type="search" className="form-input" aria-label="Search trades" placeholder="Search symbol, notes, strategy…" value={search} onChange={e => setSearch(e.target.value)} />
            <select className="form-select" aria-label="Direction" value={side} onChange={e => setSide(e.target.value)}>
              <option value="">All directions</option><option value="long">Long</option><option value="short">Short</option>
            </select>
            <select className="form-select" aria-label="Status" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All statuses</option><option value="open">Open</option><option value="closed">Closed</option><option value="liquidated">Liquidated</option>
            </select>
            <input className="form-input" type="date" aria-label="Trade date IST" value={date} onChange={e => setDate(e.target.value)} />
            <button type="button" className="btn btn-secondary" onClick={resetLogs}>Reset</button>
            <button type="button" className="btn btn-secondary" disabled={!logs.length} onClick={() => downloadTextFile(scope + '-logs.csv', exportPositionsToCsv(logs.map(p=>dayValues.get(p.id) ?? periodById.get(p.id) ?? p)), 'text/csv;charset=utf-8')}><Download size={14}/> CSV ({logs.length})</button>
          </div>
          <div className="table-container sticky-table-container" role="region" tabIndex={0} aria-label="Filtered trades">
          {logs.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>No trades match these filters.</p>
              <button type="button" className="btn btn-secondary" style={{ fontSize: 12 }} onClick={resetLogs}>Reset filters</button>
            </div>
          ) : (
            <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr>
                  <th><button className="btn btn-secondary" type="button" onClick={() => setNewest(!newest)}>IST Date {newest ? '↓' : '↑'}</button></th>
                  <th>Account</th>
                  <th>Symbol</th>
                  <th>Dir</th>
                  <th>Remaining / Total units</th>
                  <th>Avg Entry</th>
                  <th>Gross</th>
                  <th>Fees / Tax</th>
                  <th>Funding</th>
                  <th>Net</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {logs.map((p) => {
                  const ist = date || toIstDateString(p.closedAtUtc || p.openedAtUtc);
                  const tradeYear = getIstFinancialYear(ist);
                  const value=dayValues.get(p.id) ?? periodById.get(p.id) ?? p;
                  const entries=entriesById.get(p.id) ?? [];
                  const first=entries.find(f=>f.effect==='open');
                  const margin=entries.reduce((v,f)=>v+Number(f.actualMargin || (Number(f.notional)/Number(f.leverage || p.leverage))),0);
                  const result=riskMetrics(first?.price??p.avgEntryPrice,p.plannedStopLoss,p.plannedTarget,p.realizedNet,Number.isFinite(margin)?String(margin):undefined,p.plannedRisk);
                  return (
                    <tr key={p.id}>
                      <td>{ist} <span style={{ color: 'var(--dim)' }}>({tradeYear})</span></td>
                      <td><span style={{display:'inline-flex', gap:6, alignItems:'center'}}>
                        <VenueLogo venue={accountMap.get(p.accountId)} /> {accountMap.get(p.accountId)?.nickname}
                      </span></td>
                      <td><strong>{p.contractSnapshot.venueSymbol}</strong></td>
                      <td style={{ textTransform: 'uppercase' }}>{p.direction}</td>
                      <td>{p.remainingUnits} / {p.totalOpenedUnits}</td>
                      <td>{p.avgEntryPrice}</td>
                      <td>{maskVal(value.realizedGross)}</td>
                      <td>{maskVal(value.realizedFees)} / {maskVal(value.realizedTaxes)}</td>
                      <td>{maskVal(value.realizedFunding)}</td>
                      <td style={{ color: Number(value.realizedNet) >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                        {maskVal(`${value.realizedNet} ${p.currency}`)}
                        {(() => {
                          const approx = formatApproxInr(value.realizedNet, p.currency, rates.current);
                          return approx ? <div style={{ fontSize: 10, color: 'var(--dim)', fontWeight: 400 }}>{maskVal(approx)}</div> : null;
                        })()}
                        <small style={{display:'block'}}>{date || fy || 'All years'} · {p.status==='open'?'To date':'Lifetime'} metrics</small>
                        <small>{result.rr && 'Plan 1:'+result.rr+' '}{result.r && maskVal(result.r+'R ')}{result.roi && maskVal('ROI '+result.roi+'%')}</small>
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
                                  setFillEffect('reduce');
                                  setFillQty(''); setFillPrice(''); setFillFee(''); setFillTax('');
                                  setFillFunding(''); setFillAt(''); setFillLiq('taker');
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

          </div>
          {activeFillPosId && (() => {
            const target = logs.find((p) => p.id === activeFillPosId);
            if (!target) return null;
            const remaining = target.contractSnapshot.quantityMode === 'base_units' ? target.remainingUnits :
              toDecimalString(divDec(target.remainingUnits, target.contractSnapshot.unitsPerContract || '1', 12));
            const fullExit = fillEffect === 'close' || fillEffect === 'liquidation';
            return (
              <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'var(--surface-elevated)', border: '1px solid var(--border-strong)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' }}>
                <div style={{ width: '100%', fontSize: 12 }}>
                  <strong>Add Fill / Partial Exit:</strong> {target.contractSnapshot.venueSymbol} (Remaining: <strong>{target.remainingUnits}</strong> @ Avg <strong>{target.avgEntryPrice}</strong>)
                </div>
                <div>
                  <label className="tdp-label">Action</label>
                  <select className="tdp-select" value={fillEffect} onChange={(e) => { setFillQty(''); setFillEffect(e.target.value as typeof fillEffect); }}>
                    <option value="add">Scale-In (Add)</option>
                    <option value="reduce">Partial Close</option>
                    <option value="close">Close Full</option>
                    <option value="liquidation">Liquidation</option>
                  </select>
                </div>
                <div>
                  <label className="tdp-label">Quantity ({target.contractSnapshot.quantityMode})</label>
                  <input className="tdp-input tdp-input--mono" value={fullExit ? remaining : fillQty} readOnly={fullExit} onChange={(e) => setFillQty(e.target.value)} style={{ width: 110 }} />
                </div>
                <div>
                  <label className="tdp-label">Actual fee</label>
                  <input className="tdp-input" value={fillFee} onChange={e => setFillFee(e.target.value)} placeholder="Auto" />
                </div>
                <div>
                  <label className="tdp-label">Actual fee tax</label>
                  <input className="tdp-input" value={fillTax} onChange={e => setFillTax(e.target.value)} placeholder="Auto" />
                </div>
                <div>
                  <label className="tdp-label">New funding only (- paid / + received)</label>
                  <input className="tdp-input" value={fillFunding} onChange={e => setFillFunding(e.target.value)} placeholder="Exclude existing ledger entries" />
                </div>
                <div>
                  <label className="tdp-label">Fill time (IST, defaults to now)</label>
                  <input type="datetime-local" className="tdp-input" value={fillAt} onChange={e => setFillAt(e.target.value)} />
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
                      rawQty: fullExit ? remaining : fillQty,
                      price: fillPrice,
                      executedAtUtc: fillAt ? new Date(fillAt + ':00+05:30').toISOString() : new Date().toISOString(),
                      signedFunding: fillFunding,
                      sourceTimezone: 'Asia/Kolkata',
                      liquidity: fillLiq, actualFee: fillFee || undefined, actualTax: fillTax || undefined,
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
                <button type="button" className="btn btn-secondary" onClick={() => setActiveFillPosId(null)}>Cancel</button>
              </div>
            );
          })()}
        </div>
        </div>
        );
      })()}

      {/* CALENDAR — exact same UI & views as Indian Markets TradingCalendar.tsx */}
      {tab === 'calendar' && (
        <GlobalMarketsCalendar
          daily={daily}
          allPositions={allPositions}
          accountMap={accountMap}
          rates={rates.current}
          isPnlVisible={isPnlVisible}
          fyFilter={fy}
          defaultCurrency={settlement}
          onOpenDateInLogs={(dateKey) => {
            resetLogs();
            setDate(dateKey);
            onLogs();
          }}
        />
      )}

      {/* DAY BOOK */}
      {tab === 'daybook' && (
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong>Day Book & Session Notes</strong>
          {scopedPositions.filter((p) => p.notes || p.psychology).length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>
              Add notes or psychology remarks when logging a {marketLabel} trade — they automatically appear here grouped by IST date.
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
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>No tagged mistakes or losing {marketLabel} trades yet.</p>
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
        const byStrat = new Map<string, { name: string; count: number; wins: number; losses: number; cur: string; winSum: number; lossSum: number; net: number }>();
        for (const p of period) {
          const name = p.strategy?.trim() || 'Untagged';
          const key = `${name}|${p.currency}`;
          const row = byStrat.get(key) || { name, count: 0, wins: 0, losses: 0, cur: p.currency, winSum: 0, lossSum: 0, net: 0 };
          const n = Number(p.realizedNet);
          row.count += 1;
          if (n > 0) { row.wins += 1; row.winSum += n; }
          else if (n < 0) { row.losses += 1; row.lossSum += Math.abs(n); }
          row.net += n;
          byStrat.set(key, row);
        }
        const rows = [...byStrat.values()].sort((a, b) => b.net - a.net);
        const totalStratTrades = period.length;
        const totalStratWins = period.filter((p) => Number(p.realizedNet) > 0).length;
        const stratWr = totalStratTrades > 0 ? ((totalStratWins / totalStratTrades) * 100).toFixed(1) : '0.0';
        const stratNetByCur = new Map<string, number>();
        for (const p of period) {
          stratNetByCur.set(p.currency, (stratNetByCur.get(p.currency) ?? 0) + (Number(p.realizedNet) || 0));
        }
        const stratNetText = stratNetByCur.size
          ? [...stratNetByCur.entries()].map(([cur, v]) => `${v >= 0 ? '+' : ''}${v.toFixed(2).replace(/\.?0+$/, '')} ${cur}`).join(' · ')
          : `0 ${settlement}`;
        const stratPrimaryNet = stratNetByCur.size ? [...stratNetByCur.values()][0] : 0;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="dashboard-metric-group-grid">
              <div className="glass-card metric-card">
                <div className="metric-title">Saved Setups</div>
                <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{gmSetups.length}</div>
                <div className="metric-subtext">Available in Log trade</div>
              </div>
              <div className="glass-card metric-card">
                <div className="metric-title">Total Trades</div>
                <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{totalStratTrades}</div>
                <div className="metric-subtext">{totalStratWins} wins</div>
              </div>
              <div className="glass-card metric-card">
                <div className="metric-title">Win Rate</div>
                <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{stratWr}%</div>
                <div className="metric-subtext">Selected period</div>
              </div>
              <div className="glass-card metric-card">
                <div className="metric-title">Net P&amp;L</div>
                <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums', color: !isPnlVisible ? 'var(--text-main)' : stratPrimaryNet >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>{maskVal(stratNetText)}</div>
                <div className="metric-subtext">Across setups</div>
              </div>
            </div>
            {/* Add / Manage Setups (appears as quick-pick in Log trade) */}
            <form
              className="glass-card"
              style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}
              onSubmit={(e) => {
                e.preventDefault();
                const name = newSetupName.trim();
                if (!name) return;
                if (gmSetups.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
                  setFeedback({ kind: 'err', text: `Setup "${name}" already exists.` });
                  return;
                }
                saveGmSetups([{ id: `gm_setup_${Date.now()}`, name, rules: newSetupRules.trim() || undefined }, ...gmSetups]);
                setNewSetupName('');
                setNewSetupRules('');
                setFeedback({ kind: 'ok', text: `Saved setup "${name}" — now selectable in Log trade.` });
              }}
            >
              <div>
                <label className="tdp-label">New Setup Name</label>
                <input className="tdp-input" placeholder="e.g. Liquidity Sweep" value={newSetupName} onChange={(e) => setNewSetupName(e.target.value)} required />
              </div>
              <div style={{ flex: '1 1 220px' }}>
                <label className="tdp-label">Entry Rules (Optional)</label>
                <input className="tdp-input" placeholder="e.g. 15m reclaim + volume spike" value={newSetupRules} onChange={(e) => setNewSetupRules(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary"><Plus size={14} /> Add Setup</button>
            </form>

            {gmSetups.length > 0 && (
              <div className="glass-card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {gmSetups.map((s) => (
                  <span
                    key={s.id}
                    title={s.rules || s.name}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12,
                      padding: '4px 10px', borderRadius: 9999,
                      background: 'var(--surface-elevated)', border: '1px solid var(--border)',
                    }}
                  >
                    <strong>{s.name}</strong>
                    {s.rules && <small style={{ color: 'var(--dim)' }}>· {s.rules}</small>}
                    <button
                      type="button"
                      aria-label={`Remove setup ${s.name}`}
                      style={{ border: 'none', background: 'transparent', color: 'var(--loss)', cursor: 'pointer', padding: 0 }}
                      onClick={() => saveGmSetups(gmSetups.filter((x) => x.id !== s.id))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="glass-card table-container" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong>Setup Performance</strong>
              {rows.length === 0 ? (
                <p style={{ fontSize: 13, color: 'var(--muted)' }}>Log trades with a Setup name to compare win rate, profit factor and net P&L.</p>
              ) : (
                <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr><th>Setup</th><th>Currency</th><th>Trades</th><th>Win Rate</th><th>Avg Win</th><th>Avg Loss</th><th>Profit Factor</th><th>Net P&L</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={`${r.name}|${r.cur}`}>
                        <td><strong>{r.name}</strong></td>
                        <td>{r.cur}</td>
                        <td>{r.count} ({r.wins}W / {r.losses}L)</td>
                        <td>{((r.wins / r.count) * 100).toFixed(1)}%</td>
                        <td style={{ color: 'var(--profit)' }}>{r.wins ? maskVal((r.winSum / r.wins).toFixed(2)) : '—'}</td>
                        <td style={{ color: 'var(--loss)' }}>{r.losses ? maskVal(`-${(r.lossSum / r.losses).toFixed(2)}`) : '—'}</td>
                        <td>{r.lossSum > 0 ? (r.winSum / r.lossSum).toFixed(2) : r.winSum > 0 ? '∞' : '0.00'}</td>
                        <td style={{ color: r.net >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                          {maskVal(`${r.net.toFixed(4).replace(/\.?0+$/, '')} ${r.cur}`)}
                          {(() => {
                            const approx = formatApproxInr(r.net.toFixed(4), r.cur, rates.current);
                            return approx ? <div style={{ fontSize: 10, color: 'var(--dim)', fontWeight: 400 }}>{maskVal(approx)}</div> : null;
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAXATION (Accountant-Ready FY Summary) */}
      {tab === 'taxation' && (() => {
        const selectedYears=new Set([...years.map(y=>y.fy),...scopedCashEvents.filter(e=>e.type.startsWith('funding_')).map(e=>getIstFinancialYear(toIstDateString(e.occurredAtUtc)))]);
        const rows=[...selectedYears].filter(y=>!fy||y===fy).sort().reverse().flatMap(y=>
          totals(years.filter(r=>r.fy===y).map(r=>r.position),scopedCashEvents.filter(e=>getIstFinancialYear(toIstDateString(e.occurredAtUtc))===y))
            .map(r=>({...r,fy:y})));
        const exportRows=[['IST FY','Currency','Positions','Gross','Fees','Fee tax','Funding','Rebates','Net'],
          ...rows.map(r=>[r.fy,r.cur,r.count,r.gross,r.fees,r.tax,r.funding,r.rebates,r.net])];
        return (
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong>Financial year by execution date (IST)</strong>
              {years.some(r=>r.fallback && (!fy||r.fy===fy)) && <small role="alert">Incomplete fill history. Unallocated amounts use the closing date or opening date for open positions.</small>}
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: 12 }}
                onClick={() => downloadTextFile(scope + '-tax-export.csv', exportRows.map(row=>row.map(csvEscapeCell).join(',')).join('\n'), 'text/csv;charset=utf-8')}
              >
                <Download size={13} /> Export FY CSV
              </button>
            </div>
            <p style={{ fontSize: 11, color: 'var(--warning)' }}>
              Informational statement for your CA/accountant review — does NOT claim tax classification, Indian legality, or fixed tax liability. TDS/withholding is tracked separately in Ledger.
            </p>
            {rows.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--muted)' }}>No {marketLabel} positions recorded yet.</p>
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
                      <td>{maskVal(r.gross)}</td>
                      <td>{maskVal(r.fees)}</td>
                      <td>{maskVal(r.tax)}</td>
                      <td>{maskVal(r.funding)}</td>
                      <td style={{ color: Number(r.net) >= 0 ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                        {maskVal(`${r.net} ${r.cur}`)}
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
          {/* Broker Ledger vs Bank Ledger switch (matches Indian Markets Ledger) */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div className="pt-switch" role="tablist" aria-label="Ledger view">
              <button type="button" role="tab" aria-pressed={ledgerView === 'broker'} onClick={() => setLedgerView('broker')}>
                Broker Ledger
              </button>
              <button type="button" role="tab" aria-pressed={ledgerView === 'bank'} onClick={() => setLedgerView('bank')}>
                Bank Ledger (INR)
              </button>
            </div>
          </div>

          {ledgerView === 'bank' ? (() => {
            const totalDepositsInr = bankEntries.filter((e) => e.type === 'deposit').reduce((s, e) => s + e.amountInr, 0);
            const totalWithdrawalsInr = bankEntries.filter((e) => e.type === 'withdrawal').reduce((s, e) => s + e.amountInr, 0);
            const totalExpensesInr = bankEntries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amountInr, 0);
            const netDeployedInr = totalDepositsInr - totalWithdrawalsInr;
            return (
              <>
                <div className="dashboard-metric-group-grid">
                  <div className="glass-card metric-card">
                    <div className="metric-title">Total Deposited</div>
                    <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{maskVal(`₹${totalDepositsInr.toLocaleString('en-IN')}`)}</div>
                    <div className="metric-subtext">Bank → Exchange</div>
                  </div>
                  <div className="glass-card metric-card">
                    <div className="metric-title">Total Withdrawn</div>
                    <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--color-win)' }}>{maskVal(`₹${totalWithdrawalsInr.toLocaleString('en-IN')}`)}</div>
                    <div className="metric-subtext">Exchange → Bank</div>
                  </div>
                  <div className="glass-card metric-card">
                    <div className="metric-title">Net Capital Deployed</div>
                    <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{maskVal(`₹${netDeployedInr.toLocaleString('en-IN')}`)}</div>
                    <div className="metric-subtext">Deposits − Withdrawals</div>
                  </div>
                  <div className="glass-card metric-card">
                    <div className="metric-title">Subscriptions / Expenses</div>
                    <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--color-loss)' }}>{maskVal(`₹${totalExpensesInr.toLocaleString('en-IN')}`)}</div>
                    <div className="metric-subtext">Tools & platform fees</div>
                  </div>
                </div>
                <form
                  className="glass-card"
                  style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const amt = Number(bankAmount);
                    if (!Number.isFinite(amt) || amt <= 0) return;
                    saveBankEntries([
                      { id: `gm_bank_${Date.now()}`, date: bankDate, type: bankType, amountInr: amt, note: bankNote.trim() },
                      ...bankEntries,
                    ]);
                    setBankAmount('');
                    setBankNote('');
                    setFeedback({ kind: 'ok', text: 'Bank ledger entry saved (isolated from Indian Markets).' });
                  }}
                >
                  <div><label className="tdp-label">Date (IST)</label><input className="tdp-input" type="date" required value={bankDate} onChange={(e) => setBankDate(e.target.value)} /></div>
                  <div>
                    <label className="tdp-label">Type</label>
                    <select className="tdp-select" value={bankType} onChange={(e) => setBankType(e.target.value as 'deposit' | 'withdrawal' | 'expense')}>
                      <option value="deposit">Deposit to Exchange</option>
                      <option value="withdrawal">Withdrawal to Bank</option>
                      <option value="expense">Subscription / Tool Expense</option>
                    </select>
                  </div>
                  <div><label className="tdp-label">Amount (INR ₹)</label><input className="tdp-input tdp-input--mono" type="number" step="0.01" min="0" placeholder="e.g. 25000" required value={bankAmount} onChange={(e) => setBankAmount(e.target.value)} /></div>
                  <div><label className="tdp-label">Note / Bank Ref</label><input className="tdp-input" placeholder="UPI / IMPS / Note" value={bankNote} onChange={(e) => setBankNote(e.target.value)} /></div>
                  <button type="submit" className="btn btn-primary">Add Entry</button>
                </form>
                <div className="glass-card table-container">
                  <table className="custom-table" style={{ width: '100%' }}>
                    <thead><tr><th>Date</th><th>Type</th><th>Amount (INR)</th><th>Note</th><th /></tr></thead>
                    <tbody>
                      {bankEntries.map((e) => (
                        <tr key={e.id}>
                          <td>{e.date}</td>
                          <td style={{ textTransform: 'capitalize' }}>{e.type === 'deposit' ? 'Deposit to Exchange' : e.type === 'withdrawal' ? 'Withdrawal to Bank' : 'Expense / Subscription'}</td>
                          <td style={{ color: e.type === 'withdrawal' ? 'var(--profit)' : 'var(--loss)', fontWeight: 600 }}>
                            {maskVal(`${e.type === 'withdrawal' ? '+' : '−'}₹${e.amountInr.toLocaleString('en-IN')}`)}
                          </td>
                          <td>{e.note}</td>
                          <td>
                            {confirmDeleteBankId === e.id ? (
                              <span style={{ display: 'inline-flex', gap: 4 }}>
                                <button type="button" className="btn btn-secondary" style={{ fontSize: 10, padding: '2px 6px', color: 'var(--loss)' }} onClick={() => { saveBankEntries(bankEntries.filter((x) => x.id !== e.id)); setConfirmDeleteBankId(null); }}>Confirm</button>
                                <button type="button" className="btn btn-secondary" style={{ fontSize: 10, padding: '2px 6px' }} onClick={() => setConfirmDeleteBankId(null)}>Cancel</button>
                              </span>
                            ) : (
                              <button type="button" className="btn btn-secondary" style={{ fontSize: 10, padding: '2px 6px' }} onClick={() => setConfirmDeleteBankId(e.id)}>Delete</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {bankEntries.length === 0 && <p style={{ fontSize: 13, color: 'var(--muted)' }}>No INR bank ledger entries yet.</p>}
                </div>
              </>
            );
          })() : (
          <>
          {!effectiveAccount && (
            <div className="glass-card" style={{ padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <strong style={{ fontSize: 14 }}>No Exchange Account Linked Yet</strong>
              <p style={{ fontSize: 13, color: 'var(--muted)', maxWidth: 460 }}>
                Create or select a Perpetual Futures exchange account in <strong>Accounts</strong> (or <strong>Settings → Perpetual Futures</strong>) to track deposits, withdrawals, funding, TDS, and wallet balance.
              </p>
            </div>
          )}
          {effectiveAccount && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '2px 4px' }}>
                <VenueLogo venue={effectiveAccount} size={24} />
                <strong style={{ fontSize: 14 }}>{effectiveAccount.venueName} — {effectiveAccount.nickname}</strong>
                <span style={{ fontSize: 11, color: 'var(--dim)' }}>({effectiveAccount.accountCurrency})</span>
              </div>
              {(() => {
                const wb = computeWalletBalance(
                  scopedCashEvents.filter((c) => c.accountId === effectiveAccount.id),
                  effectiveAccount.accountCurrency,
                  period.filter(p => p.accountId === effectiveAccount.id)
                );
                const approx = formatApproxInr(wb.balance, effectiveAccount.accountCurrency, rates.current);
                return (
                  <div className="dashboard-metric-group-grid" style={{ width: '100%' }}>
                    <div className="glass-card metric-card">
                      <div className="metric-title">{fy ? 'FY Net Change' : 'Closing Balance'} · {effectiveAccount.accountCurrency}</div>
                      <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{maskVal(`${wb.balance} ${effectiveAccount.accountCurrency}`)}</div>
                      <div className="metric-subtext">{approx ? maskVal(approx) : 'Incl. realized P&L'}</div>
                    </div>
                    <div className="glass-card metric-card">
                      <div className="metric-title">Net Funding</div>
                      <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{maskVal(wb.fundingNet)}</div>
                      <div className="metric-subtext">{scopedCashEvents.filter(e=>e.accountId===effectiveAccount.id && e.type.startsWith('funding_') && !e.positionId).length} unallocated</div>
                    </div>
                    <div className="glass-card metric-card">
                      <div className="metric-title">TDS (Separate)</div>
                      <div className="metric-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{maskVal(wb.tdsWithheld)}</div>
                      <div className="metric-subtext">Withholding balance</div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {effectiveAccount && (
            <form onSubmit={handleAddWalletEvent} className="glass-card" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
              <div>
                <label className="tdp-label">Date (IST)</label>
                <input className="tdp-input" type="date" required value={walletDate} onChange={e => setWalletDate(e.target.value)} />
              </div>
              <div>
                <label className="tdp-label">Event Type</label>
                <select className="tdp-select" value={walletType} onChange={(e) => setWalletType(e.target.value as CashEventType)}>
                  <option value="opening_balance">Opening Balance</option>
                  <option value="deposit">Deposit</option>
                  <option value="withdrawal">Withdrawal</option>
                  <option value="funding_received">Funding Received</option>
                  <option value="funding_paid">Funding Paid</option>
                  <option value="tds_withholding">TDS / Withholding</option>
                  <option value="manual_adjustment">Subscription / Tool Expense / Adjustment</option>
                </select>
              </div>
              <div>
                <label className="tdp-label">Time (IST)</label>
                <input type="time" required className="tdp-input" value={walletTime} onChange={e=>setWalletTime(e.target.value)}/>
              </div>
              {isFunding && <label className="tdp-label">Link new funding to trade
                <select className="tdp-select" value={fundingId} onChange={e=>setFundingId(e.target.value)}>
                  <option value="">Unallocated (wallet only)</option>
                  {allPositions.filter(p=>p.accountId===effectiveAccount.id).map(p=>
                    <option key={p.id} value={p.id}>{p.contractSnapshot.venueSymbol} {p.direction} {new Date(p.openedAtUtc).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} @ {p.avgEntryPrice}</option>)}
                </select>
              </label>}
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
          {effectiveAccount && <div className="glass-card table-container">
            <h3 style={{fontSize:14,marginBottom:12}}>Wallet activity</h3>
            <table className="custom-table" style={{width:'100%'}}>
              <thead><tr><th>Date (IST)</th><th>Event</th><th>Amount</th><th>Note</th></tr></thead>
              <tbody>
                {scopedCashEvents.filter(e => e.accountId === effectiveAccountId)
                  .sort((a,b) => Date.parse(b.occurredAtUtc) - Date.parse(a.occurredAtUtc))
                  .map(e => <tr key={e.id}>
                    <td>{toIstDateString(e.occurredAtUtc)}</td>
                    <td style={{textTransform:'capitalize'}}>{e.type.replaceAll('_',' ')}</td>
                    <td>{maskVal(e.amount + ' ' + e.currency)}</td><td>{e.reason} {e.type.startsWith('funding_') && (e.positionId ?
                    'Linked '+(allPositions.find(p=>p.id===e.positionId)?.contractSnapshot.venueSymbol ?? e.positionId) : 'Unallocated')}</td>
                    <td>
                      {confirmDeleteWalletId === e.id ? (
                        <span style={{ display: 'inline-flex', gap: 4 }}>
                          <button type="button" className="btn btn-secondary" style={{ fontSize: 10, padding: '2px 6px', color: 'var(--loss)' }} onClick={() => { store.deleteCashEvent(e.id); setConfirmDeleteWalletId(null); }}>Confirm</button>
                          <button type="button" className="btn btn-secondary" style={{ fontSize: 10, padding: '2px 6px' }} onClick={() => setConfirmDeleteWalletId(null)}>Cancel</button>
                        </span>
                      ) : (
                        <button type="button" className="btn btn-secondary" style={{fontSize:10,padding:'2px 6px'}} onClick={()=>setConfirmDeleteWalletId(e.id)}>Delete</button>
                      )}
                    </td>
                  </tr>)}
              </tbody>
            </table>
            {!scopedCashEvents.some(e => e.accountId === effectiveAccountId) && <p>No wallet events for this selection.</p>}
          </div>}
          </>
          )}
        </div>
      )}

      {/* BROKERS & ACCOUNTS (One-Time Master Setup) */}
      {tab === 'accounts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Reporting FX Rate Master Setting (moved off Dashboard) */}
          <div className="glass-card" style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
            <div style={{ width: '100%', fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>
              One-Time Master Setup: Reporting FX Rate (for ≈ ₹ INR display)
            </div>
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
                const error = useGlobalMarketsStore.getState().lastActionError;
                if (error) return setFeedback({ kind: 'err', text: error });
                setFxRate('');
                setFeedback({ kind: 'ok', text: `Saved manual ${fxFrom.toUpperCase()}→INR reporting rate.` });
              }}
            >
              Save Reporting FX Rate
            </button>
          </div>
          <form onSubmit={handleCreateAccount} className="glass-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
            <div>
              <label className="tdp-label">Venue Template</label>
              <select
                className="tdp-select"
                value={venueTemplateId}
                onChange={(e) => {
                  const id = e.target.value;
                  setVenueTemplateId(id);
                  setLogoDataUrl(undefined);
                  const tpl = VENUE_TEMPLATES.find((v) => v.id === id);
                  if (tpl) {
                    setVenueName(tpl.name);
                    setAccCurrency(tpl.defaultCurrency);
                    setAccTimezone(tpl.defaultTimezone);
                  }
                }}
              >
                {VENUE_TEMPLATES.filter((v) => v.marketType === scope).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({marketLabel})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="tdp-label"><VenueLogo venue={{venueName, logoDataUrl}} size={20} /> Display Name</label>
              <input className="tdp-input" value={venueName} onChange={(e) => setVenueName(e.target.value)} required />
            </div>
            <div>
              <label className="tdp-label">Account Nickname</label>
              <input className="tdp-input" placeholder="e.g. Main Futures" value={nickname} onChange={(e) => setNickname(e.target.value)} required />
            </div>
            <div>
              <label className="tdp-label">Currency</label>
              <select className="tdp-select" value={accCurrency} onChange={e=>setAccCurrency(e.target.value)}>
                {venueTemplateId !== 'delta_india' && <option>USDT</option>}
                <option>INR</option>
                {venueTemplateId === 'custom_perp' && <option>USD</option>}
              </select>
            </div>
            <div>
              <label className="tdp-label">Timezone</label>
              <input className="tdp-input" value={accTimezone} onChange={(e) => setAccTimezone(e.target.value)} required />
            </div>
            <div>
              <label className="tdp-label">Logo (&lt;128KB)</label>
              <input className="tdp-input" type="file" key={venueTemplateId} accept="image/png,image/webp,image/jpeg" onChange={handleLogoFile} style={{ paddingTop: 6 }} />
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
                    <VenueLogo venue={acc} size={28} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{acc.venueName} — {acc.nickname}</div>
                      <div style={{ fontSize: 11, color: 'var(--dim)' }}>{acc.marketType} • {acc.accountCurrency} • {acc.timezone}</div>
                    </div>
                  </div>
                  <button type="button" className="btn btn-secondary" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => store.archiveAccount(acc.id, !acc.archived)}>
                    <Archive size={12} /> {acc.archived ? 'Restore' : 'Archive'}
                  </button>
                </div>
                <FeeEditor account={acc}/>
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
              onClick={() => downloadTextFile('global-markets-positions.csv', exportPositionsToCsv(period), 'text/csv;charset=utf-8')}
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
            <strong style={{ fontSize: 13 }}>CSV Import Preview</strong>
            <small>Use one complete statement starting flat. For metals or custom contracts, set the symbol and multiplier in Log Trade first. Fills are matched by symbol within this file. Funding links to one matching open trade within the file. Unmatched payments stay in the wallet.</small>
            {effectiveAccount && csvText.trim() && <label><input type="checkbox" checked={confirmedAccount === statementKey}
              onChange={e => setConfirmedAccount(e.target.checked ? statementKey : '')}/> Only linear perpetual fills and funding for {effectiveAccount.nickname} ({effectiveAccount.accountCurrency}). {resolvedContract.venueSymbol} quantity in {resolvedContract.quantityMode === 'contracts' ? 'contracts x ' + resolvedContract.unitsPerContract : resolvedContract.baseUnit}</label>}
            {csvPreview.rows.filter(r => r.error).slice(0, 3).map(r => <small role="alert" key={r.lineNumber}>Line {r.lineNumber} - {r.error}</small>)}
            <textarea
              className="tdp-input"
              rows={5}
              style={{ height: 'auto', padding: 10, fontFamily: 'var(--font-mono)', fontSize: 12 }}
              placeholder={GENERIC_SAMPLE_CSV} value={csvText}
              onChange={(e) => { setCsvText(e.target.value); setConfirmedAccount(''); }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                Valid: <strong>{csvPreview.validCount}</strong> • Duplicates: <strong>{csvPreview.duplicateCount}</strong> • Errors: <strong>{csvPreview.errorCount}</strong>
              </span>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!effectiveAccount || confirmedAccount !== statementKey || csvPreview.errorCount > 0 || csvPreview.validCount === 0}
                onClick={() => {
                  if (!effectiveAccount) return;
                  const now = new Date().toISOString();
                  const fundingRows = csvPreview.rows.filter(r=>!r.error && !r.duplicate && r.rowType==='funding');
                  const newCash = fundingRows
                    .map((r) => ({
                      id: 'gm_imp_ce_' + crypto.randomUUID(),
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
                  let statement;
                  try {
                    statement = buildStatement(csvPreview.rows, effectiveAccount, effectiveFee,
                      [resolvedContract, ...store.contracts.filter(c => c.venueId === effectiveAccount.venueId), ...quickTemplates], now);
                  } catch (error) {
                    setFeedback({ kind: 'err', text: error instanceof Error ? error.message : 'Invalid CSV.' });
                    return;
                  }
                  const linkedCash=newCash.map((event,i)=>{
                    const positionId=matchFunding(statement.positions,fundingRows[i].symbol,event.occurredAtUtc);
                    return {...event,positionId,separateFunding:!!positionId};
                  });
                  const newFills = statement.fills;
                  store.recordImportBatch(
                    {
                      accountId: effectiveAccount.id,
                      fileName: 'pasted-statement.csv',
                      fillCount: newFills.length,
                      cashEventCount: newCash.length,
                      skippedDuplicates: csvPreview.duplicateCount,
                    },
                    newFills,
                    linkedCash,
                    statement.positions
                  );
                  if (useGlobalMarketsStore.getState().lastActionError) return;
                  setConfirmedAccount(''); setCsvText('');
                  setFeedback({ kind: 'ok', text: `Imported ${newFills.length} fills & ${newCash.length} funding rows (${csvPreview.duplicateCount} duplicates skipped).` });
                }}
              >
                Import Statement
              </button>
            </div>
            {store.importBatches.some(b => b.accountId === effectiveAccountId) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                <strong style={{ fontSize: 12 }}>Recent Import Batches</strong>
                {store.importBatches.filter(b => b.accountId === effectiveAccountId).map((b) => (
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
            <strong style={{ fontSize: 13 }}>Restore Perpetual Futures Backup (Rejects Legacy / Cross-User Files)</strong>
            <textarea
              className="tdp-input"
              rows={4}
              placeholder="Paste perpetual-futures-backup-v1.json contents here..."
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
                <Upload size={14} /> Merge Into Perpetual Futures
              </button>
            </div>
            {backupPreviewMsg && <div style={{ fontSize: 12, color: 'var(--muted)' }}>{backupPreviewMsg}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
