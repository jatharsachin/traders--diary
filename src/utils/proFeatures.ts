import type { Trade, BrokerChargesConfig } from '../types';
import { calculateIndianTaxesAndBrokerage } from './taxEngine';
import { readUserScopedStorage, writeUserScopedStorage, removeUserScopedStorage } from './userScopedStorage';

// ---- F1: Advance Tax ----
export interface AdvanceTaxInstalment {
  dueDateLabel: string;
  monthDay: string; // MM-DD
  cumulativePct: number;
  cumulativeAmount: number;
}

export function computeAdvanceTaxSchedule(estimatedTax: number): AdvanceTaxInstalment[] {
  if (!Number.isFinite(estimatedTax) || estimatedTax < 10000) return [];
  return [
    { dueDateLabel: '15 Jun', monthDay: '06-15', cumulativePct: 15, cumulativeAmount: Math.round(estimatedTax * 0.15) },
    { dueDateLabel: '15 Sep', monthDay: '09-15', cumulativePct: 45, cumulativeAmount: Math.round(estimatedTax * 0.45) },
    { dueDateLabel: '15 Dec', monthDay: '12-15', cumulativePct: 75, cumulativeAmount: Math.round(estimatedTax * 0.75) },
    { dueDateLabel: '15 Mar', monthDay: '03-15', cumulativePct: 100, cumulativeAmount: Math.round(estimatedTax) },
  ];
}

export function getUpcomingAdvanceTaxReminder(estimatedTax: number, now = new Date()): AdvanceTaxInstalment | null {
  const schedule = computeAdvanceTaxSchedule(estimatedTax);
  if (schedule.length === 0) return null;
  const year = now.getFullYear();
  for (const item of schedule) {
    const [m, d] = item.monthDay.split('-').map(Number);
    const due = new Date(year, m - 1, d);
    const diffDays = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 0 && diffDays <= 15) return item;
  }
  return null;
}

// ---- F2: Risk Guard (new UI key: tdp_risk_guard) ----
export const RISK_GUARD_KEY = 'tdp_risk_guard';

export interface RiskGuardSettings {
  maxDailyLoss: number | null;
  maxTradesPerDay: number | null;
  maxDailyCharges: number | null;
}

export function loadRiskGuardSettings(): RiskGuardSettings {
  try {
    const raw = readUserScopedStorage(RISK_GUARD_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { maxDailyLoss: null, maxTradesPerDay: null, maxDailyCharges: null };
}

export function saveRiskGuardSettings(settings: RiskGuardSettings): void {
  try {
    writeUserScopedStorage(RISK_GUARD_KEY, JSON.stringify(settings));
  } catch { /* ignore */ }
}

export function evaluateRiskGuard(todayTrades: Trade[], settings: RiskGuardSettings): string[] {
  const warnings: string[] = [];
  if (todayTrades.length === 0) return warnings;

  const todayNet = todayTrades.reduce((s, t) => s + (t.netPnL || 0), 0);
  const todayCharges = todayTrades.reduce((s, t) => s + (t.brokerage || 0) + (t.taxes || 0), 0);

  if (settings.maxDailyLoss && settings.maxDailyLoss > 0 && todayNet < -settings.maxDailyLoss) {
    warnings.push(`Daily loss limit breached (₹${Math.abs(Math.round(todayNet)).toLocaleString('en-IN')} > ₹${settings.maxDailyLoss.toLocaleString('en-IN')})`);
  }
  if (settings.maxTradesPerDay && settings.maxTradesPerDay > 0 && todayTrades.length > settings.maxTradesPerDay) {
    warnings.push(`Max trades/day breached (${todayTrades.length} > ${settings.maxTradesPerDay})`);
  }
  if (settings.maxDailyCharges && settings.maxDailyCharges > 0 && todayCharges > settings.maxDailyCharges) {
    warnings.push(`Max daily charges breached (₹${Math.round(todayCharges).toLocaleString('en-IN')} > ₹${settings.maxDailyCharges.toLocaleString('en-IN')})`);
  }
  return warnings;
}

// ---- F3: Contract Note Reconciliation (read-only comparison) ----
export interface ContractNoteLine {
  date: string;
  symbol: string;
  netPnL: number;
  charges?: number;
}

export interface ReconciliationResult {
  matched: ContractNoteLine[];
  mismatched: { note: ContractNoteLine; tradePnL: number }[];
  missing: ContractNoteLine[];
}

export function reconcileContractNotes(notes: ContractNoteLine[], trades: Trade[]): ReconciliationResult {
  const matched: ContractNoteLine[] = [];
  const mismatched: { note: ContractNoteLine; tradePnL: number }[] = [];
  const missing: ContractNoteLine[] = [];

  for (const n of notes) {
    const sym = n.symbol.trim().toUpperCase();
    const candidates = trades.filter(
      (t) => (t.exitDate || t.date) === n.date && t.symbol.trim().toUpperCase() === sym
    );
    if (candidates.length === 0) {
      missing.push(n);
    } else {
      const sumPnL = candidates.reduce((s, t) => s + (t.netPnL || 0), 0);
      if (Math.abs(sumPnL - n.netPnL) <= 5) {
        matched.push(n);
      } else {
        mismatched.push({ note: n, tradePnL: sumPnL });
      }
    }
  }

  return { matched, mismatched, missing };
}

// ---- F4: Instrument Lifetime & Monthly Charges Leakage ----
export interface InstrumentStat {
  symbol: string;
  trades: number;
  winRate: number;
  netPnL: number;
  charges: number;
  expectancy: number;
  profitFactor: number;
}

export function buildInstrumentLifetimeStats(trades: Trade[]): InstrumentStat[] {
  const map = new Map<string, { trades: number; wins: number; netPnL: number; charges: number; grossWin: number; grossLoss: number }>();
  for (const t of trades) {
    const sym = (t.symbol || 'UNKNOWN').trim().toUpperCase();
    const cur = map.get(sym) || { trades: 0, wins: 0, netPnL: 0, charges: 0, grossWin: 0, grossLoss: 0 };
    cur.trades += 1;
    if (t.netPnL > 0) {
      cur.wins += 1;
      cur.grossWin += t.netPnL;
    } else if (t.netPnL < 0) {
      cur.grossLoss += Math.abs(t.netPnL);
    }
    cur.netPnL += t.netPnL || 0;
    cur.charges += (t.brokerage || 0) + (t.taxes || 0);
    map.set(sym, cur);
  }
  return Array.from(map.entries())
    .map(([symbol, s]) => ({
      symbol,
      trades: s.trades,
      winRate: s.trades > 0 ? (s.wins / s.trades) * 100 : 0,
      netPnL: s.netPnL,
      charges: s.charges,
      expectancy: s.trades > 0 ? s.netPnL / s.trades : 0,
      profitFactor: s.grossLoss > 0 ? s.grossWin / s.grossLoss : s.grossWin > 0 ? Infinity : 0,
    }))
    .sort((a, b) => Math.abs(b.netPnL) - Math.abs(a.netPnL));
}

export function buildMonthlyChargesLeakage(trades: Trade[]): { month: string; grossPnL: number; charges: number; netPnL: number }[] {
  const map = new Map<string, { grossPnL: number; charges: number; netPnL: number }>();
  for (const t of trades) {
    const m = (t.exitDate || t.date || '').substring(0, 7);
    if (!m) continue;
    const cur = map.get(m) || { grossPnL: 0, charges: 0, netPnL: 0 };
    cur.grossPnL += t.grossPnL || 0;
    cur.charges += (t.brokerage || 0) + (t.taxes || 0);
    cur.netPnL += t.netPnL || 0;
    map.set(m, cur);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, v]) => ({ month, ...v }));
}

// ---- F5: Weekly Review structured storage (new key: tdp_weekly_reviews) ----
export const WEEKLY_REVIEWS_KEY = 'tdp_weekly_reviews';

export interface WeeklyReviewReflection {
  well: string;
  wrong: string;
  rule: string;
}

export function loadWeeklyReviews(): Record<string, WeeklyReviewReflection> {
  try {
    const raw = readUserScopedStorage(WEEKLY_REVIEWS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {};
}

export function saveWeeklyReview(weekId: string, entry: WeeklyReviewReflection): void {
  try {
    const all = loadWeeklyReviews();
    all[weekId] = entry;
    writeUserScopedStorage(WEEKLY_REVIEWS_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}

// ---- F6: Monthly Goal (new key: tdp_monthly_goal) ----
export const MONTHLY_GOAL_KEY = 'tdp_monthly_goal';

export function loadMonthlyGoal(): number | null {
  try {
    const raw = readUserScopedStorage(MONTHLY_GOAL_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function saveMonthlyGoal(goal: number | null): void {
  try {
    if (goal && goal > 0) writeUserScopedStorage(MONTHLY_GOAL_KEY, String(goal));
    else removeUserScopedStorage(MONTHLY_GOAL_KEY);
  } catch { /* ignore */ }
}

// ---- F8: Break-even Calculator ----
export function calculateBreakEvenPoints(params: {
  segment: 'Equity' | 'F&O' | 'Commodity' | 'Currency';
  product: 'Intraday' | 'Delivery';
  action: 'BUY' | 'SELL';
  symbol: string;
  qty: number;
  price: number;
  optionType?: 'CE' | 'PE' | 'None';
  chargesConfig?: BrokerChargesConfig;
}): { totalCharges: number; pointsRequired: number; pctRequired: number } {
  const { qty, price } = params;
  if (qty <= 0 || price <= 0) return { totalCharges: 0, pointsRequired: 0, pctRequired: 0 };
  const res = calculateIndianTaxesAndBrokerage(
    params.segment,
    params.product,
    params.action,
    qty,
    price,
    price,
    params.chargesConfig,
    undefined,
    undefined,
    undefined,
    params.symbol,
    params.optionType
  );
  const pointsRequired = res.totalCharges / qty;
  const pctRequired = (pointsRequired / price) * 100;
  return { totalCharges: res.totalCharges, pointsRequired, pctRequired };
}
