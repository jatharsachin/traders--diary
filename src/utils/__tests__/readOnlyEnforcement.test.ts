import { describe, it, expect, beforeEach } from 'vitest';
import {
  addCalendarMonths,
  assertWriteAllowed,
  canPerformAction,
  computePlanPricing,
  getAccessState,
  isProEntitled,
  isReadOnlyAccess,
  type SubscriptionSnapshot,
} from '../subscriptionEntitlements';
import { useTradeStore } from '../../store/useTradeStore';

describe('Multi-layer Read-Only Mode & Entitlement Enforcement', () => {
  const now = Date.parse('2026-12-13T03:00:00Z'); // 08:30 IST

  beforeEach(() => {
    useTradeStore.setState({
      trades: [
        {
          id: 'syn-trade-1',
          date: '2026-12-10',
          entryTime: '09:30',
          exitTime: '10:15',
          broker: 'Dhan',
          brokerAccountId: 'acc-1',
          segment: 'Equity Intraday',
          instrument: 'RELIANCE',
          action: 'BUY',
          quantity: 10,
          entryPrice: 1200,
          exitPrice: 1220,
          netPnL: 190,
          grossPnL: 200,
          brokerage: 0,
          taxes: 10,
          setupType: 'Breakout',
          emotion: 'Calm',
          notes: 'Synthetic baseline trade',
          tradeType: 'Intraday',
        } as never,
      ],
      dailyNotes: { '2026-12-10': { date: '2026-12-10', notes: 'Historical note' } } as never,
      capitalAdjustments: [],
      investments: [],
      setups: [{ name: 'Breakout', rules: 'Wait for close' }] as never,
      access: null,
    });
  });

  it('resolves OWNER_LIFETIME and excludes Owner from expiry or Read-Only Mode', () => {
    const owner: SubscriptionSnapshot = {
      plan: 'pro',
      status: 'active',
      isOwnerLifetime: true,
      staff: true,
      pricing: { enforcementEnabled: true },
    };
    expect(getAccessState(owner, now)).toBe('OWNER_LIFETIME');
    expect(isProEntitled(owner, now)).toBe(true);
    expect(isReadOnlyAccess(owner, now)).toBe(false);
    expect(assertWriteAllowed(owner, 'create_trade', now).allowed).toBe(true);
    expect(assertWriteAllowed(owner, 'clear_fy_data', now).allowed).toBe(true);
  });

  it('keeps enforcement disabled by default (enforcementEnabled = false)', () => {
    const expiredNoEnforcement: SubscriptionSnapshot = {
      plan: 'free',
      status: 'expired',
      pricing: { enforcementEnabled: false },
    };
    expect(getAccessState(expiredNoEnforcement, now)).toBe('TRIAL_EXPIRED');
    expect(isReadOnlyAccess(expiredNoEnforcement, now)).toBe(false);
    expect(assertWriteAllowed(expiredNoEnforcement, 'create_trade', now).allowed).toBe(true);
  });

  it('blocks all store write actions without mutating synthetic records when enforcementEnabled = true and expired', () => {
    const expiredEnforced = {
      plan: 'free' as const,
      status: 'expired' as const,
      pricing: {
        proQuarterlyInr: 499,
        proYearlyInr: 1599,
        trialDays: 30,
        freeMaxMonthlyTrades: 0,
        freeMaxBrokerAccounts: 0,
        enforcementEnabled: true,
      },
    };
    useTradeStore.getState().setAccess(expiredEnforced);

    const beforeTrades = useTradeStore.getState().trades.length;
    const beforeNotes = Object.keys(useTradeStore.getState().dailyNotes).length;

    // Trade writes blocked
    useTradeStore.getState().addTrade({
      date: '2026-12-13',
      instrument: 'TCS',
      broker: 'Dhan',
      segment: 'Equity Intraday',
      action: 'BUY',
      quantity: 5,
      entryPrice: 4000,
      exitPrice: 4050,
    } as never);
    useTradeStore.getState().editTrade('syn-trade-1', { notes: 'Mutated!' });
    useTradeStore.getState().deleteTrade('syn-trade-1');

    // Journal, Ledger, Investments, Strategies, Contract Notes, FY Clear blocked
    useTradeStore.getState().saveDailyNote('2026-12-13', { notes: 'Should not save' });
    useTradeStore.getState().deleteDailyNote('2026-12-10');
    useTradeStore.getState().saveWeeklyRetrospective('2026-W50', 'Blocked');
    useTradeStore.getState().toggleNoTradeDay('2026-12-13');
    useTradeStore.getState().setBaseCapital(999999);
    useTradeStore.getState().addCapitalAdjustment({ date: '2026-12-13', type: 'DEPOSIT', amount: 1000, notes: 'Blocked' } as never);
    useTradeStore.getState().addSetup({ name: 'BlockedSetup', rules: 'None' } as never);
    useTradeStore.getState().addInvestment({ symbol: 'INFY', quantity: 1, buyPrice: 1500, buyDate: '2026-12-13' } as never);
    useTradeStore.getState().clearFYData('FY 2026-27', { confirmPhrase: 'DELETE MY DATA' });

    expect(useTradeStore.getState().trades.length).toBe(beforeTrades);
    expect(useTradeStore.getState().trades[0].notes).toBe('Synthetic baseline trade');
    expect(Object.keys(useTradeStore.getState().dailyNotes).length).toBe(beforeNotes);
    expect(useTradeStore.getState().setups.length).toBe(1);
    expect(useTradeStore.getState().investments.length).toBe(0);

    // Allowed read-only operations remain permitted
    expect(canPerformAction(expiredEnforced, 'export_data', now).allowed).toBe(true);
    expect(canPerformAction(expiredEnforced, 'view_trades', now).allowed).toBe(true);
    expect(canPerformAction(expiredEnforced, 'view_billing', now).allowed).toBe(true);
    expect(canPerformAction(expiredEnforced, 'upgrade_or_renew', now).allowed).toBe(true);
    expect(canPerformAction(expiredEnforced, 'contact_support', now).allowed).toBe(true);
  });

  it('blocks empty overwrite, price updates and FY locks before persistence', async () => {
    const store = useTradeStore.getState();
    store.setAccess({plan:'free', status:'expired', pricing:{proQuarterlyInr:499, proYearlyInr:1599, trialDays:30, freeMaxMonthlyTrades:0, freeMaxBrokerAccounts:0, enforcementEnabled:true}});
    expect(() => store.bulkImportTrades([], true, {confirmPhrase:'DELETE MY DATA'})).toThrow(/Read-Only/);
    store.toggleLockFY('FY 2026-27');
    await store.syncAllInvestmentPrices();
    const after = useTradeStore.getState();
    for (const key of ['trades','bankTransactions','subscriptionExpenses','brokerAccounts','investments','lockedFYs'] as const) {
      expect(after[key]).toBe(store[key]);
    }
  });

  it('verifies calendar-month edge cases (Jan 31, Mar 31, leap year Feb 29 2028) and approved pricing', () => {
    expect(addCalendarMonths('2026-01-31T00:00:00Z', 3)).toBe('2026-04-30T00:00:00.000Z');
    expect(addCalendarMonths('2026-03-31T00:00:00Z', 3)).toBe('2026-06-30T00:00:00.000Z');
    expect(addCalendarMonths('2028-02-29T00:00:00Z', 12)).toBe('2029-02-28T00:00:00.000Z');

    const p = computePlanPricing();
    expect(p.quarterlyPriceInr).toBe(499);
    expect(p.yearlyPriceInr).toBe(1599);
    expect(p.effectiveQuarterlyMonthlyInr).toBe(166.33);
    expect(p.effectiveYearlyMonthlyInr).toBe(133.25);
    expect(p.regularAnnualEquivalentInr).toBe(1996);
    expect(p.yearlySavingsInr).toBe(397);
    expect(p.yearlySavingsPercent).toBe(19.89);
  });
});
