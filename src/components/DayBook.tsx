import { useState, useEffect } from 'react';
import { formatTimeToAMPM, getFinancialYear, formatLocalYYYYMMDD } from '../utils/fyHelper';
import { groupHedgedTrades } from '../utils/tradeGrouping';
import { useTradeStore } from '../store/useTradeStore';
import { 
  CalendarRange, Printer, Eye, EyeOff, Edit2, ArrowUpDown, BookOpen,
  Coins, TrendingUp, ArrowDownUp, Receipt, Wallet
} from 'lucide-react';
import { toast } from '../utils/toast';
import { isMatchAccount as isMatchAccountUtil } from '../utils/accountScope';
import { DateRangePicker } from './ui';

interface DayBookProps {
  activeAccountId?: string;
  onOpenDailyNotes?: (date: string) => void;
  initialDateFilter?: string | null;
  onClearDateFilter?: () => void;
}

export function DayBook({
  activeAccountId = 'Combined',
  onOpenDailyNotes,
  initialDateFilter,
  onClearDateFilter,
}: DayBookProps) {
  const { 
    trades: allTrades, 
    capitalAdjustments: allAdjustments, 
    brokerAccounts, 
    isPnlVisible,
    togglePnlVisibility,
    selectedFY,
    investments: allInvestments
  } = useTradeStore();

  const todayStr = formatLocalYYYYMMDD();
  const now = new Date();
  const currentMonthFirstDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

  const [startDate, setStartDate] = useState(currentMonthFirstDay);
  const [endDate, setEndDate] = useState(todayStr);
  const [selectedPreset, setSelectedPreset] = useState<string>('month');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [viewMode, setViewMode] = useState<'ledger' | 'replay'>('ledger');
  const [daybookNotesMap, setDaybookNotesMap] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('tdp_daybook_notes');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const activeNoteDate = endDate || todayStr;
  const [draftDayNote, setDraftDayNote] = useState<string>(() => daybookNotesMap[activeNoteDate] || '');

  useEffect(() => {
    setDraftDayNote(daybookNotesMap[activeNoteDate] || '');
  }, [activeNoteDate, daybookNotesMap]);

  const handleSaveDayNote = () => {
    try {
      const next = { ...daybookNotesMap };
      if (draftDayNote.trim()) {
        next[activeNoteDate] = draftDayNote;
      } else {
        delete next[activeNoteDate];
      }
      localStorage.setItem('tdp_daybook_notes', JSON.stringify(next));
      setDaybookNotesMap(next);
      toast.success(`Saved DayBook note for ${activeNoteDate}`);
    } catch {
      toast.error('Failed to save DayBook note');
    }
  };

  useEffect(() => {
    if (initialDateFilter) {
      setStartDate(initialDateFilter);
      setEndDate(initialDateFilter);
      setSelectedPreset('custom');
      onClearDateFilter?.();
    }
  }, [initialDateFilter, onClearDateFilter]);



  const { minDate, maxDate } = (() => {
    if (selectedFY && selectedFY !== 'All') {
      const match = selectedFY.match(/FY (\d{4})/);
      if (match) {
        const startYear = parseInt(match[1], 10);
        const endYear = startYear + 1;
        return {
          minDate: `${startYear}-04-01`,
          maxDate: `${endYear}-03-31`
        };
      }
    }
    return { minDate: undefined, maxDate: undefined };
  })();

  // Synchronize date limits with selected FY
  useEffect(() => {
    if (minDate && maxDate) {
      if (startDate < minDate || startDate > maxDate) {
        setStartDate(minDate);
      }
      if (endDate < minDate || endDate > maxDate) {
        setEndDate(todayStr <= maxDate && todayStr >= minDate ? todayStr : maxDate);
      }
    }
  }, [selectedFY, minDate, maxDate]);
  
  // Inline editing states for narration/particulars
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNotesText, setEditNotesText] = useState('');

  const handleSaveNotes = (id: string, type: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL') => {
    const isLocked = (dateStr: string) => {
      const fy = getFinancialYear(dateStr);
      return useTradeStore.getState().lockedFYs.includes(fy);
    };

    if (type === 'TRADE') {
      const t = allTrades.find(x => x.id === id);
      if (t && isLocked(t.date)) {
        toast.error("Cannot edit trade notes: The financial year is locked.");
        return;
      }
      useTradeStore.getState().editTrade(id, { notes: editNotesText });
      toast.success("Trade note updated!");
    } else {
      const a = allAdjustments.find(x => x.id === id);
      if (a && isLocked(a.date)) {
        toast.error("Cannot edit adjustment notes: The financial year is locked.");
        return;
      }
      useTradeStore.getState().editCapitalAdjustment(id, editNotesText);
      toast.success("Adjustment note updated!");
    }
    setEditingId(null);
  };

  const isMatchAccount = (accId?: string, brokerName?: string) => {
    return isMatchAccountUtil(activeAccountId, brokerAccounts, accId, brokerName);
  };

  // Scoped trades, adjustments, and investments
  const trades = activeAccountId === 'Combined' 
    ? allTrades 
    : allTrades.filter(t => isMatchAccount(t.brokerAccountId, t.broker));
  
  const adjustments = activeAccountId === 'Combined' 
    ? allAdjustments 
    : allAdjustments.filter(a => isMatchAccount(a.brokerAccountId));

  const investments = activeAccountId === 'Combined' 
    ? allInvestments 
    : allInvestments.filter(i => isMatchAccount(i.brokerAccountId, i.broker));

  // Range filtered trades, adjustments, and investments
  const rangeTrades = trades.filter(t => {
    const d = t.exitDate || t.date;
    return d >= startDate && d <= endDate;
  });
  const rangeAdjustments = adjustments.filter(a => a.date >= startDate && a.date <= endDate);

  // Calculate opening balance at startDate
  const getOpeningBalance = () => {
    const startCap = activeAccountId === 'Combined'
      ? brokerAccounts.reduce((sum, a) => sum + (Number(a.startingCapital) || 0), 0)
      : brokerAccounts.filter(a => isMatchAccount(a.id, a.broker)).reduce((sum, a) => sum + (Number(a.startingCapital) || 0), 0);

    const priorTrades = trades.filter(t => (t.exitDate || t.date) < startDate);
    const priorPnL = priorTrades.reduce((sum, t) => sum + t.netPnL, 0);

    const priorAdjustments = adjustments.filter(a => a.date < startDate);
    const priorAdjSum = priorAdjustments.reduce((sum, a) => a.type === 'DEPOSIT' ? sum + a.amount : sum - a.amount, 0);

    const priorInvPurchases = investments.filter(i => i.date < startDate);
    const priorInvPurchasesSum = priorInvPurchases.reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);

    const priorInvExits = investments.filter(i => i.status === 'EXITED' && i.exitDate && i.exitDate < startDate && i.exitPrice);
    const priorInvExitsSum = priorInvExits.reduce((sum, i) => sum + (i.qty * i.exitPrice!), 0);

    return startCap + priorPnL + priorAdjSum - priorInvPurchasesSum + priorInvExitsSum;
  };

  const openingBalance = getOpeningBalance();

  // Combine trades and adjustments into chronological items
  const tradeItems = rangeTrades.map(t => {
    const isOption = t.optionType === 'CE' || t.optionType === 'PE' || /\b(CE|PE)\b/.test(t.symbol);
    const isFuture = t.segment === 'F&O' && !isOption;
    const typeLabel = isOption 
      ? 'Options' 
      : isFuture 
        ? 'Futures' 
        : 'Equity';
    return {
      id: t.id,
      date: t.exitDate || t.date,
      time: t.exitTime || t.entryTime,
      type: 'TRADE' as const,
      label: t.action,
      typeLabel,
      symbol: t.symbol,
      qty: t.qty,
      entryPrice: t.entryPrice,
      strategy: t.strategy || 'None',
      mistake: t.mistake || 'None',
      title: `[${typeLabel} Trade] ${t.action} ${t.symbol}`,
      description: t.notes && t.notes.trim() 
        ? t.notes.trim() 
        : `Qty: ${t.qty} @ Entry: ₹${t.entryPrice} | Setup: ${t.strategy || 'None'} | Mistakes: ${t.mistake || 'None'}`,
      amount: t.netPnL,
      charges: t.brokerage + t.taxes,
      isCredit: t.netPnL >= 0,
      broker: t.broker,
      rawNotes: t.notes || '',
      isInvestment: false,
      entryTime: t.entryTime,
      exitTime: t.exitTime
    };
  });

  const adjItems = rangeAdjustments.map(a => {
    const isBank = !!a.bankAccountId;
    const flowLabel = a.type === 'DEPOSIT' ? 'Deposit' : 'Withdrawal';
    const sourceLabel = isBank ? 'Bank' : 'Broker';
    return {
      id: a.id,
      date: a.date,
      time: a.time,
      type: a.type === 'DEPOSIT' ? ('DEPOSIT' as const) : ('WITHDRAWAL' as const),
      label: a.type,
      flowLabel,
      sourceLabel,
      title: `[${sourceLabel} ${flowLabel}] Capital Flow [${a.broker || 'Other'}]`,
      description: a.notes && a.notes.trim() 
        ? a.notes.trim() 
        : `Transfer Amount: ₹${a.amount} via ${a.broker || 'System'}`,
      amount: a.type === 'DEPOSIT' ? a.amount : -a.amount,
      charges: 0,
      isCredit: a.type === 'DEPOSIT',
      broker: a.broker || 'System',
      rawNotes: a.notes || '',
      isInvestment: false,
      entryTime: undefined,
      exitTime: undefined
    };
  });

  const rangeInvPurchases = investments.filter(i => i.date >= startDate && i.date <= endDate);
  const rangeInvExits = investments.filter(i => i.status === 'EXITED' && i.exitDate && i.exitDate >= startDate && i.exitDate <= endDate && i.exitPrice);

  const invPurchaseItems = rangeInvPurchases.map(i => ({
    id: `${i.id}-buy`,
    date: i.date,
    time: '09:15',
    type: 'WITHDRAWAL' as const,
    label: 'WITHDRAWAL' as const,
    flowLabel: 'Invested',
    sourceLabel: 'Broker',
    title: `[Broker Invested] Purchase ${i.qty} units of ${i.symbol} (${i.type})`,
    description: i.notes && i.notes.trim() 
      ? i.notes.trim() 
      : `Purchase of ${i.qty} units of ${i.symbol} @ Buy Avg: ₹${i.buyPrice}`,
    amount: -i.qty * i.buyPrice,
    charges: 0,
    isCredit: false,
    broker: i.broker || 'System',
    rawNotes: i.notes || '',
    isInvestment: true,
    entryTime: undefined,
    exitTime: undefined
  }));

  const invExitItems = rangeInvExits.map(i => ({
    id: `${i.id}-sell`,
    date: i.exitDate!,
    time: '15:30',
    type: 'DEPOSIT' as const,
    label: 'DEPOSIT' as const,
    flowLabel: 'Investment Exit',
    sourceLabel: 'Broker',
    title: `[Broker Investment Exit] Sold ${i.qty} units of ${i.symbol} (${i.type})`,
    description: `Sold ${i.qty} units of ${i.symbol} @ Sell Avg: ₹${i.exitPrice}`,
    amount: i.qty * i.exitPrice!,
    charges: 0,
    isCredit: true,
    broker: i.broker || 'System',
    rawNotes: '',
    isInvestment: true,
    entryTime: undefined,
    exitTime: undefined
  }));

  // Chronological sort
  const timelineItems = [...tradeItems, ...adjItems, ...invPurchaseItems, ...invExitItems].sort((a, b) => {
    const dComp = (a.date || '').localeCompare(b.date || '');
    if (dComp !== 0) return dComp;
    return (a.time || '').localeCompare(b.time || '');
  });

  // Calculate pre-running balances Chronologically
  let currentBal = openingBalance;
  const timelineItemsWithBal = timelineItems.map(item => {
    currentBal += item.amount;
    return {
      ...item,
      runningBalance: currentBal
    };
  });

  // Grouped by Date structure
  const groupedTimeline = (() => {
    const groups: Record<string, {
      date: string;
      items: typeof timelineItemsWithBal;
      netPnL: number;
      debit: number;
      credit: number;
      lastRunningBalance: number;
    }> = {};

    timelineItemsWithBal.forEach(item => {
      if (!groups[item.date]) {
        groups[item.date] = {
          date: item.date,
          items: [],
          netPnL: 0,
          debit: 0,
          credit: 0,
          lastRunningBalance: 0
        };
      }
      groups[item.date].items.push(item);
      if (item.amount < 0) {
        groups[item.date].debit += item.amount;
      } else {
        groups[item.date].credit += item.amount;
      }
      groups[item.date].netPnL += item.amount;
      groups[item.date].lastRunningBalance = item.runningBalance;
    });

    const groupsArray = Object.values(groups);
    if (sortOrder === 'DESC') {
      const sorted = groupsArray.sort((a, b) => b.date.localeCompare(a.date));
      sorted.forEach(g => {
        g.items = [...g.items].reverse();
      });
      return sorted;
    } else {
      return groupsArray.sort((a, b) => a.date.localeCompare(b.date));
    }
  })();



  // KPI Calculations
  const totalTradesCount = rangeTrades.length;
  const winTradesCount = rangeTrades.filter(t => t.netPnL > 0).length;
  const winRate = totalTradesCount > 0 ? (winTradesCount / totalTradesCount) * 100 : 0;
  
  const netPnL = rangeTrades.reduce((sum, t) => sum + t.netPnL, 0);
  const totalBrokerage = rangeTrades.reduce((sum, t) => sum + t.brokerage, 0);
  const totalTaxes = rangeTrades.reduce((sum, t) => sum + t.taxes, 0);

  const totalDeposits = rangeAdjustments.filter(a => a.type === 'DEPOSIT').reduce((sum, a) => sum + a.amount, 0);
  const totalWithdrawals = rangeAdjustments.filter(a => a.type === 'WITHDRAWAL').reduce((sum, a) => sum + a.amount, 0);
  const invPurchasesTotal = rangeInvPurchases.reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);
  const invExitsTotal = rangeInvExits.reduce((sum, i) => sum + (i.qty * (i.exitPrice || 0)), 0);
  
  const netFlow = totalDeposits - totalWithdrawals;
  const endingBalance = openingBalance + netPnL + netFlow - invPurchasesTotal + invExitsTotal;
  const totalCredits = totalDeposits + invExitsTotal + rangeTrades.filter(t => t.netPnL > 0).reduce((sum, t) => sum + t.netPnL, 0);
  const totalDebits = totalWithdrawals + invPurchasesTotal + rangeTrades.filter(t => t.netPnL < 0).reduce((sum, t) => sum + Math.abs(t.netPnL), 0);

  const formatCurrency = (val: number) => {
    if (!Number.isFinite(val)) return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(val);
  };

  const handlePrintDayBook = () => {
    if (!isPnlVisible) {
      const proceed = window.confirm(
        'Privacy Mode is active: Figures are masked on screen, but the printed Day Book report will contain unmasked figures for accounting purposes. Do you wish to continue?'
      );
      if (!proceed) return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    // Group paired hedge legs into unified positions for printing
    const groupedPositions = groupHedgedTrades(rangeTrades);

    const printTradeItems = groupedPositions.map(pos => {
      if (pos.isHedgedSpread && pos.leg2) {
        const leg1 = pos.leg1;
        const leg2 = pos.leg2;
        const exitTime = leg1.exitTime || leg2.exitTime;
        const entryTime = leg1.entryTime || leg2.entryTime;
        const isCredit = pos.combinedNetPnL >= 0;

        // Clean note without duplicate hedge leg annotations
        const noteClean = pos.notes ? pos.notes.trim() : '';
        const legBreakdown = `Leg 1: ${leg1.action} ${leg1.symbol} (${leg1.netPnL >= 0 ? '+' : ''}${formatCurrency(leg1.netPnL)}) | Leg 2: ${leg2.action} ${leg2.symbol} (${leg2.netPnL >= 0 ? '+' : ''}${formatCurrency(leg2.netPnL)})`;
        const description = noteClean 
          ? `${noteClean}<div style="font-size:9.5px; color:#718096; margin-top:2px;">${legBreakdown}</div>` 
          : `<div style="font-size:9.5px; color:#718096;">${legBreakdown}</div>`;

        return {
          id: pos.id,
          date: pos.date,
          time: exitTime || entryTime || '09:15',
          type: 'TRADE' as const,
          label: 'HEDGED SPREAD',
          typeLabel: 'Hedged Spread',
          symbol: `${leg1.symbol} + ${leg2.symbol}`,
          title: `[Hedged Spread] ${leg1.action} ${leg1.symbol} + ${leg2.action} ${leg2.symbol}`,
          description,
          amount: pos.combinedNetPnL,
          charges: (leg1.brokerage + leg1.taxes) + (leg2.brokerage + leg2.taxes),
          isCredit,
          broker: pos.broker || leg1.broker,
          entryTime,
          exitTime
        };
      }

      const t = pos.leg1;
      const isOption = t.optionType === 'CE' || t.optionType === 'PE' || /\b(CE|PE)\b/.test(t.symbol);
      const isFuture = t.segment === 'F&O' && !isOption;
      const typeLabel = isOption ? 'Options' : isFuture ? 'Futures' : 'Equity';
      return {
        id: t.id,
        date: t.exitDate || t.date,
        time: t.exitTime || t.entryTime || '09:15',
        type: 'TRADE' as const,
        label: t.action,
        typeLabel,
        symbol: t.symbol,
        qty: t.qty,
        entryPrice: t.entryPrice,
        strategy: t.strategy || 'None',
        mistake: t.mistake || 'None',
        title: `[${typeLabel} Trade] ${t.action} ${t.symbol}`,
        description: t.notes && t.notes.trim() 
          ? t.notes.trim() 
          : `Qty: ${t.qty} @ Entry: ₹${t.entryPrice} | Setup: ${t.strategy || 'None'} | Mistakes: ${t.mistake || 'None'}`,
        amount: t.netPnL,
        charges: t.brokerage + t.taxes,
        isCredit: t.netPnL >= 0,
        broker: t.broker,
        rawNotes: t.notes || '',
        isInvestment: false,
        entryTime: t.entryTime,
        exitTime: t.exitTime
      };
    });

    // Chronological sort for printing
    const printTimelineItems = [...printTradeItems, ...adjItems, ...invPurchaseItems, ...invExitItems].sort((a, b) => {
      const dComp = a.date.localeCompare(b.date);
      if (dComp !== 0) return dComp;
      return (a.time || '').localeCompare(b.time || '');
    });

    // Calculate running balance chronologically
    let bal = openingBalance;
    const printTimelineWithBal = printTimelineItems.map(item => {
      bal += item.amount;
      return {
        ...item,
        runningBalance: bal
      };
    });

    const sortedTimeline = sortOrder === 'DESC' 
      ? [...printTimelineWithBal].reverse() 
      : printTimelineWithBal;

    const tableRows = sortedTimeline.map((item) => {
      const isCredit = item.isCredit;
      const amountStr = formatCurrency(Math.abs(item.amount));
      const displayTime = item.type === 'TRADE' && item.exitTime
        ? `${formatTimeToAMPM(item.entryTime || item.time)} - ${formatTimeToAMPM(item.exitTime)}`
        : formatTimeToAMPM(item.time);
      return `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
          <td style="padding: 6px;">${item.date} <span style="color:#718096">${displayTime}</span></td>
          <td style="padding: 6px;"><strong>${item.title}</strong><div style="font-size:10px; color:#718096">${item.description}</div></td>
          <td style="padding: 6px; text-align: right; color: ${!isCredit ? '#e53e3e' : '#718096'}">${!isCredit ? '-' + amountStr : '-'}</td>
          <td style="padding: 6px; text-align: right; color: ${isCredit ? '#38a169' : '#718096'}">${isCredit ? '+' + amountStr : '-'}</td>
          <td style="padding: 6px; text-align: right; font-weight: 700;">${formatCurrency(item.runningBalance)}</td>
        </tr>
      `;
    }).join('');

    const openingBalRow = `
      <tr style="background:#f7fafc; font-size:11px; font-weight:700;">
        <td style="padding: 6px;">${startDate}</td>
        <td style="padding: 6px;">Opening Balance Carry-Forward</td>
        <td style="text-align: right; padding: 6px;">-</td>
        <td style="text-align: right; padding: 6px;">-</td>
        <td style="text-align: right; padding: 6px;">${formatCurrency(openingBalance)}</td>
      </tr>
    `;

    const printBodyContent = sortOrder === 'DESC' 
      ? `${tableRows}${openingBalRow}`
      : `${openingBalRow}${tableRows}`;

    printWindow.document.write(`
      <html>
        <head>
          <title>TradeDiary Pro - Day Book Statement</title>
          <style>
            @page { size: A4 portrait; margin: 12mm 14mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1e293b; padding: 16px; margin: 0; font-size: 11px; }
            .header { border-bottom: 2px solid #1e40af; padding-bottom: 10px; margin-bottom: 16px; }
            .title { font-size: 18px; font-weight: 800; color: #1e40af; margin: 0; letter-spacing: -0.01em; }
            .meta { font-size: 10.5px; color: #475569; margin-top: 4px; }
            .summary-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
            .summary-table td { padding: 6px 8px; border: 1px solid #cbd5e1; font-size: 10.5px; font-variant-numeric: tabular-nums; }
            .ledger-table { width: 100%; border-collapse: collapse; }
            .ledger-table thead { display: table-header-group; }
            .ledger-table tr { break-inside: avoid; page-break-inside: avoid; }
            .ledger-table th { background: #f1f5f9; padding: 7px 6px; border: 1px solid #cbd5e1; font-size: 10.5px; text-align: left; color: #0f172a; }
            .ledger-table td { border: 1px solid #cbd5e1; padding: 6px; font-variant-numeric: tabular-nums; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="title">DAY BOOK LEDGER STATEMENT</h1>
            <div class="meta">
              Scope: <strong>${activeAccountId === 'Combined' ? 'Combined Portfolio' : activeAccountId}</strong> | 
              Range: <strong>${startDate} to ${endDate}</strong> | 
              Printed on: ${new Date().toLocaleString('en-IN')}
            </div>
          </div>

          <table class="summary-table">
            <tr>
              <td><strong>Opening Balance:</strong> ${formatCurrency(openingBalance)}</td>
              <td><strong>Total Positions:</strong> ${groupedPositions.length}${groupedPositions.length !== totalTradesCount ? ` (${totalTradesCount} trade legs)` : ''} (WR: ${winRate.toFixed(1)}%)</td>
              <td><strong>Net Trading P&L:</strong> ${formatCurrency(netPnL)}</td>
            </tr>
            <tr>
              <td><strong>Deposits (Credits):</strong> +${formatCurrency(totalDeposits)}</td>
              <td><strong>Withdrawals (Debits):</strong> -${formatCurrency(totalWithdrawals)}</td>
              <td><strong>Closing Balance:</strong> ${formatCurrency(endingBalance)}</td>
            </tr>
            <tr>
              <td><strong>Total Brokerage:</strong> ${formatCurrency(totalBrokerage)}</td>
              <td><strong>Taxes & Fees:</strong> ${formatCurrency(totalTaxes)}</td>
              <td><strong>Total Charges:</strong> ${formatCurrency(totalBrokerage + totalTaxes)}</td>
            </tr>
          </table>

          <table class="ledger-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Particulars / Transaction details</th>
                <th style="text-align: right;">Debit (-)</th>
                <th style="text-align: right;">Credit (+)</th>
                <th style="text-align: right;">Running Balance</th>
              </tr>
            </thead>
            <tbody>
              ${printBodyContent}
            </tbody>
          </table>

          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div className="glass-card animate-tab-panel" style={{ padding: '18px 20px' }}>
      {/* Header section with Range filters and print */}
      <div 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginBottom: '16px', 
          flexWrap: 'wrap', 
          gap: '12px' 
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <CalendarRange size={20} color="var(--primary)" />
            Day Book (Timeline Ledger)
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px', marginBottom: 0 }}>
            Unified chronological ledger combining trades, deposits, and payouts.
          </p>
        </div>

        {/* Right Toolbar Controls - Unified Standard Software Alignment */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Integrated Date Filter Capsule Group */}
          <div 
            style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '6px', 
              background: 'var(--surface-subtle)', 
              padding: '2px 8px', 
              borderRadius: '8px', 
              border: '1px solid var(--border-color)',
              height: '32px',
              boxSizing: 'border-box'
            }}
          >
            <DateRangePicker
              startDate={startDate}
              endDate={endDate}
              preset={selectedPreset}
              selectedFY={selectedFY}
              minDate={minDate}
              maxDate={maxDate}
              onChange={(nextStart, nextEnd, nextPreset) => {
                setStartDate(nextStart);
                setEndDate(nextEnd);
                setSelectedPreset(nextPreset);
              }}
            />
          </div>

          {/* Visibility toggle */}
          <button
            type="button"
            onClick={togglePnlVisibility}
            className="btn btn-secondary"
            style={{ width: '32px', height: '32px', padding: 0, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            title={isPnlVisible ? "Hide P&L" : "Show P&L"}
          >
            {isPnlVisible ? <EyeOff size={14} /> : <Eye size={14} color="var(--primary)" />}
          </button>

          {/* Sort Order */}
          <button
            type="button"
            onClick={() => setSortOrder(prev => prev === 'ASC' ? 'DESC' : 'ASC')}
            className="btn btn-secondary"
            style={{ 
              fontSize: '0.75rem', 
              padding: '0 12px', 
              height: '32px', 
              borderRadius: '8px',
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px' 
            }}
            title={sortOrder === 'DESC' ? "Sorted: Latest First. Click to sort Earliest First" : "Sorted: Earliest First. Click to sort Latest First"}
          >
            <ArrowUpDown size={13} color="var(--primary)" />
            <span>{sortOrder === 'DESC' ? 'Latest First' : 'Earliest First'}</span>
          </button>

          {/* Print */}
          <button
            type="button"
            onClick={handlePrintDayBook}
            className="btn btn-secondary"
            style={{ 
              fontSize: '0.75rem', 
              padding: '0 12px', 
              height: '32px', 
              borderRadius: '8px',
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px' 
            }}
          >
            <Printer size={13} />
            <span>Print Ledger</span>
          </button>

          {/* Day-End Note */}
          {onOpenDailyNotes && (
            <button
              type="button"
              onClick={() => onOpenDailyNotes(endDate || todayStr)}
              className="btn btn-secondary"
              style={{ 
                fontSize: '0.75rem', 
                padding: '0 12px', 
                height: '32px', 
                borderRadius: '8px',
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px' 
              }}
              title="Add or view Day-End Note for selected date"
            >
              <BookOpen size={13} color="#38bdf8" />
              <span>Day-End Note</span>
            </button>
          )}
        </div>
      </div>

      {/* Dynamic & Balanced KPI Cards section */}
      <div 
        style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', 
          gap: '10px', 
          marginBottom: '14px' 
        }}
      >
        <div className="glass-card" style={{ padding: '10px 14px', background: 'var(--surface-subtle)', position: 'relative', overflow: 'hidden' }}>
          <Coins size={48} color="var(--text-main)" style={{ position: 'absolute', right: '-6px', bottom: '-6px', opacity: 0.05, pointerEvents: 'none' }} />
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Opening Balance
          </span>
          <h4 style={{ margin: '4px 0 0 0', fontSize: '1.05rem', fontFamily: 'var(--font-mono)', color: 'var(--text-main)' }}>
            {isPnlVisible ? formatCurrency(openingBalance) : '••••'}
          </h4>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', visibility: 'hidden' }}>
            Placeholder
          </span>
        </div>

        <div className="glass-card" style={{ padding: '10px 14px', background: 'var(--surface-subtle)', position: 'relative', overflow: 'hidden' }}>
          <TrendingUp size={48} color={netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)'} style={{ position: 'absolute', right: '-6px', bottom: '-6px', opacity: 0.06, pointerEvents: 'none' }} />
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Trading P&L
          </span>
          <h4 
            style={{ 
              margin: '4px 0 0 0', 
              fontSize: '1.05rem', 
              fontFamily: 'var(--font-mono)', 
              color: !isPnlVisible ? 'var(--text-main)' : netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' 
            }}
          >
            {isPnlVisible ? `${netPnL >= 0 ? '+' : ''}${formatCurrency(netPnL)}` : '••••'}
          </h4>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>
            {totalTradesCount} trades (WR: {winRate.toFixed(0)}%)
          </span>
        </div>

        <div className="glass-card" style={{ padding: '10px 14px', background: 'var(--surface-subtle)', position: 'relative', overflow: 'hidden' }}>
          <ArrowDownUp size={48} color="var(--primary)" style={{ position: 'absolute', right: '-6px', bottom: '-6px', opacity: 0.05, pointerEvents: 'none' }} />
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Capital Flows
          </span>
          <h4 
            style={{ 
              margin: '4px 0 0 0', 
              fontSize: '1.05rem', 
              fontFamily: 'var(--font-mono)', 
              color: !isPnlVisible ? 'var(--text-main)' : netFlow >= 0 ? 'var(--color-win)' : 'var(--color-loss)' 
            }}
          >
            {isPnlVisible ? `${netFlow >= 0 ? '+' : ''}${formatCurrency(netFlow)}` : '••••'}
          </h4>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>
            {isPnlVisible ? `+${formatCurrency(totalDeposits)} / -${formatCurrency(totalWithdrawals)}` : '•••• / ••••'}
          </span>
        </div>

        <div className="glass-card" style={{ padding: '10px 14px', background: 'var(--surface-subtle)', position: 'relative', overflow: 'hidden' }}>
          <Receipt size={48} color="var(--color-loss)" style={{ position: 'absolute', right: '-6px', bottom: '-6px', opacity: 0.05, pointerEvents: 'none' }} />
          <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Paid Charges
          </span>
          <h4 
            style={{ 
              margin: '4px 0 0 0', 
              fontSize: '1.05rem', 
              fontFamily: 'var(--font-mono)', 
              color: 'var(--color-loss)'
            }}
          >
            -{isPnlVisible ? formatCurrency(totalBrokerage + totalTaxes) : '••••'}
          </h4>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>
            Brokerage: {isPnlVisible ? formatCurrency(totalBrokerage) : '••••'} | Taxes: {isPnlVisible ? formatCurrency(totalTaxes) : '••••'}
          </span>
        </div>

        <div className="glass-card" style={{ padding: '10px 14px', background: 'var(--primary-glow)', border: '1px solid var(--border-color-active)', position: 'relative', overflow: 'hidden' }}>
          <Wallet size={48} color="var(--primary)" style={{ position: 'absolute', right: '-6px', bottom: '-6px', opacity: 0.08, pointerEvents: 'none' }} />
          <span style={{ fontSize: '0.62rem', color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 650 }}>
            Closing Balance
          </span>
          <h4 style={{ margin: '4px 0 0 0', fontSize: '1.05rem', fontFamily: 'var(--font-mono)', color: 'var(--primary)', fontWeight: 800 }}>
            {isPnlVisible ? formatCurrency(endingBalance) : '••••'}
          </h4>
          <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', visibility: 'hidden' }}>
            Placeholder
          </span>
        </div>
      </div>

      {/* DayBook Notes (tdp_daybook_notes) & Trade Replay / Daily Summary Controls */}
      <div className="glass-card" style={{ padding: '14px 18px', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${viewMode === 'ledger' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ height: '30px', padding: '0 12px', fontSize: '0.76rem' }}
              onClick={() => setViewMode('ledger')}
            >
              Timeline Ledger
            </button>
            <button
              type="button"
              className={`btn ${viewMode === 'replay' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ height: '30px', padding: '0 12px', fontSize: '0.76rem' }}
              onClick={() => setViewMode('replay')}
            >
              Trade Replay ({rangeTrades.length})
            </button>
          </div>
          {rangeTrades.length > 0 && (() => {
            const sumNet = rangeTrades.reduce((a, t) => a + (t.netPnL || 0), 0);
            const sumCharges = rangeTrades.reduce((a, t) => a + (t.brokerage || 0) + (t.taxes || 0), 0);
            const sortedByPnl = [...rangeTrades].sort((a, b) => (b.netPnL || 0) - (a.netPnL || 0));
            const best = sortedByPnl[0];
            const worst = sortedByPnl[sortedByPnl.length - 1];
            const mistakes = Array.from(new Set(rangeTrades.flatMap((t) => t.mistakes || (t.mistake ? [t.mistake] : [])).filter(Boolean)));
            const copySummary = () => {
              const text = [
                `TradeDiary Daily Summary (${startDate === endDate ? startDate : `${startDate} to ${endDate}`})`,
                `Trades: ${rangeTrades.length} | Net P&L: Rs.${Math.round(sumNet)} | Charges: Rs.${Math.round(sumCharges)}`,
                best ? `Best: ${best.symbol} (${Math.round(best.netPnL)})` : '',
                worst ? `Worst: ${worst.symbol} (${Math.round(worst.netPnL)})` : '',
                mistakes.length ? `Mistakes: ${mistakes.join(', ')}` : 'Mistakes: None',
              ].filter(Boolean).join('\n');
              navigator.clipboard?.writeText(text).then(() => toast.success('Daily summary copied!')).catch(() => toast.error('Copy failed'));
            };
            return (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '0.74rem' }}>
                <span>Best: <strong style={{ color: 'var(--color-win)' }}>{best?.symbol}</strong></span>
                <span>Worst: <strong style={{ color: 'var(--color-loss)' }}>{worst?.symbol}</strong></span>
                {mistakes.length > 0 && <span style={{ color: 'var(--warning)' }}>Mistakes: {mistakes.slice(0, 3).join(', ')}</span>}
                <button type="button" className="btn btn-secondary" style={{ height: '28px', padding: '0 10px', fontSize: '0.72rem' }} onClick={copySummary}>
                  Copy Daily Summary
                </button>
              </div>
            );
          })()}
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <textarea
            value={draftDayNote}
            onChange={(e) => setDraftDayNote(e.target.value)}
            placeholder={`DayBook note for ${activeNoteDate} (saved locally in tdp_daybook_notes only when you click Save)...`}
            rows={2}
            className="form-input"
            style={{ flex: '1 1 260px', minHeight: '46px', fontSize: '0.78rem', resize: 'vertical' }}
          />
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: '36px', padding: '0 14px', fontSize: '0.76rem' }}
            onClick={handleSaveDayNote}
          >
            Save Note ({activeNoteDate})
          </button>
        </div>
      </div>

      {viewMode === 'replay' && (
        <div className="glass-card" style={{ padding: '16px 20px', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '0.92rem', fontWeight: 700, margin: '0 0 10px 0' }}>
            Chronological Trade Replay ({startDate === endDate ? startDate : `${startDate} to ${endDate}`})
          </h3>
          {rangeTrades.length === 0 ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', padding: '12px 0' }}>No trades in selected range to replay.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {[...rangeTrades]
                .sort((a, b) => `${a.date} ${a.entryTime || ''}`.localeCompare(`${b.date} ${b.entryTime || ''}`))
                .map((t, idx) => (
                  <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '10px 12px', borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--surface-subtle)' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                        #{idx + 1} · {t.date} {t.entryTime ? formatTimeToAMPM(t.entryTime) : ''} · {t.symbol} ({t.action})
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Setup: {t.strategy || 'N/A'} · Qty: {t.qty} · Entry: ₹{t.entryPrice} → Exit: ₹{t.exitPrice}
                        {t.notes ? ` · Note: ${t.notes}` : ''}
                      </div>
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.84rem', color: (t.netPnL || 0) >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                      {isPnlVisible ? `${(t.netPnL || 0) >= 0 ? '+' : ''}₹${Math.round(t.netPnL || 0).toLocaleString('en-IN')}` : '••••'}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Timeline Statement table */}
      <div className="glass-card" style={{ padding: '16px 20px', overflowX: 'auto', background: 'rgba(0,0,0,0.1)' }}>
        <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
          <thead>
            <tr style={{ borderBottom: '1.5px solid var(--border-color)', textAlign: 'left' }}>
              <th style={{ padding: '10px 8px' }}>Date & Time</th>
              <th style={{ padding: '10px 8px' }}>Particulars / Narration</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>Debit (-)</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>Credit (+)</th>
              <th style={{ padding: '10px 8px', textAlign: 'right' }}>Running Balance</th>
            </tr>
          </thead>
          <tbody>
            {/* Opening Balance Line (Render at top if ASC) */}
            {sortOrder === 'ASC' && (
              <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--surface-subtle)' }}>
                <td style={{ padding: '8px', color: 'var(--text-muted)' }}>{startDate}</td>
                <td style={{ padding: '8px', fontWeight: 600, color: 'var(--text-dim)' }}>Opening Balance Carry-Forward</td>
                <td style={{ padding: '8px', textAlign: 'right' }}>-</td>
                <td style={{ padding: '8px', textAlign: 'right' }}>-</td>
                <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                  {isPnlVisible ? formatCurrency(openingBalance) : '••••'}
                </td>
              </tr>
            )}

            {timelineItems.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: '30px', textAlign: 'center', color: 'var(--text-dim)' }}>
                  No trades or capital adjustments recorded in this date range.
                </td>
              </tr>
            ) : (
              groupedTimeline.map((group) => {
                return group.items.map((item, idx) => {
                  const isCredit = item.isCredit;
                  return (
                    <tr 
                      key={item.id}
                      onClick={() => setSelectedRowId(selectedRowId === item.id ? null : item.id)}
                      style={{ 
                        borderBottom: '1px solid var(--border-color)', 
                        background: selectedRowId === item.id ? 'var(--primary-glow)' : 'var(--bg-card)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {idx === 0 && (
                        <td 
                          rowSpan={group.items.length} 
                          style={{ 
                            padding: '12px 10px', 
                            verticalAlign: 'middle', 
                            width: '120px', 
                            minWidth: '120px', 
                            whiteSpace: 'nowrap',
                            borderRight: '1.5px solid rgba(10, 132, 255, 0.25)',
                            background: 'linear-gradient(90deg, var(--bg-card) 0%, rgba(10, 132, 255, 0.05) 100%)',
                            position: 'relative'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary)', boxShadow: '0 0 8px var(--primary-glow), 0 0 4px var(--primary)', flexShrink: 0 }} />
                            <div style={{ fontWeight: 750, color: 'var(--text-main)', fontSize: '0.8rem' }}>{group.date}</div>
                          </div>
                        </td>
                      )}
                      <td style={{ padding: '12px 10px', verticalAlign: 'middle' }} onClick={(e) => e.stopPropagation()}>
                        {editingId === item.id ? (
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            <input
                              type="text"
                              className="form-input"
                              value={editNotesText}
                              onChange={(e) => setEditNotesText(e.target.value)}
                              style={{ height: '28px', fontSize: '0.72rem', flexGrow: 1 }}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveNotes(item.id, item.type);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                            />
                            <button 
                              onClick={() => handleSaveNotes(item.id, item.type)}
                              className="btn btn-primary"
                              style={{ padding: '2px 8px', fontSize: '0.68rem', height: '28px' }}
                            >
                              Save
                            </button>
                            <button 
                              onClick={() => setEditingId(null)}
                              className="btn btn-secondary"
                              style={{ padding: '2px 8px', fontSize: '0.68rem', height: '28px' }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%', gap: '8px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
                              {/* Row 1: Unified details on a single line */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.68rem', fontWeight: 550 }}>
                                  ⏱️ {formatTimeToAMPM(item.entryTime || item.time)}
                                  {item.type === 'TRADE' && item.exitTime && ` - ${formatTimeToAMPM(item.exitTime)}`}
                                </span>
                                <span style={{ color: 'rgba(255,255,255,0.1)' }}>|</span>
                                {item.type === 'TRADE' ? (
                                  <>
                                    <span style={{ 
                                      background: item.label === 'BUY' ? 'var(--color-win-bg)' : 'var(--color-loss-bg)', 
                                      color: item.label === 'BUY' ? 'var(--color-win)' : 'var(--color-loss)', 
                                      border: item.label === 'BUY' ? '1px solid var(--color-win-border)' : '1px solid var(--color-loss-border)',
                                      padding: '2px 6px', 
                                      borderRadius: '4px', 
                                      fontSize: '0.65rem', 
                                      fontWeight: 700 
                                    }}>{item.label}</span>
                                    <strong style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>{item.symbol}</strong>
                                    <span style={{ background: 'var(--surface-subtle)', color: 'var(--text-dim)', border: '1px solid var(--border-color)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.62rem' }}>{item.typeLabel}</span>
                                    
                                    <span style={{ color: 'rgba(255,255,255,0.1)' }}>|</span>
                                    
                                    <span style={{ color: 'var(--text-dim)', fontSize: '0.72rem' }}>
                                      Qty: <strong style={{ color: 'var(--text-main)' }}>{item.qty}</strong> @ <strong style={{ color: 'var(--text-main)' }}>₹{item.entryPrice}</strong>
                                    </span>
                                    
                                    <span style={{ color: 'rgba(255,255,255,0.1)' }}>|</span>
                                    
                                    <span style={{ background: 'rgba(96, 165, 250, 0.08)', color: 'var(--accent-light)', padding: '1px 5px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 550 }}>
                                      🎯 {item.strategy}
                                    </span>
                                    {item.mistake && item.mistake !== 'None' && (
                                      <span style={{ background: 'rgba(245, 158, 11, 0.08)', color: 'var(--warning)', padding: '1px 5px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 550 }}>
                                        ⚠️ {item.mistake}
                                      </span>
                                    )}
                                    
                                    <span style={{ color: 'var(--text-muted)', fontSize: '0.65rem', marginLeft: 'auto' }}>via {item.broker}</span>
                                  </>
                                ) : (
                                  <>
                                    <span style={{ 
                                      background: item.type === 'DEPOSIT' ? 'rgba(10, 132, 255, 0.12)' : 'rgba(255, 159, 10, 0.12)', 
                                      color: item.type === 'DEPOSIT' ? 'var(--accent)' : 'var(--warning)', 
                                      padding: '2px 6px', 
                                      borderRadius: '4px', 
                                      fontSize: '0.65rem', 
                                      fontWeight: 700 
                                    }}>{item.label}</span>
                                    <strong style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>Capital {item.flowLabel === 'Deposit' ? 'Inflow' : 'Outflow'}</strong>
                                    <span style={{ background: 'var(--surface-subtle)', color: 'var(--text-dim)', border: '1px solid var(--border-color)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.62rem' }}>{item.sourceLabel}</span>
                                    <span style={{ color: 'var(--text-muted)', fontSize: '0.65rem', marginLeft: 'auto' }}>via {item.broker}</span>
                                  </>
                                )}
                              </div>

                              {/* Row 3: Notes description block */}
                              {item.rawNotes && item.rawNotes.trim() !== '' && (
                                <div 
                                  style={{ 
                                    fontSize: '0.72rem', 
                                    color: 'var(--text-dim)', 
                                    background: 'var(--surface-subtle)', 
                                    padding: '4px 8px', 
                                    borderRadius: '6px', 
                                    borderLeft: '2.5px solid var(--primary)', 
                                    marginTop: '2px', 
                                    lineHeight: 1.3 
                                  }}
                                >
                                  {item.rawNotes}
                                </div>
                              )}
                            </div>

                            {!item.isInvestment && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingId(item.id);
                                  setEditNotesText(item.rawNotes || '');
                                }}
                                className="btn btn-secondary"
                                style={{ 
                                  padding: '4px', 
                                  border: 'none', 
                                  background: 'transparent', 
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  alignSelf: 'flex-start',
                                  opacity: 0.5
                                }}
                                title="Edit Notes (Manual Feed)"
                              >
                                <Edit2 size={12} color="var(--primary)" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td 
                        style={{ 
                          padding: '12px 10px', 
                          textAlign: 'right', 
                          verticalAlign: 'middle'
                        }}
                      >
                        {!isCredit ? (
                          <span style={{ 
                            color: 'var(--color-loss)', 
                            background: 'var(--color-loss-bg)', 
                            padding: '3px 8px', 
                            borderRadius: '6px', 
                            fontWeight: 650, 
                            fontFamily: 'var(--font-mono)',
                            display: 'inline-block',
                            whiteSpace: 'nowrap',
                            border: '1px solid var(--color-loss-border)'
                          }}>
                            -{isPnlVisible ? formatCurrency(Math.abs(item.amount)) : '••••'}
                          </span>
                        ) : null}
                      </td>
                      <td 
                        style={{ 
                          padding: '12px 10px', 
                          textAlign: 'right', 
                          verticalAlign: 'middle'
                        }}
                      >
                        {isCredit ? (
                          <span style={{ 
                            color: 'var(--color-win)', 
                            background: 'var(--color-win-bg)', 
                            padding: '3px 8px', 
                            borderRadius: '6px', 
                            fontWeight: 650, 
                            fontFamily: 'var(--font-mono)',
                            display: 'inline-block',
                            whiteSpace: 'nowrap',
                            border: '1px solid var(--color-win-border)'
                          }}>
                            +{isPnlVisible ? formatCurrency(item.amount) : '••••'}
                          </span>
                        ) : null}
                      </td>
                      <td style={{ padding: '12px 10px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-main)', verticalAlign: 'middle' }}>
                        {isPnlVisible ? formatCurrency(item.runningBalance) : '••••'}
                      </td>
                    </tr>
                  );
                });
              })
            )}

            {/* Opening Balance Line (Render at bottom if DESC) */}
            {sortOrder === 'DESC' && (
              <tr style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--surface-subtle)' }}>
                <td style={{ padding: '8px', color: 'var(--text-muted)' }}>{startDate}</td>
                <td style={{ padding: '8px', fontWeight: 600, color: 'var(--text-dim)' }}>Opening Balance Carry-Forward</td>
                <td style={{ padding: '8px', textAlign: 'right' }}>-</td>
                <td style={{ padding: '8px', textAlign: 'right' }}>-</td>
                <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                  {isPnlVisible ? formatCurrency(openingBalance) : '••••'}
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: '2px solid var(--border-color)', background: 'var(--surface-subtle)', fontWeight: 700 }}>
              <td style={{ padding: '10px 8px', color: 'var(--text-main)' }}>Summary ({startDate} to {endDate})</td>
              <td style={{ padding: '10px 8px', color: 'var(--text-muted)' }}>
                <div>Opening: <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? formatCurrency(openingBalance) : '••••'}</span></div>
                <div>Closing: <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? formatCurrency(endingBalance) : '••••'}</span></div>
              </td>
              <td style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--color-loss)', fontFamily: 'var(--font-mono)' }}>
                -{isPnlVisible ? formatCurrency(totalDebits) : '••••'}
              </td>
              <td style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--color-win)', fontFamily: 'var(--font-mono)' }}>
                +{isPnlVisible ? formatCurrency(totalCredits) : '••••'}
              </td>
              <td style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                {isPnlVisible ? formatCurrency(endingBalance) : '••••'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
