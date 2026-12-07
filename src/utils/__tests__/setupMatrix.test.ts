import { describe, it, expect } from 'vitest';
import { buildSetupBrokerMatrix } from '../setupMatrix';
import type { BrokerAccount, Trade } from '../../types';

const accounts: BrokerAccount[] = [
  { id: 'acc-1', broker: 'Dhan', accountName: 'Primary', startingCapital: 100000, active: true },
  { id: 'acc-2', broker: 'Zerodha', accountName: 'Secondary', startingCapital: 50000, active: true },
];

const makeTrade = (id: string, brokerAccountId: string, strategy: string, netPnL: number): Trade => ({
  id,
  date: '2026-04-10',
  entryTime: '09:30',
  exitTime: '10:00',
  segment: 'F&O',
  product: 'Intraday',
  action: 'BUY',
  symbol: 'NIFTY 24000 CE',
  qty: 65,
  entryPrice: 100,
  exitPrice: 120,
  slippagePoints: 0,
  stopLoss: 90,
  target: 130,
  strategy,
  rulesFollowed: [],
  emotion: 'Calm',
  mistake: 'None',
  notes: '',
  isExpiryDay: false,
  durationMinutes: 30,
  grossPnL: netPnL + 50,
  brokerage: 40,
  taxes: 10,
  netPnL,
  roi: 1,
  actualRR: null,
  brokerAccountId,
});

describe('buildSetupBrokerMatrix', () => {
  it('computes setup × account trades, netPnL, winRate, charges, and expectancy', () => {
    const trades = [
      makeTrade('1', 'acc-1', 'Breakout', 2000),
      makeTrade('2', 'acc-1', 'Breakout', -500),
      makeTrade('3', 'acc-2', 'Breakout', 1500),
      makeTrade('4', 'acc-2', 'Pullback', 1000),
    ];

    const { columns, rows } = buildSetupBrokerMatrix(trades, accounts);
    expect(columns.map((c) => c.key)).toEqual(['acc-1', 'acc-2']);
    expect(rows[0].setup).toBe('Breakout');
    expect(rows[0].total.trades).toBe(3);
    expect(rows[0].total.netPnL).toBe(3000);
    expect(rows[0].total.charges).toBe(150);
    expect(rows[0].total.expectancy).toBe(1000);
    expect(rows[0].byAccount['acc-1'].trades).toBe(2);
    expect(rows[0].byAccount['acc-1'].winRate).toBe(50);
    expect(rows[0].byAccount['acc-2'].netPnL).toBe(1500);
  });
});
