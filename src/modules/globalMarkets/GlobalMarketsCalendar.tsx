import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { VenueLogo } from './VenueLogo';
import { formatApproxInr, getIstFinancialYear, toIstDateString } from './calculations';
import type { FxRateEntry, GlobalAccount, PositionRecord } from './types';

interface DayEntry {
  fy: string; // IST YYYY-MM-DD
  position: PositionRecord;
}

interface GlobalMarketsCalendarProps {
  daily: DayEntry[];
  allPositions: PositionRecord[];
  accountMap: Map<string, GlobalAccount>;
  rates: FxRateEntry[];
  isPnlVisible: boolean;
  fyFilter: string;
  defaultCurrency?: string;
  onOpenDateInLogs: (dateKey: string) => void;
}

interface AggBucket {
  gross: number;
  fees: number;
  tax: number;
  funding: number;
  net: number;
  charges: number;
  count: number;
}

type CurMap = Record<string, AggBucket>;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function addToCurMap(map: CurMap, p: PositionRecord) {
  const cur = p.currency || 'USDT';
  const prev = map[cur] ?? { gross: 0, fees: 0, tax: 0, funding: 0, net: 0, charges: 0, count: 0 };
  const gross = Number(p.realizedGross) || 0;
  const fees = Number(p.realizedFees) || 0;
  const tax = Number(p.realizedTaxes) || 0;
  const funding = Number(p.realizedFunding) || 0;
  const net = Number(p.realizedNet) || 0;
  map[cur] = {
    gross: prev.gross + gross,
    fees: prev.fees + fees,
    tax: prev.tax + tax,
    funding: prev.funding + funding,
    net: prev.net + net,
    charges: prev.charges + fees + tax,
    count: prev.count + 1,
  };
}

function fmtAmt(val: number, cur: string, signed = false): string {
  const abs = Math.abs(val);
  const numStr = abs >= 100
    ? abs.toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : abs.toFixed(abs >= 1 ? 2 : 4).replace(/\.?0+$/, '');
  const sign = val < 0 ? '-' : signed && val > 0 ? '+' : '';
  return cur === 'INR' ? `${sign}₹${numStr}` : `${sign}${numStr} ${cur}`;
}

function fmtCompactAmt(val: number, cur: string): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : val > 0 ? '+' : '';
  const sym = cur === 'INR' ? '₹' : '';
  if (abs >= 100000) return `${sign}${sym}${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}${sym}${(abs / 1000).toFixed(1)}k`;
  return `${sign}${sym}${abs.toFixed(abs >= 10 ? 0 : 2).replace(/\.?0+$/, '')}`;
}

function primaryEntry(map: CurMap): [string, AggBucket] | null {
  const entries = Object.entries(map);
  if (!entries.length) return null;
  entries.sort((a, b) => b[1].count - a[1].count);
  return entries[0];
}

function formatCurList(
  map: CurMap,
  field: 'gross' | 'charges' | 'net',
  isPnlVisible: boolean,
  signed = false,
  fallbackCurrency = 'USDT'
): string {
  if (!isPnlVisible) return '••••';
  const entries = Object.entries(map);
  if (!entries.length) return fmtAmt(0, fallbackCurrency, false);
  return entries.map(([cur, b]) => fmtAmt(b[field], cur, signed)).join(' · ');
}

function formatDateHeading(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
}

function getFyStartYear(fyStr: string, fallbackDate: string): number {
  const m = fyStr.match(/(\d{4})/);
  if (m) return Number(m[1]);
  const [y, mo] = fallbackDate.split('-').map(Number);
  return mo >= 4 ? y : y - 1;
}

export function GlobalMarketsCalendar({
  daily,
  allPositions,
  accountMap,
  rates,
  isPnlVisible,
  fyFilter,
  defaultCurrency = 'USDT',
  onOpenDateInLogs,
}: GlobalMarketsCalendarProps) {
  const todayIst = useMemo(() => toIstDateString(new Date().toISOString()), []);
  const [activePnlTab, setActivePnlTab] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [calendarViewMode, setCalendarViewMode] = useState<'tile' | 'row'>('tile');
  const [calYear, setCalYear] = useState(() => Number(todayIst.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(() => Number(todayIst.slice(5, 7)) - 1); // 0..11
  const [fyStartYear, setFyStartYear] = useState(() => getFyStartYear(fyFilter, todayIst));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedWeekNum, setSelectedWeekNum] = useState<number | null>(null);
  const [selectedMonthNum, setSelectedMonthNum] = useState<number | null>(null);
  const [customRangeStart, setCustomRangeStart] = useState('');
  const [customRangeEnd, setCustomRangeEnd] = useState('');

  const effectiveFyStart = fyFilter ? getFyStartYear(fyFilter, todayIst) : fyStartYear;

  // Group daily entries by IST date string
  const dailyMap = useMemo(() => {
    const map = new Map<string, { curMap: CurMap; positions: PositionRecord[] }>();
    for (const { fy: dateKey, position: p } of daily) {
      const bucket = map.get(dateKey) ?? { curMap: {}, positions: [] };
      addToCurMap(bucket.curMap, p);
      bucket.positions.push(p);
      map.set(dateKey, bucket);
    }
    return map;
  }, [daily]);

  const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
  const firstDow = (new Date(Date.UTC(calYear, calMonth, 1)).getUTCDay() + 6) % 7; // Mon=0..Sun=6
  const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;

  // Monthly totals
  const monthTotals = useMemo(() => {
    const curMap: CurMap = {};
    let totalDays = 0;
    let tradedOnDays = 0;
    let profitDays = 0;
    let maxWinStreak = 0;
    let runWin = 0;
    const dayResults: number[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${monthPrefix}-${String(d).padStart(2, '0')}`;
      totalDays += 1;
      const entry = dailyMap.get(dateStr);
      if (entry) {
        tradedOnDays += 1;
        for (const p of entry.positions) addToCurMap(curMap, p);
        const prim = primaryEntry(entry.curMap);
        const net = prim ? prim[1].net : 0;
        dayResults.push(net);
        if (net > 0) {
          profitDays += 1;
          runWin += 1;
          if (runWin > maxWinStreak) maxWinStreak = runWin;
        } else if (net < 0) {
          runWin = 0;
        }
      }
    }
    let currentStreak = 0;
    for (let i = dayResults.length - 1; i >= 0; i--) {
      if (dayResults[i] > 0) currentStreak += 1;
      else break;
    }
    return { curMap, totalDays, tradedOnDays, profitDays, maxWinStreak, currentStreak };
  }, [calYear, calMonth, daysInMonth, monthPrefix, dailyMap]);

  // FY Weeks (Apr 1 .. Mar 31)
  const fyWeeks = useMemo(() => {
    const start = new Date(Date.UTC(effectiveFyStart, 3, 1));
    const end = new Date(Date.UTC(effectiveFyStart + 1, 2, 31));
    const weeks: Array<{
      weekNum: number;
      startDate: string;
      endDate: string;
      formattedRange: string;
      curMap: CurMap;
      positions: PositionRecord[];
      tradeCount: number;
    }> = [];

    let cur = new Date(start);
    let wNum = 1;
    while (cur <= end) {
      const wStart = new Date(cur);
      const wEnd = new Date(cur);
      const dow = (wStart.getUTCDay() + 6) % 7; // Mon=0..Sun=6
      wEnd.setUTCDate(wStart.getUTCDate() + (6 - dow));
      if (wEnd > end) wEnd.setTime(end.getTime());

      const startDate = wStart.toISOString().slice(0, 10);
      const endDate = wEnd.toISOString().slice(0, 10);
      const curMap: CurMap = {};
      const positions: PositionRecord[] = [];
      let tradeCount = 0;

      const iter = new Date(wStart);
      while (iter <= wEnd) {
        const dk = iter.toISOString().slice(0, 10);
        const entry = dailyMap.get(dk);
        if (entry) {
          tradeCount += entry.positions.length;
          for (const p of entry.positions) {
            addToCurMap(curMap, p);
            positions.push(p);
          }
        }
        iter.setUTCDate(iter.getUTCDate() + 1);
      }

      const sLabel = `${wStart.getUTCDate()} ${MONTHS_SHORT[wStart.getUTCMonth()]}`;
      const eLabel = `${wEnd.getUTCDate()} ${MONTHS_SHORT[wEnd.getUTCMonth()]}`;
      weeks.push({
        weekNum: wNum++,
        startDate,
        endDate,
        formattedRange: startDate === endDate ? sLabel : `${sLabel} - ${eLabel}`,
        curMap,
        positions,
        tradeCount,
      });
      cur = new Date(wEnd);
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return weeks;
  }, [effectiveFyStart, dailyMap]);

  // FY Months (Apr .. Mar)
  const fyMonths = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const monthIndex = (3 + idx) % 12; // 3=Apr..2=Mar
      const y = monthIndex >= 3 ? effectiveFyStart : effectiveFyStart + 1;
      const prefix = `${y}-${String(monthIndex + 1).padStart(2, '0')}`;
      const curMap: CurMap = {};
      const positions: PositionRecord[] = [];
      for (const [dk, entry] of dailyMap.entries()) {
        if (dk.startsWith(prefix)) {
          for (const p of entry.positions) {
            addToCurMap(curMap, p);
            positions.push(p);
          }
        }
      }
      return {
        monthNum: idx + 1,
        monthIndex,
        year: y,
        name: MONTHS[monthIndex],
        shortName: MONTHS_SHORT[monthIndex],
        prefix,
        curMap,
        positions,
        tradeCount: positions.length,
      };
    });
  }, [effectiveFyStart, dailyMap]);

  // Yearly totals
  const yearTotals = useMemo(() => {
    const curMap: CurMap = {};
    for (const m of fyMonths) {
      for (const p of m.positions) addToCurMap(curMap, p);
    }
    return curMap;
  }, [fyMonths]);

  // Streaks for weekly & yearly
  const computeStreaks = (items: Array<{ tradeCount: number; curMap: CurMap }>) => {
    let maxStreak = 0;
    let run = 0;
    const nets: number[] = [];
    let traded = 0;
    let profit = 0;
    for (const it of items) {
      if (it.tradeCount === 0) continue;
      traded += 1;
      const prim = primaryEntry(it.curMap);
      const net = prim ? prim[1].net : 0;
      nets.push(net);
      if (net > 0) {
        profit += 1;
        run += 1;
        if (run > maxStreak) maxStreak = run;
      } else if (net < 0) {
        run = 0;
      }
    }
    let currentStreak = 0;
    for (let i = nets.length - 1; i >= 0; i--) {
      if (nets[i] > 0) currentStreak += 1;
      else break;
    }
    return { total: items.length, traded, profit, maxStreak, currentStreak };
  };

  const activeStats = useMemo(() => {
    if (activePnlTab === 'weekly') {
      const s = computeStreaks(fyWeeks);
      return {
        ...s,
        labels: {
          total: 'Trading Weeks',
          traded: 'Traded On',
          profit: 'In-Profit Weeks',
          maxStreak: 'Winning Streak',
          currentStreak: 'Current Streak',
        },
      };
    }
    if (activePnlTab === 'yearly') {
      const s = computeStreaks(fyMonths);
      return {
        ...s,
        labels: {
          total: 'Trading Months',
          traded: 'Traded On',
          profit: 'In-Profit Months',
          maxStreak: 'Winning Streak',
          currentStreak: 'Current Streak',
        },
      };
    }
    return {
      total: monthTotals.totalDays,
      traded: monthTotals.tradedOnDays,
      profit: monthTotals.profitDays,
      maxStreak: monthTotals.maxWinStreak,
      currentStreak: monthTotals.currentStreak,
      labels: {
        total: 'Trading Days',
        traded: 'Traded On',
        profit: 'In-Profit Days',
        maxStreak: 'Winning Streak',
        currentStreak: 'Current Streak',
      },
    };
  }, [activePnlTab, fyWeeks, fyMonths, monthTotals]);

  const headerTitle = activePnlTab === 'monthly'
    ? `${MONTHS[calMonth]} ${calYear}`
    : `FY ${effectiveFyStart}-${String(effectiveFyStart + 1).slice(-2)}`;

  const activeCurMap = activePnlTab === 'monthly' ? monthTotals.curMap : yearTotals;
  const activePrimaryNet = primaryEntry(activeCurMap)?.[1].net ?? 0;

  const handlePrev = () => {
    if (activePnlTab === 'monthly') {
      const d = new Date(Date.UTC(calYear, calMonth - 1, 1));
      setCalYear(d.getUTCFullYear());
      setCalMonth(d.getUTCMonth());
      setSelectedDate(null);
    } else if (!fyFilter) {
      setFyStartYear((y) => y - 1);
      setSelectedWeekNum(null);
      setSelectedMonthNum(null);
    }
  };

  const handleNext = () => {
    if (activePnlTab === 'monthly') {
      const d = new Date(Date.UTC(calYear, calMonth + 1, 1));
      setCalYear(d.getUTCFullYear());
      setCalMonth(d.getUTCMonth());
      setSelectedDate(null);
    } else if (!fyFilter) {
      setFyStartYear((y) => y + 1);
      setSelectedWeekNum(null);
      setSelectedMonthNum(null);
    }
  };

  const hasSelection =
    (activePnlTab === 'monthly' && selectedDate !== null) ||
    (activePnlTab === 'weekly' && selectedWeekNum !== null) ||
    (activePnlTab === 'yearly' && selectedMonthNum !== null);

  const selectedTrades = useMemo(() => {
    if (activePnlTab === 'weekly' && selectedWeekNum !== null) {
      return fyWeeks.find((w) => w.weekNum === selectedWeekNum)?.positions ?? [];
    }
    if (activePnlTab === 'yearly' && selectedMonthNum !== null) {
      return fyMonths.find((m) => m.monthNum === selectedMonthNum)?.positions ?? [];
    }
    if (activePnlTab === 'monthly' && selectedDate) {
      return dailyMap.get(selectedDate)?.positions ?? [];
    }
    return [];
  }, [activePnlTab, selectedDate, selectedWeekNum, selectedMonthNum, fyWeeks, fyMonths, dailyMap]);

  const detailsTitle = useMemo(() => {
    if (activePnlTab === 'weekly' && selectedWeekNum !== null) {
      const w = fyWeeks.find((x) => x.weekNum === selectedWeekNum);
      return w ? `Logs for Week ${w.weekNum} (${w.formattedRange})` : '';
    }
    if (activePnlTab === 'yearly' && selectedMonthNum !== null) {
      const m = fyMonths.find((x) => x.monthNum === selectedMonthNum);
      return m ? `Logs for ${m.name} ${m.year}` : '';
    }
    return selectedDate ? `Logs for ${formatDateHeading(selectedDate)}` : '';
  }, [activePnlTab, selectedDate, selectedWeekNum, selectedMonthNum, fyWeeks, fyMonths]);

  const renderTooltip = (title: string, curMap: CurMap, count: number, rangeLabel?: string) => (
    <div className="calendar-tooltip glass-card">
      <h4 style={{ fontSize: '0.8rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px', marginBottom: '6px' }}>
        {title}
      </h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.74rem' }}>
        {rangeLabel && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-muted)' }}>Range:</span>
            <span style={{ fontWeight: 600 }}>{rangeLabel}</span>
          </div>
        )}
        {count > 0 ? (
          Object.entries(curMap).map(([cur, b]) => (
            <React.Fragment key={cur}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Net P&L ({cur}):</span>
                <strong style={{ color: b.net >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                  {isPnlVisible ? fmtAmt(b.net, cur, true) : '••••'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Gross:</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? fmtAmt(b.gross, cur, true) : '••••'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Fees + Tax:</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? fmtAmt(b.charges, cur) : '••••'}</span>
              </div>
              {b.funding !== 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Funding:</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? fmtAmt(b.funding, cur, true) : '••••'}</span>
                </div>
              )}
            </React.Fragment>
          ))
        ) : (
          <div style={{ color: 'var(--text-muted)' }}>No trading activity</div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
          <span style={{ color: 'var(--text-muted)' }}>Trades Executed:</span>
          <span>{count}</span>
        </div>
      </div>
    </div>
  );

  // Row View table (exact match to TradingCalendar.tsx)
  const renderRowViewTable = () => {
    const rows: Array<{
      id: string | number;
      name: string;
      tradeCount: number;
      curMap: CurMap;
      isSelected: boolean;
      onClick: () => void;
    }> = [];

    if (activePnlTab === 'monthly') {
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${monthPrefix}-${String(d).padStart(2, '0')}`;
        const entry = dailyMap.get(dateStr);
        if (entry && entry.positions.length > 0) {
          rows.push({
            id: dateStr,
            name: `${MONTHS_SHORT[calMonth]} ${d}, ${calYear}`,
            tradeCount: entry.positions.length,
            curMap: entry.curMap,
            isSelected: selectedDate === dateStr,
            onClick: () => setSelectedDate(selectedDate === dateStr ? null : dateStr),
          });
        }
      }
    } else if (activePnlTab === 'weekly') {
      for (const w of fyWeeks) {
        if (w.tradeCount > 0) {
          rows.push({
            id: w.weekNum,
            name: `Week ${w.weekNum} (${w.formattedRange})`,
            tradeCount: w.tradeCount,
            curMap: w.curMap,
            isSelected: selectedWeekNum === w.weekNum,
            onClick: () => setSelectedWeekNum(selectedWeekNum === w.weekNum ? null : w.weekNum),
          });
        }
      }
    } else {
      for (const m of fyMonths) {
        if (m.tradeCount > 0) {
          rows.push({
            id: m.monthNum,
            name: `${m.name} ${m.year}`,
            tradeCount: m.tradeCount,
            curMap: m.curMap,
            isSelected: selectedMonthNum === m.monthNum,
            onClick: () => setSelectedMonthNum(selectedMonthNum === m.monthNum ? null : m.monthNum),
          });
        }
      }
    }

    if (rows.length === 0) {
      return (
        <div
          style={{
            textAlign: 'center',
            padding: '40px',
            color: 'var(--text-muted)',
            border: '1px dashed var(--border-color)',
            borderRadius: '12px',
            background: 'var(--surface-subtle)',
          }}
        >
          No trading activity recorded for this period.
        </div>
      );
    }

    const totalTradeCount = rows.reduce((s, r) => s + r.tradeCount, 0);
    const totalPrimaryNet = primaryEntry(activeCurMap)?.[1].net ?? 0;

    return (
      <div className="table-container calendar-rows" tabIndex={0} role="region" aria-label="Calendar results">
        <table className="custom-table" style={{ width: '100%', fontSize: '0.86rem' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '11px 16px' }}>Name</th>
              <th style={{ textAlign: 'center', padding: '11px 16px' }}>No. of Trades</th>
              <th style={{ textAlign: 'right', padding: '11px 16px' }}>Overall P&amp;L</th>
              <th style={{ textAlign: 'right', padding: '11px 16px' }}>Net P&amp;L</th>
              <th style={{ textAlign: 'right', padding: '11px 16px' }}>Charges</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const prim = primaryEntry(row.curMap);
              const grossVal = prim?.[1].gross ?? 0;
              const netVal = prim?.[1].net ?? 0;
              return (
                <tr
                  key={row.id}
                  onClick={row.onClick}
                  style={{ cursor: 'pointer', transition: 'all 0.18s ease' }}
                  className={row.isSelected ? 'selected-row' : ''}
                >
                  <td style={{ fontWeight: 650, padding: '11px 16px' }}>{row.name}</td>
                  <td style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', padding: '11px 16px' }}>{row.tradeCount}</td>
                  <td
                    style={{
                      textAlign: 'right',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 650,
                      padding: '11px 16px',
                      color: !isPnlVisible ? 'var(--text-dim)' : grossVal >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
                    }}
                  >
                    {formatCurList(row.curMap, 'gross', isPnlVisible, true)}
                  </td>
                  <td
                    style={{
                      textAlign: 'right',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 750,
                      fontSize: '0.92rem',
                      padding: '11px 16px',
                      color: !isPnlVisible ? 'var(--text-dim)' : netVal >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
                    }}
                  >
                    {formatCurList(row.curMap, 'net', isPnlVisible, true)}
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', padding: '11px 16px' }}>
                    {formatCurList(row.curMap, 'charges', isPnlVisible)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: '2px solid var(--border-color)', background: 'var(--surface-hover)', fontWeight: 700 }}>
              <td style={{ fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', fontSize: '0.8rem', color: 'var(--text-main)', padding: '12px 16px' }}>
                Total Summary
              </td>
              <td style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '0.92rem', color: 'var(--primary)', padding: '12px 16px' }}>
                {totalTradeCount}
              </td>
              <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '0.92rem', padding: '12px 16px', color: !isPnlVisible ? 'var(--text-dim)' : (primaryEntry(activeCurMap)?.[1].gross ?? 0) >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                {formatCurList(activeCurMap, 'gross', isPnlVisible, true)}
              </td>
              <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 850, fontSize: '0.98rem', padding: '12px 16px', color: !isPnlVisible ? 'var(--text-dim)' : totalPrimaryNet >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                {formatCurList(activeCurMap, 'net', isPnlVisible, true)}
              </td>
              <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-muted)', padding: '12px 16px' }}>
                {formatCurList(activeCurMap, 'charges', isPnlVisible)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  return (
    <div className="glass-card animate-tab-panel calendar-panel gm-calendar">
      {/* Header Row — compact, balanced layout */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '10px',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em' }}>
            Trading Calendar
          </h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px', fontFamily: 'var(--font-sans)' }}>
            {activePnlTab === 'monthly' && 'Daily realized net profit and loss mapping (IST)'}
            {activePnlTab === 'weekly' && 'Weekly financial year profit and loss mapping (IST)'}
            {activePnlTab === 'yearly' && 'Monthly financial year profit and loss mapping (IST)'}
          </p>
        </div>

        <div className="calendar-controls">
          <button
            type="button"
            aria-label="Previous period"
            className="btn btn-secondary"
            style={{
              padding: '6px 12px',
              opacity: activePnlTab !== 'monthly' && !!fyFilter ? 0.35 : 1,
              cursor: activePnlTab !== 'monthly' && !!fyFilter ? 'not-allowed' : 'pointer',
            }}
            onClick={handlePrev}
            disabled={activePnlTab !== 'monthly' && !!fyFilter}
          >
            <ChevronLeft size={16} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: '0.98rem', minWidth: '110px', textAlign: 'center', fontFamily: 'var(--font-sans)', letterSpacing: '-0.015em' }}>
              {headerTitle}
            </span>

            {/* Gross Realized P&L badge */}
            <span
              className="badge"
              style={{
                fontSize: '0.72rem',
                fontWeight: 650,
                backgroundColor: 'var(--surface-hover)',
                color: 'var(--text-main)',
                border: '1px solid var(--border-color)',
                padding: '3px 10px',
                borderRadius: '9999px',
                fontFamily: 'var(--font-sans)',
              }}
              title={`Gross Realized P&L for ${headerTitle}`}
            >
              Gross:{' '}
              <span style={{ color: (primaryEntry(activeCurMap)?.[1].gross ?? 0) >= 0 ? 'var(--color-win)' : 'var(--color-loss)', fontWeight: 700, marginLeft: '2px', fontFamily: 'var(--font-mono)' }}>
                {formatCurList(activeCurMap, 'gross', isPnlVisible, true, defaultCurrency)}
              </span>
            </span>

            {/* Total Charges badge */}
            <span
              className="badge"
              style={{
                fontSize: '0.72rem',
                fontWeight: 650,
                backgroundColor: 'rgba(239, 68, 68, 0.06)',
                color: 'var(--text-muted)',
                border: '1px solid rgba(239, 68, 68, 0.2)',
                padding: '3px 10px',
                borderRadius: '9999px',
                fontFamily: 'var(--font-sans)',
              }}
              title={`Fees & Fee Tax for ${headerTitle}`}
            >
              Chgs:{' '}
              <span style={{ color: 'var(--loss)', fontWeight: 700, marginLeft: '2px', fontFamily: 'var(--font-mono)' }}>
                {formatCurList(activeCurMap, 'charges', isPnlVisible, false, defaultCurrency)}
              </span>
            </span>

            {/* Net Realized P&L badge */}
            <span
              className="badge"
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                backgroundColor: activePrimaryNet >= 0 ? 'var(--color-win-bg)' : 'var(--color-loss-bg)',
                color: activePrimaryNet >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
                border: `1px solid ${activePrimaryNet >= 0 ? 'var(--color-win-border)' : 'var(--color-loss-border)'}`,
                padding: '3px 10px',
                borderRadius: '9999px',
                fontFamily: 'var(--font-sans)',
              }}
              title={`Net Realized P&L for ${headerTitle}`}
            >
              Net:{' '}
              <span style={{ fontFamily: 'var(--font-mono)', marginLeft: '2px' }}>
                {formatCurList(activeCurMap, 'net', isPnlVisible, true, defaultCurrency)}
              </span>
            </span>
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            style={{
              padding: '6px 12px',
              opacity: activePnlTab !== 'monthly' && !!fyFilter ? 0.35 : 1,
              cursor: activePnlTab !== 'monthly' && !!fyFilter ? 'not-allowed' : 'pointer',
            }}
            aria-label="Next period"
            onClick={handleNext}
            disabled={activePnlTab !== 'monthly' && !!fyFilter}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Segmented Range P&L Control + Streak Stats Row */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '10px',
          flexWrap: 'wrap',
          gap: '10px',
          background: 'var(--surface-subtle)',
          border: '1px solid var(--border-color)',
          padding: '8px 14px',
          borderRadius: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          {/* Segmented Control */}
          <div
            style={{
              display: 'flex',
              background: 'var(--surface-hover)',
              borderRadius: '9999px',
              padding: '3px',
              border: '1px solid var(--border-color)',
            }}
          >
            {(['weekly', 'monthly', 'yearly'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActivePnlTab(tab)}
                style={{
                  border: 'none',
                  borderRadius: '9999px',
                  padding: '5px 14px',
                  fontSize: '0.78rem',
                  fontWeight: 650,
                  fontFamily: 'var(--font-sans)',
                  letterSpacing: '-0.01em',
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                  transition: 'all 0.2s var(--transition-ios-ease)',
                  background: activePnlTab === tab ? 'var(--action)' : 'transparent',
                  color: activePnlTab === tab ? '#fff' : 'var(--text-dim)',
                  outline: 'none',
                }}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* View Mode Toggle: Tile View vs Row View */}
          <div
            style={{
              display: 'flex',
              background: 'var(--surface-hover)',
              borderRadius: '9999px',
              padding: '3px',
              border: '1px solid var(--border-color)',
            }}
          >
            <button
              type="button"
              onClick={() => setCalendarViewMode('tile')}
              style={{
                border: 'none',
                borderRadius: '9999px',
                padding: '5px 14px',
                fontSize: '0.78rem',
                fontWeight: 650,
                fontFamily: 'var(--font-sans)',
                letterSpacing: '-0.01em',
                cursor: 'pointer',
                transition: 'all 0.2s var(--transition-ios-ease)',
                background: calendarViewMode === 'tile' ? 'var(--action)' : 'transparent',
                color: calendarViewMode === 'tile' ? '#fff' : 'var(--text-dim)',
                outline: 'none',
              }}
              title="Calendar Grid View"
            >
              Tile View
            </button>
            <button
              type="button"
              onClick={() => setCalendarViewMode('row')}
              style={{
                border: 'none',
                borderRadius: '9999px',
                padding: '5px 14px',
                fontSize: '0.78rem',
                fontWeight: 650,
                fontFamily: 'var(--font-sans)',
                letterSpacing: '-0.01em',
                cursor: 'pointer',
                transition: 'all 0.2s var(--transition-ios-ease)',
                background: calendarViewMode === 'row' ? 'var(--action)' : 'transparent',
                color: calendarViewMode === 'row' ? '#fff' : 'var(--text-dim)',
                outline: 'none',
              }}
              title="List Row View"
            >
              Row View
            </button>
          </div>

          {/* Period PnL value */}
          <strong
            style={{
              fontSize: '0.98rem',
              fontFamily: 'var(--font-mono)',
              color: !isPnlVisible ? 'var(--text-dim)' : activePrimaryNet >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
            }}
          >
            {isPnlVisible ? formatCurList(activeCurMap, 'net', true, true, defaultCurrency) : '••••••'}
          </strong>
        </div>

        {/* Streak / Days Stats integrated directly into the bar */}
        <div className="calendar-stats">
          {[
            { value: activeStats.total, label: activeStats.labels.total, color: 'var(--violet)' },
            { value: activeStats.traded, label: activeStats.labels.traded, color: 'var(--warning)' },
            { value: activeStats.profit, label: activeStats.labels.profit, color: 'var(--profit)' },
            { value: activeStats.maxStreak, label: activeStats.labels.maxStreak, color: 'var(--accent-light)' },
            { value: activeStats.currentStreak, label: activeStats.labels.currentStreak, color: 'var(--accent)' },
          ].map((stat, idx) => (
            <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', minWidth: '55px' }}>
              <div
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '7px',
                  border: `2px solid ${stat.color}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  fontFamily: 'var(--font-mono)',
                  color: stat.color,
                  background: 'var(--surface-subtle)',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.1)',
                }}
              >
                {stat.value}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', fontWeight: 600, textAlign: 'center', whiteSpace: 'nowrap' }}>
                {stat.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Date Range Select Summary */}
      <div className="glass-card" style={{ padding: '7px 14px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div className="calendar-dates" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.76rem' }}>
          <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>Date range</span>
          <input
            type="date"
            value={customRangeStart}
            onChange={(e) => setCustomRangeStart(e.target.value)}
            className="form-input"
            style={{ width: 'auto', height: '30px', padding: '2px 8px', fontSize: '0.74rem' }}
            aria-label="Range start date"
          />
          <span style={{ color: 'var(--text-dim)' }}>to</span>
          <input
            type="date"
            value={customRangeEnd}
            onChange={(e) => setCustomRangeEnd(e.target.value)}
            className="form-input"
            style={{ width: 'auto', height: '30px', padding: '2px 8px', fontSize: '0.74rem' }}
            aria-label="Range end date"
          />
          {(customRangeStart || customRangeEnd) && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ height: '28px', padding: '0 8px', fontSize: '0.72rem' }}
              onClick={() => { setCustomRangeStart(''); setCustomRangeEnd(''); }}
            >
              Clear
            </button>
          )}
        </div>
        {customRangeStart && customRangeEnd && (() => {
          const lo = customRangeStart <= customRangeEnd ? customRangeStart : customRangeEnd;
          const hi = customRangeStart <= customRangeEnd ? customRangeEnd : customRangeStart;
          const ranged = allPositions.filter((p) => {
            const d = toIstDateString(p.closedAtUtc || p.openedAtUtc);
            return d >= lo && d <= hi;
          });
          const curMap: CurMap = {};
          let wins = 0;
          for (const p of ranged) {
            addToCurMap(curMap, p);
            if ((Number(p.realizedNet) || 0) > 0) wins += 1;
          }
          const wr = ranged.length > 0 ? (wins / ranged.length) * 100 : 0;
          const netVal = primaryEntry(curMap)?.[1].net ?? 0;
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '0.86rem', fontFamily: 'var(--font-mono)' }}>
              <span>Trades: <strong>{ranged.length}</strong></span>
              <span>Win Rate: <strong>{wr.toFixed(1)}%</strong></span>
              <span>Charges: <strong>{formatCurList(curMap, 'charges', isPnlVisible, false, defaultCurrency)}</strong></span>
              <span style={{ fontWeight: 700, color: netVal >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                Net: {formatCurList(curMap, 'net', isPnlVisible, true, defaultCurrency)}
              </span>
            </div>
          );
        })()}
      </div>

      {/* Main Calendar Area */}
      {calendarViewMode === 'tile' ? (
        <>
          {activePnlTab === 'monthly' && (
            <>
              <div className="calendar-weekdays">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="weekday-header">{wd}</div>
                ))}
              </div>
              <div className="calendar-grid">
                {Array.from({ length: firstDow }, (_, i) => (
                  <div key={`empty-${i}`} className="calendar-day empty" />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const dayNum = i + 1;
                  const dateStr = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
                  const dow = new Date(Date.UTC(calYear, calMonth, dayNum)).getUTCDay();
                  const isWeekend = dow === 0 || dow === 6;
                  const entry = dailyMap.get(dateStr);
                  const hasTrades = !!entry && entry.positions.length > 0;
                  const prim = entry ? primaryEntry(entry.curMap) : null;
                  const net = prim ? prim[1].net : 0;

                  let cellClass = 'calendar-day';
                  if (isWeekend) cellClass += ' day-weekend';
                  if (hasTrades) {
                    cellClass += ' has-trades';
                    if (net > 0) cellClass += ' day-win';
                    else if (net < 0) cellClass += ' day-loss';
                    else cellClass += ' day-breakeven';
                  }
                  if (selectedDate === dateStr) cellClass += ' selected';

                  return (
                    <div
                      key={dateStr}
                      className={cellClass}
                      onClick={() => setSelectedDate(selectedDate === dateStr ? null : dateStr)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedDate(selectedDate === dateStr ? null : dateStr); } }}
                    >
                      <span className="day-number">{dayNum}</span>
                      {hasTrades && entry && (
                        <div className="day-pnl" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', marginTop: 'auto' }}>
                          {Object.entries(entry.curMap).map(([cur, b]) => (
                            <React.Fragment key={cur}>
                              <div>
                                <span className="pnl-desktop" style={{ fontSize: '0.96rem', fontWeight: 850, letterSpacing: '-0.015em', color: b.net > 0 ? 'var(--color-win)' : b.net < 0 ? 'var(--color-loss)' : 'var(--text-muted)' }}>
                                  {isPnlVisible ? fmtAmt(b.net, cur, true) : '••••'}
                                </span>
                                <span className="pnl-mobile" style={{ color: b.net > 0 ? 'var(--color-win)' : b.net < 0 ? 'var(--color-loss)' : 'var(--text-muted)' }}>
                                  {isPnlVisible ? fmtCompactAmt(b.net, cur) : '••••'}
                                </span>
                              </div>
                              <div className="day-charges" style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 650, fontFamily: 'var(--font-mono)' }}>
                                {isPnlVisible ? `Chgs: ${fmtAmt(b.charges, cur)}` : '•• chgs'}
                              </div>
                            </React.Fragment>
                          ))}
                        </div>
                      )}
                      {renderTooltip(`Summary of ${formatDateHeading(dateStr)}`, entry?.curMap ?? {}, entry?.positions.length ?? 0)}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activePnlTab === 'weekly' && (
            <div className="weekly-grid">
              {fyWeeks.map((w) => {
                const hasTrades = w.tradeCount > 0;
                const prim = primaryEntry(w.curMap);
                const net = prim ? prim[1].net : 0;
                let cellClass = 'calendar-day weekly-day';
                if (hasTrades) {
                  cellClass += ' has-trades';
                  if (net > 0) cellClass += ' day-win';
                  else if (net < 0) cellClass += ' day-loss';
                  else cellClass += ' day-breakeven';
                }
                if (selectedWeekNum === w.weekNum) cellClass += ' selected';

                return (
                  <div
                    key={`week-${w.weekNum}`}
                    className={cellClass}
                    onClick={() => setSelectedWeekNum(w.weekNum === selectedWeekNum ? null : w.weekNum)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedWeekNum(w.weekNum === selectedWeekNum ? null : w.weekNum); } }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignSelf: 'flex-start' }}>
                      <span style={{ fontSize: '0.94rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.015em', lineHeight: 1.1 }}>
                        W{w.weekNum}
                      </span>
                      <span style={{ fontSize: '0.70rem', fontWeight: 600, color: 'var(--text-muted)', lineHeight: 1 }}>
                        {w.formattedRange}
                      </span>
                    </div>
                    <div className="day-pnl" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', marginTop: 'auto' }}>
                      {hasTrades ? (
                        Object.entries(w.curMap).map(([cur, b]) => (
                          <React.Fragment key={cur}>
                            <div>
                              <span className="pnl-desktop" style={{ fontSize: '0.96rem', fontWeight: 850 }}>
                                {isPnlVisible ? fmtAmt(b.net, cur, true) : '••••'}
                              </span>
                              <span className="pnl-mobile">
                                {isPnlVisible ? fmtCompactAmt(b.net, cur) : '••••'}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.70rem', color: 'var(--text-dim)', fontWeight: 650, fontFamily: 'var(--font-mono)' }}>
                              {isPnlVisible ? `Chgs: ${fmtAmt(b.charges, cur)}` : '•• chgs'}
                            </div>
                          </React.Fragment>
                        ))
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>-</span>
                      )}
                    </div>
                    {renderTooltip(`Summary of Week ${w.weekNum}`, w.curMap, w.tradeCount, w.formattedRange)}
                  </div>
                );
              })}
            </div>
          )}

          {activePnlTab === 'yearly' && (
            <div className="yearly-grid">
              {fyMonths.map((m) => {
                const hasTrades = m.tradeCount > 0;
                const prim = primaryEntry(m.curMap);
                const net = prim ? prim[1].net : 0;
                let cellClass = 'calendar-day yearly-day';
                if (hasTrades) {
                  cellClass += ' has-trades';
                  if (net > 0) cellClass += ' day-win';
                  else if (net < 0) cellClass += ' day-loss';
                  else cellClass += ' day-breakeven';
                }
                if (selectedMonthNum === m.monthNum) cellClass += ' selected';

                return (
                  <div
                    key={`month-${m.monthNum}`}
                    className={cellClass}
                    onClick={() => setSelectedMonthNum(m.monthNum === selectedMonthNum ? null : m.monthNum)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedMonthNum(m.monthNum === selectedMonthNum ? null : m.monthNum); } }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignSelf: 'flex-start' }}>
                      <span style={{ fontSize: '0.96rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.015em', lineHeight: 1.1 }}>
                        {m.name}
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', lineHeight: 1 }}>
                        {m.year}
                      </span>
                    </div>
                    <div className="day-pnl" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', marginTop: 'auto' }}>
                      {hasTrades ? (
                        Object.entries(m.curMap).map(([cur, b]) => (
                          <React.Fragment key={cur}>
                            <div>
                              <span className="pnl-desktop" style={{ fontSize: '0.98rem', fontWeight: 850 }}>
                                {isPnlVisible ? fmtAmt(b.net, cur, true) : '••••'}
                              </span>
                              <span className="pnl-mobile">
                                {isPnlVisible ? fmtCompactAmt(b.net, cur) : '••••'}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 650, fontFamily: 'var(--font-mono)' }}>
                              {isPnlVisible ? `Chgs: ${fmtAmt(b.charges, cur)}` : '•• chgs'}
                            </div>
                          </React.Fragment>
                        ))
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>-</span>
                      )}
                    </div>
                    {renderTooltip(`Summary of ${m.name} ${m.year}`, m.curMap, m.tradeCount)}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div style={{ animation: 'fadeIn var(--transition-normal)' }}>{renderRowViewTable()}</div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '0.73rem',
          color: 'var(--text-dim)',
          marginTop: '10px',
          justifyContent: 'flex-end',
        }}
      >
        <Info size={12} />
        <span>
          {activePnlTab === 'monthly' && 'Click any date to see exact trade logs below. Hover for quick summary metrics.'}
          {activePnlTab === 'weekly' && 'Click any week to see exact trade logs below. Hover for quick summary metrics.'}
          {activePnlTab === 'yearly' && 'Click any month to see exact trade logs below. Hover for quick summary metrics.'}
        </span>
      </div>

      {/* Date/Week/Month Details Pane */}
      {hasSelection && (
        <div
          style={{
            marginTop: '18px',
            borderTop: '1px solid var(--border-color)',
            paddingTop: '16px',
            animation: 'fadeIn var(--transition-normal)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{detailsTitle}</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {selectedTrades.length === 0
                  ? 'No trading activity recorded'
                  : `Detailed logs for ${selectedTrades.length} trade${selectedTrades.length > 1 ? 's' : ''} executed in this period`}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {selectedDate && activePnlTab === 'monthly' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ height: '32px', padding: '0 14px', fontSize: '0.76rem', borderRadius: '9999px' }}
                  onClick={() => onOpenDateInLogs(selectedDate)}
                >
                  Open in Logs
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                style={{ height: '32px', padding: '0 14px', fontSize: '0.76rem', borderRadius: '9999px' }}
                onClick={() => { setSelectedDate(null); setSelectedWeekNum(null); setSelectedMonthNum(null); }}
              >
                Clear Selection
              </button>
            </div>
          </div>

          {selectedTrades.length > 0 ? (
            <div className="table-container" style={{ maxHeight: 'min(580px, 68vh)', overflowY: 'auto' }}>
              <table className="custom-table calendar-logs-table" style={{ fontSize: '0.80rem', width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ whiteSpace: 'nowrap' }}>IST Date</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Symbol</th>
                    <th style={{ textAlign: 'center' }}>Account</th>
                    <th style={{ textAlign: 'center' }}>Action</th>
                    <th style={{ textAlign: 'right' }}>Qty</th>
                    <th style={{ textAlign: 'right' }}>Avg Entry</th>
                    <th style={{ textAlign: 'right' }}>Gross P&amp;L</th>
                    <th style={{ textAlign: 'right' }}>Fees+Tax</th>
                    <th style={{ textAlign: 'right' }}>Funding</th>
                    <th style={{ textAlign: 'right' }}>Net P&amp;L</th>
                    <th>Status</th>
                    <th>Setup / Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedTrades.map((p) => {
                    const istDate = toIstDateString(p.closedAtUtc || p.openedAtUtc);
                    const acc = accountMap.get(p.accountId);
                    const feesTax = (Number(p.realizedFees) || 0) + (Number(p.realizedTaxes) || 0);
                    const funding = Number(p.realizedFunding) || 0;
                    const gross = Number(p.realizedGross) || 0;
                    const net = Number(p.realizedNet) || 0;
                    const approx = formatApproxInr(p.realizedNet, p.currency, rates);
                    return (
                      <tr key={p.id}>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '0.72rem' }}>
                          {istDate} <span style={{ color: 'var(--dim)' }}>({getIstFinancialYear(istDate)})</span>
                        </td>
                        <td style={{ fontWeight: 650, whiteSpace: 'nowrap' }}>{p.contractSnapshot.venueSymbol}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <VenueLogo venue={acc} size={18} />
                            <span>{acc?.nickname ?? '—'}</span>
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className="badge"
                            style={{
                              padding: '1px 6px',
                              fontSize: '0.66rem',
                              fontWeight: 700,
                              backgroundColor: p.direction === 'long' ? 'rgba(48, 209, 88, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                              color: p.direction === 'long' ? '#34d399' : '#fbbf24',
                              border: `1px solid ${p.direction === 'long' ? 'rgba(48, 209, 88, 0.38)' : 'rgba(245, 158, 11, 0.38)'}`,
                            }}
                          >
                            {p.direction.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{p.totalOpenedUnits}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{p.avgEntryPrice}</td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: gross >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                          {isPnlVisible ? fmtAmt(gross, p.currency, true) : '••••'}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                          {isPnlVisible ? fmtAmt(feesTax, p.currency) : '••••'}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                          {isPnlVisible ? fmtAmt(funding, p.currency, true) : '••••'}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: net >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                          {isPnlVisible ? fmtAmt(net, p.currency, true) : '••••'}
                          {approx && isPnlVisible && (
                            <div style={{ fontSize: '0.64rem', color: 'var(--dim)', fontWeight: 400 }}>{approx}</div>
                          )}
                        </td>
                        <td style={{ textTransform: 'capitalize' }}>{p.status}</td>
                        <td style={{ maxWidth: 240, wordBreak: 'break-word' }}>
                          {p.strategy && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                fontSize: '0.64rem',
                                fontWeight: 750,
                                color: 'var(--accent-light)',
                                background: 'rgba(56, 189, 248, 0.10)',
                                border: '1px solid rgba(56, 189, 248, 0.25)',
                                padding: '1px 5px',
                                borderRadius: '4px',
                                marginRight: '6px',
                              }}
                            >
                              {p.strategy}
                            </span>
                          )}
                          {p.notes ? <span>{p.notes}</span> : !p.strategy ? <span style={{ color: 'var(--text-dim)', fontStyle: 'italic' }}>-</span> : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div
              style={{
                padding: '40px 20px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '0.85rem',
                border: '1px dashed var(--border-color)',
                borderRadius: '8px',
                backgroundColor: 'rgba(120, 120, 120, 0.02)',
              }}
            >
              {activePnlTab === 'monthly' && 'No trades logged on this date. Click on days highlighted with Green/Red background to view trade details.'}
              {activePnlTab === 'weekly' && 'No trades logged in this week. Click on weeks highlighted with Green/Red background to view trade details.'}
              {activePnlTab === 'yearly' && 'No trades logged in this month. Click on months highlighted with Green/Red background to view trade details.'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
