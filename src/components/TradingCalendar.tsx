import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import { useShallow } from 'zustand/react/shallow';
import { getTradeMistakes, formatTradeMistakes } from '../types';
import { ChevronLeft, ChevronRight, Info, Eye, EyeOff, Edit2, BookOpen, Receipt, X, Check, Copy, FileText } from 'lucide-react';
import { BrokerBadge } from './BrokerBadge';
import { filterTradesByFY, getCurrentLiveFY, formatTimeToAMPM, getFinancialYear } from '../utils/fyHelper';
import { WeeklyJournalModal } from './WeeklyJournalModal';
import { toast } from '../utils/toast';
import { isMatchAccount as isMatchAccountUtil } from '../utils/accountScope';
import { generateMonthlyPDFReport } from '../utils/monthlyStatementPdf';

export const OFFLINE_NSE_HOLIDAYS: Record<string, string> = {
  // 2025
  '2025-02-26': 'Mahashivratri',
  '2025-03-14': 'Holi',
  '2025-03-31': 'Eid-ul-Fitr',
  '2025-04-10': 'Mahavir Jayanti',
  '2025-04-11': 'Good Friday',
  '2025-04-14': 'Ambedkar Jayanti',
  '2025-05-01': 'Maharashtra Day',
  '2025-06-06': 'Bakri Id',
  '2025-08-15': 'Independence Day',
  '2025-10-02': 'Gandhi Jayanti',
  '2025-11-05': 'Guru Nanak Jayanti',
  '2025-12-25': 'Christmas',

  // 2026
  '2026-01-26': 'Republic Day',
  '2026-03-03': 'Holi',
  '2026-03-26': 'Shri Ram Navami',
  '2026-03-31': 'Shri Mahavir Jayanti',
  '2026-04-03': 'Good Friday',
  '2026-04-14': 'Dr. Ambedkar Jayanti',
  '2026-05-01': 'Maharashtra Day',
  '2026-05-28': 'Bakri Id',
  '2026-06-26': 'Muharram',
  '2026-09-14': 'Ganesh Chaturthi',
  '2026-10-02': 'Mahatma Gandhi Jayanti',
  '2026-10-20': 'Dussehra',
  '2026-11-10': 'Diwali-Balipratipada',
  '2026-11-24': 'Guru Nanak Dev Jayanti',
  '2026-12-25': 'Christmas',

  // 2027
  '2027-01-26': 'Republic Day',
  '2027-03-08': 'Mahashivratri',
  '2027-03-22': 'Holi',
  '2027-03-26': 'Good Friday',
  '2027-04-14': 'Dr. Ambedkar Jayanti',
  '2027-05-01': 'Maharashtra Day',
  '2027-08-15': 'Independence Day',
  '2027-10-02': 'Mahatma Gandhi Jayanti',
  '2027-11-08': 'Guru Nanak Dev Jayanti',
  '2027-12-25': 'Christmas',

  // 2028
  '2028-01-26': 'Republic Day',
  '2028-03-06': 'Mahashivratri',
  '2028-03-10': 'Holi',
  '2028-04-07': 'Good Friday',
  '2028-04-14': 'Dr. Ambedkar Jayanti',
  '2028-05-01': 'Maharashtra Day',
  '2028-08-15': 'Independence Day',
  '2028-10-02': 'Mahatma Gandhi Jayanti',
  '2028-11-23': 'Guru Nanak Dev Jayanti',
  '2028-12-25': 'Christmas'
};

const formatCompactPnLMobile = (val: number) => {
  const absVal = Math.abs(val);
  if (absVal >= 100000) {
    return `${val > 0 ? '+' : '-'}${(absVal / 100000).toFixed(1)}L`;
  }
  if (absVal >= 1000) {
    return `${val > 0 ? '+' : '-'}${(absVal / 1000).toFixed(1)}k`;
  }
  return `${val > 0 ? '+' : '-'}${Math.round(absVal)}`;
};

const formatInvAmountDisplay = (val: number, isPnlVisible: boolean) => {
  if (!isPnlVisible) return '••••';
  const absVal = Math.abs(val);
  if (absVal >= 100000) {
    return `₹${(absVal / 100000).toFixed(2).replace(/\.00$/, '')}L`;
  }
  if (absVal >= 1000) {
    return `₹${(absVal / 1000).toFixed(1)}k`;
  }
  return `₹${Math.round(absVal).toLocaleString('en-IN')}`;
};

export function TradingCalendar({ 
  activeAccountId = 'Combined',
  onEditTrade,
  onDuplicateTrade,
  onOpenDailyNotes
}: { 
  activeAccountId?: string;
  onEditTrade?: (id: string) => void;
  onDuplicateTrade?: (id: string) => void;
  onOpenDailyNotes?: (date?: string) => void;
}) {
  const { 
    trades: allTrades, 
    isPnlVisible, 
    togglePnlVisibility, 
    selectedFY,
    brokerAccounts,
    investments: allInvestments,
    noTradeDays,
    toggleNoTradeDay,
    contractNotes,
    dailyNotes,
    addOrUpdateContractNote,
    lockedFYs,
    userName
  } = useTradeStore(
    useShallow((s) => ({
      trades: s.trades,
      isPnlVisible: s.isPnlVisible,
      togglePnlVisibility: s.togglePnlVisibility,
      selectedFY: s.selectedFY,
      brokerAccounts: s.brokerAccounts,
      investments: s.investments,
      noTradeDays: s.noTradeDays,
      toggleNoTradeDay: s.toggleNoTradeDay,
      contractNotes: s.contractNotes,
      dailyNotes: s.dailyNotes,
      addOrUpdateContractNote: s.addOrUpdateContractNote,
      lockedFYs: s.lockedFYs,
      userName: s.userName,
    }))
  );


  const isMatchAccount = useCallback((accId?: string, brokerName?: string) => {
    return isMatchAccountUtil(activeAccountId, brokerAccounts, accId, brokerName);
  }, [activeAccountId, brokerAccounts]);

  const fyTrades = useMemo(() => filterTradesByFY(allTrades, selectedFY), [allTrades, selectedFY]);
  const trades = useMemo(() => {
    return activeAccountId === 'Combined'
      ? fyTrades
      : fyTrades.filter(t => isMatchAccount(t.brokerAccountId, t.broker));
  }, [fyTrades, activeAccountId, isMatchAccount]);

  const investments = useMemo(() => {
    return activeAccountId === 'Combined'
      ? allInvestments
      : allInvestments.filter(i => isMatchAccount(i.brokerAccountId, i.broker));
  }, [allInvestments, activeAccountId, isMatchAccount]);

  const [currentDate, setCurrentDate] = useState(new Date(2026, 5, 1)); // Initialize at June 2026
  const [activePnlTab, setActivePnlTab] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedWeekNum, setSelectedWeekNum] = useState<number | null>(null);
  const [selectedMonthNum, setSelectedMonthNum] = useState<number | null>(null);
  const [onlineHolidays, setOnlineHolidays] = useState<Record<string, string>>({});
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [calendarViewMode, setCalendarViewMode] = useState<'tile' | 'row'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 'row' : 'tile'
  );
  const [isJournalOpen, setIsJournalOpen] = useState(false);
  const [customRangeStart, setCustomRangeStart] = useState('');
  const [customRangeEnd, setCustomRangeEnd] = useState('');

  // Reconcile / Contract Note Modal state
  const [reconcileDate, setReconcileDate] = useState<string | null>(null);
  const [reconcileAccId, setReconcileAccId] = useState<string>('');
  const [reconcileBrokerage, setReconcileBrokerage] = useState<string>('');
  const [reconcileTaxes, setReconcileTaxes] = useState<string>('');
  const [reconcileNotes, setReconcileNotes] = useState<string>('');
  const [reconcileSuccessMsg, setReconcileSuccessMsg] = useState<string | null>(null);

  // Accounts with trading activity on reconcileDate
  const reconcileAccounts = useMemo(() => {
    if (!reconcileDate) return [];
    const dayTrades = allTrades.filter(t => (t.exitDate || t.date) === reconcileDate);
    const accIds = new Set<string>();
    dayTrades.forEach(t => {
      if (t.brokerAccountId) accIds.add(t.brokerAccountId);
      else if (t.broker) {
        const matched = brokerAccounts.find(a => a.broker?.toLowerCase() === t.broker?.toLowerCase());
        if (matched) accIds.add(matched.id);
      }
    });
    const activeAccs = brokerAccounts.filter(a => a.active);
    const matched = activeAccs.filter(a => accIds.has(a.id));
    return matched.length > 0 ? matched : activeAccs;
  }, [reconcileDate, allTrades, brokerAccounts]);

  const loadAccountReconcileData = useCallback((dateStr: string, accId: string) => {
    const existingNote = (contractNotes || []).find(cn => cn.date === dateStr && cn.brokerAccountId === accId);
    if (existingNote) {
      setReconcileBrokerage(existingNote.brokerage.toString());
      setReconcileTaxes(existingNote.taxes.toString());
      setReconcileNotes(existingNote.notes || '');
    } else {
      const accTrades = allTrades.filter(t => {
        const tDate = t.exitDate || t.date;
        if (tDate !== dateStr) return false;
        if (t.brokerAccountId) return t.brokerAccountId === accId;
        const accObj = brokerAccounts.find(a => a.id === accId);
        if (accObj && t.broker) return t.broker.toLowerCase() === accObj.broker.toLowerCase();
        return false;
      });
      const curBrokerage = accTrades.reduce((sum, t) => sum + (t.brokerage || 0), 0);
      const curTaxes = accTrades.reduce((sum, t) => sum + (t.taxes || 0), 0);
      setReconcileBrokerage(curBrokerage > 0 ? (Math.round(curBrokerage * 100) / 100).toString() : '');
      setReconcileTaxes(curTaxes > 0 ? (Math.round(curTaxes * 100) / 100).toString() : '');
      setReconcileNotes('');
    }
  }, [contractNotes, allTrades, brokerAccounts]);

  const handleOpenReconcile = (dateStr: string) => {
    setReconcileDate(dateStr);
    const dayTrades = allTrades.filter(t => (t.exitDate || t.date) === dateStr);
    let initialAccId = '';
    if (activeAccountId !== 'Combined' && brokerAccounts.some(a => a.id === activeAccountId)) {
      initialAccId = activeAccountId;
    } else {
      const firstTradeAcc = dayTrades.find(t => t.brokerAccountId)?.brokerAccountId;
      if (firstTradeAcc) {
        initialAccId = firstTradeAcc;
      } else if (dayTrades[0]?.broker) {
        const found = brokerAccounts.find(a => a.broker?.toLowerCase() === dayTrades[0].broker?.toLowerCase());
        if (found) initialAccId = found.id;
      }
    }
    if (!initialAccId) {
      initialAccId = brokerAccounts.find(a => a.active)?.id || brokerAccounts[0]?.id || '';
    }

    setReconcileAccId(initialAccId);
    loadAccountReconcileData(dateStr, initialAccId);
  };

  const handleSelectReconcileAccount = (accId: string) => {
    if (!reconcileDate) return;
    setReconcileAccId(accId);
    loadAccountReconcileData(reconcileDate, accId);
  };

  const selectedAccTradesOnDate = useMemo(() => {
    if (!reconcileDate || !reconcileAccId) return [];
    const accObj = brokerAccounts.find(a => a.id === reconcileAccId);
    return allTrades.filter(t => {
      const tDate = t.exitDate || t.date;
      if (tDate !== reconcileDate) return false;
      if (t.brokerAccountId) return t.brokerAccountId === reconcileAccId;
      if (accObj && t.broker) return t.broker.toLowerCase() === accObj.broker.toLowerCase();
      return false;
    });
  }, [allTrades, reconcileDate, reconcileAccId, brokerAccounts]);

  const reconcileDayGrossPnL = useMemo(() => {
    return Math.round(selectedAccTradesOnDate.reduce((sum, t) => sum + (t.grossPnL || 0), 0) * 100) / 100;
  }, [selectedAccTradesOnDate]);

  const handleSaveReconcile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcileDate || !reconcileAccId) return;

    const fy = getFinancialYear(reconcileDate);
    if (lockedFYs?.includes(fy)) {
      toast.error(`Cannot edit charges: Financial Year "${fy}" is locked.`);
      return;
    }

    const targetAcc = brokerAccounts.find(a => a.id === reconcileAccId);
    const brokerToUse = targetAcc ? targetAcc.broker : (selectedAccTradesOnDate[0]?.broker || 'Other');

    const numBrokerage = parseFloat(reconcileBrokerage) || 0;
    const numTaxes = parseFloat(reconcileTaxes) || 0;

    addOrUpdateContractNote({
      date: reconcileDate,
      brokerAccountId: reconcileAccId,
      broker: brokerToUse,
      brokerage: numBrokerage,
      taxes: numTaxes,
      notes: reconcileNotes.trim()
    });

    const accName = targetAcc ? `${targetAcc.accountName} (${targetAcc.broker})` : 'Account';
    toast.success(`Contract Note for ${accName} on ${reconcileDate} saved & applied to ${selectedAccTradesOnDate.length} trades!`);
    setReconcileSuccessMsg(`Charges for ${accName} updated successfully!`);
    setTimeout(() => {
      setReconcileSuccessMsg(null);
    }, 2500);
  };

  // Synchronize currentDate with selectedFY boundaries
  useEffect(() => {
    if (selectedFY && selectedFY !== 'All') {
      const liveFY = getCurrentLiveFY();
      if (selectedFY === liveFY) {
        setCurrentDate(new Date());
      } else {
        const match = selectedFY.match(/FY (\d{4})/);
        if (match) {
          const startYear = parseInt(match[1], 10);
          setCurrentDate(new Date(startYear, 3, 1)); // April 1st of that historical FY
        }
      }
    }
  }, [selectedFY]);

  // Reset selections on tab change
  useEffect(() => {
    setSelectedDate(null);
    setSelectedWeekNum(null);
    setSelectedMonthNum(null);
  }, [activePnlTab]);

  // Reset row selection when a new date is selected
  useEffect(() => {
    setSelectedRowId(null);
  }, [selectedDate]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Dynamic live Indian Public Holidays sync when online
  useEffect(() => {
    const cached = localStorage.getItem(`traders_diary_cached_holidays_${year}`);
    if (cached) {
      try {
        setOnlineHolidays((prev) => ({ ...prev, ...JSON.parse(cached) }));
      } catch (e) {
        console.error("Failed to parse cached holidays", e);
      }
    }

    if (navigator.onLine) {
      fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/IN`)
        .then((res) => {
          if (!res.ok) throw new Error("Network response was not ok");
          return res.json();
        })
        .then((data) => {
          if (Array.isArray(data)) {
            const fetched: Record<string, string> = {};
            data.forEach((item: any) => {
              fetched[item.date] = item.localName || item.name;
            });
            setOnlineHolidays((prev) => ({ ...prev, ...fetched }));
            localStorage.setItem(`traders_diary_cached_holidays_${year}`, JSON.stringify(fetched));
            console.log("Successfully auto-synced Indian holidays online for year", year);
          }
        })
        .catch((err) => console.log("Holidays sync offline/failed:", err.message));
    }
  }, [year]);

  // Helper arrays
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Get first day of the month (0 = Sunday, ..., 6 = Saturday)
  // Adjust to Mon-Sun (0 = Monday, ..., 6 = Sunday)
  const getFirstDayOfMonth = () => {
    let day = new Date(year, month, 1).getDay();
    return day === 0 ? 6 : day - 1; // Adjust Sunday from 0 to 6
  };

  // Get number of days in the current month
  const getDaysInMonth = () => {
    return new Date(year, month + 1, 0).getDate();
  };

  const daysInMonth = getDaysInMonth();
  const firstDayIndex = getFirstDayOfMonth();

  const handleExportMonthlyPDF = () => {
    const monthPrefix = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
    const monthTrades = (trades || []).filter(t => (t.exitDate || t.date).startsWith(monthPrefix));

    if (monthTrades.length === 0) {
      toast.error(`No trades found for ${currentDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}.`);
      return;
    }

    generateMonthlyPDFReport({
      trades: monthTrades,
      monthStr: monthPrefix,
      userName: userName || 'Sachin Jathar',
      brokerAccounts,
      activeAccountId,
    });
  };

  // Memoized daily summaries map: precomputes summaries for all active dates in O(N) single pass
  const dailySummariesMap = useMemo(() => {
    const map = new Map<string, {
      netPnL: number;
      grossPnL: number;
      brokerage: number;
      taxes: number;
      charges: number;
      count: number;
      dominantEmotion: string;
      mainMistake: string;
      brokerSummaries: Record<string, { netPnL: number; count: number }>;
      invested: number;
      exited: number;
      totalInvestmentsCount: number;
      deployedCapital: number;
    }>();

    // Group trades by date
    const tradesByDate: Record<string, typeof trades> = {};
    for (let i = 0; i < trades.length; i++) {
      const t = trades[i];
      const d = (t.exitDate || t.date || '').substring(0, 10);
      if (!d) continue;
      if (!tradesByDate[d]) tradesByDate[d] = [];
      tradesByDate[d].push(t);
    }

    // Group investments by date
    const invPurchasesByDate: Record<string, typeof investments> = {};
    const invExitsByDate: Record<string, typeof investments> = {};
    for (let i = 0; i < investments.length; i++) {
      const inv = investments[i];
      if (inv.date) {
        const d = inv.date.substring(0, 10);
        if (!invPurchasesByDate[d]) invPurchasesByDate[d] = [];
        invPurchasesByDate[d].push(inv);
      }
      if (inv.status === 'EXITED' && inv.exitDate) {
        const d = inv.exitDate.substring(0, 10);
        if (!invExitsByDate[d]) invExitsByDate[d] = [];
        invExitsByDate[d].push(inv);
      }
    }

    const allDates = new Set([
      ...Object.keys(tradesByDate),
      ...Object.keys(invPurchasesByDate),
      ...Object.keys(invExitsByDate)
    ]);

    allDates.forEach((dateStr) => {
      const dailyTrades = tradesByDate[dateStr] || [];
      const dailyInvPurchases = invPurchasesByDate[dateStr] || [];
      const dailyInvExits = invExitsByDate[dateStr] || [];

      if (dailyTrades.length === 0 && dailyInvPurchases.length === 0 && dailyInvExits.length === 0) return;

      const netPnL = dailyTrades.reduce((acc, t) => acc + t.netPnL, 0);
      const grossPnL = dailyTrades.reduce((acc, t) => acc + t.grossPnL, 0);

      const brokerSummaries: Record<string, { netPnL: number; count: number }> = {};
      dailyTrades.forEach((t) => {
        const b = t.broker || 'Other';
        if (!brokerSummaries[b]) brokerSummaries[b] = { netPnL: 0, count: 0 };
        brokerSummaries[b].netPnL += t.netPnL;
        brokerSummaries[b].count += 1;
      });

      dailyInvPurchases.forEach((i) => {
        const b = i.broker || 'Other';
        if (!brokerSummaries[b]) brokerSummaries[b] = { netPnL: 0, count: 0 };
        brokerSummaries[b].count += 1;
      });
      dailyInvExits.forEach((i) => {
        const b = i.broker || 'Other';
        if (!brokerSummaries[b]) brokerSummaries[b] = { netPnL: 0, count: 0 };
        brokerSummaries[b].count += 1;
      });

      const emotionsCount: Record<string, number> = {};
      dailyTrades.forEach((t) => {
        emotionsCount[t.emotion] = (emotionsCount[t.emotion] || 0) + 1;
      });
      const dominantEmotion = Object.entries(emotionsCount).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None';

      const mistakesCount: Record<string, number> = {};
      dailyTrades.forEach((t) => {
        getTradeMistakes(t).forEach((m) => {
          mistakesCount[m] = (mistakesCount[m] || 0) + 1;
        });
      });
      const mainMistake = Object.entries(mistakesCount).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None';

      const invested = dailyInvPurchases.reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);
      const exited = dailyInvExits.reduce((sum, i) => sum + (i.qty * i.exitPrice!), 0);
      const deployedCapital = dailyTrades.reduce((sum, t) => sum + (t.entryPrice * t.qty), 0);

      const brokerage = dailyTrades.reduce((acc, t) => acc + (t.brokerage || 0), 0);
      const taxes = dailyTrades.reduce((acc, t) => acc + (t.taxes || 0), 0);
      const charges = brokerage + taxes;

      map.set(dateStr, {
        netPnL: Math.round(netPnL * 100) / 100,
        grossPnL: Math.round(grossPnL * 100) / 100,
        brokerage: Math.round(brokerage * 100) / 100,
        taxes: Math.round(taxes * 100) / 100,
        charges: Math.round(charges * 100) / 100,
        count: dailyTrades.length,
        dominantEmotion,
        mainMistake,
        brokerSummaries,
        invested,
        exited,
        totalInvestmentsCount: dailyInvPurchases.length + dailyInvExits.length,
        deployedCapital
      });
    });

    return map;
  }, [trades, investments]);

  // Fast O(1) daily lookup
  const getDayTradesSummary = (dayNum: number) => {
    const formattedDay = dayNum.toString().padStart(2, '0');
    const formattedMonth = (month + 1).toString().padStart(2, '0');
    const dateStr = `${year}-${formattedMonth}-${formattedDay}`;
    return dailySummariesMap.get(dateStr) || null;
  };

  const formatCurrency = (val: number) => {
    const formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });
    return formatter.format(val);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  // Generate calendar grid array
  const calendarCells = [];
  
  // Fill empty days for starting week offset
  for (let i = 0; i < firstDayIndex; i++) {
    calendarCells.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
  }

  // Fill actual month days
  for (let d = 1; d <= daysInMonth; d++) {
    const summary = getDayTradesSummary(d);
    
    const formattedDay = d.toString().padStart(2, '0');
    const formattedMonth = (month + 1).toString().padStart(2, '0');
    const cellDateStr = `${year}-${formattedMonth}-${formattedDay}`;
    const isSelected = selectedDate === cellDateStr;
    const isNoTradeDay = noTradeDays.includes(cellDateStr);
    
    // Check if weekend
    const cellDate = new Date(year, month, d);
    const dayOfWeek = cellDate.getDay(); // 0 = Sunday, 6 = Saturday
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    // Check if holiday
    const holidayName = onlineHolidays[cellDateStr] || OFFLINE_NSE_HOLIDAYS[cellDateStr];
    
    let cellClass = 'calendar-day';
    
    if (isWeekend) {
      cellClass += ' day-weekend';
    }
    
    if (holidayName) {
      cellClass += ' day-holiday';
    }

    if (isNoTradeDay && (!summary || summary.count === 0)) {
      cellClass += ' day-no-trade';
    }
    
    if (summary) {
      cellClass += ' has-trades';
      if (summary.count > 0) {
        if (summary.netPnL > 0) {
          cellClass += ' day-win';
        } else if (summary.netPnL < 0) {
          cellClass += ' day-loss';
        } else {
          cellClass += ' day-breakeven';
        }
      } else {
        cellClass += ' day-breakeven';
      }
    }

    if (isSelected) {
      cellClass += ' selected';
    }

    calendarCells.push(
      <div 
        key={`day-${d}`} 
        className={cellClass} 
        onClick={() => setSelectedDate(cellDateStr)}
        title={holidayName ? `Holiday: ${holidayName}` : isNoTradeDay ? 'Disciplined No-Trade Day' : undefined}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 'auto' }}>
          <span className="day-number" style={{ position: 'static', margin: 0 }}>{d}</span>
          {dailyNotes && dailyNotes[cellDateStr]?.notes && (
            <span 
              style={{ 
                fontSize: '0.72rem', 
                color: 'var(--accent-light)',
                background: 'rgba(56, 189, 248, 0.16)', 
                border: '1px solid rgba(56, 189, 248, 0.3)',
                padding: '1px 5px', 
                borderRadius: '4px',
                lineHeight: 1,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center'
              }}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedDate(cellDateStr);
                if (onOpenDailyNotes) {
                  onOpenDailyNotes(cellDateStr);
                }
              }}
              title={`Day-End Note: ${dailyNotes[cellDateStr].notes.slice(0, 80)}... (Click to view/edit)`}
            >
              📝
            </span>
          )}
        </div>
        
        {holidayName && (
          <div className="day-holiday-label" title={holidayName}>
            🎉 {holidayName}
          </div>
        )}

        {isNoTradeDay && (!summary || summary.count === 0) && (
          <div style={{ fontSize: '0.74rem', color: 'var(--accent-light)', marginTop: '18px', fontWeight: 650, display: 'flex', alignItems: 'center', gap: '2px', alignSelf: 'flex-start' }}>
            🛡️ <span className="pnl-desktop">No Trade Day</span>
          </div>
        )}

        <div className="day-pnl" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', marginTop: 'auto' }}>
          {summary && summary.count > 0 && (() => {
            const dayRoi = summary.deployedCapital > 0 ? (summary.netPnL / summary.deployedCapital) * 100 : 0;
            return (
              <div>
                <span className="pnl-desktop" style={{ fontSize: '1.04rem', fontWeight: 850, letterSpacing: '-0.015em' }}>
                  {isPnlVisible ? (summary.netPnL > 0 ? '+' : '') : ''}
                  {isPnlVisible ? Math.round(summary.netPnL).toLocaleString('en-IN') : '••••'}
                  <span style={{ fontSize: '0.63rem', fontWeight: 650, opacity: 0.8, marginLeft: '3px' }}>
                    ({summary.netPnL >= 0 ? '+' : ''}{dayRoi.toFixed(1)}%)
                  </span>
                </span>
                <span className="pnl-mobile">
                  {isPnlVisible ? formatCompactPnLMobile(summary.netPnL) : (
                    <>
                      ••••
                      <span style={{ fontSize: '0.56rem', fontWeight: 650, opacity: 0.8, marginLeft: '2px' }}>
                        ({summary.netPnL >= 0 ? '+' : ''}{dayRoi.toFixed(1)}%)
                      </span>
                    </>
                  )}
                </span>
              </div>
            );
          })()}

          {summary && summary.count > 0 && (
            <div 
              style={{ 
                fontSize: '0.74rem', 
                color: 'var(--text-dim)', 
                fontWeight: 650, 
                fontFamily: 'var(--font-mono)', 
                marginTop: '0px',
                cursor: 'pointer'
              }}
              onClick={(e) => {
                e.stopPropagation();
                handleOpenReconcile(cellDateStr);
              }}
              title={`Day Charges: ₹${Math.round(summary.charges).toLocaleString('en-IN')} (Click to Edit / Reconcile)`}
            >
              {isPnlVisible ? `Chgs: ₹${Math.round(summary.charges).toLocaleString('en-IN')}` : '•• chgs'}
            </div>
          )}

          {summary && summary.invested > 0 && (
            <div 
              style={{ 
                fontSize: summary.count > 0 ? '0.78rem' : '0.92rem', 
                color: 'var(--primary)', 
                fontWeight: 750,
                fontFamily: 'var(--font-mono)',
                background: 'rgba(10, 132, 255, 0.14)',
                border: '1px solid rgba(10, 132, 255, 0.3)',
                padding: '2px 7px',
                borderRadius: '6px',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title={`Invested Purchase (Buy): ${formatCurrency(summary.invested)}`}
            >
              <span>💼</span>
              <span>-{formatInvAmountDisplay(summary.invested, isPnlVisible)}</span>
            </div>
          )}

          {summary && summary.exited > 0 && (
            <div 
              style={{ 
                fontSize: summary.count > 0 ? '0.78rem' : '0.92rem', 
                color: 'var(--color-win)', 
                fontWeight: 750,
                fontFamily: 'var(--font-mono)',
                background: 'rgba(48, 209, 88, 0.14)',
                border: '1px solid rgba(48, 209, 88, 0.3)',
                padding: '2px 7px',
                borderRadius: '6px',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title={`Investment Exit (Sell): ${formatCurrency(summary.exited)}`}
            >
              <span>💼</span>
              <span>+{formatInvAmountDisplay(summary.exited, isPnlVisible)}</span>
            </div>
          )}
        </div>

        {/* Custom tooltip rendered inside the card via absolute positioning */}
        {(summary || holidayName || isNoTradeDay) && (
          <div className="calendar-tooltip glass-card">
            <h4 style={{ fontSize: '0.8rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px', marginBottom: '6px' }}>
              Summary of {d} {months[month]} {year}
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem' }}>
              {isNoTradeDay && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--accent-light)', fontWeight: 650 }}>
                  <span>Disciplined Status:</span>
                  <span style={{ textAlign: 'right' }}>🛡️ No-Trade Day</span>
                </div>
              )}
              {holidayName && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-neutral)', fontWeight: 650 }}>
                  <span>Holiday:</span>
                  <span style={{ textAlign: 'right', maxWidth: '140px' }}>{holidayName}</span>
                </div>
              )}
              {summary ? (
                <>
                  {summary.count > 0 && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: holidayName ? '4px' : '0' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Net P&L:</span>
                        <strong style={{ color: summary.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                          {isPnlVisible ? formatCurrency(summary.netPnL) : '••••••'}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Trades Executed:</span>
                        <span>{summary.count}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Emotion:</span>
                        <span>{summary.dominantEmotion}</span>
                      </div>
                      {summary.mainMistake !== 'None' && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--loss)' }}>
                          <span>Main Mistake:</span>
                          <span>{summary.mainMistake}</span>
                        </div>
                      )}
                    </>
                  )}
                  {summary.invested > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: holidayName || summary.count > 0 ? '4px' : '0' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Invested (Buy):</span>
                      <strong style={{ color: 'var(--primary)' }}>
                        -{formatCurrency(summary.invested)}
                      </strong>
                    </div>
                  )}
                  {summary.exited > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: holidayName || summary.count > 0 || summary.invested > 0 ? '4px' : '0' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Invested Exited (Sell):</span>
                      <strong style={{ color: 'var(--color-win)' }}>
                        +{formatCurrency(summary.exited)}
                      </strong>
                    </div>
                  )}
                  {summary.totalInvestmentsCount > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Investment Logs:</span>
                      <span>{summary.totalInvestmentsCount}</span>
                    </div>
                  )}
                  {summary.brokerSummaries && Object.keys(summary.brokerSummaries).length > 1 && (
                     <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed var(--border-color)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                       <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', fontWeight: 600 }}>Broker-wise P&L / Activity:</span>
                       {Object.entries(summary.brokerSummaries).map(([brokerName, bSum]: any) => (
                         <div key={brokerName} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem' }}>
                           <span style={{ color: 'var(--text-muted)' }}>{brokerName}:</span>
                           <span style={{ color: bSum.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)', fontWeight: 550 }}>
                             {isPnlVisible ? `${bSum.netPnL >= 0 ? '+' : ''}${formatCurrency(bSum.netPnL)}` : '••••'} ({bSum.count} entries)
                           </span>
                         </div>
                       ))}
                     </div>
                  )}
                </>
              ) : (
                !holidayName && <div style={{ color: 'var(--text-muted)' }}>No activity</div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Calculate P&L values for week, month, and year
  const getActiveMonthPnL = () => {
    const formattedMonth = (month + 1).toString().padStart(2, '0');
    const monthPrefix = `${year}-${formattedMonth}-`;
    const monthlyTrades = trades.filter((t) => (t.exitDate || t.date).startsWith(monthPrefix));
    return monthlyTrades.reduce((acc, t) => acc + t.netPnL, 0);
  };

  const getActiveMonthGrossPnL = () => {
    const formattedMonth = (month + 1).toString().padStart(2, '0');
    const monthPrefix = `${year}-${formattedMonth}-`;
    const monthlyTrades = trades.filter((t) => (t.exitDate || t.date).startsWith(monthPrefix));
    return monthlyTrades.reduce((acc, t) => acc + (t.grossPnL || 0), 0);
  };

  const getActiveMonthCharges = () => {
    const formattedMonth = (month + 1).toString().padStart(2, '0');
    const monthPrefix = `${year}-${formattedMonth}-`;
    const monthlyTrades = trades.filter((t) => (t.exitDate || t.date).startsWith(monthPrefix));
    return monthlyTrades.reduce((acc, t) => acc + (t.brokerage || 0) + (t.taxes || 0), 0);
  };

  const getActiveYearPnL = () => {
    const yearPrefix = `${year}-`;
    const yearlyTrades = trades.filter((t) => (t.exitDate || t.date).startsWith(yearPrefix));
    return yearlyTrades.reduce((acc, t) => acc + t.netPnL, 0);
  };

  const getCurrentWeekPnL = () => {
    const today = new Date();
    const day = today.getDay(); // 0 = Sunday, 1 = Monday, ...
    const diffToMon = today.getDate() - day + (day === 0 ? -6 : 1);
    
    const monday = new Date(today);
    monday.setDate(diffToMon);
    
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const formatD = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const monStr = formatD(monday);
    const sunStr = formatD(sunday);

    const weeklyTrades = trades.filter((t) => {
      const d = t.exitDate || t.date;
      return d >= monStr && d <= sunStr;
    });

    return weeklyTrades.reduce((acc, t) => acc + t.netPnL, 0);
  };

  const activeMonthPnL = getActiveMonthPnL();
  const activeMonthGrossPnL = getActiveMonthGrossPnL();
  const activeMonthCharges = getActiveMonthCharges();
  const activeYearPnL = getActiveYearPnL();
  const currentWeekPnL = getCurrentWeekPnL();

  // Get active financial year start and end dates based on currentDate (month and year)
  const getFYRange = () => {
    let fyStartYear = year;
    if (month < 3) { // Jan, Feb, Mar belong to previous calendar year's FY
      fyStartYear = year - 1;
    }
    const startStr = `${fyStartYear}-04-01`;
    const endStr = `${fyStartYear + 1}-03-31`;
    return { startStr, endStr, fyStartYear };
  };
  const { startStr: fyStartStr, endStr: fyEndStr, fyStartYear } = getFYRange();

  const getFYPnL = () => {
    const fyTrades = trades.filter((t) => {
      const d = t.exitDate || t.date;
      return d >= fyStartStr && d <= fyEndStr;
    });
    return fyTrades.reduce((acc, t) => acc + t.netPnL, 0);
  };
  const activeFYPnL = getFYPnL();

  const getFYGrossPnL = () => {
    const fyTrades = trades.filter((t) => {
      const d = t.exitDate || t.date;
      return d >= fyStartStr && d <= fyEndStr;
    });
    return fyTrades.reduce((acc, t) => acc + (t.grossPnL || 0), 0);
  };
  const activeFYGrossPnL = getFYGrossPnL();

  const getFYCharges = () => {
    const fyTrades = trades.filter((t) => {
      const d = t.exitDate || t.date;
      return d >= fyStartStr && d <= fyEndStr;
    });
    return fyTrades.reduce((acc, t) => acc + (t.brokerage || 0) + (t.taxes || 0), 0);
  };
  const activeFYCharges = getFYCharges();

  const getActiveMonthDeployed = () => {
    const formattedMonth = (month + 1).toString().padStart(2, '0');
    const monthPrefix = `${year}-${formattedMonth}-`;
    const monthlyTrades = trades.filter((t) => (t.exitDate || t.date).startsWith(monthPrefix));
    return monthlyTrades.reduce((acc, t) => acc + (t.entryPrice * t.qty), 0);
  };

  const getFYDeployed = () => {
    const fyTrades = trades.filter((t) => {
      const d = t.exitDate || t.date;
      return d >= fyStartStr && d <= fyEndStr;
    });
    return fyTrades.reduce((acc, t) => acc + (t.entryPrice * t.qty), 0);
  };

  const activeMonthDeployed = getActiveMonthDeployed();
  const activeFYDeployed = getFYDeployed();

  const headerPnL = activePnlTab === 'monthly' ? activeMonthPnL : activeFYPnL;
  const headerGrossPnL = activePnlTab === 'monthly' ? activeMonthGrossPnL : activeFYGrossPnL;
  const headerCharges = activePnlTab === 'monthly' ? activeMonthCharges : activeFYCharges;
  const headerDeployed = activePnlTab === 'monthly' ? activeMonthDeployed : activeFYDeployed;
  const headerRoi = headerDeployed > 0 ? (headerPnL / headerDeployed) * 100 : 0;
  const headerTitle = activePnlTab === 'monthly' 
    ? `${months[month]} ${year}` 
    : `FY ${fyStartYear}-${String(fyStartYear + 1).slice(-2)}`;
  const headerBadgeTitle = activePnlTab === 'monthly'
    ? `P&L for ${months[month]} ${year}`
    : `P&L for FY ${fyStartYear}-${String(fyStartYear + 1).slice(-2)}`;

  const prevDisabled = selectedFY !== 'All' && (
    activePnlTab !== 'monthly' || 
    (() => {
      const match = selectedFY.match(/FY (\d{4})/);
      if (!match) return false;
      const startYear = parseInt(match[1], 10);
      return year === startYear && month === 3; // April of start year
    })()
  );

  const nextDisabled = selectedFY !== 'All' && (
    activePnlTab !== 'monthly' || 
    (() => {
      const match = selectedFY.match(/FY (\d{4})/);
      if (!match) return false;
      const startYear = parseInt(match[1], 10);
      return year === (startYear + 1) && month === 2; // March of next year
    })()
  );

  const handlePrev = () => {
    if (prevDisabled) return;
    if (activePnlTab === 'monthly') {
      setCurrentDate(new Date(year, month - 1, 1));
    } else {
      setCurrentDate(new Date(year - 1, month, 1));
    }
  };

  const handleNext = () => {
    if (nextDisabled) return;
    if (activePnlTab === 'monthly') {
      setCurrentDate(new Date(year, month + 1, 1));
    } else {
      setCurrentDate(new Date(year + 1, month, 1));
    }
  };

  const handleClearSelection = () => {
    setSelectedDate(null);
    setSelectedWeekNum(null);
    setSelectedMonthNum(null);
  };

  // Calculate calendar-aligned weeks of the financial year (Monday to Sunday)
  const getFYWeeks = () => {
    const weeksList: any[] = [];
    let currentPtr = new Date(fyStartYear, 3, 1); // April 1st
    const endPtr = new Date(fyStartYear + 1, 2, 31); // March 31st of next year
    
    let weekNum = 1;
    
    while (currentPtr <= endPtr) {
      const wStart = new Date(currentPtr);
      const wEnd = new Date(currentPtr);
      
      // Find the next Sunday from wStart
      // getDay(): 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday, 6 = Saturday
      const dayOfWeek = currentPtr.getDay();
      // If today is Sunday (0), days to Sunday is 0. Otherwise, it is 7 - dayOfWeek.
      const daysToSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
      
      wEnd.setDate(currentPtr.getDate() + daysToSunday);
      
      // Cap at March 31st if the week extends beyond the FY boundary
      if (wEnd > endPtr) {
        wEnd.setTime(endPtr.getTime());
      }
      wEnd.setHours(23, 59, 59, 999);
      
      const fmtLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const wStartStr = fmtLocal(wStart);
      const wEndStr = fmtLocal(wEnd);
      
      const weeklyTrades = trades.filter((t) => {
        const d = t.exitDate || t.date;
        return d >= wStartStr && d <= wEndStr;
      });

      const weeklyInvPurchases = investments.filter((i) => i.date >= wStartStr && i.date <= wEndStr);
      const weeklyInvExits = investments.filter((i) => i.status === 'EXITED' && i.exitDate && i.exitDate >= wStartStr && i.exitDate <= wEndStr);
      const wInvested = weeklyInvPurchases.reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);
      const wExited = weeklyInvExits.reduce((sum, i) => sum + (i.qty * (i.exitPrice || 0)), 0);
      const wNoTradeCount = noTradeDays.filter((d) => d >= wStartStr && d <= wEndStr).length;
      
      const netPnL = weeklyTrades.reduce((acc, t) => acc + t.netPnL, 0);
      const grossPnL = weeklyTrades.reduce((acc, t) => acc + t.grossPnL, 0);
      const wBrokerage = weeklyTrades.reduce((acc, t) => acc + t.brokerage, 0);
      const wTaxes = weeklyTrades.reduce((acc, t) => acc + t.taxes, 0);
      
      // Format Range as in the screenshot: "April 01 - 05", "April 06 - 12", "April 27 - May 03"
      const startMonth = wStart.toLocaleDateString('en-IN', { month: 'long' });
      const endMonth = wEnd.toLocaleDateString('en-IN', { month: 'long' });
      const startDay = wStart.toLocaleDateString('en-IN', { day: '2-digit' });
      const endDay = wEnd.toLocaleDateString('en-IN', { day: '2-digit' });
      
      let formattedRange = '';
      if (startMonth === endMonth) {
        formattedRange = `${startMonth} ${startDay} - ${endDay}`;
      } else {
        const shortEndMonth = wEnd.toLocaleDateString('en-IN', { month: 'short' });
        formattedRange = `${startMonth} ${startDay} - ${shortEndMonth} ${endDay}`;
      }
      
      weeksList.push({
        weekNum: weekNum,
        startDate: wStartStr,
        endDate: wEndStr,
        formattedRange,
        trades: weeklyTrades,
        netPnL: Math.round(netPnL * 100) / 100,
        grossPnL: Math.round(grossPnL * 100) / 100,
        brokerage: Math.round(wBrokerage * 100) / 100,
        taxes: Math.round(wTaxes * 100) / 100,
        charges: Math.round((wBrokerage + wTaxes) * 100) / 100,
        deployedCapital: weeklyTrades.reduce((acc, t) => acc + (t.entryPrice * t.qty), 0),
        invested: wInvested,
        exited: wExited,
        totalInvestmentsCount: weeklyInvPurchases.length + weeklyInvExits.length,
        noTradeCount: wNoTradeCount
      });
      
      // Advance current pointer to the next Monday (wEnd Sunday + 1 day)
      currentPtr = new Date(wEnd);
      currentPtr.setDate(currentPtr.getDate() + 1);
      currentPtr.setHours(0, 0, 0, 0);
      weekNum++;
    }
    
    return weeksList;
  };
  const fyWeeks = useMemo(() => getFYWeeks(), [trades, investments, noTradeDays, fyStartYear]);

  // Calculate 12 months of the financial year
  const getFYMonths = () => {
    const monthsList: any[] = [];
    for (let m = 0; m < 12; m++) {
      const mMonthIndex = (3 + m) % 12;
      const mYear = mMonthIndex < 3 ? fyStartYear + 1 : fyStartYear;
      
      const mStartStr = `${mYear}-${String(mMonthIndex + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(mYear, mMonthIndex + 1, 0).getDate();
      const mEndStr = `${mYear}-${String(mMonthIndex + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      
      const monthlyTrades = trades.filter((t) => {
        const d = t.exitDate || t.date;
        return d >= mStartStr && d <= mEndStr;
      });

      const monthlyInvPurchases = investments.filter((i) => i.date >= mStartStr && i.date <= mEndStr);
      const monthlyInvExits = investments.filter((i) => i.status === 'EXITED' && i.exitDate && i.exitDate >= mStartStr && i.exitDate <= mEndStr);
      const mInvested = monthlyInvPurchases.reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);
      const mExited = monthlyInvExits.reduce((sum, i) => sum + (i.qty * (i.exitPrice || 0)), 0);
      const mNoTradeCount = noTradeDays.filter((d) => d >= mStartStr && d <= mEndStr).length;
      
      const netPnL = monthlyTrades.reduce((acc, t) => acc + t.netPnL, 0);
      const grossPnL = monthlyTrades.reduce((acc, t) => acc + t.grossPnL, 0);
      const mBrokerage = monthlyTrades.reduce((acc, t) => acc + t.brokerage, 0);
      const mTaxes = monthlyTrades.reduce((acc, t) => acc + t.taxes, 0);
      
      monthsList.push({
        monthNum: m + 1,
        monthIndex: mMonthIndex,
        year: mYear,
        name: months[mMonthIndex],
        trades: monthlyTrades,
        netPnL: Math.round(netPnL * 100) / 100,
        grossPnL: Math.round(grossPnL * 100) / 100,
        brokerage: Math.round(mBrokerage * 100) / 100,
        taxes: Math.round(mTaxes * 100) / 100,
        charges: Math.round((mBrokerage + mTaxes) * 100) / 100,
        deployedCapital: monthlyTrades.reduce((acc, t) => acc + (t.entryPrice * t.qty), 0),
        invested: mInvested,
        exited: mExited,
        totalInvestmentsCount: monthlyInvPurchases.length + monthlyInvExits.length,
        noTradeCount: mNoTradeCount
      });
    }
    return monthsList;
  };
  const fyMonthsList = useMemo(() => getFYMonths(), [trades, investments, noTradeDays, fyStartYear]);

  // Weekly Streaks calculation
  const getWeeklyStreaks = () => {
    let maxStreak = 0;
    let current = 0;
    let runningCurrent = 0;
    
    const activeWeeks = fyWeeks.filter(w => w.trades.length > 0);
    
    activeWeeks.forEach((w) => {
      if (w.netPnL > 0) {
        current++;
        if (current > maxStreak) {
          maxStreak = current;
        }
      } else if (w.netPnL < 0) {
        current = 0;
      }
    });
    
    if (activeWeeks.length > 0) {
      let idx = activeWeeks.length - 1;
      while (idx >= 0 && activeWeeks[idx].netPnL > 0) {
        runningCurrent++;
        idx--;
      }
    }
    return { maxStreak, currentStreak: runningCurrent };
  };

  // Monthly Streaks calculation
  const getMonthlyStreaks = () => {
    let maxStreak = 0;
    let current = 0;
    let runningCurrent = 0;
    
    const activeMonths = fyMonthsList.filter(m => m.trades.length > 0);
    
    activeMonths.forEach((m) => {
      if (m.netPnL > 0) {
        current++;
        if (current > maxStreak) {
          maxStreak = current;
        }
      } else if (m.netPnL < 0) {
        current = 0;
      }
    });
    
    if (activeMonths.length > 0) {
      let idx = activeMonths.length - 1;
      while (idx >= 0 && activeMonths[idx].netPnL > 0) {
        runningCurrent++;
        idx--;
      }
    }
    return { maxStreak, currentStreak: runningCurrent };
  };

  // Calculate navigated month stats for the square indicators (for monthly tab)
  const monthStats = useMemo(() => {
    let totalDays = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(year, month, d);
      const dayOfWeek = dateObj.getDay();
      const formattedDay = d.toString().padStart(2, '0');
      const formattedMonth = (month + 1).toString().padStart(2, '0');
      const dateStr = `${year}-${formattedMonth}-${formattedDay}`;
      
      const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
      const isHoliday = !!(onlineHolidays[dateStr] || OFFLINE_NSE_HOLIDAYS[dateStr]);
      
      if (!isWeekend && !isHoliday) {
        totalDays++;
      }
    }
    
    let tradedOnDays = 0;
    let profitDays = 0;
    const dailyPnLs: { day: number; netPnL: number }[] = [];
    
    for (let d = 1; d <= daysInMonth; d++) {
      const summary = getDayTradesSummary(d);
      if (summary) {
        tradedOnDays++;
        if (summary.netPnL > 0) {
          profitDays++;
        }
        dailyPnLs.push({ day: d, netPnL: summary.netPnL });
      }
    }
    
    let maxWinStreak = 0;
    let currentWinStreak = 0;
    let runningCurrentStreak = 0;
    
    dailyPnLs.forEach((p) => {
      if (p.netPnL > 0) {
        currentWinStreak++;
        if (currentWinStreak > maxWinStreak) {
          maxWinStreak = currentWinStreak;
        }
      } else if (p.netPnL < 0) {
        currentWinStreak = 0;
      }
    });
    
    if (dailyPnLs.length > 0) {
      let idx = dailyPnLs.length - 1;
      while (idx >= 0 && dailyPnLs[idx].netPnL > 0) {
        runningCurrentStreak++;
        idx--;
      }
    }
    
    return {
      totalDays,
      tradedOnDays,
      profitDays,
      maxWinStreak,
      currentStreak: runningCurrentStreak
    };
  }, [daysInMonth, year, month, onlineHolidays, dailySummariesMap]);

  // Dynamic statistics selector based on range selection
  const getStatsForActiveTab = () => {
    if (activePnlTab === 'weekly') {
      const activeWeeks = fyWeeks.filter(w => w.trades.length > 0);
      const weeklyStreaks = getWeeklyStreaks();
      return {
        total: fyWeeks.length,
        traded: activeWeeks.length,
        profit: fyWeeks.filter(w => w.netPnL > 0).length,
        maxStreak: weeklyStreaks.maxStreak,
        currentStreak: weeklyStreaks.currentStreak,
        labels: {
          total: 'Trading Weeks',
          traded: 'Traded On',
          profit: 'In-Profit Weeks',
          maxStreak: 'Winning Streak',
          currentStreak: 'Current Streak'
        }
      };
    } else if (activePnlTab === 'yearly') {
      const activeMonths = fyMonthsList.filter(m => m.trades.length > 0);
      const monthlyStreaks = getMonthlyStreaks();
      return {
        total: 12,
        traded: activeMonths.length,
        profit: fyMonthsList.filter(m => m.netPnL > 0).length,
        maxStreak: monthlyStreaks.maxStreak,
        currentStreak: monthlyStreaks.currentStreak,
        labels: {
          total: 'Trading Months',
          traded: 'Traded On',
          profit: 'In-Profit Months',
          maxStreak: 'Winning Streak',
          currentStreak: 'Current Streak'
        }
      };
    } else {
      return {
        total: monthStats.totalDays,
        traded: monthStats.tradedOnDays,
        profit: monthStats.profitDays,
        maxStreak: monthStats.maxWinStreak,
        currentStreak: monthStats.currentStreak,
        labels: {
          total: 'Trading Days',
          traded: 'Traded On',
          profit: 'In-Profit Days',
          maxStreak: 'Winning Streak',
          currentStreak: 'Current Streak'
        }
      };
    }
  };
  const activeStats = getStatsForActiveTab();

  // Selections & trade logs setup for selected week, month, or day
  const getSelectedTrades = () => {
    let dayTradesList: any[] = [];
    let periodInvPurchases: any[] = [];
    let periodInvExits: any[] = [];

    if (activePnlTab === 'weekly' && selectedWeekNum !== null) {
      const w = fyWeeks.find(week => week.weekNum === selectedWeekNum);
      dayTradesList = w ? w.trades : [];
      if (w) {
        periodInvPurchases = investments.filter(i => i.date >= w.startDate && i.date <= w.endDate);
        periodInvExits = investments.filter(i => i.status === 'EXITED' && i.exitDate && i.exitDate >= w.startDate && i.exitDate <= w.endDate);
      }
    } else if (activePnlTab === 'yearly' && selectedMonthNum !== null) {
      const m = fyMonthsList.find(mon => mon.monthNum === selectedMonthNum);
      dayTradesList = m ? m.trades : [];
      if (m) {
        const mStartStr = `${m.year}-${String(m.monthIndex + 1).padStart(2, '0')}-01`;
        const lastDay = new Date(m.year, m.monthIndex + 1, 0).getDate();
        const mEndStr = `${m.year}-${String(m.monthIndex + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
        periodInvPurchases = investments.filter(i => i.date >= mStartStr && i.date <= mEndStr);
        periodInvExits = investments.filter(i => i.status === 'EXITED' && i.exitDate && i.exitDate >= mStartStr && i.exitDate <= mEndStr);
      }
    } else if (selectedDate) {
      dayTradesList = trades.filter((t) => (t.exitDate || t.date) === selectedDate);
      periodInvPurchases = investments.filter(i => i.date === selectedDate);
      periodInvExits = investments.filter(i => i.status === 'EXITED' && i.exitDate === selectedDate);
    }

    const purchaseItems = periodInvPurchases.map(i => ({
      id: `${i.id}-buy`,
      entryTime: '09:15',
      exitTime: '15:30',
      symbol: i.symbol,
      broker: i.broker || 'System',
      action: 'BUY',
      qty: i.qty,
      entryPrice: i.buyPrice,
      exitPrice: 0,
      grossPnL: 0,
      brokerage: 0,
      taxes: 0,
      netPnL: 0,
      emotion: 'None' as const,
      mistake: 'None',
      strategy: 'Delivery Investment',
      setupType: 'None' as const,
      notes: i.notes ? `Investment Purchase: ${i.notes}` : `Investment Purchase (${i.type})`,
      isInvestment: true,
      typeLabel: i.type
    }));

    const exitItems = periodInvExits.map(i => ({
      id: `${i.id}-sell`,
      entryTime: '09:15',
      exitTime: '15:30',
      symbol: i.symbol,
      broker: i.broker || 'System',
      action: 'SELL',
      qty: i.qty,
      entryPrice: i.buyPrice,
      exitPrice: i.exitPrice!,
      grossPnL: i.qty * (i.exitPrice! - i.buyPrice),
      brokerage: 0,
      taxes: 0,
      netPnL: i.qty * (i.exitPrice! - i.buyPrice),
      emotion: 'None' as const,
      mistake: 'None',
      strategy: 'Investment Exit',
      setupType: 'None' as const,
      notes: `Exit from investment (Purchase Buy Avg: ₹${i.buyPrice})`,
      isInvestment: true,
      typeLabel: i.type
    }));

    return [...dayTradesList, ...purchaseItems, ...exitItems];
  };
  const dayTrades = getSelectedTrades();
  const selectedCalendarTrade = dayTrades.find(t => t.id === selectedRowId) || null;

  const getDetailsTitle = () => {
    if (activePnlTab === 'weekly' && selectedWeekNum !== null) {
      const w = fyWeeks.find(week => week.weekNum === selectedWeekNum);
      return w ? `Logs for Week ${w.weekNum} (${w.formattedRange})` : '';
    }
    if (activePnlTab === 'yearly' && selectedMonthNum !== null) {
      const m = fyMonthsList.find(mon => mon.monthNum === selectedMonthNum);
      return m ? `Logs for ${m.name} ${m.year}` : '';
    }
    return selectedDate ? `Logs for ${formatDate(selectedDate)}` : '';
  };
  const detailsTitle = getDetailsTitle();

  const getDetailsSubTitle = () => {
    const len = dayTrades.length;
    if (len === 0) return 'No trading activity recorded';
    return `Detailed logs for ${len} trade${len > 1 ? 's' : ''} executed in this period`;
  };
  const detailsSubTitle = getDetailsSubTitle();

  const hasSelection = (activePnlTab === 'weekly' && selectedWeekNum !== null) ||
                       (activePnlTab === 'yearly' && selectedMonthNum !== null) ||
                       (activePnlTab === 'monthly' && selectedDate !== null);

  // Weekly Grid Cells layout
  const weeklyCells = fyWeeks.map((w) => {
    const isSelected = selectedWeekNum === w.weekNum;
    const hasTrades = w.trades.length > 0;
    const weekRoi = w.deployedCapital > 0 ? (w.netPnL / w.deployedCapital) * 100 : 0;
    
    let cellClass = 'calendar-day weekly-day';
    if (hasTrades) {
      cellClass += ' has-trades';
      if (w.netPnL > 0) {
        cellClass += ' day-win';
      } else if (w.netPnL < 0) {
        cellClass += ' day-loss';
      } else {
        cellClass += ' day-breakeven';
      }
    } else if (w.noTradeCount > 0) {
      cellClass += ' day-no-trade';
    }

    if (isSelected) {
      cellClass += ' selected';
    }

    return (
      <div 
        key={`week-${w.weekNum}`} 
        className={cellClass} 
        onClick={() => setSelectedWeekNum(w.weekNum === selectedWeekNum ? null : w.weekNum)}
        style={{ height: '88px', minHeight: '88px', maxHeight: '88px', boxSizing: 'border-box' }}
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
          {hasTrades && (
            <>
              <div>
                <span className="pnl-desktop" style={{ fontSize: '1.04rem', fontWeight: 850, letterSpacing: '-0.015em' }}>
                  {isPnlVisible ? (w.netPnL > 0 ? '+' : '') : ''}
                  {isPnlVisible ? Math.round(w.netPnL).toLocaleString('en-IN') : '••••'}
                  <span style={{ fontSize: '0.63rem', fontWeight: 650, opacity: 0.8, marginLeft: '3px' }}>
                    ({w.netPnL >= 0 ? '+' : ''}{weekRoi.toFixed(1)}%)
                  </span>
                </span>
                <span className="pnl-mobile">
                  {isPnlVisible ? formatCompactPnLMobile(w.netPnL) : (
                    <>
                      ••••
                      <span style={{ fontSize: '0.56rem', fontWeight: 650, opacity: 0.8, marginLeft: '2px' }}>
                        ({w.netPnL >= 0 ? '+' : ''}{weekRoi.toFixed(1)}%)
                      </span>
                    </>
                  )}
                </span>
              </div>

              <div 
                style={{ 
                  fontSize: '0.74rem', 
                  color: 'var(--text-dim)', 
                  fontWeight: 650, 
                  fontFamily: 'var(--font-mono)', 
                  marginTop: '0px' 
                }}
                title={`Week Charges: ₹${Math.round(w.charges).toLocaleString('en-IN')}`}
              >
                {isPnlVisible ? `Chgs: ₹${Math.round(w.charges).toLocaleString('en-IN')}` : '•• chgs'}
              </div>
            </>
          )}

          {w.invested > 0 && (
            <div 
              style={{ 
                fontSize: hasTrades ? '0.78rem' : '0.92rem', 
                color: 'var(--primary)', 
                fontWeight: 750,
                fontFamily: 'var(--font-mono)',
                background: 'rgba(10, 132, 255, 0.14)',
                border: '1px solid rgba(10, 132, 255, 0.3)',
                padding: '2px 7px',
                borderRadius: '6px',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title={`Weekly Investment Purchase (Buy): ${formatCurrency(w.invested)}`}
            >
              <span>💼</span>
              <span>-{formatInvAmountDisplay(w.invested, isPnlVisible)}</span>
            </div>
          )}

          {w.exited > 0 && (
            <div 
              style={{ 
                fontSize: hasTrades ? '0.78rem' : '0.92rem', 
                color: 'var(--color-win)', 
                fontWeight: 750,
                fontFamily: 'var(--font-mono)',
                background: 'rgba(48, 209, 88, 0.14)',
                border: '1px solid rgba(48, 209, 88, 0.3)',
                padding: '2px 7px',
                borderRadius: '6px',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title={`Weekly Investment Exit (Sell): ${formatCurrency(w.exited)}`}
            >
              <span>💼</span>
              <span>+{formatInvAmountDisplay(w.exited, isPnlVisible)}</span>
            </div>
          )}

          {w.noTradeCount > 0 && !hasTrades && w.invested === 0 && w.exited === 0 && (
            <div style={{ fontSize: '0.68rem', color: 'var(--accent-light)', fontWeight: 600 }}>
              🛡️ {w.noTradeCount} No-Trade Day{w.noTradeCount > 1 ? 's' : ''}
            </div>
          )}

          {!hasTrades && w.invested === 0 && w.exited === 0 && w.noTradeCount === 0 && (
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>-</span>
          )}
        </div>

        {/* Tooltip for week */}
        <div className="calendar-tooltip glass-card">
          <h4 style={{ fontSize: '0.8rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px', marginBottom: '6px' }}>
            Summary of Week {w.weekNum}
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Range:</span>
              <span style={{ fontWeight: 600 }}>{w.formattedRange}</span>
            </div>
            {hasTrades ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Net P&L:</span>
                  <strong style={{ color: w.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                    {isPnlVisible ? formatCurrency(w.netPnL) : '••••••'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Brokerage:</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? formatCurrency(w.brokerage) : '••••'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Taxes & Fees:</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? formatCurrency(w.taxes) : '••••'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Trades Executed:</span>
                  <span>{w.trades.length}</span>
                </div>
              </>
            ) : (
              <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>No trading activity</div>
            )}
            {w.invested > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Invested (Buy):</span>
                <strong style={{ color: 'var(--primary)' }}>-{formatCurrency(w.invested)}</strong>
              </div>
            )}
            {w.exited > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Invested Exited (Sell):</span>
                <strong style={{ color: 'var(--color-win)' }}>+{formatCurrency(w.exited)}</strong>
              </div>
            )}
            {w.noTradeCount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--accent-light)', marginTop: '2px' }}>
                <span>Disciplined Days:</span>
                <span>🛡️ {w.noTradeCount} No-Trade Day{w.noTradeCount > 1 ? 's' : ''}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  });

  // Yearly Month Grid Cells layout
  const yearlyCells = fyMonthsList.map((m) => {
    const isSelected = selectedMonthNum === m.monthNum;
    const hasTrades = m.trades.length > 0;
    const monthRoi = m.deployedCapital > 0 ? (m.netPnL / m.deployedCapital) * 100 : 0;
    
    let cellClass = 'calendar-day yearly-day';
    if (hasTrades) {
      cellClass += ' has-trades';
      if (m.netPnL > 0) {
        cellClass += ' day-win';
      } else if (m.netPnL < 0) {
        cellClass += ' day-loss';
      } else {
        cellClass += ' day-breakeven';
      }
    } else if (m.noTradeCount > 0) {
      cellClass += ' day-no-trade';
    }

    if (isSelected) {
      cellClass += ' selected';
    }

    return (
      <div 
        key={`month-${m.monthNum}`} 
        className={cellClass} 
        onClick={() => setSelectedMonthNum(m.monthNum === selectedMonthNum ? null : m.monthNum)}
        style={{ height: '108px', minHeight: '108px', maxHeight: '108px', boxSizing: 'border-box' }}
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
          {hasTrades && (
            <>
              <div>
                <span className="pnl-desktop" style={{ fontSize: '1.04rem', fontWeight: 850, letterSpacing: '-0.015em' }}>
                  {isPnlVisible ? (m.netPnL > 0 ? '+' : '') : ''}
                  {isPnlVisible ? Math.round(m.netPnL).toLocaleString('en-IN') : '••••'}
                  <span style={{ fontSize: '0.63rem', fontWeight: 650, opacity: 0.8, marginLeft: '3px' }}>
                    ({m.netPnL >= 0 ? '+' : ''}{monthRoi.toFixed(1)}%)
                  </span>
                </span>
                <span className="pnl-mobile">
                  {isPnlVisible ? formatCompactPnLMobile(m.netPnL) : (
                    <>
                      ••••
                      <span style={{ fontSize: '0.56rem', fontWeight: 650, opacity: 0.8, marginLeft: '2px' }}>
                        ({m.netPnL >= 0 ? '+' : ''}{monthRoi.toFixed(1)}%)
                      </span>
                    </>
                  )}
                </span>
              </div>

              <div 
                style={{ 
                  fontSize: '0.74rem', 
                  color: 'var(--text-dim)', 
                  fontWeight: 650, 
                  fontFamily: 'var(--font-mono)', 
                  marginTop: '0px' 
                }}
                title={`Month Charges: ₹${Math.round(m.charges).toLocaleString('en-IN')}`}
              >
                {isPnlVisible ? `Chgs: ₹${Math.round(m.charges).toLocaleString('en-IN')}` : '•• chgs'}
              </div>
            </>
          )}

          {m.invested > 0 && (
            <div 
              style={{ 
                fontSize: hasTrades ? '0.78rem' : '0.92rem', 
                color: 'var(--primary)', 
                fontWeight: 750,
                fontFamily: 'var(--font-mono)',
                background: 'rgba(10, 132, 255, 0.14)',
                border: '1px solid rgba(10, 132, 255, 0.3)',
                padding: '2px 7px',
                borderRadius: '6px',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title={`Monthly Investment Purchase (Buy): ${formatCurrency(m.invested)}`}
            >
              <span>💼</span>
              <span>-{formatInvAmountDisplay(m.invested, isPnlVisible)}</span>
            </div>
          )}

          {m.exited > 0 && (
            <div 
              style={{ 
                fontSize: hasTrades ? '0.78rem' : '0.92rem', 
                color: 'var(--color-win)', 
                fontWeight: 750,
                fontFamily: 'var(--font-mono)',
                background: 'rgba(48, 209, 88, 0.14)',
                border: '1px solid rgba(48, 209, 88, 0.3)',
                padding: '2px 7px',
                borderRadius: '6px',
                whiteSpace: 'nowrap',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px'
              }}
              title={`Monthly Investment Exit (Sell): ${formatCurrency(m.exited)}`}
            >
              <span>💼</span>
              <span>+{formatInvAmountDisplay(m.exited, isPnlVisible)}</span>
            </div>
          )}

          {m.noTradeCount > 0 && !hasTrades && m.invested === 0 && m.exited === 0 && (
            <div style={{ fontSize: '0.68rem', color: 'var(--accent-light)', fontWeight: 600 }}>
              🛡️ {m.noTradeCount} No-Trade Day{m.noTradeCount > 1 ? 's' : ''}
            </div>
          )}

          {!hasTrades && m.invested === 0 && m.exited === 0 && m.noTradeCount === 0 && (
            <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>-</span>
          )}
        </div>

        {/* Tooltip for month */}
        <div className="calendar-tooltip glass-card">
          <h4 style={{ fontSize: '0.8rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px', marginBottom: '6px' }}>
            Summary of {m.name} {m.year}
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.75rem' }}>
            {hasTrades ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Net P&L:</span>
                  <strong style={{ color: m.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                    {isPnlVisible ? formatCurrency(m.netPnL) : '••••••'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Brokerage:</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? formatCurrency(m.brokerage) : '••••'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Taxes & Fees:</span>
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{isPnlVisible ? formatCurrency(m.taxes) : '••••'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Trades Executed:</span>
                  <span>{m.trades.length}</span>
                </div>
              </>
            ) : (
              <div style={{ color: 'var(--text-muted)', marginTop: '4px' }}>No trading activity</div>
            )}
            {m.invested > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Invested (Buy):</span>
                <strong style={{ color: 'var(--primary)' }}>-{formatCurrency(m.invested)}</strong>
              </div>
            )}
            {m.exited > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Invested Exited (Sell):</span>
                <strong style={{ color: 'var(--color-win)' }}>+{formatCurrency(m.exited)}</strong>
              </div>
            )}
            {m.noTradeCount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--accent-light)', marginTop: '2px' }}>
                <span>Disciplined Days:</span>
                <span>🛡️ {m.noTradeCount} No-Trade Day{m.noTradeCount > 1 ? 's' : ''}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  });

  const renderRowViewTable = () => {
    let rows: any[] = [];

    if (activePnlTab === 'monthly') {
      // Days of the month
      for (let d = 1; d <= daysInMonth; d++) {
        const summary = getDayTradesSummary(d);
        if (summary && (summary.count > 0 || summary.invested > 0 || summary.exited > 0)) {
          const formattedDay = d.toString().padStart(2, '0');
          const formattedMonth = (month + 1).toString().padStart(2, '0');
          const dateStr = `${year}-${formattedMonth}-${formattedDay}`;
          rows.push({
            id: dateStr,
            name: `${months[month].slice(0, 3)} ${d}, ${year}`,
            tradeCount: summary.count,
            grossPnL: summary.grossPnL,
            netPnL: summary.netPnL,
            charges: summary.grossPnL - summary.netPnL,
            isSelected: selectedDate === dateStr,
            onClick: () => setSelectedDate(selectedDate === dateStr ? null : dateStr)
          });
        }
      }
    } else if (activePnlTab === 'weekly') {
      // Weeks of the year
      fyWeeks.forEach((w) => {
        if (w.trades.length > 0) {
          rows.push({
            id: w.weekNum,
            name: `Week ${w.weekNum} (${w.formattedRange})`,
            tradeCount: w.trades.length,
            grossPnL: w.grossPnL,
            netPnL: w.netPnL,
            charges: w.grossPnL - w.netPnL,
            isSelected: selectedWeekNum === w.weekNum,
            onClick: () => setSelectedWeekNum(selectedWeekNum === w.weekNum ? null : w.weekNum)
          });
        }
      });
    } else if (activePnlTab === 'yearly') {
      // Months of the year
      fyMonthsList.forEach((m) => {
        if (m.trades.length > 0) {
          rows.push({
            id: m.monthNum,
            name: `${m.name} ${m.year}`,
            tradeCount: m.trades.length,
            grossPnL: m.grossPnL,
            netPnL: m.netPnL,
            charges: m.grossPnL - m.netPnL,
            isSelected: selectedMonthNum === m.monthNum,
            onClick: () => setSelectedMonthNum(selectedMonthNum === m.monthNum ? null : m.monthNum)
          });
        }
      });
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
            background: 'var(--surface-subtle)'
          }}
        >
          No trading activity recorded for this period.
        </div>
      );
    }

    const totalTradeCount = rows.reduce((sum, r) => sum + r.tradeCount, 0);
    const totalGrossPnL = rows.reduce((sum, r) => sum + r.grossPnL, 0);
    const totalNetPnL = rows.reduce((sum, r) => sum + r.netPnL, 0);
    const totalCharges = rows.reduce((sum, r) => sum + r.charges, 0);

    return (
      <div className="table-container" style={{ width: '100%', minHeight: '480px', overflowX: 'auto', overflowY: 'visible' }}>
        <table className="custom-table" style={{ width: '100%', fontSize: '0.86rem' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '11px 16px' }}>Name</th>
              <th style={{ textAlign: 'center', padding: '11px 16px' }}>No. of Trades</th>
              <th style={{ textAlign: 'right', padding: '11px 16px' }}>Overall P&L</th>
              <th style={{ textAlign: 'right', padding: '11px 16px' }}>Net P&L</th>
              <th style={{ textAlign: 'right', padding: '11px 16px' }}>Charges</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr 
                key={row.id} 
                onClick={row.onClick}
                style={{ 
                  cursor: 'pointer',
                  transition: 'all 0.18s ease'
                }}
                className={row.isSelected ? 'selected-row' : ''}
              >
                <td style={{ fontWeight: 650, padding: '11px 16px' }}>{row.name}</td>
                <td style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', padding: '11px 16px' }}>{row.tradeCount}</td>
                <td style={{ 
                  textAlign: 'right', 
                  fontFamily: 'var(--font-mono)', 
                  fontWeight: 650,
                  padding: '11px 16px',
                  color: !isPnlVisible ? 'var(--text-dim)' : row.grossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)'
                }}>
                  {isPnlVisible ? `${row.grossPnL >= 0 ? '+' : ''}${formatCurrency(row.grossPnL)}` : '••••'}
                </td>
                <td style={{ 
                  textAlign: 'right', 
                  fontFamily: 'var(--font-mono)', 
                  fontWeight: 750,
                  fontSize: '0.92rem',
                  padding: '11px 16px',
                  color: !isPnlVisible ? 'var(--text-dim)' : row.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)'
                }}>
                  {isPnlVisible ? `${row.netPnL >= 0 ? '+' : ''}${formatCurrency(row.netPnL)}` : '••••'}
                </td>
                <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', padding: '11px 16px' }}>
                  {formatCurrency(row.charges)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr 
              style={{ 
                borderTop: '2px solid var(--border-color)', 
                background: 'var(--surface-hover)', 
                fontWeight: 700 
              }}
            >
              <td style={{ fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', fontSize: '0.8rem', color: 'var(--text-main)', padding: '12px 16px' }}>
                Total Summary
              </td>
              <td style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '0.92rem', color: 'var(--primary)', padding: '12px 16px' }}>
                {totalTradeCount}
              </td>
              <td style={{ 
                textAlign: 'right', 
                fontFamily: 'var(--font-mono)', 
                fontWeight: 800,
                fontSize: '0.92rem',
                padding: '12px 16px',
                color: !isPnlVisible ? 'var(--text-dim)' : totalGrossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)'
              }}>
                {isPnlVisible ? `${totalGrossPnL >= 0 ? '+' : ''}${formatCurrency(totalGrossPnL)}` : '••••'}
              </td>
              <td style={{ 
                textAlign: 'right', 
                fontFamily: 'var(--font-mono)', 
                fontWeight: 850,
                fontSize: '0.98rem',
                padding: '12px 16px',
                color: !isPnlVisible ? 'var(--text-dim)' : totalNetPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)'
              }}>
                {isPnlVisible ? `${totalNetPnL >= 0 ? '+' : ''}${formatCurrency(totalNetPnL)}` : '••••'}
              </td>
              <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-muted)', padding: '12px 16px' }}>
                {formatCurrency(totalCharges)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  return (
    <>
      {/* Weekend Review Ritual Banner on Calendar */}
      {(() => {
        const dayOfWeek = new Date().getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        const reminderPref = localStorage.getItem('traders_diary_weekend_reminder');
        const isEnabled = reminderPref !== 'false';
        if (!isWeekend || !isEnabled) return null;

        return (
          <div 
            className="glass-card animate-tab-panel"
            style={{
              padding: '12px 18px',
              marginBottom: '14px',
              borderRadius: '14px',
              border: '1.5px solid rgba(10, 132, 255, 0.4)',
              background: 'linear-gradient(135deg, rgba(10, 132, 255, 0.12) 0%, rgba(191, 90, 242, 0.08) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              boxShadow: '0 8px 24px -6px rgba(10, 132, 255, 0.25)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'rgba(10, 132, 255, 0.2)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
                flexShrink: 0,
                border: '1px solid rgba(10, 132, 255, 0.35)'
              }}>
                🗓️
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.92rem', color: 'var(--text-main)', letterSpacing: '-0.01em' }}>
                    Weekend Routine: Review Weekly Notes & Mistakes
                  </strong>
                  <span style={{ fontSize: '0.66rem', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px', background: 'rgba(10, 132, 255, 0.2)', color: 'var(--primary)', border: '1px solid rgba(10, 132, 255, 0.35)' }}>
                    Weekend Routine
                  </span>
                </div>
                <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Market is closed. Audit your trade notes and execution errors from this week to ensure repeat mistakes are eliminated next week!
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={() => setIsJournalOpen(true)}
                className="btn btn-primary"
                style={{ padding: '7px 16px', fontSize: '0.78rem', gap: '6px', fontWeight: 700 }}
              >
                <BookOpen size={15} />
                <span>Review Notes & Mistakes</span>
              </button>
            </div>
          </div>
        );
      })()}

      <div className="glass-card animate-tab-panel" style={{ padding: '18px 20px' }}>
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
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em' }}>Trading Calendar</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px', fontFamily: 'var(--font-sans)' }}>
            {activePnlTab === 'monthly' && "Daily realized net profit and loss mapping"}
            {activePnlTab === 'weekly' && "Weekly financial year profit and loss mapping"}
            {activePnlTab === 'yearly' && "Monthly financial year profit and loss mapping"}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button 
            className="btn btn-secondary" 
            style={{ padding: '6px 12px', opacity: prevDisabled ? 0.35 : 1, cursor: prevDisabled ? 'not-allowed' : 'pointer' }} 
            onClick={handlePrev}
            disabled={prevDisabled}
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
                fontFamily: 'var(--font-sans)'
              }}
              title={`Gross Realized P&L for ${headerTitle}`}
            >
              Gross: <span style={{ color: headerGrossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)', fontWeight: 700, marginLeft: '2px', fontFamily: 'var(--font-mono)' }}>
                {isPnlVisible ? `${headerGrossPnL >= 0 ? '+' : ''}${formatCurrency(headerGrossPnL)}` : '••••'}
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
                fontFamily: 'var(--font-sans)'
              }}
              title={`Brokerage & Taxes for ${headerTitle}`}
            >
              Chgs: <span style={{ color: 'var(--loss)', fontWeight: 700, marginLeft: '2px', fontFamily: 'var(--font-mono)' }}>
                {isPnlVisible ? formatCurrency(headerCharges) : '••••'}
              </span>
            </span>

            {/* Net Realized P&L badge */}
            <span 
              className="badge"
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                backgroundColor: headerPnL >= 0 ? 'var(--color-win-bg)' : 'var(--color-loss-bg)',
                color: headerPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
                border: `1px solid ${headerPnL >= 0 ? 'var(--color-win-border)' : 'var(--color-loss-border)'}`,
                padding: '3px 10px',
                borderRadius: '9999px',
                fontFamily: 'var(--font-sans)'
              }}
              title={headerBadgeTitle}
            >
              <>
                Net:{' '}
                <span style={{ fontFamily: 'var(--font-mono)' }}>
                  {isPnlVisible ? (
                    <>
                      {headerPnL >= 0 ? '+' : ''}{formatCurrency(headerPnL)}
                    </>
                  ) : (
                    '••••'
                  )}{' '}
                  ({headerPnL >= 0 ? '+' : ''}{headerRoi.toFixed(1)}%)
                </span>
              </>
            </span>
          </div>
          <button 
            className="btn btn-secondary" 
            style={{ padding: '6px 12px', opacity: nextDisabled ? 0.35 : 1, cursor: nextDisabled ? 'not-allowed' : 'pointer' }} 
            onClick={handleNext}
            disabled={nextDisabled}
          >
            <ChevronRight size={16} />
          </button>

          {activePnlTab === 'monthly' && (
            <button 
              onClick={handleExportMonthlyPDF}
              className="btn btn-secondary"
              style={{ 
                padding: '6px 12px', 
                fontSize: '0.78rem', 
                fontFamily: 'var(--font-sans)',
                letterSpacing: '-0.01em',
                display: 'flex', 
                alignItems: 'center', 
                gap: '6px',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                background: 'rgba(16, 185, 129, 0.08)',
                color: 'var(--profit)',
                fontWeight: 650,
                cursor: 'pointer'
              }}
              title="Print / Save 1-Page Monthly Performance Statement as PDF"
            >
              <FileText size={14} color="#10b981" />
              <span>1-Page Month PDF</span>
            </button>
          )}

          <button 
            onClick={() => setIsJournalOpen(true)}
            className="btn btn-secondary"
            style={{ 
              padding: '6px 12px', 
              fontSize: '0.78rem', 
              fontFamily: 'var(--font-sans)',
              letterSpacing: '-0.01em',
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              background: 'rgba(59, 130, 246, 0.1)',
              color: 'var(--primary)',
              marginLeft: '4px',
              fontWeight: 650
            }}
            title="Open Weekend Review: Trade Notes & Mistakes Audit"
          >
            <BookOpen size={14} color="var(--primary)" />
            <span>Weekend Review</span>
          </button>
        </div>
      </div>

      {/* Segmented Range P&L Control + Streak Stats Row */}
      <div 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginBottom: '20px', 
          flexWrap: 'wrap', 
          gap: '16px',
          background: 'var(--surface-subtle)',
          border: '1px solid var(--border-color)',
          padding: '10px 18px',
          borderRadius: '12px'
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
              border: '1px solid var(--border-color)' 
            }}
          >
            {(['weekly', 'monthly', 'yearly'] as const).map((tab) => (
              <button
                key={tab}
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
                  background: activePnlTab === tab ? 'var(--primary)' : 'transparent',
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
                background: calendarViewMode === 'tile' ? 'var(--primary)' : 'transparent',
                color: calendarViewMode === 'tile' ? '#fff' : 'var(--text-dim)',
                outline: 'none',
              }}
              title="Calendar Grid View"
            >
              Tile View
            </button>
            <button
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
                background: calendarViewMode === 'row' ? 'var(--primary)' : 'transparent',
                color: calendarViewMode === 'row' ? '#fff' : 'var(--text-dim)',
                outline: 'none',
              }}
              title="List Row View"
            >
              Row View
            </button>
          </div>

          {/* PnL Value display with Eye toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button 
              onClick={togglePnlVisibility}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-dim)',
                cursor: 'pointer',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                outline: 'none'
              }}
              title={isPnlVisible ? "Hide P&L" : "Show P&L"}
            >
              {isPnlVisible ? <EyeOff size={16} /> : <Eye size={16} color="var(--primary)" />}
            </button>
            
            <strong 
              style={{ 
                fontSize: '0.98rem', 
                fontFamily: 'var(--font-mono)',
                color: !isPnlVisible 
                  ? 'var(--text-dim)' 
                  : (activePnlTab === 'weekly' ? currentWeekPnL : activePnlTab === 'monthly' ? activeMonthPnL : activeYearPnL) >= 0 
                    ? 'var(--color-win)' 
                    : 'var(--color-loss)'
              }}
            >
              {isPnlVisible ? (
                <>
                  {(activePnlTab === 'weekly' ? currentWeekPnL : activePnlTab === 'monthly' ? activeMonthPnL : activeYearPnL) >= 0 ? '+' : ''}
                  {formatCurrency(activePnlTab === 'weekly' ? currentWeekPnL : activePnlTab === 'monthly' ? activeMonthPnL : activeYearPnL)}
                </>
              ) : (
                '••••••'
              )}
            </strong>
          </div>
        </div>

        {/* Streak / Days Stats integrated directly into the bar */}
        <div 
          style={{ 
            display: 'flex', 
            gap: '12px', 
            alignItems: 'center',
            flexWrap: 'wrap',
            marginLeft: 'auto'
          }}
        >
          {[
            { value: activeStats.total, label: activeStats.labels.total, color: '#af52de' }, // Purple
            { value: activeStats.traded, label: activeStats.labels.traded, color: '#ff9500' }, // Orange
            { value: activeStats.profit, label: activeStats.labels.profit, color: '#34c759' }, // Green
            { value: activeStats.maxStreak, label: activeStats.labels.maxStreak, color: '#5ac8fa' }, // Light Blue
            { value: activeStats.currentStreak, label: activeStats.labels.currentStreak, color: '#007aff' }  // Medium Blue
          ].map((stat, idx) => (
            <div 
              key={idx} 
              style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                alignItems: 'center', 
                gap: '2px',
                minWidth: '55px'
              }}
            >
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
                  boxShadow: `0 2px 6px rgba(0, 0, 0, 0.1)`,
                  transition: 'transform 0.2s var(--transition-ios-spring)'
                }}
                className="stat-box-spring"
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

      {/* Custom Date Range Select Summary (Phase 3 F) */}
      <div className="glass-card" style={{ padding: '10px 16px', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.76rem' }}>
          <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>Range Select:</span>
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
          const ranged = trades.filter((t) => {
            const d = (t.exitDate || t.date || '').substring(0, 10);
            return d >= lo && d <= hi;
          });
          const net = ranged.reduce((s, t) => s + (t.netPnL || 0), 0);
          const charges = ranged.reduce((s, t) => s + (t.brokerage || 0) + (t.taxes || 0), 0);
          const wins = ranged.filter((t) => (t.netPnL || 0) > 0).length;
          const wr = ranged.length > 0 ? (wins / ranged.length) * 100 : 0;
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '0.86rem', fontFamily: 'var(--font-mono)' }}>
              <span>Trades: <strong>{ranged.length}</strong></span>
              <span>Win Rate: <strong>{wr.toFixed(1)}%</strong></span>
              <span>Charges: <strong>{isPnlVisible ? `₹${Math.round(charges).toLocaleString('en-IN')}` : '••••'}</strong></span>
              <span style={{ fontWeight: 700, color: net >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                Net: {isPnlVisible ? `${net >= 0 ? '+' : ''}₹${Math.round(net).toLocaleString('en-IN')}` : '••••'}
              </span>
            </div>
          );
        })()}
      </div>

      {calendarViewMode === 'tile' ? (
        <>
          {/* Weekday headers */}
          {activePnlTab === 'monthly' && (
            <div className="calendar-weekdays">
              {weekdays.map((wd) => (
                <div key={wd} className="weekday-header">
                  {wd}
                </div>
              ))}
            </div>
          )}

          {/* Calendar grids */}
          {activePnlTab === 'monthly' && (
            <div className="calendar-grid">
              {calendarCells}
            </div>
          )}

          {activePnlTab === 'weekly' && (
            <div className="weekly-grid">
              {weeklyCells}
            </div>
          )}

          {activePnlTab === 'yearly' && (
            <div className="yearly-grid">
              {yearlyCells}
            </div>
          )}
        </>
      ) : (
        <div style={{ animation: 'fadeIn var(--transition-normal)' }}>
          {renderRowViewTable()}
        </div>
      )}

      <div 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '6px', 
          fontSize: '0.75rem', 
          color: 'var(--text-dim)', 
          marginTop: '16px',
          justifyContent: 'flex-end'
        }}
      >
        <Info size={12} />
        <span>
          {activePnlTab === 'monthly' && "Click any date to see exact trade logs below. Hover for quick summary metrics."}
          {activePnlTab === 'weekly' && "Click any week to see exact trade logs below. Hover for quick summary metrics."}
          {activePnlTab === 'yearly' && "Click any month to see exact trade logs below. Hover for quick summary metrics."}
        </span>
      </div>

      {/* Date/Week/Month Details Pane */}
      {hasSelection && (
        <div 
          style={{ 
            marginTop: '32px', 
            borderTop: '1px solid var(--border-color)', 
            paddingTop: '24px',
            animation: 'fadeIn var(--transition-normal)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {detailsTitle}
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {detailsSubTitle}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {selectedDate && (
                <>
                  <button 
                    className="btn btn-secondary" 
                    style={{ 
                      height: '32px',
                      padding: '0 14px', 
                      fontSize: '0.76rem', 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '6px',
                      borderRadius: '9999px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: dailyNotes && dailyNotes[selectedDate]?.notes ? 'rgba(56, 189, 248, 0.18)' : 'var(--bg-card)',
                      borderColor: dailyNotes && dailyNotes[selectedDate]?.notes ? '#38bdf8' : 'var(--border-color)',
                      color: dailyNotes && dailyNotes[selectedDate]?.notes ? '#38bdf8' : 'var(--text-main)'
                    }}
                    onClick={() => onOpenDailyNotes && onOpenDailyNotes(selectedDate)}
                    title="View or record Day-End Notes (Divasachi Note & Reflection)"
                  >
                    <BookOpen size={13} color="#38bdf8" />
                    <span>{dailyNotes && dailyNotes[selectedDate]?.notes ? 'View Day Note' : '+ Add Day Note'}</span>
                  </button>
                  <button 
                    className="btn btn-primary" 
                    style={{ 
                      height: '32px',
                      padding: '0 14px', 
                      fontSize: '0.76rem', 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '6px',
                      backgroundColor: 'var(--primary)',
                      color: '#fff',
                      borderRadius: '9999px',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                    onClick={() => handleOpenReconcile(selectedDate)}
                    title="Enter/edit broker contract note charges for this date"
                  >
                    <Receipt size={13} />
                    <span>Day's Charges / Contract Note</span>
                  </button>
                </>
              )}
              <button 
                className="btn btn-secondary" 
                style={{ height: '32px', padding: '0 14px', fontSize: '0.76rem', borderRadius: '9999px' }}
                onClick={handleClearSelection}
              >
                Clear Selection
              </button>
            </div>
          </div>

          {/* Selected Trade Common Action Toolbar */}
          {selectedCalendarTrade && (
            <div 
              style={{
                background: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                borderRadius: '8px',
                padding: '8px 14px',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Selected:</span>
                <strong style={{ color: 'var(--text-main)' }}>{selectedCalendarTrade.symbol}</strong>
                {selectedCalendarTrade.strategy && selectedCalendarTrade.strategy !== 'None' && (
                  <span style={{ fontSize: '0.70rem', color: 'var(--accent-light)', background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.3)', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                    🎯 {selectedCalendarTrade.strategy}
                  </span>
                )}
                <span className={`badge ${selectedCalendarTrade.action === 'BUY' ? 'badge-win' : 'badge-loss'}`} style={{ fontSize: '0.65rem', padding: '1px 6px' }}>
                  {selectedCalendarTrade.action}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: selectedCalendarTrade.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                  {isPnlVisible ? `${selectedCalendarTrade.netPnL >= 0 ? '+' : ''}${formatCurrency(selectedCalendarTrade.netPnL)}` : '••••'}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {onEditTrade && !(selectedCalendarTrade as any).isInvestment && (
                  <button
                    onClick={() => onEditTrade(selectedCalendarTrade.id)}
                    className="btn btn-primary"
                    style={{ height: '30px', padding: '0 12px', fontSize: '0.75rem', gap: '5px' }}
                  >
                    <Edit2 size={13} />
                    <span>Edit Trade</span>
                  </button>
                )}

                {onDuplicateTrade && !(selectedCalendarTrade as any).isInvestment && (
                  <button
                    onClick={() => onDuplicateTrade(selectedCalendarTrade.id)}
                    className="btn btn-secondary btn-accent-gold"
                    style={{ height: '30px', padding: '0 12px', fontSize: '0.75rem', gap: '5px' }}
                    title="Clone setup for quick re-entry with today's date & time"
                  >
                    <Copy size={13} />
                    <span>Duplicate / Re-Entry</span>
                  </button>
                )}

                <button
                  onClick={() => setSelectedRowId(null)}
                  className="btn btn-secondary"
                  style={{ height: '30px', padding: '0 10px', fontSize: '0.75rem' }}
                >
                  Deselect
                </button>
              </div>
            </div>
          )}

          {dayTrades.length > 0 ? (
            <div className="table-container" style={{ maxHeight: 'min(580px, 68vh)', overflowY: 'auto' }}>
              <table className="custom-table calendar-logs-table" style={{ fontSize: '0.80rem', width: '100%' }}>
                <thead>
                  <tr>
                    <th style={{ width: '115px', whiteSpace: 'nowrap' }}>Entry/Exit</th>
                    <th style={{ whiteSpace: 'nowrap' }}>Symbol</th>
                    <th style={{ width: '70px', textAlign: 'center' }}>Broker</th>
                    <th style={{ width: '55px', textAlign: 'center' }}>Action</th>
                    <th style={{ textAlign: 'right', width: '55px' }}>Qty</th>
                    <th style={{ textAlign: 'right', width: '65px' }}>Entry</th>
                    <th style={{ textAlign: 'right', width: '65px' }}>Exit</th>
                    <th style={{ textAlign: 'right', width: '80px' }}>Gross P&L</th>
                    <th style={{ textAlign: 'right', width: '65px' }}>Brokerage</th>
                    <th style={{ textAlign: 'right', width: '65px' }}>Charges</th>
                    <th style={{ textAlign: 'right', width: '85px' }}>Net P&L</th>
                    <th style={{ minWidth: '125px', width: '13%' }}>Setup/Mistake</th>
                    <th style={{ minWidth: '240px', width: '30%' }}>Notes / Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {dayTrades.map((t) => (
                    <tr 
                      key={t.id}
                      className={selectedRowId === t.id ? 'selected-row' : ''}
                      onClick={() => setSelectedRowId(selectedRowId === t.id ? null : t.id)}
                      onDoubleClick={() => onEditTrade && onEditTrade(t.id)}
                      style={{ cursor: 'pointer' }}
                      title="Click to select & use common action bar. Double-click to edit immediately."
                    >
                      <td style={{ fontWeight: 550, fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
                        <div>{formatTimeToAMPM(t.entryTime)} - {formatTimeToAMPM(t.exitTime)}</div>
                        {t.exitDate && t.exitDate !== t.date && (
                          <div style={{ fontSize: '0.62rem', color: 'var(--accent-light)', fontWeight: 600 }}>Entry: {t.date}</div>
                        )}
                      </td>
                      <td style={{ fontWeight: 650, whiteSpace: 'nowrap' }}>
                        <span>{t.symbol}</span>
                        {t.symbol.includes(' CE') && (
                          <span className="badge" style={{ marginLeft: '5px', fontSize: '0.58rem', padding: '1px 5px', fontWeight: 700, background: 'rgba(10, 132, 255, 0.16)', color: 'var(--accent-light)', border: '1px solid rgba(10, 132, 255, 0.38)', boxShadow: '0 0 6px rgba(10, 132, 255, 0.22)' }}>
                            CE
                          </span>
                        )}
                        {t.symbol.includes(' PE') && (
                          <span className="badge" style={{ marginLeft: '5px', fontSize: '0.58rem', padding: '1px 5px', fontWeight: 700, background: 'rgba(191, 90, 242, 0.16)', color: 'var(--violet)', border: '1px solid rgba(191, 90, 242, 0.38)', boxShadow: '0 0 6px rgba(191, 90, 242, 0.22)' }}>
                            PE
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <BrokerBadge broker={t.broker} />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span 
                          className="badge" 
                          style={{ 
                            padding: '1px 6px', 
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            backgroundColor: t.action === 'BUY' ? 'rgba(48, 209, 88, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                            color: t.action === 'BUY' ? '#34d399' : '#fbbf24',
                            border: `1px solid ${t.action === 'BUY' ? 'rgba(48, 209, 88, 0.38)' : 'rgba(245, 158, 11, 0.38)'}`,
                            boxShadow: `0 0 6px ${t.action === 'BUY' ? 'rgba(48, 209, 88, 0.2)' : 'rgba(245, 158, 11, 0.2)'}`
                          }}
                        >
                          {t.action}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{t.qty}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>₹{t.entryPrice}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>₹{t.exitPrice}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: t.grossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                        {t.grossPnL >= 0 ? '+' : ''}{formatCurrency(t.grossPnL)}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        ₹{Math.round(t.brokerage || 0)}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                        ₹{Math.round(t.taxes || 0)}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: t.netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                        {t.netPnL >= 0 ? '+' : ''}{formatCurrency(t.netPnL)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                          {t.strategy && t.strategy !== 'None' && (
                            <span 
                              className="badge" 
                              style={{ 
                                padding: '1px 6px', 
                                fontSize: '0.62rem',
                                fontWeight: 750,
                                background: 'rgba(56, 189, 248, 0.12)',
                                color: 'var(--accent-light)',
                                border: '1px solid rgba(56, 189, 248, 0.3)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                                whiteSpace: 'nowrap',
                                maxWidth: '160px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                              title={`Strategy / Setup: ${t.strategy}`}
                            >
                              <span>🎯</span>
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.strategy}</span>
                            </span>
                          )}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', alignItems: 'center' }}>
                            {t.setupType && t.setupType !== 'None' && (
                              <span 
                                className="badge badge-neutral" 
                                style={{ 
                                  fontSize: '0.58rem', 
                                  padding: '0 4px', 
                                  background: 'rgba(255,255,255,0.05)', 
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-muted)'
                                }}
                              >
                                {t.setupType}
                              </span>
                            )}
                            {t.emotion && t.emotion !== 'None' && (
                              <span 
                                className="badge badge-neutral" 
                                style={{ 
                                  padding: '1px 5px', 
                                  fontSize: '0.60rem',
                                  fontWeight: 650,
                                  background: t.emotion === 'Calm' ? 'var(--profit-bg)' : (t.emotion === 'Fearful' ? 'var(--loss-bg)' : 'var(--surface-subtle)'),
                                  color: t.emotion === 'Calm' ? '#34d399' : (t.emotion === 'Fearful' ? '#f87171' : 'var(--text-main)'),
                                  border: `1px solid ${t.emotion === 'Calm' ? 'rgba(48, 209, 88, 0.3)' : (t.emotion === 'Fearful' ? 'rgba(255, 69, 58, 0.3)' : 'var(--border-color)')}`
                                }}
                              >
                                {t.emotion === 'Calm' ? 'Calm' : (t.emotion === 'Fearful' ? 'Fear' : t.emotion)}
                              </span>
                            )}
                            {getTradeMistakes(t as any).length > 0 && (
                              <span className="badge badge-loss" style={{ padding: '1px 5px', fontSize: '0.58rem' }}>{formatTradeMistakes(t as any)}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ 
                        fontSize: '0.78rem', 
                        color: 'var(--text-main)', 
                        minWidth: '240px', 
                        wordBreak: 'break-word', 
                        lineHeight: 1.4,
                        verticalAlign: 'top' 
                      }} title={t.notes}>
                        <div style={{ lineHeight: 1.45 }}>
                          {t.strategy && t.strategy !== 'None' && (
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
                                verticalAlign: 'baseline',
                                whiteSpace: 'nowrap'
                              }}
                              title={`Strategy: ${t.strategy}`}
                            >
                              <span>🎯</span>
                              <span>{t.strategy}</span>
                            </span>
                          )}
                          {t.setupType && t.setupType !== 'None' && (
                            <span 
                              style={{ 
                                display: 'inline-flex', 
                                fontSize: '0.60rem', 
                                fontWeight: 600, 
                                color: 'var(--text-muted)', 
                                background: 'var(--surface-hover)', 
                                border: '1px solid var(--border-color)', 
                                padding: '0 4px', 
                                borderRadius: '4px', 
                                marginRight: '6px',
                                verticalAlign: 'baseline',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {t.setupType}
                            </span>
                          )}
                          {t.notes ? (
                            <span style={{ color: 'var(--text-main)', whiteSpace: 'pre-wrap' }}>{t.notes}</span>
                          ) : (
                            <span style={{ color: 'var(--text-dim)', fontStyle: 'italic', fontSize: '0.72rem' }}>-</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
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
                backgroundColor: 'rgba(120, 120, 120, 0.02)'
              }}
            >
              {activePnlTab === 'monthly' && "No trades logged on this date. Click on days highlighted with Green/Red background to view trade details."}
              {activePnlTab === 'weekly' && "No trades logged in this week. Click on weeks highlighted with Green/Red background to view trade details."}
              {activePnlTab === 'yearly' && "No trades logged in this month. Click on months highlighted with Green/Red background to view trade details."}
            </div>
          )}

          {selectedDate && activePnlTab === 'monthly' && (
            <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-start' }}>
              <button
                onClick={() => toggleNoTradeDay(selectedDate)}
                className="btn btn-secondary"
                style={{
                  padding: '6px 16px',
                  fontSize: '0.78rem',
                  borderRadius: '9999px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: noTradeDays.includes(selectedDate) ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
                  borderColor: noTradeDays.includes(selectedDate) ? '#60a5fa' : 'var(--border-color)',
                  color: noTradeDays.includes(selectedDate) ? '#60a5fa' : 'var(--text-muted)',
                  cursor: 'pointer'
                }}
              >
                <span>🛡️</span>
                <span>{noTradeDays.includes(selectedDate) ? 'Marked as Disciplined No-Trade Day (Click to unmark)' : 'Mark Date as No-Trade Day'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <style>{`
        .calendar-weekdays {
          display: grid;
          grid-template-columns: 1.3fr 1.3fr 1.3fr 1.3fr 1.3fr 0.55fr 0.55fr;
          text-align: center;
          margin-bottom: 8px;
        }
        .weekday-header {
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 6px;
        }
        .calendar-grid {
          display: grid;
          grid-template-columns: 1.3fr 1.3fr 1.3fr 1.3fr 1.3fr 0.55fr 0.55fr;
          gap: 8px;
        }
        .weekly-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          grid-auto-rows: 88px;
          gap: 8px;
        }
        @media (max-width: 900px) {
          .weekly-grid {
            grid-template-columns: repeat(4, 1fr);
            grid-auto-rows: 88px;
          }
        }
        @media (max-width: 600px) {
          .weekly-grid {
            grid-template-columns: repeat(3, 1fr);
            grid-auto-rows: 80px;
          }
        }
        .yearly-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          grid-auto-rows: 108px;
          gap: 12px;
        }
        @media (max-width: 768px) {
          .yearly-grid {
            grid-template-columns: repeat(3, 1fr);
            grid-auto-rows: 108px;
          }
        }
        @media (max-width: 480px) {
          .yearly-grid {
            grid-template-columns: repeat(2, 1fr);
            grid-auto-rows: 100px;
          }
        }
        .calendar-day {
          min-height: 38px;
          border-radius: 10px;
          border: 1px solid var(--border-color);
          background: var(--bg-card);
          padding: 5px 7px;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          align-items: flex-end;
          position: relative;
          box-sizing: border-box;
          transition: transform 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
          cursor: pointer;
          user-select: none;
        }
        .calendar-day.has-trades {
          min-height: 60px;
        }
        @media (max-width: 639px) {
          .calendar-grid {
            gap: 4px;
          }
          .calendar-day {
            min-height: 34px;
            padding: 3px 4px;
          }
          .calendar-day.has-trades {
            min-height: 48px;
          }
        }
        .calendar-day.weekly-day {
          height: 88px !important;
          min-height: 88px !important;
          max-height: 88px !important;
          padding: 7px 10px !important;
          justify-content: space-between !important;
          box-sizing: border-box !important;
        }
        .calendar-day.weekly-day .day-pnl {
          font-size: 1.10rem;
          padding-bottom: 0px;
        }
        @media (max-width: 600px) {
          .calendar-day.weekly-day {
            height: 80px !important;
            min-height: 80px !important;
            max-height: 80px !important;
            padding: 5px 6px !important;
            justify-content: space-between !important;
          }
          .calendar-day.weekly-day .day-pnl {
            font-size: 0.92rem;
          }
        }
        .calendar-day.yearly-day {
          height: 108px !important;
          min-height: 108px !important;
          max-height: 108px !important;
          padding: 8px 12px !important;
          justify-content: space-between !important;
          box-sizing: border-box !important;
        }
        .calendar-day.yearly-day .day-pnl {
          font-size: 1.10rem;
          padding-bottom: 0px;
        }
        @media (max-width: 600px) {
          .calendar-day.yearly-day .day-pnl {
            font-size: 0.92rem;
          }
        }
        .calendar-day.empty {
          border-color: transparent;
          background: transparent;
          pointer-events: none;
        }
        .calendar-day.day-weekend {
          opacity: 0.52;
          background: rgba(120, 120, 120, 0.015);
          border-style: dashed;
        }
        .calendar-day.day-weekend.has-trades {
          opacity: 1;
        }
        .calendar-day.day-weekend:hover {
          opacity: 0.95;
          background: var(--bg-card-hover);
        }
        .calendar-day.day-holiday {
          background-color: var(--color-neutral-bg);
          border-color: rgba(191, 90, 242, 0.18);
          border-style: solid;
        }
        .calendar-day.day-holiday .day-number {
          color: var(--color-loss) !important;
          font-weight: 800;
        }
        .day-holiday-label {
          font-size: 0.64rem;
          color: var(--color-neutral);
          font-weight: 700;
          max-width: 90%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          text-align: left;
          margin-top: 10px;
          align-self: flex-start;
        }
        .calendar-day:hover {
          background: var(--bg-card-hover);
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
          border-color: var(--border-color-active) !important;
          z-index: 5;
        }
        .calendar-day:active {
          transform: scale(0.97) translateY(0);
          transition: transform 0.1s ease;
        }
        .calendar-day.day-win {
          background-color: var(--color-win-bg) !important;
          border-color: var(--color-win-border) !important;
          box-shadow: none !important;
        }
        .calendar-day.day-win:hover {
          background-color: rgba(48, 209, 88, 0.22) !important;
          border-color: rgba(48, 209, 88, 0.5) !important;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3) !important;
        }
        .calendar-day.day-loss {
          background-color: var(--color-loss-bg) !important;
          border-color: var(--color-loss-border) !important;
          box-shadow: none !important;
        }
        .calendar-day.day-loss:hover {
          background-color: rgba(255, 69, 58, 0.22) !important;
          border-color: rgba(255, 69, 58, 0.5) !important;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3) !important;
        }
        .calendar-day.day-breakeven {
          background-color: rgba(120, 120, 120, 0.04);
          border-color: var(--border-color);
        }
        .calendar-day.day-no-trade {
          background-color: rgba(59, 130, 246, 0.14) !important;
          border-color: rgba(59, 130, 246, 0.38) !important;
        }
        .calendar-day.day-no-trade:hover {
          background-color: rgba(59, 130, 246, 0.22) !important;
          border-color: #60a5fa !important;
        }
        .calendar-day.selected {
          border-color: var(--primary) !important;
          box-shadow: 0 0 0 2px var(--primary-glow) !important;
          transform: translateY(-2px);
          z-index: 6;
        }
        .day-number {
          position: absolute;
          top: 5px;
          left: 8px;
          font-size: 0.8rem;
          color: var(--text-muted);
          font-weight: 700;
        }
        .calendar-day.has-trades .day-number {
          color: var(--text-main);
          font-weight: 800;
        }
        .calendar-day.day-win .day-pnl {
          color: var(--color-win);
          text-shadow: none;
        }
        .calendar-day.day-loss .day-pnl {
          color: var(--color-loss);
          text-shadow: none;
        }
        .day-pnl {
          font-family: var(--font-mono);
          font-size: 1.04rem;
          font-weight: 850;
          letter-spacing: -0.015em;
          text-align: right;
          color: var(--text-muted);
          width: 100%;
          margin-top: auto;
          padding-bottom: 0px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        
        /* Calendar Tooltip Styles */
        .calendar-tooltip {
          opacity: 0;
          pointer-events: none;
          position: absolute;
          bottom: 112%;
          left: 50%;
          transform: translateX(-50%) translateY(12px) scale(0.85);
          width: 220px;
          z-index: 1000;
          background: var(--bg-tooltip-opaque);
          border: 1px solid var(--border-color);
          box-shadow: var(--shadow-glow);
          padding: 12px;
          border-radius: 12px;
          color: var(--text-main);
          backdrop-filter: blur(25px) saturate(180%);
          -webkit-backdrop-filter: blur(25px) saturate(180%);
          transition: 
            opacity var(--transition-ios-spring), 
            transform var(--transition-ios-spring), 
            filter var(--transition-ios-spring);
          filter: blur(4px);
        }
        
        .calendar-day:hover .calendar-tooltip {
          opacity: 1;
          transform: translateX(-50%) translateY(0) scale(1);
          filter: blur(0px);
        }

        /* Desktop vs Mobile P&L tags */
        .pnl-desktop {
          display: inline;
        }
        .pnl-mobile {
          display: none;
        }

        @media (max-width: 768px) {
          .calendar-weekdays {
            grid-template-columns: repeat(7, 1fr) !important;
            gap: 4px !important;
          }
          .calendar-grid {
            grid-template-columns: repeat(7, 1fr) !important;
            gap: 4px !important;
          }
          .calendar-day {
            min-height: 55px !important;
            padding: 4px !important;
            border-radius: 8px !important;
          }
          .day-number {
            top: 4px !important;
            left: 6px !important;
            font-size: 0.68rem !important;
          }
          .day-pnl {
            font-size: 0.65rem !important;
            font-weight: 700 !important;
            padding-bottom: 0px !important;
          }
          .weekday-header {
            font-size: 0.6rem !important;
            padding: 2px !important;
          }
          .pnl-desktop {
            display: none !important;
          }
          .pnl-mobile {
            display: inline !important;
          }
          .day-holiday-label {
            font-size: 0.5rem !important;
            margin-top: 14px !important;
          }
        }

        .calendar-logs-table th {
          padding: 8px 10px !important;
          font-size: 0.70rem !important;
          white-space: nowrap !important;
          background: rgba(120, 120, 120, 0.08) !important;
        }
        .calendar-logs-table td {
          padding: 6px 10px !important;
          vertical-align: middle !important;
        }
        .calendar-logs-table td:last-child {
          vertical-align: top !important;
          padding-top: 7px !important;
        }
      `}</style>

      <WeeklyJournalModal 
        isOpen={isJournalOpen} 
        onClose={() => setIsJournalOpen(false)} 
        onEditTrade={onEditTrade}
      />

      {/* Direct Reconcile / Contract Note Modal */}
      {reconcileDate && (
        <div 
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '16px'
          }}
          onClick={() => setReconcileDate(null)}
        >
          <div 
            className="glass-card"
            style={{
              width: '100%',
              maxWidth: '480px',
              padding: '24px',
              borderRadius: '16px',
              boxShadow: 'var(--shadow-lg)',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-card)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ padding: '8px', borderRadius: '8px', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: 'var(--primary)' }}>
                  <Receipt size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>Reconcile Brokerage & Charges</h3>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Date: <strong>{reconcileDate}</strong> {reconcileAccId && (
                      <span> • Account: <strong style={{ color: 'var(--primary)' }}>
                        {brokerAccounts.find(a => a.id === reconcileAccId)?.accountName} ({brokerAccounts.find(a => a.id === reconcileAccId)?.broker})
                      </strong></span>
                    )}
                  </p>
                </div>
              </div>
              <button 
                className="btn btn-secondary" 
                style={{ padding: '4px', borderRadius: '8px' }}
                onClick={() => setReconcileDate(null)}
              >
                <X size={18} />
              </button>
            </div>

            {reconcileSuccessMsg && (
              <div style={{ 
                padding: '10px 14px', 
                borderRadius: '8px', 
                backgroundColor: 'rgba(48, 209, 88, 0.15)', 
                border: '1px solid rgba(48, 209, 88, 0.3)', 
                color: 'var(--color-win)', 
                fontSize: '0.82rem', 
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <Check size={16} />
                <span>{reconcileSuccessMsg}</span>
              </div>
            )}

            {/* Account Selector Pill Tabs */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 650, color: 'var(--text-dim)', marginBottom: '8px' }}>
                Select Broker Account to Reconcile:
              </label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {reconcileAccounts.map(acc => {
                  const isSelected = acc.id === reconcileAccId;
                  const accTrades = allTrades.filter(t => {
                    const tDate = t.exitDate || t.date;
                    if (tDate !== reconcileDate) return false;
                    if (t.brokerAccountId) return t.brokerAccountId === acc.id;
                    if (t.broker) return t.broker.toLowerCase() === acc.broker.toLowerCase();
                    return false;
                  });
                  const hasNote = (contractNotes || []).some(cn => cn.date === reconcileDate && cn.brokerAccountId === acc.id);
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => handleSelectReconcileAccount(acc.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '0.78rem',
                        fontWeight: 650,
                        cursor: 'pointer',
                        border: isSelected ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                        background: isSelected ? 'var(--accent-subtle)' : 'var(--surface-subtle)',
                        color: isSelected ? 'var(--primary)' : 'var(--text-main)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>{acc.accountName} ({acc.broker})</span>
                      <span style={{ 
                        fontSize: '0.68rem', 
                        background: isSelected ? 'var(--primary)' : 'rgba(255, 255, 255, 0.1)', 
                        color: '#fff', 
                        padding: '1px 5px', 
                        borderRadius: '4px' 
                      }}>
                        {accTrades.length} trade{accTrades.length !== 1 ? 's' : ''}
                      </span>
                      {hasNote && (
                        <span style={{ fontSize: '0.68rem', color: 'var(--color-win)', fontWeight: 700 }}>
                          ✓ Saved
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Day Summary Box */}
            <div style={{ 
              backgroundColor: 'var(--surface-subtle)', 
              border: '1px solid var(--border-color)', 
              borderRadius: '10px', 
              padding: '12px 16px', 
              marginBottom: '18px',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: '8px',
              textAlign: 'center'
            }}>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Day Gross P&L</span>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: reconcileDayGrossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)', marginTop: '2px' }}>
                  {isPnlVisible ? `${reconcileDayGrossPnL >= 0 ? '+' : ''}₹${reconcileDayGrossPnL.toLocaleString('en-IN')}` : '••••'}
                </div>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Total Charges</span>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--loss)', marginTop: '2px' }}>
                  {isPnlVisible ? `-₹${((parseFloat(reconcileBrokerage) || 0) + (parseFloat(reconcileTaxes) || 0)).toLocaleString('en-IN')}` : '••••'}
                </div>
              </div>
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Net Day P&L</span>
                <div style={{ fontSize: '0.9rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: (reconcileDayGrossPnL - ((parseFloat(reconcileBrokerage) || 0) + (parseFloat(reconcileTaxes) || 0))) >= 0 ? 'var(--color-win)' : 'var(--color-loss)', marginTop: '2px' }}>
                  {isPnlVisible ? `${(reconcileDayGrossPnL - ((parseFloat(reconcileBrokerage) || 0) + (parseFloat(reconcileTaxes) || 0))) >= 0 ? '+' : ''}₹${Math.round(reconcileDayGrossPnL - ((parseFloat(reconcileBrokerage) || 0) + (parseFloat(reconcileTaxes) || 0))).toLocaleString('en-IN')}` : '••••'}
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveReconcile}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-main)' }}>
                  Brokerage (₹)
                </label>
                <input 
                  type="number"
                  step="any"
                  min="0"
                  className="form-control"
                  placeholder="e.g. 40.00"
                  value={reconcileBrokerage}
                  onChange={(e) => setReconcileBrokerage(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', fontSize: '0.88rem', fontFamily: 'var(--font-mono)' }}
                  autoFocus
                />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)', marginTop: '3px', display: 'block' }}>
                  Broker's order execution fees from contract note
                </span>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-main)' }}>
                  Govt Taxes & Other Fees (₹)
                </label>
                <input 
                  type="number"
                  step="any"
                  min="0"
                  className="form-control"
                  placeholder="e.g. 25.50"
                  value={reconcileTaxes}
                  onChange={(e) => setReconcileTaxes(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', fontSize: '0.88rem', fontFamily: 'var(--font-mono)' }}
                />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)', marginTop: '3px', display: 'block' }}>
                  Sum of STT, Exchange Turnover, GST, SEBI & Stamp duty
                </span>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-main)' }}>
                  Notes / Contract Note Ref (Optional)
                </label>
                <input 
                  type="text"
                  className="form-control"
                  placeholder="e.g. CN-20260904-01"
                  value={reconcileNotes}
                  onChange={(e) => setReconcileNotes(e.target.value)}
                  style={{ width: '100%', padding: '8px 12px', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  onClick={() => setReconcileDate(null)}
                  style={{ padding: '7px 16px', fontSize: '0.82rem' }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  style={{ padding: '7px 18px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Check size={16} />
                  <span>Save & Apply for {brokerAccounts.find(a => a.id === reconcileAccId)?.accountName || 'Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
    </>
  );
}
