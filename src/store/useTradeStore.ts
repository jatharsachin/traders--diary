import { createStartupSafetySnapshot, writeLocalBatch } from '../utils/safetySnapshot';
import type { ExtendedSubscriptionSnapshot } from '../utils/subscriptionFlow';
import { tradeAllowance, canCreateBrokerAccount, canPerformAction, assertWriteAllowed, type SubscriptionAction } from '../utils/subscriptionEntitlements';
import { setStorageUser } from '../utils/userScopedStorage';
import { create } from 'zustand';
import type { 
  Trade, Setup, Broker, CapitalAdjustment, Investment, BrokerAccount, BankAccount, 
  SubscriptionExpense, BankTransaction, BrokerChargesConfig, DailyContractNote, DailyNote 
} from '../types';
import { 
  beginCloudPull, syncTradeBatch, isCloudWriteAllowed, syncTradeToCloud, fetchTradesFromCloud, syncMetaToCloud,
  getSupabaseClient, fetchMetaBatchFromCloud
} from '../utils/supabaseClient';
import { getFinancialYear } from '../utils/fyHelper';
import { toast } from '../utils/toast';
import { getYahooCandidateTickers } from '../utils/yahooSymbolMap';
import { computeRiskReward } from '../utils/riskReward';
import { getExpiryKind } from '../utils/expiryHelper';

const getCurrentLiveFY = () => {
  const today = new Date().toISOString().split('T')[0];
  return getFinancialYear(today);
};

const checkFYAndConfirm = (targetFY: string, actionType: string): boolean => {
  const currentLive = getCurrentLiveFY();
  if (targetFY !== currentLive) {
    return window.confirm(`Warning: You are performing a ${actionType} action in a historical/non-current financial year (${targetFY}). Are you sure you want to proceed?`);
  }
  return true;
};

const notifyFYSave = (targetFY: string) => {
  const currentLive = getCurrentLiveFY();
  if (targetFY !== currentLive) {
    setTimeout(() => {
      toast.success(`Data successfully saved for Financial Year ${targetFY}!`);
    }, 100);
  }
};

interface TradeStore {
  trades: Trade[];
  setups: Setup[];
  baseCapital: number;
  capitalAdjustments: CapitalAdjustment[];
  theme: 'dark';
  setBaseCapital: (capital: number) => void;
  toggleTheme?: () => void;
  setTheme?: (theme?: string) => void;
  addTrade: (tradeData: Omit<Trade, 'id' | 'grossPnL' | 'brokerage' | 'taxes' | 'netPnL' | 'roi' | 'actualRR' | 'isExpiryDay' | 'durationMinutes'>) => void;
  editTrade: (id: string, tradeData: Partial<Trade>) => void;
  deleteTrade: (id: string) => void;
  addSetup: (setup: Setup) => void;
  editSetup: (oldName: string, updatedSetup: Setup) => void;
  deleteSetup: (name: string) => void;
  addCapitalAdjustment: (adj: Omit<CapitalAdjustment, 'id'>) => void;
  deleteCapitalAdjustment: (id: string) => void;
  editCapitalAdjustment: (id: string, notes: string) => void;
  resetToMockData: (confirmation?: { confirmPhrase?: string }) => void;
  pullTradesFromCloud: () => Promise<boolean>;

  // Investments
  investments: Investment[];
  addInvestment: (invData: Omit<Investment, 'id'>) => void;
  editInvestment: (id: string, invData: Partial<Investment>) => void;
  deleteInvestment: (id: string) => void;
  exitInvestment: (id: string, exitPrice: number, exitDate: string, exitNotes: string, exitQty?: number) => void;
  updateInvestmentsList: (updatedList: Investment[]) => void;
  syncAllInvestmentPrices: () => Promise<{ updatedCount: number; failedSymbols: string[] }>;

  // Daily Contract Notes & Charges
  contractNotes: DailyContractNote[];
  addOrUpdateContractNote: (note: Omit<DailyContractNote, 'id' | 'totalCharges'>) => void;
  deleteContractNote: (id: string) => void;

  // Supabase SaaS Auth Settings
  access: ExtendedSubscriptionSnapshot | null;
  setAccess: (value: ExtendedSubscriptionSnapshot | null) => void;
  sessionUser: (Partial<import('@supabase/supabase-js').User> & { id: string }) | null;
  setSessionUser: (user: (Partial<import('@supabase/supabase-js').User> & { id: string }) | null) => void;
  signUpUser: (email: string, pass: string, metadata?: { first_name?: string; last_name?: string; mobile?: string }) => Promise<{ error: Error | null }>;
  signInUser: (email: string, pass: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signOutUser: () => Promise<{ error: Error | null }>;
  sendPasswordResetEmail: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (password: string) => Promise<{ error: Error | null }>;
  loadUserData: (userId: string) => void;

  // Privacy Settings
  isPnlVisible: boolean;
  togglePnlVisibility: () => void;

  // Day-End Notes (Daily Journal)
  dailyNotes: Record<string, DailyNote>;
  saveDailyNote: (date: string, noteData: Partial<DailyNote>) => void;
  deleteDailyNote: (date: string) => void;

  // Weekly Retrospectives
  weeklyRetrospectives: Record<string, string>;
  saveWeeklyRetrospective: (weekId: string, notes: string) => void;

  // Financial Year Filter
  selectedFY: string;
  setSelectedFY: (fy: string) => void;
  lockedFYs: string[];
  toggleLockFY: (fy: string) => void;
  clearFYData: (fy: string, confirmation?: { confirmPhrase?: string }) => void;
  noTradeDays: string[];
  toggleNoTradeDay: (date: string) => void;

  bulkImportTrades: (
    imported: Omit<Trade, 'id' | 'grossPnL' | 'brokerage' | 'taxes' | 'netPnL' | 'roi' | 'actualRR' | 'isExpiryDay' | 'durationMinutes'>[],
    overwrite: boolean,
    confirmation?: { confirmPhrase?: string; metadata?: Record<string, unknown> }
  ) => Promise<void>;

  // Profile and Broker settings
  userName: string;
  userAvatar: string;
  activeBrokers: Broker[];
  defaultBroker: Broker;
  setProfile: (name: string, avatar: string) => void;
  setActiveBrokers: (brokers: Broker[]) => void;
  setDefaultBroker: (broker: Broker) => void;

  // NEW MULTI-USER & BANK LEDGER PROPERTIES
  brokerAccounts: BrokerAccount[];
  bankAccounts: BankAccount[];
  subscriptionExpenses: SubscriptionExpense[];
  bankTransactions: BankTransaction[];
  brokerCharges: BrokerChargesConfig[];

  addBrokerAccount: (account: Omit<BrokerAccount, 'id'>) => void;
  editBrokerAccount: (id: string, accountData: Partial<BrokerAccount>) => void;
  deleteBrokerAccount: (id: string) => void;

  addBankAccount: (bank: Omit<BankAccount, 'id'>) => void;
  editBankAccount: (id: string, bankData: Partial<BankAccount>) => void;
  deleteBankAccount: (id: string) => void;

  addSubscriptionExpense: (expense: Omit<SubscriptionExpense, 'id'>) => void;
  editSubscriptionExpense: (id: string, expenseData: Partial<SubscriptionExpense>) => void;
  deleteSubscriptionExpense: (id: string) => void;

  updateBrokerCharges: (charges: BrokerChargesConfig[]) => void;
  
  // Bank transaction direct adjustments
  addDirectBankTransaction: (tx: Omit<BankTransaction, 'id'>) => void;
  deleteDirectBankTransaction: (id: string) => void;
  editDirectBankTransaction: (id: string, txData: Partial<BankTransaction>) => void;
  transferBankFunds: (data: {
    fromBankId: string;
    toBankId: string;
    amount: number;
    date: string;
    time: string;
    notes?: string;
  }) => void;
}

const DEFAULT_SETUPS: Setup[] = [
  { name: 'EMA Crossover', description: 'Trading based on 9 and 15 EMA cross on 5-min chart' },
  { name: 'Support Reversal', description: 'Buying at key daily/weekly support levels' },
  { name: 'ORB Breakout', description: 'Opening Range Breakout of first 15 mins' },
  { name: 'VWAP Pullback', description: 'Entering on pullbacks to the VWAP line' },
  { name: 'Price Action Breakout', description: 'Trading flag and pole or cup and handle pattern breakouts' },
];

const DEFAULT_BROKER_ACCOUNTS: BrokerAccount[] = [
  { id: 'acc-1', broker: 'Zerodha', accountName: 'Sachin', startingCapital: 500000, active: true, startDate: '2026-04-01' },
  { id: 'acc-2', broker: 'Dhan', accountName: 'Sachin', startingCapital: 200000, active: true, startDate: '2026-04-01' },
  { id: 'acc-3', broker: 'Dhan', accountName: 'Rupali', startingCapital: 100000, active: true, startDate: '2026-11-12' },
];

const DEFAULT_BANK_ACCOUNTS: BankAccount[] = [
  { id: 'bank-1', bankName: 'SBI', accountHolderName: 'Sachin', startingBalance: 150000, active: true },
  { id: 'bank-2', bankName: 'HDFC', accountHolderName: 'Rupali', startingBalance: 80000, active: true },
];

const DEFAULT_BROKER_CHARGES: BrokerChargesConfig[] = [
  { broker: 'Zerodha', deliveryRatePct: 0, deliveryMaxFee: 0, intradayRatePct: 0.03, intradayMaxFee: 20, optionsFlatFee: 20, futuresRatePct: 0.03, futuresMaxFee: 20 },
  { broker: 'Groww', deliveryRatePct: 0.05, deliveryMaxFee: 20, intradayRatePct: 0.05, intradayMaxFee: 20, optionsFlatFee: 20, futuresRatePct: 0.05, futuresMaxFee: 20 },
  { broker: 'Angel One', deliveryRatePct: 0, deliveryMaxFee: 0, intradayRatePct: 0.03, intradayMaxFee: 20, optionsFlatFee: 20, futuresRatePct: 0.03, futuresMaxFee: 20 },
  { broker: 'Upstox', deliveryRatePct: 0.1, deliveryMaxFee: 20, intradayRatePct: 0.05, intradayMaxFee: 20, optionsFlatFee: 20, futuresRatePct: 0.05, futuresMaxFee: 20 },
  { broker: 'Fyers', deliveryRatePct: 0, deliveryMaxFee: 0, intradayRatePct: 0.03, intradayMaxFee: 20, optionsFlatFee: 20, futuresRatePct: 0.03, futuresMaxFee: 20 },
  { broker: 'Dhan', deliveryRatePct: 0, deliveryMaxFee: 0, intradayRatePct: 0.03, intradayMaxFee: 20, optionsFlatFee: 20, futuresRatePct: 0.03, futuresMaxFee: 20 },
  { broker: 'Kotak Neo', deliveryRatePct: 0, deliveryMaxFee: 0, intradayRatePct: 0, intradayMaxFee: 0, optionsFlatFee: 20, futuresRatePct: 0.03, futuresMaxFee: 20 },
  { broker: 'Other', deliveryRatePct: 0.1, deliveryMaxFee: 20, intradayRatePct: 0.03, intradayMaxFee: 20, optionsFlatFee: 20, futuresRatePct: 0.03, futuresMaxFee: 20 },
];

const DEFAULT_SUBSCRIPTION_EXPENSES: SubscriptionExpense[] = [
  { id: 'sub-1', name: 'Tradetron Algo Basic', amount: 1200, date: '2026-06-01', paymentSource: 'Bank', bankAccountId: 'bank-1', notes: 'Monthly algo platform fee', frequency: 'Monthly' },
  { id: 'sub-2', name: 'Sensibull Options Pro', amount: 800, date: '2026-06-05', paymentSource: 'Broker', brokerAccountId: 'acc-1', notes: 'Options analysis subscription', frequency: 'Monthly' },
];

// Helper to compute calculated fields for a trade
const computeTradeCalculations = (
  trade: Omit<Trade, 'id' | 'grossPnL' | 'brokerage' | 'taxes' | 'netPnL' | 'roi' | 'actualRR' | 'isExpiryDay' | 'durationMinutes'> & {
    strikePrice?: number;
    optionType?: 'CE' | 'PE' | 'None';
    setupType?: 'Breakout' | 'Pullback' | 'Reversal' | 'Range Bound' | 'None';
    useManualCharges?: boolean;
    manualBrokerage?: number;
    manualTaxes?: number;
    holdingType?: 'Short Term' | 'Long Term';
    broker?: Broker;
    brokerage?: number;
    taxes?: number;
  }
) => {
  const { date, entryTime, exitTime, exitDate, action, qty, entryPrice, exitPrice, stopLoss } = trade;

  // 1. Expiry Day Detection based on official NSE/BSE expiry calendar
  const isExpiryDay = getExpiryKind(trade.symbol, date) !== 'none';

  // 2. Holding Duration Calculation in Minutes
  let durationMinutes: number;
  const actualExitDate = exitDate || date;
  
  const getCleanTime = (t: string) => {
    if (!t) return '00:00';
    const trimmed = t.trim().toUpperCase();
    const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/);
    if (ampmMatch) {
      let hrs = parseInt(ampmMatch[1], 10);
      const mins = ampmMatch[2];
      const meridiem = ampmMatch[3];
      if (meridiem === 'PM' && hrs < 12) hrs += 12;
      if (meridiem === 'AM' && hrs === 12) hrs = 0;
      return `${String(hrs).padStart(2, '0')}:${mins}`;
    }
    const parts = trimmed.split(':');
    if (parts.length >= 2) {
      const hrs = parts[0].replace(/\D/g, '').padStart(2, '0');
      const mins = parts[1].replace(/\D/g, '').slice(0, 2).padStart(2, '0');
      return `${hrs}:${mins}`;
    }
    return '00:00';
  };

  const cleanEntryTime = getCleanTime(entryTime);
  const cleanExitTime = getCleanTime(exitTime);

  const entryDateTimeStr = `${date}T${cleanEntryTime}:00`;
  const exitDateTimeStr = `${actualExitDate}T${cleanExitTime}:00`;
  
  const entryDateObj = new Date(entryDateTimeStr);
  const exitDateObj = new Date(exitDateTimeStr);
  
  if (!isNaN(entryDateObj.getTime()) && !isNaN(exitDateObj.getTime())) {
    const diffMs = exitDateObj.getTime() - entryDateObj.getTime();
    durationMinutes = Math.max(0, Math.floor(diffMs / (1000 * 60)));
  } else {
    try {
      const entryParts = cleanEntryTime.split(':');
      const exitParts = cleanExitTime.split(':');
      const entryMins = parseInt(entryParts[0], 10) * 60 + parseInt(entryParts[1], 10);
      const exitMins = parseInt(exitParts[0], 10) * 60 + parseInt(exitParts[1], 10);
      
      let dayDiff = 0;
      if (actualExitDate && actualExitDate !== date) {
        const d1 = new Date(date);
        const d2 = new Date(actualExitDate);
        if (!isNaN(d1.getTime()) && !isNaN(d2.getTime())) {
          dayDiff = Math.max(0, Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)));
        }
      }
      
      durationMinutes = (dayDiff * 24 * 60) + exitMins - entryMins;
      if (durationMinutes < 0) durationMinutes = 0;
    } catch {
      durationMinutes = 0;
    }
  } 

  // Gross PnL (exact sum over valid partial exit legs where qty > 0 && price > 0)
  const validExitLegs = (trade.partialExits || []).filter(
    (leg) => leg && leg.qty > 0 && leg.price > 0
  );
  const totalPartialQty = validExitLegs.reduce((sum, leg) => sum + leg.qty, 0);
  const totalPartialVal = validExitLegs.reduce((sum, leg) => sum + leg.qty * leg.price, 0);
  const effectiveExitPrice = totalPartialQty > 0 ? totalPartialVal / totalPartialQty : exitPrice;

  const grossPnL =
    totalPartialQty > 0 && totalPartialQty === qty
      ? action === 'BUY'
        ? totalPartialVal - entryPrice * qty
        : entryPrice * qty - totalPartialVal
      : action === 'BUY'
      ? (effectiveExitPrice - entryPrice) * qty
      : (entryPrice - effectiveExitPrice) * qty;

  // Taxes & Brokerage: NEVER auto-calculate!
  // Brokerage and taxes are only recorded when manually entered or updated by the user (e.g. via Contract Notes / Calendar).
  let brokerage: number;
  let taxes: number;
  let totalCharges: number;

  if (trade.useManualCharges) {
    brokerage = Number(trade.manualBrokerage) || 0;
    taxes = Number(trade.manualTaxes) || 0;
    totalCharges = brokerage + taxes;
  } else if (trade.brokerage !== undefined || trade.taxes !== undefined) {
    // Preserve existing trade charges if already present on trade (for edit / 100% data safety)
    brokerage = Number(trade.brokerage) || 0;
    taxes = Number(trade.taxes) || 0;
    totalCharges = brokerage + taxes;
  } else {
    // Default for newly logged trades: 0 charges until user manually enters them.
    brokerage = 0;
    taxes = 0;
    totalCharges = 0;
  }
  const netPnL = grossPnL - totalCharges;

  // ROI: (Net PnL / Capital Deployed) * 100
  const capital = entryPrice * qty;
  const roi = capital > 0 ? (netPnL / capital) * 100 : 0;

  // Risk-to-Reward Ratio (directional; null when stopLoss is missing or risk is 0)
  const { actualRR, plannedRR } = computeRiskReward(
    action,
    entryPrice,
    effectiveExitPrice,
    stopLoss,
    trade.target
  );

  return {
    isExpiryDay,
    durationMinutes,
    grossPnL: Math.round(grossPnL * 100) / 100,
    brokerage: Math.round(brokerage * 100) / 100,
    taxes: Math.round(taxes * 100) / 100,
    netPnL: Math.round(netPnL * 100) / 100,
    roi: Math.round(roi * 100) / 100,
    actualRR,
    plannedRR,
  };
};

const updateBaseCapital = (accounts: BrokerAccount[]) => {
  return accounts.filter(a => a.active).reduce((sum, a) => sum + a.startingCapital, 0);
};

const importing = new Set<string>();
let pendingPull: { userId: string; token: symbol; promise: Promise<boolean> } | undefined;

function blockIfReadOnly(access: TradeStore["access"], action: SubscriptionAction): boolean {
  const guard = assertWriteAllowed(access, action);
  if (!guard.allowed) {
    toast.error(guard.reason || 'Read-Only Mode active.');
    return true;
  }
  return false;
}

export const useTradeStore = create<TradeStore>((set, get) => {
  const getMockInvestments = (): Investment[] => {
    return [];
  };

  // Helper to get user-scoped key
  const getScopedKey = (baseKey: string) => {
    try {
      const state = typeof get === 'function' ? get() : null;
      const userId = state?.sessionUser?.id;
      return userId ? `${baseKey}_${userId}` : baseKey;
    } catch {
      return baseKey;
    }
  };

  // Load initial data from LocalStorage (strictly read-only; never mutates or writes on load)
  const loadBrokerAccounts = (): BrokerAccount[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_broker_accounts'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(Boolean) as BrokerAccount[];
        }
      } catch (e) {
        console.error('Failed to parse broker accounts', e);
      }
    }
    // A6: Only return DEFAULT_BROKER_ACCOUNTS for a brand-new empty user.
    const hasExistingData = [
      'traders_diary_trades',
      'traders_diary_bank_transactions',
      'traders_diary_subscription_expenses',
      'traders_diary_strategies',
    ].some((k) => {
      const val = localStorage.getItem(getScopedKey(k));
      return Boolean(val && val !== '[]');
    });
    return hasExistingData ? [] : DEFAULT_BROKER_ACCOUNTS;
  };

  const loadBankAccounts = (): BankAccount[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_bank_accounts'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter(Boolean) as BankAccount[];
        }
      } catch (e) {
        console.error('Failed to parse bank accounts', e);
      }
    }
    return DEFAULT_BANK_ACCOUNTS;
  };

  const loadBrokerCharges = (): BrokerChargesConfig[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_broker_charges'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error('Failed to parse broker charges', e);
      }
    }
    return DEFAULT_BROKER_CHARGES;
  };

  const loadSubscriptionExpenses = (): SubscriptionExpense[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_subscription_expenses'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse subscription expenses', e);
      }
    }
    return DEFAULT_SUBSCRIPTION_EXPENSES;
  };

  const loadBankTransactions = (): BankTransaction[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_bank_transactions'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse bank transactions', e);
      }
    }
    return [];
  };

  const loadTrades = (): Trade[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_trades'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(Boolean) as Trade[];
        }
      } catch (e) {
        console.error('Failed to parse trades', e);
      }
    }
    return [];
  };

  const loadBaseCapital = (accountsList: BrokerAccount[]): number => {
    return updateBaseCapital(accountsList);
  };

  const loadTheme = (): 'dark' => {
    return 'dark';
  };

  const loadSelectedFY = (): string => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_selected_fy')) || localStorage.getItem('traders_diary_selected_fy');
    return saved || getCurrentLiveFY();
  };

  const loadAdjustments = (): CapitalAdjustment[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_adjustments'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(Boolean) as CapitalAdjustment[];
        }
      } catch (e) {
        console.error('Failed to parse adjustments', e);
      }
    }
    return [];
  };

  const loadInvestments = (): Investment[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_investments'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse investments', e);
      }
    }
    return import.meta.env.DEV ? getMockInvestments() : [];
  };

  const loadContractNotes = (): DailyContractNote[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_contract_notes'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse contract notes', e);
      }
    }
    return [];
  };

  const loadPnlVisibility = (): boolean => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_pnl_visibility'));
    if (saved !== null) {
      try {
        return JSON.parse(saved);
      } catch {
        return true;
      }
    }
    return true;
  };

  const loadDailyNotes = (): Record<string, DailyNote> => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_daily_notes'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse daily notes', e);
      }
    }
    return {};
  };

  const loadWeeklyRetrospectives = (): Record<string, string> => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_weekly_retrospectives'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse weekly retrospectives', e);
      }
    }
    return {};
  };

  const unwrapStoredString = (raw: string | null): string | null => {
    if (!raw) return raw;
    const trimmed = raw.trim();
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'string') return parsed;
      } catch {
        // return trimmed if not valid JSON string
      }
    }
    return trimmed;
  };

  const loadUserName = (): string => {
    return unwrapStoredString(localStorage.getItem(getScopedKey('traders_diary_user_name'))) || 'Sachin';
  };

  const loadUserAvatar = (): string => {
    const scoped = unwrapStoredString(localStorage.getItem(getScopedKey('traders_diary_user_avatar')));
    if (scoped && scoped.trim()) return scoped;
    const legacy = unwrapStoredString(localStorage.getItem('traders_diary_user_avatar'));
    if (legacy && legacy.trim()) return legacy;
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith('traders_diary_user_avatar_')) {
          const val = unwrapStoredString(localStorage.getItem(k));
          if (val && (val.startsWith('data:image/') || val.startsWith('http'))) {
            return val;
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return 'bull';
  };

  const loadActiveBrokers = (): Broker[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_active_brokers'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse active brokers', e);
      }
    }
    return ['Zerodha', 'Groww', 'Angel One', 'Upstox', 'Fyers', 'Dhan', 'Kotak Neo', 'Other'];
  };

  const loadDefaultBroker = (): Broker => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_default_broker'));
    if (saved && ['Zerodha', 'Groww', 'Angel One', 'Upstox', 'Fyers', 'Dhan', 'Kotak Neo', 'Other'].includes(saved)) {
      return saved as Broker;
    }
    return 'Zerodha';
  };

  const loadLockedFYs = (): string[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_locked_fys'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse locked FYs', e);
      }
    }
    return ['FY 2024-25', 'FY 2025-26'];
  };

  const loadNoTradeDays = (): string[] => {
    const saved = localStorage.getItem(getScopedKey('traders_diary_notradedays'));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse no trade days', e);
      }
    }
    return [];
  };

  // Seed default collections first to make sure they exist
  const initialAccounts = loadBrokerAccounts();
  const initialBanks = loadBankAccounts();
  const initialCharges = loadBrokerCharges();
  const initialExpenses = loadSubscriptionExpenses();
  const initialBankTx = loadBankTransactions();

  return {
    brokerAccounts: initialAccounts,
    bankAccounts: initialBanks,
    brokerCharges: initialCharges,
    subscriptionExpenses: initialExpenses,
    bankTransactions: initialBankTx,

    trades: loadTrades(),
    setups: DEFAULT_SETUPS,
    baseCapital: loadBaseCapital(initialAccounts),
    capitalAdjustments: loadAdjustments(),
    theme: loadTheme(),
    investments: loadInvestments(),
    contractNotes: loadContractNotes(),
    access: null,
    setAccess: (access) => set({ access }),
    sessionUser: null,
    isPnlVisible: loadPnlVisibility(),
    dailyNotes: loadDailyNotes(),
    weeklyRetrospectives: loadWeeklyRetrospectives(),
    selectedFY: loadSelectedFY(),
    lockedFYs: loadLockedFYs(),
    noTradeDays: loadNoTradeDays(),
    userName: loadUserName(),
    userAvatar: loadUserAvatar(),
    activeBrokers: loadActiveBrokers(),
    defaultBroker: loadDefaultBroker(),

    setSessionUser: (user) => set((state) => {
      if (user?.id && state.sessionUser?.id !== user.id) createStartupSafetySnapshot(localStorage, user.id);
      setStorageUser(user?.id || null);
      const shouldResetFY = !state.sessionUser && user;
      return {
        sessionUser: user,
        ...(shouldResetFY ? { selectedFY: getCurrentLiveFY() } : {}),
        ...(state.sessionUser?.id !== user?.id ? { noTradeDays: [] } : {})
      };
    }),
    setSelectedFY: (fy) => {
      localStorage.setItem(getScopedKey('traders_diary_selected_fy'), fy);
      set({ selectedFY: fy });
    },
    toggleNoTradeDay: (date) => set((state) => {
      if (blockIfReadOnly(state.access, 'create_journal_entry')) return {};
      const exists = state.noTradeDays.includes(date);
      const nextNoTradeDays = exists 
        ? state.noTradeDays.filter(d => d !== date)
        : [...state.noTradeDays, date];
      localStorage.setItem(getScopedKey('traders_diary_notradedays'), JSON.stringify(nextNoTradeDays));
      syncMetaToCloud('notradedays', nextNoTradeDays);
      return { noTradeDays: nextNoTradeDays };
    }),
    toggleLockFY: (fy) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return state;
      const isLocked = state.lockedFYs.includes(fy);
      const nextLocked = isLocked 
        ? state.lockedFYs.filter(f => f !== fy)
        : [...state.lockedFYs, fy];
      localStorage.setItem(getScopedKey('traders_diary_locked_fys'), JSON.stringify(nextLocked));
      return { lockedFYs: nextLocked };
    }),
    clearFYData: (fy, confirmation) => {
      if (confirmation?.confirmPhrase !== 'DELETE MY DATA') {
        throw new Error('clearFYData requires confirmation phrase "DELETE MY DATA".');
      }
      set((state) => {
      const match = fy.match(/FY (\d{4})/);
      if (!match) return {};
      if (blockIfReadOnly(state.access, 'clear_fy_data')) return {};
      const startYear = parseInt(match[1], 10);
      const endYear = startYear + 1;
      const startStr = `${startYear}-04-01`;
      const endStr = `${endYear}-03-31`;

      const remainingTrades = state.trades.filter(t => t.date < startStr || t.date > endStr);
      const remainingAdjustments = state.capitalAdjustments.filter(a => a.date < startStr || a.date > endStr);

      localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(remainingTrades));
      localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(remainingAdjustments));

      // Sync capital adjustments to cloud metadata
      syncMetaToCloud('capital_adjustments', remainingAdjustments);

      // Async delete trades from cloud
      const deletedTrades = state.trades.filter(t => t.date >= startStr && t.date <= endStr);
      deletedTrades.forEach(t => {
        syncTradeToCloud('delete', { id: t.id }, state.sessionUser?.id);
      });

      return { 
        trades: remainingTrades,
        capitalAdjustments: remainingAdjustments
      };
      });
    },

    setBaseCapital: (capital) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      // Legacy compatibility
      localStorage.setItem('traders_diary_capital', capital.toString());
      return { baseCapital: capital };
    }),

    toggleTheme: () => set(() => ({ theme: 'dark' })),

    setTheme: () => set(() => ({ theme: 'dark' })),

    addTrade: (tradeData) => set((state) => {
      const denied = tradeAllowance(state.access, state.trades, [tradeData]);
      if (denied) { toast.error(denied); return {}; }
      const tradeFY = getFinancialYear(tradeData.date);
      if (state.lockedFYs.includes(tradeFY)) {
        toast.error(`Cannot add trade: The financial year "${tradeFY}" is locked. Unlock it in Profile settings.`);
        return {};
      }
      if (state.selectedFY !== 'All' && tradeFY !== state.selectedFY) {
        toast.warning(`Cannot add trade: The date ${tradeData.date} does not fall within the active financial year "${state.selectedFY}".`);
        return {};
      }
      if (!checkFYAndConfirm(tradeFY, 'Add Trade')) {
        return {};
      }
      const calculated = computeTradeCalculations(tradeData);
      const newTrade: Trade = {
        ...tradeData,
        id: `trade-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        ...calculated,
      };
      const updatedTrades = [...state.trades, newTrade];
      localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(updatedTrades));
      
      // Async Cloud Sync
      syncTradeToCloud('insert', newTrade);

      notifyFYSave(tradeFY);
      return { trades: updatedTrades };
    }),

    editTrade: (id, tradeData) => set((state) => {
      const guard = canPerformAction(state.access, 'edit_trade');
      if (!guard.allowed) {
        toast.error(guard.reason || 'Read-Only Mode active. Upgrade to edit trades.');
        return {};
      }
      const targetTrade = state.trades.find(t => t.id === id);
      if (targetTrade) {
        const oldFY = getFinancialYear(targetTrade.date);
        if (state.lockedFYs.includes(oldFY)) {
          toast.error(`Cannot edit trade: The financial year "${oldFY}" is locked. Unlock it in Profile settings.`);
          return {};
        }
        if (tradeData.date) {
          const newFY = getFinancialYear(tradeData.date);
          if (state.lockedFYs.includes(newFY)) {
            toast.error(`Cannot edit trade: The target financial year "${newFY}" is locked. Unlock it in Profile settings.`);
            return {};
          }
          if (state.selectedFY !== 'All' && newFY !== state.selectedFY) {
            toast.warning(`Cannot edit trade: The target date ${tradeData.date} does not fall within the active financial year "${state.selectedFY}".`);
            return {};
          }
          if (!checkFYAndConfirm(newFY, 'Edit Trade')) {
            return {};
          }
        } else {
          if (!checkFYAndConfirm(oldFY, 'Edit Trade')) {
            return {};
          }
        }
      }
      let targetFY = '';
      const updatedTrades = state.trades.map((t) => {
        if (t.id === id) {
          const merged = { ...t, ...tradeData };
          targetFY = getFinancialYear(merged.date);
          const calculated = computeTradeCalculations({
            date: merged.date,
            entryTime: merged.entryTime,
            exitTime: merged.exitTime,
            exitDate: merged.exitDate,
            segment: merged.segment,
            product: merged.product,
            action: merged.action,
            symbol: merged.symbol,
            qty: merged.qty,
            entryPrice: merged.entryPrice,
            exitPrice: merged.exitPrice,
            slippagePoints: merged.slippagePoints,
            stopLoss: merged.stopLoss,
            target: merged.target,
            strategy: merged.strategy,
            rulesFollowed: merged.rulesFollowed,
            emotion: merged.emotion,
            mistake: merged.mistake,
            notes: merged.notes,
            chartUrl: merged.chartUrl,
            strikePrice: merged.strikePrice,
            optionType: merged.optionType,
            setupType: merged.setupType,
            useManualCharges: merged.useManualCharges,
            manualBrokerage: merged.manualBrokerage,
            manualTaxes: merged.manualTaxes,
            holdingType: merged.holdingType,
            broker: merged.broker,
            brokerage: merged.brokerage,
            taxes: merged.taxes,
            partialExits: merged.partialExits,
          });
          const updatedTrade = { ...merged, ...calculated };
          
          // Async Cloud Sync
          syncTradeToCloud('update', updatedTrade);

          return updatedTrade;
        }
        return t;
      });
      localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(updatedTrades));
      if (targetFY) {
        notifyFYSave(targetFY);
      }
      return { trades: updatedTrades };
    }),

    deleteTrade: (id) => set((state) => {
      const guard = canPerformAction(state.access, 'edit_trade');
      if (!guard.allowed) {
        toast.error(guard.reason || 'Read-Only Mode active. Upgrade to delete trades.');
        return {};
      }
      const targetTrade = state.trades.find(t => t.id === id);
      if (targetTrade) {
        const oldFY = getFinancialYear(targetTrade.date);
        if (state.lockedFYs.includes(oldFY)) {
          toast.error(`Cannot delete trade: The financial year "${oldFY}" is locked. Unlock it in Profile settings.`);
          return {};
        }
        if (!checkFYAndConfirm(oldFY, 'Delete Trade')) {
          return {};
        }
        const updatedTrades = state.trades.filter((t) => t.id !== id);
        localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(updatedTrades));
        
        // Async Cloud Sync
        syncTradeToCloud('delete', { id }, state.sessionUser?.id);

        notifyFYSave(oldFY);
        return { trades: updatedTrades };
      }
      return {};
    }),

    addSetup: (setup) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_strategies')) return {};
      const updatedSetups = [...state.setups, setup];
      localStorage.setItem(getScopedKey('traders_diary_setups'), JSON.stringify(updatedSetups));
      syncMetaToCloud('setups', updatedSetups);
      return { setups: updatedSetups };
    }),

    editSetup: (oldName, updatedSetup) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_strategies')) return {};
      const updatedSetups = state.setups.map((s) => s.name === oldName ? updatedSetup : s);
      
      let tradesMigrated = false;
      const updatedTrades = state.trades.map((t) => {
        if (t.strategy === oldName) {
          tradesMigrated = true;
          return { ...t, strategy: updatedSetup.name };
        }
        return t;
      });

      localStorage.setItem(getScopedKey('traders_diary_setups'), JSON.stringify(updatedSetups));
      syncMetaToCloud('setups', updatedSetups);

      if (tradesMigrated) {
        localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(updatedTrades));
        // Upsert renamed trades to Supabase
        const matching = updatedTrades.filter(t => t.strategy === updatedSetup.name);
        matching.forEach(t => syncTradeToCloud('update', t));
      }

      return { 
        setups: updatedSetups,
        ...(tradesMigrated ? { trades: updatedTrades } : {})
      };
    }),

    deleteSetup: (name) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_strategies')) return {};
      const updatedSetups = state.setups.filter((s) => s.name !== name);
      localStorage.setItem(getScopedKey('traders_diary_setups'), JSON.stringify(updatedSetups));
      syncMetaToCloud('setups', updatedSetups);
      return { setups: updatedSetups };
    }),

    addCapitalAdjustment: (adj) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const adjFY = getFinancialYear(adj.date);
      if (state.lockedFYs.includes(adjFY)) {
        toast.error(`Cannot add entry: The financial year "${adjFY}" is locked. Unlock it in Profile settings.`);
        return {};
      }
      if (state.selectedFY !== 'All' && adjFY !== state.selectedFY) {
        toast.warning(`Cannot add entry: The date ${adj.date} does not fall within the active financial year "${state.selectedFY}".`);
        return {};
      }
      if (!checkFYAndConfirm(adjFY, 'Add Capital Flow')) {
        return {};
      }
      const newAdj: CapitalAdjustment = {
        ...adj,
        id: `adj-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      };
      
      const updated = [newAdj, ...state.capitalAdjustments];
      localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updated));
      syncMetaToCloud('capital_adjustments', updated);

      // Link to Bank Ledger Transaction (Double-entry)
      let updatedBankTx = state.bankTransactions;
      if (adj.bankAccountId) {
        const newBankTx: BankTransaction = {
          id: `btx-${newAdj.id}`,
          date: adj.date,
          time: adj.time,
          bankAccountId: adj.bankAccountId,
          type: adj.type === 'DEPOSIT' ? 'WITHDRAWAL' : 'DEPOSIT', // opposite direction
          amount: adj.amount,
          category: adj.type === 'DEPOSIT' ? 'Broker Pay-in' : 'Broker Pay-out',
          notes: adj.notes || `${adj.type === 'DEPOSIT' ? 'Pay-in to' : 'Pay-out from'} ${adj.broker || 'broker'} account`,
          brokerAccountId: adj.brokerAccountId,
        };
        updatedBankTx = [newBankTx, ...state.bankTransactions];
        localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedBankTx));
        syncMetaToCloud('bank_transactions', updatedBankTx);
      }

      notifyFYSave(adjFY);
      return { capitalAdjustments: updated, bankTransactions: updatedBankTx };
    }),

    deleteCapitalAdjustment: (id) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const targetAdj = state.capitalAdjustments.find(a => a.id === id);
      if (targetAdj) {
        const oldFY = getFinancialYear(targetAdj.date);
        if (state.lockedFYs.includes(oldFY)) {
          toast.error(`Cannot delete entry: The financial year "${oldFY}" is locked. Unlock it in Profile settings.`);
          return {};
        }
        if (!checkFYAndConfirm(oldFY, 'Delete Capital Flow')) {
          return {};
        }
        const updated = state.capitalAdjustments.filter((a) => a.id !== id);
        localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updated));
        syncMetaToCloud('capital_adjustments', updated);

        // Clean up linked double-entry Bank Transaction
        const btxId = id.startsWith('adj-btx-') ? id.replace('adj-', '') : (id.startsWith('adj-') ? id.replace('adj-', 'btx-') : `btx-${id}`);
        const updatedBankTx = state.bankTransactions.filter((tx) => tx.id !== btxId && tx.id !== `btx-${id}` && tx.id !== id.replace('adj-', ''));
        localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedBankTx));
        syncMetaToCloud('bank_transactions', updatedBankTx);

        notifyFYSave(oldFY);
        return { capitalAdjustments: updated, bankTransactions: updatedBankTx };
      }
      return {};
    }),

    editCapitalAdjustment: (id, notes) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const oldAdj = state.capitalAdjustments.find(a => a.id === id);
      if (oldAdj) {
        const oldFY = getFinancialYear(oldAdj.date);
        if (state.lockedFYs.includes(oldFY)) {
          toast.error(`Cannot edit entry: The financial year "${oldFY}" is locked. Unlock it in Profile settings.`);
          return {};
        }
        if (!checkFYAndConfirm(oldFY, 'Edit Capital Flow')) {
          return {};
        }
        const updated = state.capitalAdjustments.map((a) => {
          if (a.id === id) {
            return { ...a, notes };
          }
          return a;
        });
        localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updated));
        syncMetaToCloud('capital_adjustments', updated);
        notifyFYSave(oldFY);
        return { capitalAdjustments: updated };
      }
      return {};
    }),

    resetToMockData: (confirmation) => {
      if (!import.meta.env.DEV) {
        throw new Error('resetToMockData is strictly disabled outside DEV.');
      }
      if (confirmation?.confirmPhrase !== 'DELETE MY DATA') {
        throw new Error('resetToMockData requires confirmation phrase "DELETE MY DATA".');
      }
      set((state) => {
      const isUserLoggedIn = !!state.sessionUser?.id;
      const mock: Trade[] = []; // Clear trades by default or reset
      const mockInv: Investment[] = [];
      localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(mock));
      localStorage.setItem(getScopedKey('traders_diary_setups'), JSON.stringify(DEFAULT_SETUPS));
      localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify([]));
      localStorage.setItem(getScopedKey('traders_diary_investments'), JSON.stringify(mockInv));
      localStorage.setItem(getScopedKey('traders_diary_daily_notes'), JSON.stringify({}));
      localStorage.setItem(getScopedKey('traders_diary_weekly_retrospectives'), JSON.stringify({}));
      
      // Reset new structures
      localStorage.setItem(getScopedKey('traders_diary_broker_accounts'), JSON.stringify(DEFAULT_BROKER_ACCOUNTS));
      localStorage.setItem(getScopedKey('traders_diary_bank_accounts'), JSON.stringify(DEFAULT_BANK_ACCOUNTS));
      localStorage.setItem(getScopedKey('traders_diary_broker_charges'), JSON.stringify(DEFAULT_BROKER_CHARGES));
      localStorage.setItem(getScopedKey('traders_diary_subscription_expenses'), JSON.stringify(DEFAULT_SUBSCRIPTION_EXPENSES));
      localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify([]));
      localStorage.setItem(getScopedKey('traders_diary_notradedays'), JSON.stringify([]));

      // CRITICAL DATA SAFETY FIX:
      // Only sync mock defaults if user is NOT logged in (Guest mode).
      // If user is logged in, resetting local cache should NEVER overwrite online Supabase database.
      if (!isUserLoggedIn) {
        syncMetaToCloud('setups', DEFAULT_SETUPS);
        syncMetaToCloud('capital_adjustments', []);
        syncMetaToCloud('broker_accounts', DEFAULT_BROKER_ACCOUNTS);
        syncMetaToCloud('bank_accounts', DEFAULT_BANK_ACCOUNTS);
        syncMetaToCloud('broker_charges', DEFAULT_BROKER_CHARGES);
        syncMetaToCloud('subscription_expenses', DEFAULT_SUBSCRIPTION_EXPENSES);
        syncMetaToCloud('bank_transactions', []);
        syncMetaToCloud('notradedays', []);
      }

      return { 
        trades: mock, 
        setups: DEFAULT_SETUPS, 
        capitalAdjustments: [], 
        investments: mockInv, 
        dailyNotes: {},
        weeklyRetrospectives: {},
        brokerAccounts: DEFAULT_BROKER_ACCOUNTS,
        bankAccounts: DEFAULT_BANK_ACCOUNTS,
        brokerCharges: DEFAULT_BROKER_CHARGES,
        subscriptionExpenses: DEFAULT_SUBSCRIPTION_EXPENSES,
        bankTransactions: [],
        noTradeDays: [],
        baseCapital: updateBaseCapital(DEFAULT_BROKER_ACCOUNTS)
      };
      });
    },

    pullTradesFromCloud: async (): Promise<boolean> => {
      const userId = get().sessionUser?.id;
      if (!userId) return false;
      if (pendingPull && pendingPull.userId === userId) return pendingPull.promise;
      const finish = beginCloudPull(userId);
      if (!finish) return false;
      const initialTrades = get().trades;
      const token = Symbol();
      const isCurrent = () => pendingPull?.token === token && get().sessionUser?.id === userId;

      // Read-only pulls hydrate memory without replacing persisted records or backfilling cloud keys.
      const mayPersist = () => isCurrent() && !!get().access &&
        canPerformAction(get().access, 'import_or_restore').allowed;

      const runPull = async (): Promise<boolean> => {
        let success = false;
        let cacheFailed = false;
        try {
          // 1. Fetch from cloud
          const cloudTrades = await fetchTradesFromCloud(userId);
          if (!isCurrent()) return false;
          if (cloudTrades === null) {
            console.error("Cloud trades fetch failed. Aborting sync to protect local data.");
            return false;
          }

          const cloudMeta = await fetchMetaBatchFromCloud(userId);
          if (!isCurrent()) return false;
          if (cloudMeta === null) {
            console.error("Cloud metadata batch fetch failed. Aborting sync to protect local data.");
            return false;
          }

          if (get().trades !== initialTrades) return false;
          // Sync Trades: Cloud-first priority (Cloud updates local database)
          set({ trades: cloudTrades });
          try {
            if (mayPersist()) localStorage.setItem(`traders_diary_trades_${userId}`, JSON.stringify(cloudTrades));
          } catch { cacheFailed = true; }

          // Helper function for metadata keys using cloud-first priority
          const processMetaKey = async <T>(key: string, storeSetter: (val: T) => void, localKey: string, defaultValue: T) => {
            if (!isCurrent()) return;
            const cloudVal = cloudMeta[key];
            
            if (cloudVal !== undefined && cloudVal !== null) {
              // Cloud has data: use it to overwrite local data (priority)
              storeSetter(cloudVal as T);
              try {
                if (mayPersist()) localStorage.setItem(localKey, typeof cloudVal === 'string' ? cloudVal : JSON.stringify(cloudVal));
              } catch { cacheFailed = true; }
            } else {
              // Cloud is empty/new: push local data to cloud if it has custom values
              const localValStr = localStorage.getItem(localKey);
              let localVal: unknown = null;
              if (localValStr) {
                try {
                  localVal = JSON.parse(localValStr);
                } catch {
                  localVal = null;
                }
              }
              
              const isLocalDefaultOrEmpty = !localVal ||
                JSON.stringify(localVal) === JSON.stringify(defaultValue) ||
                (Array.isArray(localVal) && localVal.length === 0) ||
                (typeof localVal === 'object' && Object.keys(localVal).length === 0);

              if (localVal && !isLocalDefaultOrEmpty) {
                if (mayPersist() && await syncMetaToCloud(key, localVal, userId) === false) cacheFailed = true;
                if (!isCurrent()) return;
                storeSetter(localVal as T);
              } else {
                storeSetter(defaultValue);
                try {
                  if (mayPersist()) localStorage.setItem(localKey, JSON.stringify(defaultValue));
                } catch { cacheFailed = true; }
              }
            }
          };

          // Setups
          await processMetaKey('setups', (val) => set({ setups: val }), `traders_diary_setups_${userId}`, DEFAULT_SETUPS);

          // Investments
          await processMetaKey('investments', (val) => set({ investments: val }), `traders_diary_investments_${userId}`, []);

          // Capital Adjustments
          await processMetaKey('capital_adjustments', (val) => set({ capitalAdjustments: val }), `traders_diary_adjustments_${userId}`, []);

          // Contract Notes
          await processMetaKey('contract_notes', (val) => set({ contractNotes: val }), `traders_diary_contract_notes_${userId}`, []);

          // Day-End Notes
          await processMetaKey('daily_notes', (val) => set({ dailyNotes: val }), `traders_diary_daily_notes_${userId}`, {});

          // Weekly Retrospectives
          await processMetaKey('weekly_retrospectives', (val) => set({ weeklyRetrospectives: val }), `traders_diary_weekly_retrospectives_${userId}`, {});

          // Broker Accounts
          await processMetaKey('broker_accounts', (val) => set({ brokerAccounts: val, baseCapital: updateBaseCapital(val) }), `traders_diary_broker_accounts_${userId}`, DEFAULT_BROKER_ACCOUNTS);

          // Bank Accounts
          await processMetaKey('bank_accounts', (val) => set({ bankAccounts: val }), `traders_diary_bank_accounts_${userId}`, DEFAULT_BANK_ACCOUNTS);

          // Broker Charges
          await processMetaKey('broker_charges', (val) => set({ brokerCharges: val }), `traders_diary_broker_charges_${userId}`, DEFAULT_BROKER_CHARGES);

          // Expenses
          await processMetaKey('subscription_expenses', (val) => set({ subscriptionExpenses: val }), `traders_diary_subscription_expenses_${userId}`, DEFAULT_SUBSCRIPTION_EXPENSES);

          // Bank Transactions
          await processMetaKey('bank_transactions', (val) => set({ bankTransactions: val }), `traders_diary_bank_transactions_${userId}`, []);

          // No Trade Days
          await processMetaKey('notradedays', (val) => set({ noTradeDays: val }), `traders_diary_notradedays_${userId}`, []);

          // Profile Name & Avatar (prevents profile pic reset across updates/reloads)
          await processMetaKey('user_name', (val) => {
            if (typeof val === 'string') {
              const clean = unwrapStoredString(val);
              if (clean && clean.trim()) set({ userName: clean });
            }
          }, `traders_diary_user_name_${userId}`, 'Sachin');
          await processMetaKey('user_avatar', (val) => {
            if (typeof val === 'string') {
              const clean = unwrapStoredString(val);
              if (clean && clean.trim()) set({ userAvatar: clean });
            }
          }, `traders_diary_user_avatar_${userId}`, 'bull');

          if (!isCurrent()) return false;
          // Mark the sync initialization as completed
          try {
            if (mayPersist()) localStorage.setItem(`traders_diary_cloud_synced_${userId}`, 'true');
          } catch { cacheFailed = true; }

          success = !cacheFailed;
          return success;
        } finally {
          finish(success);
          if (pendingPull?.token === token) pendingPull = undefined;
        }
      };

      const promise = runPull();
      pendingPull = { userId, token, promise };
      return promise;
    },

    // Investments Action implementations
    addInvestment: (invData) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_investments')) return {};
      const newInv: Investment = {
        ...invData,
        status: 'ACTIVE',
        id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
      };
      const updated = [...state.investments, newInv];
      localStorage.setItem(getScopedKey('traders_diary_investments'), JSON.stringify(updated));
      syncMetaToCloud('investments', updated);
      return { investments: updated };
    }),

    editInvestment: (id, invData) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_investments')) return {};
      const updated = state.investments.map((i) => i.id === id ? { ...i, ...invData } : i);
      localStorage.setItem(getScopedKey('traders_diary_investments'), JSON.stringify(updated));
      syncMetaToCloud('investments', updated);
      return { investments: updated };
    }),

    deleteInvestment: (id) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_investments')) return {};
      const updated = state.investments.filter((i) => i.id !== id);
      localStorage.setItem(getScopedKey('traders_diary_investments'), JSON.stringify(updated));
      syncMetaToCloud('investments', updated);
      return { investments: updated };
    }),

    exitInvestment: (id, exitPrice, exitDate, exitNotes, exitQty) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_investments')) return {};
      const newExits: Investment[] = [];
      const updated = state.investments.map((i) => {
        if (i.id === id) {
          const qtyToExit = exitQty !== undefined ? exitQty : i.qty;
          if (qtyToExit < i.qty && qtyToExit > 0) {
            const partialExitRecord: Investment = {
              ...i,
              id: `inv-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
              qty: qtyToExit,
              status: 'EXITED' as const,
              exitPrice,
              exitDate,
              exitNotes: `[Partial Exit of ${qtyToExit}/${i.qty}] ${exitNotes}`.trim()
            };
            newExits.push(partialExitRecord);
            return {
              ...i,
              qty: i.qty - qtyToExit,
              notes: `${i.notes}\n[Partial exit of ${qtyToExit} units on ${exitDate} @ ₹${exitPrice}]`.trim()
            };
          } else {
            return {
              ...i,
              status: 'EXITED' as const,
              exitPrice,
              exitDate,
              exitNotes
            };
          }
        }
        return i;
      });

      const finalInvestments = [...updated, ...newExits];
      localStorage.setItem(getScopedKey('traders_diary_investments'), JSON.stringify(finalInvestments));
      syncMetaToCloud('investments', finalInvestments);
      return { investments: finalInvestments };
    }),

    updateInvestmentsList: (updatedList) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_investments')) return {};
      localStorage.setItem(getScopedKey('traders_diary_investments'), JSON.stringify(updatedList));
      syncMetaToCloud('investments', updatedList);
      return { investments: updatedList };
    }),

    syncAllInvestmentPrices: async () => {
      const state = get();
      if (blockIfReadOnly(state.access, 'modify_investments')) return { updatedCount: 0, failedSymbols: [] };
      const activeInvs = state.investments.filter((i) => i.status === 'ACTIVE' || !i.status);
      if (activeInvs.length === 0) return { updatedCount: 0, failedSymbols: [] };

      let updatedCount = 0;
      const failedSymbols: string[] = [];

      const fetchLatestPriceFromYahoo = async (symbol: string): Promise<number | null> => {
        const candidateTickers = getYahooCandidateTickers(symbol);

        const isLocalhost = window.location.hostname === 'localhost' || 
                            window.location.hostname === '127.0.0.1' || 
                            window.location.hostname === '';

        const proxies = [];
        if (!isLocalhost) {
          proxies.push((targetUrl: string) => `/api/yahoo-proxy?url=${encodeURIComponent(targetUrl)}`);
        }
        proxies.push(
          (targetUrl: string) => `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`,
          (targetUrl: string) => `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
          (targetUrl: string) => `https://api.codetabs.com/v1/proxy?url=${encodeURIComponent(targetUrl)}`
        );

        const fetchWithTimeout = async (urlStr: string, timeoutMs: number = 2500) => {
          const controller = new AbortController();
          const id = setTimeout(() => controller.abort(), timeoutMs);
          try {
            const response = await fetch(urlStr, { signal: controller.signal });
            clearTimeout(id);
            return response;
          } catch (e) {
            clearTimeout(id);
            throw e;
          }
        };

        for (const ticker of candidateTickers) {
          const urls = [
            `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1m&range=1d`,
            `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${ticker}`
          ];

          for (const url of urls) {
            for (const getProxyUrl of proxies) {
              try {
                const proxyUrl = getProxyUrl(url);
                const response = await fetchWithTimeout(proxyUrl, 2500);
                if (!response.ok) continue;
                const json = await response.json();
                
                let data;
                if (json && json.contents) {
                  data = JSON.parse(json.contents);
                } else {
                  data = json;
                }

                // Check chart response format
                const chartPrice = data?.chart?.result?.[0]?.meta?.regularMarketPrice;
                if (chartPrice && typeof chartPrice === 'number' && chartPrice > 0) {
                  return chartPrice;
                }

                // Check quote response format
                const quotePrice = data?.quoteResponse?.result?.[0]?.regularMarketPrice;
                if (quotePrice && typeof quotePrice === 'number' && quotePrice > 0) {
                  return quotePrice;
                }
              } catch {
                // Try next proxy or ticker candidate
              }
            }
          }
        }
        return null;
      };

      const updatedList = await Promise.all(
        state.investments.map(async (inv) => {
          if (inv.status === 'ACTIVE' || !inv.status) {
            const livePrice = await fetchLatestPriceFromYahoo(inv.symbol);
            if (livePrice !== null) {
              updatedCount++;
              return { ...inv, currentPrice: livePrice, status: 'ACTIVE' as const };
            } else {
              failedSymbols.push(inv.symbol);
            }
          }
          return inv;
        })
      );

      if (get().investments !== state.investments || get().sessionUser?.id !== state.sessionUser?.id ||
          blockIfReadOnly(get().access, 'modify_investments')) return { updatedCount: 0, failedSymbols };
      if (updatedCount > 0) {
        set({ investments: updatedList });
        localStorage.setItem(getScopedKey('traders_diary_investments'), JSON.stringify(updatedList));
        syncMetaToCloud('investments', updatedList);
      }

      return { updatedCount, failedSymbols };
    },

    loadUserData: (userId) => {
      const readScoped = (baseKey: string, defaultVal: unknown) => {
        const scopedKey = `${baseKey}_${userId}`;
        const savedScoped = localStorage.getItem(scopedKey);
        if (savedScoped) {
          try {
            return JSON.parse(savedScoped);
          } catch (e) {
            console.error(`Failed to parse ${scopedKey}`, e);
          }
        }
        
        return defaultVal;
      };

      const brokerAccounts = readScoped('traders_diary_broker_accounts', []) as BrokerAccount[];
      const bankAccounts = readScoped('traders_diary_bank_accounts', []) as BankAccount[];
      const brokerCharges = readScoped('traders_diary_broker_charges', DEFAULT_BROKER_CHARGES);
      const subscriptionExpenses = readScoped('traders_diary_subscription_expenses', []);
      const bankTransactions = readScoped('traders_diary_bank_transactions', []);

      const trades = loadTrades();
      const setups = readScoped('traders_diary_setups', DEFAULT_SETUPS);
      const baseCapital = updateBaseCapital(brokerAccounts);
      const capitalAdjustments = loadAdjustments();
      const investments = readScoped('traders_diary_investments', []);
      const dailyNotes = readScoped('traders_diary_daily_notes', {});
      const weeklyRetrospectives = readScoped('traders_diary_weekly_retrospectives', {});
      const contractNotes = readScoped('traders_diary_contract_notes', []);

      

      const userName = unwrapStoredString(localStorage.getItem(`traders_diary_user_name_${userId}`)) || get().sessionUser?.user_metadata?.first_name || 'Trader';
      const userAvatar = unwrapStoredString(localStorage.getItem(`traders_diary_user_avatar_${userId}`)) || 'bull';
      const activeBrokers = readScoped('traders_diary_active_brokers', ['Zerodha', 'Groww', 'Angel One', 'Upstox', 'Fyers', 'Dhan', 'Kotak Neo', 'Other']);
      const defaultBroker = localStorage.getItem(`traders_diary_default_broker_${userId}`) || 'Zerodha';

      const lockedFYs = readScoped('traders_diary_locked_fys', ['FY 2024-25', 'FY 2025-26']);
      let isPnlVisible = true;
      try {
        const scopedPnl = localStorage.getItem(`traders_diary_pnl_visibility_${userId}`);
        const legacyPnl = localStorage.getItem('traders_diary_pnl_visibility');
        if (scopedPnl !== null) isPnlVisible = JSON.parse(scopedPnl);
        else if (legacyPnl !== null) isPnlVisible = JSON.parse(legacyPnl);
      } catch { /* Local cache may be unavailable. */ }
      const noTradeDays = readScoped('traders_diary_notradedays', []);

      set({
        trades,
        setups,
        baseCapital,
        capitalAdjustments,
        investments,
        contractNotes,
        dailyNotes,
        weeklyRetrospectives,
        userName,
        userAvatar,
        activeBrokers,
        defaultBroker: defaultBroker as Broker,
        brokerAccounts,
        bankAccounts,
        brokerCharges,
        subscriptionExpenses,
        bankTransactions,
        lockedFYs,
        theme: 'dark',
        isPnlVisible,
        noTradeDays
      });

      // A local restore must survive the reload without silently overwriting cloud records.
      const restoreKey = 'tdp_local_restore_' + userId;
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(restoreKey)) {
        sessionStorage.removeItem(restoreKey);
        return;
      }
      get().pullTradesFromCloud();
    },

    saveDailyNote: (date, noteData) => set((state) => {
      const guard = canPerformAction(state.access, 'create_journal_entry');
      if (!guard.allowed) {
        toast.error(guard.reason || 'Read-Only Mode active. Upgrade to add journal notes.');
        return {};
      }
      const current = state.dailyNotes[date] || { date, notes: '' };
      const updatedNote: DailyNote = {
        ...current,
        ...noteData,
        date,
        updatedAt: new Date().toISOString()
      };
      const updated = { ...state.dailyNotes, [date]: updatedNote };
      localStorage.setItem(getScopedKey('traders_diary_daily_notes'), JSON.stringify(updated));
      syncMetaToCloud('daily_notes', updated);
      return { dailyNotes: updated };
    }),

    deleteDailyNote: (date) => set((state) => {
      if (blockIfReadOnly(state.access, 'create_journal_entry')) return {};
      const updated = { ...state.dailyNotes };
      delete updated[date];
      localStorage.setItem(getScopedKey('traders_diary_daily_notes'), JSON.stringify(updated));
      syncMetaToCloud('daily_notes', updated);
      return { dailyNotes: updated };
    }),

    saveWeeklyRetrospective: (weekId, notes) => set((state) => {
      if (blockIfReadOnly(state.access, 'create_journal_entry')) return {};
      const updated = { ...state.weeklyRetrospectives, [weekId]: notes };
      localStorage.setItem(getScopedKey('traders_diary_weekly_retrospectives'), JSON.stringify(updated));
      syncMetaToCloud('weekly_retrospectives', updated);
      return { weeklyRetrospectives: updated };
    }),

    bulkImportTrades: (imported, overwrite, confirmation) => {
      if (overwrite && confirmation?.confirmPhrase !== 'DELETE MY DATA') {
        throw new Error('Overwriting bulkImportTrades requires confirmation phrase "DELETE MY DATA".');
      }
      const state = get();
      const guard = assertWriteAllowed(state.access, 'import_or_restore');
      if (!guard.allowed) throw new Error(guard.reason);
      const denied = tradeAllowance(state.access, overwrite ? [] : state.trades, imported);
      if (denied) throw new Error(denied);
      const parsedTrades = imported.map((t, idx) => {
        const calculated = computeTradeCalculations(t);
        const matchedAcc = state.brokerAccounts.find(a => a.broker === t.broker);
        const brokerAccountId = t.brokerAccountId || (matchedAcc ? matchedAcc.id : (state.brokerAccounts[0]?.id || 'acc-1'));
        return {
          ...t,
          brokerAccountId,
          id: `trade-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 9)}`,
          ...calculated
        };
      });

      const updatedTrades = overwrite ? parsedTrades : [...state.trades, ...parsedTrades];
      const userId = state.sessionUser?.id;
      const metadata = confirmation?.metadata ?? {};
      const data: Record<string, string> = { [getScopedKey('traders_diary_trades')]: JSON.stringify(updatedTrades) };
      for (const [key, value] of Object.entries(metadata)) {
        const field = key === 'capital_adjustments' ? 'adjustments' : key;
        data[getScopedKey('traders_diary_' + field)] = typeof value === 'string' ? value : JSON.stringify(value);
      }
      const commit = () => {
        if (get().sessionUser?.id !== userId || get().trades !== state.trades) {
          throw new Error('Account or trades changed during import. Refresh before retrying.');
        }
        writeLocalBatch(data);
        set({ trades: updatedTrades });
      };
      if (userId && isCloudWriteAllowed()) {
        if (importing.has(userId) || pendingPull?.userId === userId) {
          throw new Error('Wait for the current sync to finish before importing.');
        }
        importing.add(userId);
        return syncTradeBatch(userId, parsedTrades, overwrite ? 'overwrite' : 'append', metadata)
          .then(commit).finally(() => importing.delete(userId));
      }
      commit();
      return Promise.resolve();
    },

    setProfile: (name, avatar) => {
      try {
        localStorage.setItem(getScopedKey('traders_diary_user_name'), name);
        localStorage.setItem(getScopedKey('traders_diary_user_avatar'), avatar);
      } catch (e) {
        console.error('Failed to save profile to localStorage:', e);
      }
      set({ userName: name, userAvatar: avatar });
      syncMetaToCloud('user_name', name);
      syncMetaToCloud('user_avatar', avatar);
    },

    setActiveBrokers: (brokers) => {
      localStorage.setItem(getScopedKey('traders_diary_active_brokers'), JSON.stringify(brokers));
      set({ activeBrokers: brokers });
    },

    setDefaultBroker: (broker) => {
      localStorage.setItem(getScopedKey('traders_diary_default_broker'), broker);
      set({ defaultBroker: broker });
    },

    // NEW ACTIONS IMPLEMENTATION

    addBrokerAccount: (account) => set((state) => {
      if (!canCreateBrokerAccount(state.access, state.brokerAccounts.length).allowed) return state;
      const newAcc: BrokerAccount = {
        ...account,
        id: `acc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
      };
      const updated = [...state.brokerAccounts, newAcc];
      localStorage.setItem(getScopedKey('traders_diary_broker_accounts'), JSON.stringify(updated));
      syncMetaToCloud('broker_accounts', updated);
      return { 
        brokerAccounts: updated, 
        baseCapital: updateBaseCapital(updated) 
      };
    }),

    editBrokerAccount: (id, accountData) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const updated = state.brokerAccounts.map((a) => a.id === id ? { ...a, ...accountData } : a);
      localStorage.setItem(getScopedKey('traders_diary_broker_accounts'), JSON.stringify(updated));
      syncMetaToCloud('broker_accounts', updated);
      return { 
        brokerAccounts: updated, 
        baseCapital: updateBaseCapital(updated) 
      };
    }),

    deleteBrokerAccount: (id) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const updated = state.brokerAccounts.filter((a) => a.id !== id);
      localStorage.setItem(getScopedKey('traders_diary_broker_accounts'), JSON.stringify(updated));
      syncMetaToCloud('broker_accounts', updated);
      return { 
        brokerAccounts: updated, 
        baseCapital: updateBaseCapital(updated) 
      };
    }),

    addBankAccount: (bank) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const newBank: BankAccount = {
        ...bank,
        id: `bank-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
      };
      const updated = [...state.bankAccounts, newBank];
      localStorage.setItem(getScopedKey('traders_diary_bank_accounts'), JSON.stringify(updated));
      syncMetaToCloud('bank_accounts', updated);
      return { bankAccounts: updated };
    }),

    editBankAccount: (id, bankData) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const updated = state.bankAccounts.map((b) => b.id === id ? { ...b, ...bankData } : b);
      localStorage.setItem(getScopedKey('traders_diary_bank_accounts'), JSON.stringify(updated));
      syncMetaToCloud('bank_accounts', updated);
      return { bankAccounts: updated };
    }),

    deleteBankAccount: (id) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const updated = state.bankAccounts.filter((b) => b.id !== id);
      localStorage.setItem(getScopedKey('traders_diary_bank_accounts'), JSON.stringify(updated));
      syncMetaToCloud('bank_accounts', updated);
      return { bankAccounts: updated };
    }),

    addSubscriptionExpense: (expense) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const newExp: SubscriptionExpense = {
        ...expense,
        id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
      };
      const updatedExpenses = [...state.subscriptionExpenses, newExp];
      localStorage.setItem(getScopedKey('traders_diary_subscription_expenses'), JSON.stringify(updatedExpenses));
      syncMetaToCloud('subscription_expenses', updatedExpenses);

      // Handle pay from Bank
      let updatedBankTx = state.bankTransactions;
      if (expense.paymentSource === 'Bank' && expense.bankAccountId) {
        const newBankTx: BankTransaction = {
          id: `btx-${newExp.id}`,
          date: expense.date,
          time: '12:00',
          bankAccountId: expense.bankAccountId,
          type: 'WITHDRAWAL',
          amount: expense.amount,
          category: 'Subscription/Expense',
          notes: `Paid: ${expense.name}. ${expense.notes}`,
          expenseId: newExp.id,
        };
        updatedBankTx = [newBankTx, ...state.bankTransactions];
        localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedBankTx));
        syncMetaToCloud('bank_transactions', updatedBankTx);
      }

      // Handle pay from Broker
      let updatedAdjustments = state.capitalAdjustments;
      if (expense.paymentSource === 'Broker' && expense.brokerAccountId) {
        const matchingAcc = state.brokerAccounts.find(a => a.id === expense.brokerAccountId);
        const newAdj: CapitalAdjustment = {
          id: `adj-${newExp.id}`,
          date: expense.date,
          time: '12:00',
          type: 'WITHDRAWAL',
          amount: expense.amount,
          notes: `Subscription/Expense: ${expense.name}`,
          broker: matchingAcc?.broker || 'Other',
          brokerAccountId: expense.brokerAccountId
        };
        updatedAdjustments = [newAdj, ...state.capitalAdjustments];
        localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updatedAdjustments));
        syncMetaToCloud('capital_adjustments', updatedAdjustments);
      }

       return { 
        subscriptionExpenses: updatedExpenses, 
        bankTransactions: updatedBankTx,
        capitalAdjustments: updatedAdjustments
      };
    }),

    editSubscriptionExpense: (id, expenseData) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const oldExp = state.subscriptionExpenses.find((e) => e.id === id);
      if (!oldExp) return {};

      const updatedExpenses = state.subscriptionExpenses.map((e) => {
        if (e.id === id) {
          return { ...e, ...expenseData };
        }
        return e;
      });
      localStorage.setItem(getScopedKey('traders_diary_subscription_expenses'), JSON.stringify(updatedExpenses));
      syncMetaToCloud('subscription_expenses', updatedExpenses);

      const targetExpense = { ...oldExp, ...expenseData };

      // Manage linked double entry bank transaction
      let updatedBankTx = state.bankTransactions.filter((tx) => tx.id !== `btx-${id}`);
      if (targetExpense.paymentSource === 'Bank' && targetExpense.bankAccountId) {
        const newBankTx: BankTransaction = {
          id: `btx-${id}`,
          date: targetExpense.date,
          time: '12:00',
          bankAccountId: targetExpense.bankAccountId,
          type: 'WITHDRAWAL',
          amount: targetExpense.amount,
          category: 'Subscription/Expense',
          notes: `Paid: ${targetExpense.name}. ${targetExpense.notes || ''}`,
          expenseId: id,
        };
        updatedBankTx = [newBankTx, ...updatedBankTx];
      }
      localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedBankTx));
      syncMetaToCloud('bank_transactions', updatedBankTx);

      // Manage linked double entry capital adjustment
      let updatedAdjustments = state.capitalAdjustments.filter((a) => a.id !== `adj-${id}`);
      if (targetExpense.paymentSource === 'Broker' && targetExpense.brokerAccountId) {
        const matchingAcc = state.brokerAccounts.find(a => a.id === targetExpense.brokerAccountId);
        const newAdj: CapitalAdjustment = {
          id: `adj-${id}`,
          date: targetExpense.date,
          time: '12:00',
          type: 'WITHDRAWAL',
          amount: targetExpense.amount,
          notes: `Subscription/Expense: ${targetExpense.name}`,
          broker: matchingAcc?.broker || 'Other',
          brokerAccountId: targetExpense.brokerAccountId
        };
        updatedAdjustments = [newAdj, ...updatedAdjustments];
      }
      localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updatedAdjustments));
      syncMetaToCloud('capital_adjustments', updatedAdjustments);

      return {
        subscriptionExpenses: updatedExpenses,
        bankTransactions: updatedBankTx,
        capitalAdjustments: updatedAdjustments
      };
    }),

    deleteSubscriptionExpense: (id) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const updatedExpenses = state.subscriptionExpenses.filter((e) => e.id !== id);
      localStorage.setItem(getScopedKey('traders_diary_subscription_expenses'), JSON.stringify(updatedExpenses));
      syncMetaToCloud('subscription_expenses', updatedExpenses);

      // Clean up linked double entry transaction
      const updatedBankTx = state.bankTransactions.filter((tx) => tx.id !== `btx-${id}`);
      localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedBankTx));
      syncMetaToCloud('bank_transactions', updatedBankTx);

      // Clean up linked double entry capital adjustment
      const updatedAdjustments = state.capitalAdjustments.filter((a) => a.id !== `adj-${id}`);
      localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updatedAdjustments));
      syncMetaToCloud('capital_adjustments', updatedAdjustments);

      return { 
        subscriptionExpenses: updatedExpenses, 
        bankTransactions: updatedBankTx,
        capitalAdjustments: updatedAdjustments
      };
    }),

    updateBrokerCharges: (charges) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      localStorage.setItem(getScopedKey('traders_diary_broker_charges'), JSON.stringify(charges));
      syncMetaToCloud('broker_charges', charges);
      return { brokerCharges: charges };
    }),

    addDirectBankTransaction: (tx) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const btxId = `btx-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      const newTx: BankTransaction = {
        ...tx,
        id: btxId
      };
      
      const updatedBankTxList = [newTx, ...state.bankTransactions];
      localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedBankTxList));
      syncMetaToCloud('bank_transactions', updatedBankTxList);

      let updatedAdjustments = state.capitalAdjustments;
      if ((tx.category === 'Broker Pay-in' || tx.category === 'Broker Pay-out') && tx.brokerAccountId) {
        const matchedAcc = state.brokerAccounts.find(a => a.id === tx.brokerAccountId);
        const adjType = (tx.type === 'DEPOSIT' ? 'WITHDRAWAL' : 'DEPOSIT') as 'DEPOSIT' | 'WITHDRAWAL';
        const newAdj: CapitalAdjustment = {
          id: `adj-${btxId}`,
          date: tx.date,
          time: tx.time,
          type: adjType,
          amount: tx.amount,
          notes: tx.notes,
          broker: matchedAcc ? matchedAcc.broker : 'Other',
          brokerAccountId: tx.brokerAccountId,
          bankAccountId: tx.bankAccountId
        };
        updatedAdjustments = [newAdj, ...state.capitalAdjustments];
        localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updatedAdjustments));
        syncMetaToCloud('capital_adjustments', updatedAdjustments);
      }

      return { 
        bankTransactions: updatedBankTxList,
        capitalAdjustments: updatedAdjustments,
        baseCapital: updateBaseCapital(state.brokerAccounts)
      };
    }),

    deleteDirectBankTransaction: (id) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const oldTx = state.bankTransactions.find(t => t.id === id);
      if (!oldTx) return {};

      const oldFY = getFinancialYear(oldTx.date);
      if (state.lockedFYs.includes(oldFY)) {
        toast.error(`Cannot delete entry: The financial year "${oldFY}" is locked. Unlock it in Profile settings.`);
        return {};
      }

      // If this transaction is linked to another bank transaction (e.g. Bank-to-Bank transfer), also remove its pair
      const linkedId = oldTx.linkedBankTxId;
      const updated = state.bankTransactions.filter((t) => t.id !== id && (linkedId ? t.id !== linkedId : true));
      localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updated));
      syncMetaToCloud('bank_transactions', updated);

      // Clean up linked adjustments
      const adjId = id.startsWith('btx-adj-') ? id.replace('btx-adj-', 'adj-') : `adj-${id}`;
      const updatedAdjustments = state.capitalAdjustments.filter((a) => a.id !== adjId && a.id !== id.replace('btx-', ''));
      localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updatedAdjustments));
      syncMetaToCloud('capital_adjustments', updatedAdjustments);

      // Clean up linked subscription expenses
      const subId = id.startsWith('btx-sub-') 
        ? id.replace('btx-sub-', '') 
        : id.startsWith('btx-exp-') 
        ? id.replace('btx-', '') 
        : id;
      const updatedExpenses = state.subscriptionExpenses.filter((s) => s.id !== subId && s.id !== id);
      localStorage.setItem(getScopedKey('traders_diary_subscription_expenses'), JSON.stringify(updatedExpenses));
      syncMetaToCloud('subscription_expenses', updatedExpenses);

      return { 
        bankTransactions: updated, 
        capitalAdjustments: updatedAdjustments,
        subscriptionExpenses: updatedExpenses,
        baseCapital: updateBaseCapital(state.brokerAccounts)
      };
    }),

    editDirectBankTransaction: (id, txData) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      const oldTx = state.bankTransactions.find(t => t.id === id);
      if (!oldTx) return {};

      const oldFY = getFinancialYear(oldTx.date);
      if (state.lockedFYs.includes(oldFY)) {
        toast.error(`Cannot edit entry: The financial year "${oldFY}" is locked. Unlock it in Profile settings.`);
        return {};
      }
      if (txData.date) {
        const newFY = getFinancialYear(txData.date);
        if (state.lockedFYs.includes(newFY)) {
          toast.error(`Cannot edit entry: The target financial year "${newFY}" is locked. Unlock it in Profile settings.`);
          return {};
        }
      }

      const linkedId = oldTx.linkedBankTxId;
      const updatedTxList = state.bankTransactions.map((tx) => {
        if (tx.id === id) {
          return { ...tx, ...txData };
        }
        if (linkedId && tx.id === linkedId) {
          const pairedUpdates: Partial<BankTransaction> = {};
          if (txData.amount !== undefined) pairedUpdates.amount = txData.amount;
          if (txData.date !== undefined) pairedUpdates.date = txData.date;
          if (txData.time !== undefined) pairedUpdates.time = txData.time;
          return { ...tx, ...pairedUpdates };
        }
        return tx;
      });
      localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedTxList));
      syncMetaToCloud('bank_transactions', updatedTxList);

      let updatedAdjustments = state.capitalAdjustments;
      const targetCategory = txData.category !== undefined ? txData.category : oldTx.category;
      const targetType = txData.type !== undefined ? txData.type : oldTx.type;
      const targetAmount = txData.amount !== undefined ? txData.amount : oldTx.amount;
      const targetNotes = txData.notes !== undefined ? txData.notes : oldTx.notes;
      const targetDate = txData.date || oldTx.date;
      const targetTime = txData.time || oldTx.time;
      const targetBrokerAccountId = txData.brokerAccountId || oldTx.brokerAccountId;
      const targetBankAccountId = txData.bankAccountId || oldTx.bankAccountId;

      const adjId = id.startsWith('btx-adj-') ? id.replace('btx-adj-', 'adj-') : `adj-${id}`;
      const hasAdj = state.capitalAdjustments.some(a => a.id === adjId);
      const adjType = (targetType === 'DEPOSIT' ? 'WITHDRAWAL' : 'DEPOSIT') as 'DEPOSIT' | 'WITHDRAWAL';

      if (targetCategory === 'Broker Pay-in' || targetCategory === 'Broker Pay-out') {
        if (targetBrokerAccountId) {
          const matchedAcc = state.brokerAccounts.find(a => a.id === targetBrokerAccountId);
          const newAdjData: CapitalAdjustment = {
            id: adjId,
            date: targetDate,
            time: targetTime,
            type: adjType,
            amount: targetAmount,
            notes: targetNotes,
            broker: matchedAcc ? matchedAcc.broker : 'Other',
            brokerAccountId: targetBrokerAccountId,
            bankAccountId: targetBankAccountId
          };
          if (hasAdj) {
            updatedAdjustments = state.capitalAdjustments.map(a => a.id === adjId ? newAdjData : a);
          } else {
            updatedAdjustments = [newAdjData, ...state.capitalAdjustments];
          }
          localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updatedAdjustments));
          syncMetaToCloud('capital_adjustments', updatedAdjustments);
        }
      } else {
        // Changed to a non-broker category, so remove the linked adjustment if it exists
        if (hasAdj) {
          updatedAdjustments = state.capitalAdjustments.filter(a => a.id !== adjId);
          localStorage.setItem(getScopedKey('traders_diary_adjustments'), JSON.stringify(updatedAdjustments));
          syncMetaToCloud('capital_adjustments', updatedAdjustments);
        }
      }

      return { 
        bankTransactions: updatedTxList,
        capitalAdjustments: updatedAdjustments,
        baseCapital: updateBaseCapital(state.brokerAccounts)
      };
    }),

    transferBankFunds: ({ fromBankId, toBankId, amount, date, time, notes }) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_ledger')) return {};
      if (!fromBankId || !toBankId || fromBankId === toBankId || amount <= 0) {
        return {};
      }

      const txDate = date || new Date().toISOString().split('T')[0];
      const txFY = getFinancialYear(txDate);
      if (state.lockedFYs.includes(txFY)) {
        toast.error(`Cannot transfer funds: The financial year "${txFY}" is locked. Unlock it in Profile settings.`);
        return {};
      }

      const fromBank = state.bankAccounts.find(b => b.id === fromBankId);
      const toBank = state.bankAccounts.find(b => b.id === toBankId);
      const fromName = fromBank ? `${fromBank.bankName} (${fromBank.accountHolderName})` : 'Source Bank';
      const toName = toBank ? `${toBank.bankName} (${toBank.accountHolderName})` : 'Destination Bank';

      const timestamp = Date.now();
      const rand = Math.random().toString(36).substr(2, 5);
      const outId = `btx-tr-out-${timestamp}-${rand}`;
      const inId = `btx-tr-in-${timestamp}-${rand}`;
      const txTime = time || new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      const userNote = notes?.trim() ? ` - ${notes.trim()}` : '';

      const outTx: BankTransaction = {
        id: outId,
        date: txDate,
        time: txTime,
        bankAccountId: fromBankId,
        type: 'WITHDRAWAL',
        amount,
        category: 'Internal Transfer',
        notes: `Transfer to ${toName}${userNote}`,
        linkedBankTxId: inId
      };

      const inTx: BankTransaction = {
        id: inId,
        date: txDate,
        time: txTime,
        bankAccountId: toBankId,
        type: 'DEPOSIT',
        amount,
        category: 'Internal Transfer',
        notes: `Received from ${fromName}${userNote}`,
        linkedBankTxId: outId
      };

      const updatedBankTxList = [outTx, inTx, ...state.bankTransactions];
      localStorage.setItem(getScopedKey('traders_diary_bank_transactions'), JSON.stringify(updatedBankTxList));
      syncMetaToCloud('bank_transactions', updatedBankTxList);

      return {
        bankTransactions: updatedBankTxList
      };
    }),

    addOrUpdateContractNote: (noteData) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_contract_notes')) return {};
      const totalCharges = Math.round(((noteData.brokerage || 0) + (noteData.taxes || 0)) * 100) / 100;
      const noteId = `cn-${noteData.date}-${noteData.brokerAccountId || noteData.broker}`;
      
      const newNote: DailyContractNote = {
        ...noteData,
        id: noteId,
        totalCharges,
        appliedToTrades: true
      };

      const filteredNotes = state.contractNotes.filter(n => n.id !== noteId);
      const updatedNotes = [newNote, ...filteredNotes];
      localStorage.setItem(getScopedKey('traders_diary_contract_notes'), JSON.stringify(updatedNotes));
      syncMetaToCloud('contract_notes', updatedNotes);

      // Target account matcher helper: strictly matches trades for this specific account
      const matchesTarget = (t: Trade) => {
        const tradeDate = t.exitDate || t.date;
        if (tradeDate !== noteData.date) return false;
        
        if (noteData.brokerAccountId) {
          if (t.brokerAccountId) {
            return t.brokerAccountId === noteData.brokerAccountId;
          }
          // Legacy trade without explicit brokerAccountId: match if this broker has only one account
          const targetAcc = state.brokerAccounts.find(a => a.id === noteData.brokerAccountId);
          if (targetAcc && t.broker) {
            const sameBrokerAccounts = state.brokerAccounts.filter(a => a.broker?.toLowerCase() === targetAcc.broker?.toLowerCase());
            if (sameBrokerAccounts.length === 1) {
              return t.broker.toLowerCase() === targetAcc.broker.toLowerCase();
            }
          }
          return false;
        }

        if (noteData.broker && t.broker) {
          return t.broker.toLowerCase() === noteData.broker.toLowerCase();
        }
        return true;
      };

      const dayTrades = state.trades.filter(matchesTarget);

      if (dayTrades.length > 0) {
        const totalTurnover = dayTrades.reduce((sum, t) => sum + (t.entryPrice * t.qty) + (t.exitPrice * t.qty), 0);
        const getOrderCount = (t: Trade) => {
          const validExits = (t.partialExits || []).filter(leg => leg && leg.qty > 0 && leg.price > 0);
          return 1 + Math.max(1, validExits.length);
        };
        const totalOrders = dayTrades.reduce((sum, t) => sum + getOrderCount(t), 0);
        const targetBrokerageTotal = Math.round((noteData.brokerage || 0) * 100) / 100;
        let allocatedBrokerageSoFar = 0;
        let matchedIdx = 0;

        const updatedTrades = state.trades.map(t => {
          if (matchesTarget(t)) {
            const isLastMatch = matchedIdx === dayTrades.length - 1;
            matchedIdx += 1;

            // Taxes (STT/CTT, exchange txn, stamp duty, GST) scale with turnover
            const tradeTurnover = (t.entryPrice * t.qty) + (t.exitPrice * t.qty);
            const taxProportion = totalTurnover > 0 ? (tradeTurnover / totalTurnover) : (1 / dayTrades.length);
            const allocTaxes = Math.round((noteData.taxes * taxProportion) * 100) / 100;

            // Brokerage scales with executed orders (flat per order, independent of value/qty)
            const orderProportion = totalOrders > 0 ? (getOrderCount(t) / totalOrders) : (1 / dayTrades.length);
            const allocBrokerage = isLastMatch
              ? Math.round((targetBrokerageTotal - allocatedBrokerageSoFar) * 100) / 100
              : Math.round((targetBrokerageTotal * orderProportion) * 100) / 100;
            allocatedBrokerageSoFar = Math.round((allocatedBrokerageSoFar + allocBrokerage) * 100) / 100;

            const allocTotalCharges = Math.round((allocBrokerage + allocTaxes) * 100) / 100;
            const netPnL = Math.round((t.grossPnL - allocTotalCharges) * 100) / 100;
            const deployedCap = t.entryPrice * t.qty;
            const roi = deployedCap > 0 ? Math.round((netPnL / deployedCap) * 10000) / 100 : 0;

            const updatedT: Trade = {
              ...t,
              brokerAccountId: t.brokerAccountId || noteData.brokerAccountId,
              useManualCharges: true,
              manualBrokerage: allocBrokerage,
              manualTaxes: allocTaxes,
              brokerage: allocBrokerage,
              taxes: allocTaxes,
              netPnL,
              roi
            };
            syncTradeToCloud('update', updatedT);
            return updatedT;
          }
          return t;
        });

        localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(updatedTrades));
        return { 
          contractNotes: updatedNotes,
          trades: updatedTrades 
        };
      }

      return { contractNotes: updatedNotes };
    }),

    deleteContractNote: (id) => set((state) => {
      if (blockIfReadOnly(state.access, 'modify_contract_notes')) return {};
      const targetNote = state.contractNotes.find(n => n.id === id);
      const updatedNotes = state.contractNotes.filter(n => n.id !== id);
      localStorage.setItem(getScopedKey('traders_diary_contract_notes'), JSON.stringify(updatedNotes));
      syncMetaToCloud('contract_notes', updatedNotes);

      if (targetNote) {
        const matchesTarget = (t: Trade) => {
          const tradeDate = t.exitDate || t.date;
          if (tradeDate !== targetNote.date) return false;
          if (targetNote.brokerAccountId) {
            if (t.brokerAccountId) return t.brokerAccountId === targetNote.brokerAccountId;
            const targetAcc = state.brokerAccounts.find(a => a.id === targetNote.brokerAccountId);
            if (targetAcc && t.broker) {
              const sameBrokerAccounts = state.brokerAccounts.filter(a => a.broker?.toLowerCase() === targetAcc.broker?.toLowerCase());
              if (sameBrokerAccounts.length === 1) return t.broker.toLowerCase() === targetAcc.broker.toLowerCase();
            }
            return false;
          }
          if (targetNote.broker && t.broker) return t.broker.toLowerCase() === targetNote.broker.toLowerCase();
          return true;
        };

        const updatedTrades = state.trades.map(t => {
          if (matchesTarget(t)) {
            const deployedCap = t.entryPrice * t.qty;
            const roi = deployedCap > 0 ? Math.round((t.grossPnL / deployedCap) * 10000) / 100 : 0;
            const updatedT: Trade = {
              ...t,
              useManualCharges: false,
              manualBrokerage: 0,
              manualTaxes: 0,
              brokerage: 0,
              taxes: 0,
              netPnL: t.grossPnL,
              roi
            };
            syncTradeToCloud('update', updatedT);
            return updatedT;
          }
          return t;
        });
        localStorage.setItem(getScopedKey('traders_diary_trades'), JSON.stringify(updatedTrades));
        return { contractNotes: updatedNotes, trades: updatedTrades };
      }

      return { contractNotes: updatedNotes };
    }),

    signUpUser: async (email, pass, metadata) => {
      const client = getSupabaseClient();
      if (!client) return { error: new Error('Supabase client not configured') };
      try {
        const { error } = await client.auth.signUp({ 
          email, 
          password: pass,
          options: {
            emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
            data: metadata || {}
          }
        });
        if (error) return { error };
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    },

    signInUser: async (email, pass) => {
      const client = getSupabaseClient();
      if (!client) return { error: new Error('Supabase client not configured') };
      try {
        const { error } = await client.auth.signInWithPassword({ email, password: pass });
        if (error) return { error };
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    },

    signInWithGoogle: async () => {
      const client = getSupabaseClient();
      if (!client) return { error: new Error('Supabase client not configured') };
      try {
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: window.location.origin,
          },
        });
        if (error) return { error };
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    },

    signOutUser: async () => {
      const client = getSupabaseClient();
      if (!client) return { error: new Error('Supabase client not configured') };
      try {
        const { error } = await client.auth.signOut();
        if (error) return { error };
        set({
          sessionUser: null,
          trades: [],
          setups: DEFAULT_SETUPS,
          baseCapital: 500000,
          capitalAdjustments: [],
          investments: [],
          contractNotes: [],
          dailyNotes: {},
          weeklyRetrospectives: {},
          brokerAccounts: DEFAULT_BROKER_ACCOUNTS,
          bankAccounts: DEFAULT_BANK_ACCOUNTS,
          bankTransactions: [],
          subscriptionExpenses: DEFAULT_SUBSCRIPTION_EXPENSES,
          brokerCharges: DEFAULT_BROKER_CHARGES,
          selectedFY: getCurrentLiveFY(),
          noTradeDays: [],
          lockedFYs: [],
          theme: loadTheme(),
          isPnlVisible: true
        });
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    },

    sendPasswordResetEmail: async (email) => {
      const client = getSupabaseClient();
      if (!client) return { error: new Error('Supabase client not configured') };
      try {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin
        });
        if (error) return { error };
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    },

    updatePassword: async (password) => {
      const client = getSupabaseClient();
      if (!client) return { error: new Error('Supabase client not configured') };
      try {
        const { error } = await client.auth.updateUser({ password });
        if (error) return { error };
        return { error: null };
      } catch (e) {
        return { error: e instanceof Error ? e : new Error(String(e)) };
      }
    },

    togglePnlVisibility: () => set((state) => {
      const nextVisible = !state.isPnlVisible;
      localStorage.setItem(getScopedKey('traders_diary_pnl_visibility'), JSON.stringify(nextVisible));
      return { isPnlVisible: nextVisible };
    }),
  };
});
