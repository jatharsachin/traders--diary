import { useRefreshMotion } from '../../utils/motion';
import { useMemo, useState } from 'react';
import { JournalMetric } from '../ui/JournalMetric';
import { Target, ChartNoAxesCombined, Scale, TrendingDown, RefreshCw, ListMinus } from 'lucide-react';
import type { Trade } from '../../types';
import { analyzeTrades, dimensions, type Dimension } from '../../utils/tradeAnalytics';

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const money = (n: number | null) => n === null ? '—' : rupees.format(n);
const ratio = (n: number | null) => n === null ? '—' : n.toFixed(2);
const tone = (n: number) => n > 0 ? 'var(--profit)' : n < 0 ? 'var(--loss)' : 'var(--text)';
const rankings = { net: 'Net P&L', expectancy: 'Expectancy', count: 'Trade count', winRate: 'Win rate' };

export function PerformanceAnalytics({ trades, visible }: { trades: Trade[]; visible: boolean }) {
  const [by, setBy] = useState<Dimension>('strategy');
  const [limit, setLimit] = useState(0);
  const [rank, setRank] = useState<keyof typeof rankings>('net');
  const [minimum, setMinimum] = useState(1);
  const { total, rows, skipped } = useMemo(() => analyzeTrades(trades, by, limit), [trades, by, limit]);
  const ranked = rows.filter(r => r.count >= minimum)
    .sort((a, b) => (b[rank] ?? 0) - (a[rank] ?? 0) || a.name.localeCompare(b.name));
  const scale = ranked.reduce((max, r) => Math.max(max, Math.abs(r.net)), 1);
  const refresh = useRefreshMotion([by, limit, rank, minimum].join('|'));
  const metrics = [
    ['Expectancy', money(total.expectancy), 'Average net P&L per trade', Target],
    ['Profit factor', ratio(total.profitFactor), 'Winning P&L divided by absolute losing P&L', ChartNoAxesCombined],
    ['Payoff ratio', ratio(total.payoff), 'Average win divided by average loss magnitude', Scale],
    ['Max drawdown', money(total.drawdown), 'Largest fall from a prior cumulative net P&L peak, starting at zero', TrendingDown],
    ['Recovery factor', ratio(total.recovery), 'Net P&L divided by maximum drawdown', RefreshCw],
    ['Losing streak', String(total.longestLoss), 'Most consecutive losing trades', ListMinus],
  ] as const;
  return (
    <section className="glass-card analytics" aria-label="Performance analytics">
      <div className="widget-line">
        <h3><ChartNoAxesCombined size={17} /> Performance analytics</h3>
        <select aria-label="Trade sample" value={limit} onChange={e => setLimit(+e.target.value)}>
          <option value={0}>All filtered trades</option>
          {[20, 50, 100].map(n => <option key={n} value={n}>Last {n} trades</option>)}
        </select>
      </div>
      {!visible ? <p>Show P&L to view analytics.</p> : !total.count ? <p>No completed trades with saved P&L in this selection.</p> : <>
        <p>{total.count} {total.count === 1 ? 'trade' : 'trades'} by exit time · {total.wins} {total.wins === 1 ? 'win' : 'wins'} · {total.losses} {total.losses === 1 ? 'loss' : 'losses'} · {total.count - total.wins - total.losses} flat</p>
        <div className="summary-grid analytics-metrics">
          {metrics.map(([name, value, help, icon]) => (
            <JournalMetric key={name} label={name} value={value} title={help} icon={icon}
              tone={name !== 'Expectancy' || !total.net ? 'neutral' : total.net > 0 ? 'profit' : 'loss'} />
          ))}
        </div>
        <div className="widget-line analytics-filters">
          <label>Group by <select value={by} onChange={e => setBy(e.target.value as Dimension)}>
            {Object.entries(dimensions).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select></label>
          <label>Rank by <select value={rank} onChange={e => setRank(e.target.value as keyof typeof rankings)}>
            {Object.entries(rankings).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select></label>
          <label>Min trades <select value={minimum} onChange={e => setMinimum(+e.target.value)}>
            {[1, 5, 10, 20].map(n => <option key={n}>{n}</option>)}
          </select></label>
        </div>
        {!ranked.length ? <p>No groups meet this minimum. Try a smaller sample threshold.</p> :
          <div ref={refresh} className="analytics-table" tabIndex={0} role="region" aria-label="Group comparison">
            <table>
              <thead><tr><th>{dimensions[by]}</th><th>Trades</th><th>Win rate</th><th>Net P&L</th><th>Per trade</th><th>Profit factor</th><th>Max drawdown</th></tr></thead>
              <tbody>{ranked.map(r => <tr key={r.name}>
                <td>{r.name}</td><td>{r.count}</td><td>{r.winRate?.toFixed(1)}%</td>
                <td style={{ color: tone(r.net) }}>{money(r.net)}
                  <i style={{ width: Math.abs(r.net) / scale * 100 + '%' }} /></td>
                <td>{money(r.expectancy)}</td><td>{ratio(r.profitFactor)}</td><td>{money(r.drawdown)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
        <details><summary>How to read these numbers</summary>
          <p>Each saved trade counts once. Only the table uses the minimum group size. Bars compare absolute net P&L. A dash means the ratio is undefined.</p>
          {metrics.map(([name,,help]) => <p key={name}><b>{name}</b> · {help}</p>)}
        </details>
      </>}
      {visible && skipped > 0 && <p>Excluded {skipped} records without a valid net P&L.</p>}
    </section>
  );
}
