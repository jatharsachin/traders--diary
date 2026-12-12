import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { RecentTradingDaysStrip } from './RecentTradingDaysStrip';
import { NetPnLPrimaryCard } from './NetPnLPrimaryCard';

const amounts = { netPnL: 12345, grossPnL: 12999, charges: 654 };
it('masks daily and total amounts in recent day tooltips', () => {
  const render = (isPnlVisible: boolean) => renderToStaticMarkup(<RecentTradingDaysStrip
    isPnlVisible={isPnlVisible}
    recentTradingDays={[{ ...amounts, dateStr: '2026-04-02', dayName: 'Thu', dayNum: 2, monthShort: 'Apr', count: 1, isNoTrade: false }]}
    recentDaysTotal={{ ...amounts, tradeCount: 1, daysCount: 1 }}
  />);
  expect(render(true)).toContain('12,345');
  expect(render(false)).not.toMatch(/12,345|12,999|654/);
});

it('does not reveal the return percentage when hidden', () => {
  const markup = renderToStaticMarkup(<NetPnLPrimaryCard displayNetPnL={100} showCombined={false}
    combinedReturnPct={5} tradingReturnPct={10} totalSubExpenses={0} netBottomLinePnL={100}
    totalGrossPnL={110} totalBrokerage={5} totalTaxes={5} totalNetPnL={100} totalInvReturns={0}
    isPnlVisible={false} formatCurrency={String} />);
  expect(markup).not.toContain('10.0%');
});
