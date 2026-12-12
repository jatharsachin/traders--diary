import { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTradeStore } from '../store/useTradeStore';
import { useShallow } from 'zustand/react/shallow';
import { 
  Receipt, Plus, Trash2, X, Save, CreditCard, Layers, Edit2, Download, ArrowUpDown, ArrowLeftRight,
  Coins, TrendingUp, Wallet, Scale
} from 'lucide-react';
import { filterTradesByFY, formatTimeToAMPM, formatLocalYYYYMMDD } from '../utils/fyHelper';
import { getBankLogoSvg } from '../utils/brandLogos';
import type { BankTransaction } from '../types';
import { toast } from '../utils/toast';
import { isMatchAccount as isMatchAccountUtil } from '../utils/accountScope';

interface LedgerProps {
  activeAccountId?: string;
}

export function Ledger({ activeAccountId = 'Combined' }: LedgerProps) {
  const { 
    trades: allTrades, 
    capitalAdjustments: allCapitalAdjustments, 
    addCapitalAdjustment, 
    deleteCapitalAdjustment, 
    isPnlVisible,
    selectedFY,
    activeBrokers,
    brokerAccounts,
    bankAccounts,
    subscriptionExpenses,
    bankTransactions,
    addSubscriptionExpense,
    editSubscriptionExpense,
    deleteSubscriptionExpense,
    addDirectBankTransaction,
    deleteDirectBankTransaction,
    editDirectBankTransaction,
    transferBankFunds,
    investments
  } = useTradeStore(
    useShallow((s) => ({
      trades: s.trades,
      capitalAdjustments: s.capitalAdjustments,
      addCapitalAdjustment: s.addCapitalAdjustment,
      deleteCapitalAdjustment: s.deleteCapitalAdjustment,
      isPnlVisible: s.isPnlVisible,
      selectedFY: s.selectedFY,
      activeBrokers: s.activeBrokers,
      brokerAccounts: s.brokerAccounts,
      bankAccounts: s.bankAccounts,
      subscriptionExpenses: s.subscriptionExpenses,
      bankTransactions: s.bankTransactions,
      addSubscriptionExpense: s.addSubscriptionExpense,
      editSubscriptionExpense: s.editSubscriptionExpense,
      deleteSubscriptionExpense: s.deleteSubscriptionExpense,
      addDirectBankTransaction: s.addDirectBankTransaction,
      deleteDirectBankTransaction: s.deleteDirectBankTransaction,
      editDirectBankTransaction: s.editDirectBankTransaction,
      transferBankFunds: s.transferBankFunds,
      investments: s.investments,
    }))
  );

  const [activeLedgerTab, setActiveLedgerTab] = useState<'broker' | 'bank' | 'subscriptions'>('broker');
  const [selectedBrokerFilter, setSelectedBrokerFilter] = useState<string>('All');
  const [viewType, setViewType] = useState<'daily' | 'detailed'>('daily');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);

  // Modals visibility
  const [isAdjOpen, setIsAdjOpen] = useState(false);
  const [isBankTxOpen, setIsBankTxOpen] = useState(false);
  const [isSubOpen, setIsSubOpen] = useState(false);
  const [editSubId, setEditSubId] = useState<string | null>(null);

  // --- BROKER LEDGER FORM STATES ---
  const [adjType, setAdjType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [adjAmount, setAdjAmount] = useState<number>(0);
  const [adjNotes, setAdjNotes] = useState<string>('');
  const [adjBrokerAccId, setAdjBrokerAccId] = useState<string>('');
  const [adjBankAccId, setAdjBankAccId] = useState<string>('');
  const [adjDate, setAdjDate] = useState<string>(formatLocalYYYYMMDD());
  const [adjTime, setAdjTime] = useState<string>(new Date().toTimeString().slice(0, 5));
  const [brokerError, setBrokerError] = useState<string>('');

  // --- BANK TRANSACTION FORM STATES ---
  const [bankTxType, setBankTxType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [bankTxAmount, setBankTxAmount] = useState<number>(0);
  const [bankTxNotes, setBankTxNotes] = useState<string>('');
  const [bankTxAccId, setBankTxAccId] = useState<string>('');
  const [bankTxCategory, setBankTxCategory] = useState<string>('Direct Deposit');
  const [bankTxDate, setBankTxDate] = useState<string>(formatLocalYYYYMMDD());
  const [bankTxTime, setBankTxTime] = useState<string>(new Date().toTimeString().slice(0, 5));
  const [bankTxBrokerAccId, setBankTxBrokerAccId] = useState<string>('');

  // --- BANK TRANSACTION EDIT STATES ---
  const [isEditBankTxOpen, setIsEditBankTxOpen] = useState(false);
  const [editBankTxId, setEditBankTxId] = useState<string | null>(null);
  const [editBankTxType, setEditBankTxType] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [editBankTxAmount, setEditBankTxAmount] = useState<number>(0);
  const [editBankTxNotes, setEditBankTxNotes] = useState<string>('');
  const [editBankTxAccId, setEditBankTxAccId] = useState<string>('');
  const [editBankTxCategory, setEditBankTxCategory] = useState<string>('Direct Deposit');
  const [editBankTxDate, setEditBankTxDate] = useState<string>('');
  const [editBankTxTime, setEditBankTxTime] = useState<string>('');
  const [editBankTxBrokerAccId, setEditBankTxBrokerAccId] = useState<string>('');

  // --- BANK TO BANK TRANSFER FORM STATES ---
  const [isBankTransferOpen, setIsBankTransferOpen] = useState(false);
  const [trFromBankId, setTrFromBankId] = useState('');
  const [trToBankId, setTrToBankId] = useState('');
  const [trAmount, setTrAmount] = useState<number | ''>('');
  const [trDate, setTrDate] = useState<string>(formatLocalYYYYMMDD());
  const [trTime, setTrTime] = useState<string>(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
  const [trNotes, setTrNotes] = useState('');
  const [trError, setTrError] = useState('');

  // --- SUBSCRIPTION FORM STATES ---
  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState<number>(0);
  const [subDate, setSubDate] = useState<string>(formatLocalYYYYMMDD());
  const [subFreq, setSubFreq] = useState<'One-Time' | 'Monthly' | 'Yearly'>('Monthly');
  const [subSource, setSubSource] = useState<'Broker' | 'Bank'>('Bank');
  const [subBrokerAccId, setSubBrokerAccId] = useState('');
  const [subBankAccId, setSubBankAccId] = useState('');
  const [subNotes, setSubNotes] = useState('');
  const [selectedBankTxId, setSelectedBankTxId] = useState<string | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);

  type SubSortField = 'date' | 'name' | 'frequency' | 'paidSource' | 'amount' | 'notes';
  type SortDirection = 'asc' | 'desc';

  const [subSortField, setSubSortField] = useState<SubSortField>('date');
  const [subSortDirection, setSubSortDirection] = useState<SortDirection>('desc');

  const handleSubSort = (field: SubSortField) => {
    if (subSortField === field) {
      setSubSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSubSortField(field);
      setSubSortDirection(field === 'date' || field === 'amount' ? 'desc' : 'asc');
    }
  };

  const downloadCSV = (filename: string, headers: string[], rows: string[][]) => {
    const sanitizeCsvCell = (val: string) => {
      let clean = (val || '').replace(/"/g, '""');
      // Prevent CSV formula injection in spreadsheet applications
      if (/^[=+\-@\t\r]/.test(clean)) {
        clean = `'${clean}`;
      }
      return clean.includes(',') || clean.includes('\n') || clean.includes('"') ? `"${clean}"` : clean;
    };

    const content = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map(r => r.map(sanitizeCsvCell).join(','))
    ].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.click();
  };

  const exportBrokerLedgerCSV = () => {
    const headers = ['Date', 'Particulars', 'Debit/Charges', 'Credit/Inflow', 'Running Balance'];
    let runningBal = startingBalanceOfMonth;
    const rows = filteredLedgerItems.map(item => {
      runningBal += item.netPnL;
      return [
        item.date + ' ' + item.time,
        item.particulars,
        item.netPnL < 0 ? Math.abs(item.netPnL).toString() : '-',
        item.netPnL >= 0 ? item.netPnL.toString() : '-',
        runningBal.toString()
      ];
    });
    rows.unshift(['-', 'Opening Balance Carry Forward', '-', '-', startingBalanceOfMonth.toString()]);
    downloadCSV(`Broker_Ledger_${selectedMonthStr}.csv`, headers, rows);
  };

  const exportBankLedgerCSV = () => {
    const headers = ['Date', 'Bank Account', 'Transaction Details', 'Type', 'Amount', 'Category', 'Notes'];
    const rows = activeFYBankTransactions
      .filter(tx => selectedBankFilter === 'All' ? true : tx.bankAccountId === selectedBankFilter)
      .map(tx => {
        const bank = bankAccounts.find(b => b.id === tx.bankAccountId);
        return [
          tx.date + ' ' + tx.time,
          bank ? `${bank.bankName} (${bank.accountHolderName})` : 'Unknown',
          tx.notes || tx.category,
          tx.type,
          tx.amount.toString(),
          tx.category,
          tx.notes || ''
        ];
      });
    downloadCSV(`Bank_Statement_${selectedFY.replace(/\s+/g, '_')}.csv`, headers, rows);
  };

  const exportSubscriptionsCSV = () => {
    const headers = ['Expense Name', 'Amount', 'Date', 'Billing Cycle', 'Deducted From', 'Account details', 'Notes'];
    const rows = activeSubscriptionExpenses.map(sub => {
      const sourceDetails = sub.paymentSource === 'Bank'
        ? bankAccounts.find(b => b.id === sub.bankAccountId)?.bankName || 'Bank'
        : brokerAccounts.find(a => a.id === sub.brokerAccountId)?.accountName || 'Broker';
      return [
        sub.name,
        sub.amount.toString(),
        sub.date,
        sub.frequency,
        sub.paymentSource,
        sourceDetails,
        sub.notes || ''
      ];
    });
    downloadCSV(`Subscriptions_Log_${selectedFY.replace(/\s+/g, '_')}.csv`, headers, rows);
  };

  // Date limits for current selected Financial Year
  const getFYDateLimits = () => {
    if (!selectedFY || selectedFY === 'All') return { startLimit: null, endLimit: null };
    const match = selectedFY.match(/FY (\d{4})/);
    if (!match) return { startLimit: null, endLimit: null };
    const startYear = parseInt(match[1], 10);
    const startLimit = `${startYear}-04-01`;
    const endLimit = `${startYear + 1}-03-31`;
    return { startLimit, endLimit };
  };
  const { startLimit, endLimit } = getFYDateLimits();

  const isMatchAccount = useCallback((accId?: string, brokerName?: string) => {
    return isMatchAccountUtil(activeAccountId, brokerAccounts, accId, brokerName);
  }, [activeAccountId, brokerAccounts]);

  // Filter Broker Ledger Trades & Adjustments (Memoized)
  const trades = useMemo(() => {
    const fyFiltered = filterTradesByFY(allTrades, selectedFY);
    if (activeAccountId !== 'Combined') {
      return fyFiltered.filter((t) => isMatchAccount(t.brokerAccountId, t.broker));
    }
    if (selectedBrokerFilter !== 'All') {
      return fyFiltered.filter((t) => t.broker === selectedBrokerFilter);
    }
    return fyFiltered;
  }, [allTrades, selectedFY, activeAccountId, selectedBrokerFilter, isMatchAccount]);

  const capitalAdjustments = useMemo(() => {
    const fyFiltered = filterTradesByFY(allCapitalAdjustments, selectedFY);
    if (activeAccountId !== 'Combined') {
      return fyFiltered.filter((a) => isMatchAccount(a.brokerAccountId));
    }
    if (selectedBrokerFilter !== 'All') {
      return fyFiltered.filter((a) => a.broker === selectedBrokerFilter);
    }
    return fyFiltered;
  }, [allCapitalAdjustments, selectedFY, activeAccountId, selectedBrokerFilter, isMatchAccount]);

  // Group detailed ledger month-by-month pagination
  const sortedTrades = [...trades].sort((a, b) => {
    const dateA = new Date(`${a.date}T${a.entryTime}`);
    const dateB = new Date(`${b.date}T${b.entryTime}`);
    return dateA.getTime() - dateB.getTime();
  });

  const getDetailedLedger = () => {
    const invPurchases = investments
      .filter((i) => {
        const matchesAccount = activeAccountId !== 'Combined' 
          ? (isMatchAccount(i.brokerAccountId) || (() => {
              const matchedAccs = brokerAccounts.filter(a => isMatchAccount(a.id));
              return matchedAccs.some(a => i.broker === a.broker);
            })())
          : (selectedBrokerFilter === 'All' ? true : i.broker === selectedBrokerFilter);
        const matchesFY = (!startLimit || i.date >= startLimit) && (!endLimit || i.date <= endLimit);
        return matchesAccount && matchesFY;
      })
      .map((i) => ({
        id: `${i.id}-buy`,
        date: i.date,
        time: '09:15',
        particulars: `Purchase Investment: Buy ${i.qty} units of ${i.symbol} (${i.type})`,
        type: 'DEBIT' as const,
        grossPnL: -i.qty * i.buyPrice,
        brokerage: 0,
        taxes: 0,
        charges: 0,
        netPnL: -i.qty * i.buyPrice,
        isAdjustment: true,
        isInvestment: true,
        entryTime: undefined,
        exitTime: undefined,
      }));

    const invExits = investments
      .filter((i) => {
        if (i.status !== 'EXITED' || !i.exitDate || !i.exitPrice) return false;
        const matchesAccount = activeAccountId !== 'Combined' 
          ? (isMatchAccount(i.brokerAccountId) || (() => {
              const matchedAccs = brokerAccounts.filter(a => isMatchAccount(a.id));
              return matchedAccs.some(a => i.broker === a.broker);
            })())
          : (selectedBrokerFilter === 'All' ? true : i.broker === selectedBrokerFilter);
        const matchesFY = (!startLimit || i.exitDate >= startLimit) && (!endLimit || i.exitDate <= endLimit);
        return matchesAccount && matchesFY;
      })
      .map((i) => ({
        id: `${i.id}-sell`,
        date: i.exitDate!,
        time: '15:30',
        particulars: `Exit Investment: Sell ${i.qty} units of ${i.symbol} (${i.type})`,
        type: 'CREDIT' as const,
        grossPnL: i.qty * i.exitPrice!,
        brokerage: 0,
        taxes: 0,
        charges: 0,
        netPnL: i.qty * i.exitPrice!,
        isAdjustment: true,
        isInvestment: true,
        entryTime: undefined,
        exitTime: undefined,
      }));

    const combined = [
      ...sortedTrades.map((t) => ({
        id: t.id,
        date: t.date,
        time: t.entryTime,
        particulars: `${t.action} ${t.qty} qty of ${t.symbol} (${t.segment})`,
        type: t.netPnL >= 0 ? ('CREDIT' as const) : ('DEBIT' as const),
        grossPnL: t.grossPnL,
        brokerage: t.brokerage,
        taxes: t.taxes,
        charges: t.brokerage + t.taxes,
        netPnL: t.netPnL,
        isAdjustment: false,
        isInvestment: false,
        entryTime: t.entryTime,
        exitTime: t.exitTime,
      })),
      ...capitalAdjustments.map((a) => ({
        id: a.id,
        date: a.date,
        time: a.time,
        particulars: a.type === 'DEPOSIT' 
          ? `Capital Deposit (Pay-in) [${a.broker || 'Other'}]: ${a.notes || 'Bank Transfer'}`
          : `Capital Withdrawal (Pay-out) [${a.broker || 'Other'}]: ${a.notes || 'Bank Transfer'}`,
        type: a.type === 'DEPOSIT' ? ('CREDIT' as const) : ('DEBIT' as const),
        grossPnL: a.type === 'DEPOSIT' ? a.amount : -a.amount,
        brokerage: 0,
        taxes: 0,
        charges: 0,
        netPnL: a.type === 'DEPOSIT' ? a.amount : -a.amount,
        isAdjustment: true,
        isInvestment: false,
        entryTime: undefined,
        exitTime: undefined,
      })),
      ...invPurchases,
      ...invExits,
    ];

    return combined.sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.time}`);
      const dateB = new Date(`${b.date}T${b.time}`);
      return dateA.getTime() - dateB.getTime();
    });
  };

  const detailedLedger = getDetailedLedger();

  const getBankOpeningBalance = (bankId: string) => {
    const bank = bankAccounts.find(b => b.id === bankId);
    const baseStart = bank ? bank.startingBalance : bankAccounts.reduce((sum, b) => sum + b.startingBalance, 0);
    
    if (!startLimit) return baseStart;

    const priorTx = bankTransactions.filter(tx => {
      const matchesBank = bankId === 'All' ? true : tx.bankAccountId === bankId;
      return matchesBank && tx.date < startLimit;
    });

    const priorInflows = priorTx.filter(tx => tx.type === 'DEPOSIT').reduce((sum, tx) => sum + tx.amount, 0);
    const priorOutflows = priorTx.filter(tx => tx.type === 'WITHDRAWAL').reduce((sum, tx) => sum + tx.amount, 0);

    return baseStart + priorInflows - priorOutflows;
  };

  const activeFYBankTransactions = bankTransactions.filter(tx => {
    if (!startLimit || !endLimit) return true;
    return tx.date >= startLimit && tx.date <= endLimit;
  });

  const activeSubscriptionExpenses = subscriptionExpenses.filter(sub => {
    if (!startLimit || !endLimit) return true;
    return sub.date >= startLimit && sub.date <= endLimit;
  });

  const sortedSubscriptionExpenses = useMemo(() => {
    return [...activeSubscriptionExpenses].sort((a, b) => {
      let valA: any = '';
      let valB: any = '';

      if (subSortField === 'date') {
        valA = a.date || '';
        valB = b.date || '';
      } else if (subSortField === 'name') {
        valA = (a.name || '').toLowerCase();
        valB = (b.name || '').toLowerCase();
      } else if (subSortField === 'frequency') {
        valA = (a.frequency || '').toLowerCase();
        valB = (b.frequency || '').toLowerCase();
      } else if (subSortField === 'paidSource') {
        if (a.paymentSource === 'Bank') {
          const bank = bankAccounts.find((bk) => bk.id === a.bankAccountId);
          valA = `Bank: ${bank ? bank.bankName : ''}`.toLowerCase();
        } else {
          const acc = brokerAccounts.find((acc) => acc.id === a.brokerAccountId);
          valA = `Broker: ${acc ? `${acc.broker} (${acc.accountName})` : ''}`.toLowerCase();
        }
        if (b.paymentSource === 'Bank') {
          const bank = bankAccounts.find((bk) => bk.id === b.bankAccountId);
          valB = `Bank: ${bank ? bank.bankName : ''}`.toLowerCase();
        } else {
          const acc = brokerAccounts.find((acc) => acc.id === b.brokerAccountId);
          valB = `Broker: ${acc ? `${acc.broker} (${acc.accountName})` : ''}`.toLowerCase();
        }
      } else if (subSortField === 'amount') {
        valA = a.amount || 0;
        valB = b.amount || 0;
      } else if (subSortField === 'notes') {
        valA = (a.notes || '').toLowerCase();
        valB = (b.notes || '').toLowerCase();
      }

      if (valA < valB) return subSortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return subSortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [activeSubscriptionExpenses, subSortField, subSortDirection, bankAccounts, brokerAccounts]);

  const totalSubscriptionPaid = useMemo(() => {
    return activeSubscriptionExpenses.reduce((sum, s) => sum + (s.amount || 0), 0);
  }, [activeSubscriptionExpenses]);

  // Find unique months in records for pagination
  const monthsWithData = Array.from(new Set(detailedLedger.map(item => item.date.substring(0, 7)))).sort();
  const currentMonthStr = formatLocalYYYYMMDD().slice(0, 7);
  const activeMonthList = monthsWithData.length > 0 ? monthsWithData : [currentMonthStr];
  const [selectedMonthStr, setSelectedMonthStr] = useState<string>(currentMonthStr);

  // Sync selectedMonthStr when activeMonthList changes
  useEffect(() => {
    if (!activeMonthList.includes(selectedMonthStr)) {
      setSelectedMonthStr(activeMonthList[activeMonthList.length - 1] || currentMonthStr);
    }
  }, [activeMonthList, selectedMonthStr]);

  const filteredLedgerItems = detailedLedger.filter(item => item.date.substring(0, 7) === selectedMonthStr);

  // Calculate Starting balance carry forward for selected month
  const getFYOpeningBalance = () => {
    let startingCap = 0;
    if (activeAccountId !== 'Combined') {
      startingCap = brokerAccounts.filter(a => isMatchAccount(a.id, a.broker)).reduce((sum, a) => sum + (Number(a.startingCapital) || 0), 0);
    } else if (selectedBrokerFilter !== 'All') {
      startingCap = brokerAccounts.filter(a => a.broker === selectedBrokerFilter).reduce((sum, a) => sum + (Number(a.startingCapital) || 0), 0);
    } else {
      startingCap = brokerAccounts.reduce((sum, a) => sum + (Number(a.startingCapital) || 0), 0);
    }

    if (selectedFY === 'All') return startingCap;

    const match = selectedFY.match(/FY (\d{4})/);
    if (!match) return startingCap;
    const startYear = parseInt(match[1], 10);
    const startStr = `${startYear}-04-01`;

    const priorTrades = allTrades.filter(t => (t.exitDate || t.date) < startStr && (
      activeAccountId !== 'Combined' 
        ? isMatchAccount(t.brokerAccountId, t.broker) 
        : (selectedBrokerFilter !== 'All' ? t.broker === selectedBrokerFilter : true)
    ));
    const priorPnL = priorTrades.reduce((sum, t) => sum + t.netPnL, 0);

    const priorAdjs = allCapitalAdjustments.filter(a => a.date < startStr && (
      activeAccountId !== 'Combined' 
        ? isMatchAccount(a.brokerAccountId, a.broker) 
        : (selectedBrokerFilter !== 'All' ? a.broker === selectedBrokerFilter : true)
    ));
    const priorAdjSum = priorAdjs.reduce((sum, a) => a.type === 'DEPOSIT' ? sum + a.amount : sum - a.amount, 0);

    const priorInvOut = investments.filter(i => i.date < startStr && (
      activeAccountId !== 'Combined'
        ? isMatchAccount(i.brokerAccountId, i.broker)
        : (selectedBrokerFilter !== 'All' ? i.broker === selectedBrokerFilter : true)
    )).reduce((sum, i) => sum + (i.qty * i.buyPrice), 0);

    const priorInvIn = investments.filter(i => i.status === 'EXITED' && i.exitDate && i.exitDate < startStr && (
      activeAccountId !== 'Combined'
        ? isMatchAccount(i.brokerAccountId, i.broker)
        : (selectedBrokerFilter !== 'All' ? i.broker === selectedBrokerFilter : true)
    )).reduce((sum, i) => sum + (i.qty * (i.exitPrice || 0)), 0);

    return startingCap + priorPnL + priorAdjSum - priorInvOut + priorInvIn;
  };

  const getCarryForwardCapitalForMonth = () => {
    const fyOpeningBalance = getFYOpeningBalance();
    const priorRecords = detailedLedger.filter(item => item.date.substring(0, 7) < selectedMonthStr);
    const priorPnL = priorRecords.reduce((sum, item) => sum + item.netPnL, 0);
    return fyOpeningBalance + priorPnL;
  };

  const startingBalanceOfMonth = getCarryForwardCapitalForMonth();

  // Bank ledger selector & calculations
  const [selectedBankFilter, setSelectedBankFilter] = useState<string>('All');
  
  const getBankSummary = (bankId: string) => {
    const openingBal = getBankOpeningBalance(bankId);
    
    const txList = activeFYBankTransactions.filter(tx => bankId === 'All' ? true : tx.bankAccountId === bankId);
    const totalInflows = txList.filter(tx => tx.type === 'DEPOSIT').reduce((sum, tx) => sum + tx.amount, 0);
    const totalOutflows = txList.filter(tx => tx.type === 'WITHDRAWAL').reduce((sum, tx) => sum + tx.amount, 0);
    
    return {
      startingBalance: openingBal,
      totalInflows,
      totalOutflows,
      currentBalance: openingBal + totalInflows - totalOutflows
    };
  };

  const bankSummary = getBankSummary(selectedBankFilter);
  const activeBankTxList = activeFYBankTransactions
    .filter(tx => selectedBankFilter === 'All' ? true : tx.bankAccountId === selectedBankFilter)
    .sort((a, b) => new Date(`${b.date}T${b.time}`).getTime() - new Date(`${a.date}T${a.time}`).getTime());

  // Form submit handlers
  const handleAddAdjustmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBrokerError('');
    if (adjAmount <= 0) {
      setBrokerError('Please enter a valid amount.');
      return;
    }
    const accId = adjBrokerAccId || (brokerAccounts[0]?.id || '');
    const matchedAcc = brokerAccounts.find(a => a.id === accId);
    if (!matchedAcc) {
      setBrokerError('Please select a valid broker account.');
      return;
    }

    addCapitalAdjustment({
      date: adjDate,
      time: adjTime,
      type: adjType,
      amount: adjAmount,
      notes: adjNotes.trim(),
      broker: matchedAcc.broker,
      brokerAccountId: accId,
      bankAccountId: adjBankAccId || undefined
    });

    setIsAdjOpen(false);
    setAdjAmount(0);
    setAdjNotes('');
    toast.success('Capital adjustment saved successfully!');
  };

  const handleAddBankTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (bankTxAmount <= 0 || !bankTxAccId) {
      toast.warning('Please select bank and enter a valid amount.');
      return;
    }
    if ((bankTxCategory === 'Broker Pay-in' || bankTxCategory === 'Broker Pay-out') && !bankTxBrokerAccId) {
      toast.warning('Please select a Broker account for this double-entry transfer.');
      return;
    }
    addDirectBankTransaction({
      date: bankTxDate,
      time: bankTxTime,
      bankAccountId: bankTxAccId,
      type: bankTxType,
      amount: bankTxAmount,
      category: bankTxCategory as any,
      notes: bankTxNotes.trim(),
      brokerAccountId: (bankTxCategory === 'Broker Pay-in' || bankTxCategory === 'Broker Pay-out') ? bankTxBrokerAccId : undefined
    });
    setIsBankTxOpen(false);
    setBankTxAmount(0);
    setBankTxNotes('');
    setBankTxBrokerAccId('');
    toast.success('Bank transaction logged successfully!');
  };

  const handleEditBankTxClick = (tx: BankTransaction) => {
    setEditBankTxId(tx.id);
    setEditBankTxType(tx.type);
    setEditBankTxAmount(tx.amount);
    setEditBankTxNotes(tx.notes);
    setEditBankTxAccId(tx.bankAccountId);
    setEditBankTxCategory(tx.category);
    setEditBankTxDate(tx.date);
    setEditBankTxTime(tx.time);
    setEditBankTxBrokerAccId(tx.brokerAccountId || '');
    setIsEditBankTxOpen(true);
  };

  const handleEditBankTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editBankTxId || editBankTxAmount <= 0 || !editBankTxAccId) {
      toast.warning('Please fill in all fields correctly.');
      return;
    }
    if ((editBankTxCategory === 'Broker Pay-in' || editBankTxCategory === 'Broker Pay-out') && !editBankTxBrokerAccId) {
      toast.warning('Please select a Broker account for this double-entry transfer.');
      return;
    }
    editDirectBankTransaction(editBankTxId, {
      date: editBankTxDate,
      time: editBankTxTime,
      bankAccountId: editBankTxAccId,
      type: editBankTxType,
      amount: editBankTxAmount,
      category: editBankTxCategory as any,
      notes: editBankTxNotes.trim(),
      brokerAccountId: (editBankTxCategory === 'Broker Pay-in' || editBankTxCategory === 'Broker Pay-out') ? editBankTxBrokerAccId : undefined
    });
    setIsEditBankTxOpen(false);
    setEditBankTxId(null);
    toast.success('Bank transaction updated successfully!');
  };

  const handleBankTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTrError('');
    if (!trFromBankId || !trToBankId) {
      setTrError('Please select both source and destination bank accounts.');
      return;
    }
    if (trFromBankId === trToBankId) {
      setTrError('Source and destination bank accounts must be different.');
      return;
    }
    const numAmt = typeof trAmount === 'number' ? trAmount : parseFloat(trAmount);
    if (isNaN(numAmt) || numAmt <= 0) {
      setTrError('Please enter a valid transfer amount greater than 0.');
      return;
    }

    transferBankFunds({
      fromBankId: trFromBankId,
      toBankId: trToBankId,
      amount: numAmt,
      date: trDate,
      time: trTime,
      notes: trNotes
    });

    setIsBankTransferOpen(false);
    setTrAmount('');
    setTrNotes('');
    toast.success('Bank transfer logged successfully!');
  };

  const handleAddSubSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || subAmount <= 0) {
      toast.warning('Please enter subscription details.');
      return;
    }
    if (subSource === 'Bank' && !subBankAccId) {
      toast.warning('Please select a payment bank account.');
      return;
    }
    if (subSource === 'Broker' && !subBrokerAccId) {
      toast.warning('Please select a payment broker account.');
      return;
    }

    const payload = {
      name: subName.trim(),
      amount: subAmount,
      date: subDate,
      paymentSource: subSource,
      frequency: subFreq,
      brokerAccountId: subSource === 'Broker' ? subBrokerAccId : undefined,
      bankAccountId: subSource === 'Bank' ? subBankAccId : undefined,
      notes: subNotes.trim()
    };

    if (editSubId) {
      editSubscriptionExpense(editSubId, payload);
      setEditSubId(null);
      toast.success('Subscription updated successfully!');
    } else {
      addSubscriptionExpense(payload);
      toast.success('Subscription expense logged successfully!');
    }

    setIsSubOpen(false);
    setSubName('');
    setSubAmount(0);
    setSubNotes('');
  };

  const formatCurrency = (val: number) => {
    if (!Number.isFinite(val)) return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(val);
  };

  return (
    <div className="animate-tab-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      
      {/* 1. Main Navigation Tab Bar */}
      <div 
        className="glass-card" 
        style={{ 
          padding: '6px 12px', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          flexWrap: 'wrap', 
          gap: '10px',
          borderRadius: '10px'
        }}
      >
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <button 
            onClick={() => setActiveLedgerTab('broker')} 
            className={`btn ${activeLedgerTab === 'broker' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              padding: '4px 12px', 
              fontSize: '0.78rem', 
              fontWeight: 650, 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px',
              height: '32px',
              borderRadius: '8px'
            }}
          >
            <Layers size={14} color={activeLedgerTab === 'broker' ? '#fff' : 'var(--primary)'} />
            <span>Broker Ledger</span>
          </button>
          
          <button 
            onClick={() => setActiveLedgerTab('bank')} 
            className={`btn ${activeLedgerTab === 'bank' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              padding: '4px 12px', 
              fontSize: '0.78rem', 
              fontWeight: 650, 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px',
              height: '32px',
              borderRadius: '8px'
            }}
          >
            <CreditCard size={14} color={activeLedgerTab === 'bank' ? '#fff' : 'var(--color-win)'} />
            <span>Bank Ledger</span>
          </button>

          <button 
            onClick={() => setActiveLedgerTab('subscriptions')} 
            className={`btn ${activeLedgerTab === 'subscriptions' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              padding: '4px 12px', 
              fontSize: '0.78rem', 
              fontWeight: 650, 
              display: 'flex', 
              alignItems: 'center', 
              gap: '6px',
              height: '32px',
              borderRadius: '8px'
            }}
          >
            <Receipt size={14} color={activeLedgerTab === 'subscriptions' ? '#fff' : '#f59e0b'} />
            <span>Subscriptions & Expenses</span>
          </button>
        </div>

        {/* Dynamic Context Header Badge */}
        {activeLedgerTab === 'broker' && (() => {
          const today = new Date();
          const currentMonthName = today.toLocaleDateString('en-IN', { month: 'short' });
          const monthPrefix = formatLocalYYYYMMDD(today).slice(0, 7);
          const filteredTrades = activeAccountId === 'Combined' 
            ? allTrades
            : allTrades.filter(t => isMatchAccount(t.brokerAccountId, t.broker));
          const monthPnL = filteredTrades
            .filter(t => t.date.startsWith(monthPrefix))
            .reduce((sum, t) => sum + t.netPnL, 0);

          return (
            <div 
              style={{ 
                padding: '5px 12px', 
                border: '1px solid var(--border-color)', 
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'var(--surface-subtle)'
              }}
            >
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {currentMonthName} P&L:
              </span>
              <strong 
                style={{ 
                  fontSize: '0.86rem', 
                  fontFamily: 'var(--font-mono)',
                  color: !isPnlVisible ? 'var(--text-dim)' : monthPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)' 
                }}
              >
                {isPnlVisible 
                  ? `${monthPnL >= 0 ? '+' : ''}${formatCurrency(monthPnL)}` 
                  : '••••'
                }
              </strong>
            </div>
          );
        })()}

        {activeLedgerTab === 'bank' && (
          <div 
            style={{ 
              padding: '5px 12px', 
              border: '1px solid var(--border-color)', 
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'var(--surface-subtle)'
            }}
          >
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Combined Bank Balance:
            </span>
            <strong 
              style={{ 
                fontSize: '0.86rem', 
                fontFamily: 'var(--font-mono)',
                color: 'var(--color-win)' 
              }}
            >
              {isPnlVisible ? formatCurrency(bankAccounts.filter(b => b.active).reduce((sum, b) => sum + getBankSummary(b.id).currentBalance, 0)) : '••••'}
            </strong>
          </div>
        )}

        {activeLedgerTab === 'subscriptions' && (
          <div 
            style={{ 
              padding: '5px 12px', 
              border: '1px solid var(--border-color)', 
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'var(--surface-subtle)'
            }}
          >
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Total Expenses ({selectedFY}):
            </span>
            <strong 
              style={{ 
                fontSize: '0.86rem', 
                fontFamily: 'var(--font-mono)',
                color: 'var(--color-loss)' 
              }}
            >
              {isPnlVisible ? formatCurrency(totalSubscriptionPaid) : '••••'}
            </strong>
          </div>
        )}
      </div>

      {/* --- TAB CONTENT 1: BROKER LEDGER --- */}
      {activeLedgerTab === 'broker' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          
          {/* Broker Ledger Toolbar: Filters & Actions */}
          <div 
            className="glass-card" 
            style={{ 
              padding: '6px 12px', 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              flexWrap: 'wrap', 
              gap: '8px',
              borderRadius: '10px'
            }}
          >
            {/* Left: Filters */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {activeAccountId === 'Combined' && (
                <select
                  value={selectedBrokerFilter}
                  onChange={(e) => setSelectedBrokerFilter(e.target.value)}
                  className="form-select"
                  style={{ padding: '0 10px', fontSize: '0.75rem', height: '32px', width: 'auto', minWidth: '130px' }}
                >
                  <option value="All">All Brokers</option>
                  {activeBrokers.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              )}

              <select
                value={selectedMonthStr}
                onChange={(e) => setSelectedMonthStr(e.target.value)}
                className="form-select"
                style={{ padding: '0 10px', fontSize: '0.75rem', height: '32px', width: 'auto', minWidth: '160px' }}
              >
                {activeMonthList.map(m => {
                  const parts = m.split('-');
                  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, 1);
                  const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
                  return <option key={m} value={m}>{label}</option>;
                })}
              </select>

              {/* Daily / Detailed View Switcher */}
              <div className="nav-tab-container" style={{ margin: 0, padding: '2px', height: '32px', display: 'flex', alignItems: 'center' }}>
                <button onClick={() => setViewType('daily')} className={`nav-tab ${viewType === 'daily' ? 'active' : ''}`} style={{ padding: '3px 10px', fontSize: '0.72rem', height: '26px' }}>
                  Daily Summary
                </button>
                <button onClick={() => setViewType('detailed')} className={`nav-tab ${viewType === 'detailed' ? 'active' : ''}`} style={{ padding: '3px 10px', fontSize: '0.72rem', height: '26px' }}>
                  Detailed Ledger
                </button>
              </div>
            </div>

            {/* Right: Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button 
                className="btn btn-primary" 
                style={{ height: '32px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '5px' }} 
                onClick={() => {
                  const defaultBrokerId = brokerAccounts.find(a => a.id === activeAccountId)?.id || brokerAccounts.filter(a => a.active)[0]?.id || brokerAccounts[0]?.id || '';
                  setAdjBrokerAccId(defaultBrokerId);
                  setAdjBankAccId(bankAccounts[0]?.id || '');
                  setIsAdjOpen(true);
                }}
              >
                <Plus size={13} />
                <span>Log Pay-in/Out</span>
              </button>

              <button 
                className="btn btn-secondary" 
                style={{ height: '32px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }} 
                onClick={exportBrokerLedgerCSV}
              >
                <Download size={12} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Monthly Performance KPI Cards Grid */}
          {(() => {
            const monthlyItems = detailedLedger.filter(item => item.date.substring(0, 7) === selectedMonthStr);

            const monthlyCharges = monthlyItems.reduce((sum, item) => !item.isAdjustment && !item.isInvestment ? sum + item.charges : sum, 0);
            const monthlyNetTrades = monthlyItems.reduce((sum, item) => !item.isAdjustment && !item.isInvestment ? sum + item.netPnL : sum, 0);
            const monthlyGrossPnL = monthlyNetTrades + monthlyCharges;

            const monthlyNetImpact = monthlyItems.reduce((sum, item) => sum + item.netPnL, 0);
            const closingBalanceOfMonth = startingBalanceOfMonth + monthlyNetImpact;

            const ledgerMonthLabel = (() => {
              const parts = selectedMonthStr.split('-');
              const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, 1);
              return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
            })();

            return (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                {/* Card 1: Carry Forward */}
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', position: 'relative', overflow: 'hidden' }}>
                  <Coins size={52} style={{ position: 'absolute', right: -6, bottom: -8, opacity: 0.06, color: 'var(--text-main)', pointerEvents: 'none' }} />
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 650 }}>
                    Opening Carry Forward
                  </span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--text-main)', marginTop: '3px' }}>
                    {isPnlVisible ? formatCurrency(startingBalanceOfMonth) : '••••'}
                  </div>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                    Capital entering {ledgerMonthLabel}
                  </span>
                </div>

                {/* Card 2: Realized Gross P&L */}
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', position: 'relative', overflow: 'hidden' }}>
                  <TrendingUp size={52} style={{ position: 'absolute', right: -6, bottom: -8, opacity: 0.06, color: monthlyGrossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)', pointerEvents: 'none' }} />
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 650 }}>
                    Realized Gross P&L
                  </span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: monthlyGrossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)', marginTop: '3px' }}>
                    {isPnlVisible ? `${monthlyGrossPnL >= 0 ? '+' : ''}${formatCurrency(monthlyGrossPnL)}` : '••••'}
                  </div>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                    Trading profit before charges
                  </span>
                </div>

                {/* Card 3: Total Charges */}
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', position: 'relative', overflow: 'hidden' }}>
                  <Receipt size={52} style={{ position: 'absolute', right: -6, bottom: -8, opacity: 0.06, color: 'var(--color-loss)', pointerEvents: 'none' }} />
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 650 }}>
                    Brokerage & Taxes
                  </span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--color-loss)', marginTop: '3px' }}>
                    {isPnlVisible ? `-${formatCurrency(monthlyCharges)}` : '-••••'}
                  </div>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                    Brokerage, STT & statutory fees
                  </span>
                </div>

                {/* Card 4: Net Month Impact */}
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', position: 'relative', overflow: 'hidden' }}>
                  <Scale size={52} style={{ position: 'absolute', right: -6, bottom: -8, opacity: 0.06, color: monthlyNetImpact >= 0 ? 'var(--color-win)' : 'var(--color-loss)', pointerEvents: 'none' }} />
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 650 }}>
                    Net Month Impact
                  </span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: monthlyNetImpact >= 0 ? 'var(--color-win)' : 'var(--color-loss)', marginTop: '3px' }}>
                    {isPnlVisible ? `${monthlyNetImpact >= 0 ? '+' : ''}${formatCurrency(monthlyNetImpact)}` : '••••'}
                  </div>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                    Net P&L + Inflows - Outflows
                  </span>
                </div>

                {/* Card 5: Closing Balance */}
                <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', position: 'relative', overflow: 'hidden', background: 'rgba(56, 189, 248, 0.04)', borderColor: 'rgba(56, 189, 248, 0.25)' }}>
                  <Wallet size={52} style={{ position: 'absolute', right: -6, bottom: -8, opacity: 0.08, color: 'var(--accent-light)', pointerEvents: 'none' }} />
                  <span style={{ fontSize: '0.62rem', color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                    Closing Month Balance
                  </span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: closingBalanceOfMonth >= 0 ? 'var(--color-win)' : 'var(--color-loss)', marginTop: '3px' }}>
                    {isPnlVisible ? formatCurrency(closingBalanceOfMonth) : '••••'}
                  </div>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                    Ending capital for {ledgerMonthLabel}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Table list */}
          <div className="glass-card" style={{ padding: '14px 16px', overflowX: 'auto' }}>
            {viewType === 'detailed' ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', background: 'var(--surface-subtle)', padding: '8px 12px', borderRadius: '6px', border: '1px dashed var(--border-color)' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {selectedRowId ? (() => {
                      const selectedItem = detailedLedger.find(item => item.id === selectedRowId);
                      if (selectedItem?.isInvestment) {
                        return 'Selected: Investment Log entry (Read-Only in Ledger)';
                      }
                      if (selectedItem?.isAdjustment) {
                        return 'Selected: Capital Flow Adjustment entry';
                      }
                      return 'Selected: Trade Log record (Read-Only in Ledger)';
                    })() : '💡 Click on any entry row in the ledger below to select it.'}
                  </span>
                  {selectedRowId && (() => {
                    const selectedItem = detailedLedger.find(item => item.id === selectedRowId);
                    if (selectedItem?.isAdjustment && !selectedItem?.isInvestment) {
                      return (
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => {
                            if (confirm('Delete this adjustment entry? This will reverse double-entry bank balances!')) {
                              deleteCapitalAdjustment(selectedRowId);
                              setSelectedRowId(null);
                            }
                          }}
                          style={{ padding: '4px 10px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px', height: '26px' }}
                        >
                          <Trash2 size={11} />
                          <span>Delete Capital Flow</span>
                        </button>
                      );
                    }
                    return null;
                  })()}
                </div>

                <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead className="sticky-table-header">
                    <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '8px' }}>Date & Time</th>
                      <th style={{ padding: '8px' }}>Particulars / Narration</th>
                      <th style={{ padding: '8px', textAlign: 'right' }}>Debit (₹)</th>
                      <th style={{ padding: '8px', textAlign: 'right' }}>Credit (₹)</th>
                      <th style={{ padding: '8px', textAlign: 'right' }}>Balance (₹)</th>
                      <th style={{ padding: '8px', textAlign: 'center', width: '60px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Month Carry Forward line */}
                    <tr style={{ background: 'var(--surface-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '8px', color: 'var(--text-muted)' }}>{selectedMonthStr}-01</td>
                      <td style={{ padding: '8px', fontWeight: 650, color: 'var(--text-dim)' }}>Opening Balance Carry-Forward</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>-</td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>-</td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                        {isPnlVisible ? formatCurrency(startingBalanceOfMonth) : '••••'}
                      </td>
                      <td style={{ padding: '8px', textAlign: 'right' }}>-</td>
                    </tr>
                    {(() => {
                      let runningBal = startingBalanceOfMonth;
                      return filteredLedgerItems.map((item) => {
                        runningBal += item.netPnL;
                        const isAdjustment = item.isAdjustment;
                        return (
                          <tr 
                            key={item.id} 
                            onClick={() => setSelectedRowId(selectedRowId === item.id ? null : item.id)}
                            style={{ 
                              borderBottom: '1px solid var(--border-color)', 
                              background: selectedRowId === item.id ? 'var(--primary-glow)' : 'transparent',
                              cursor: 'pointer'
                            }}
                          >
                            <td style={{ padding: '8px' }}>
                              {item.date}{' '}
                              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                                {formatTimeToAMPM(item.entryTime || item.time)}
                                {!item.isAdjustment && item.exitTime && ` - ${formatTimeToAMPM(item.exitTime)}`}
                              </span>
                            </td>
                            <td style={{ padding: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                {item.isAdjustment ? (
                                  <span 
                                    className="badge" 
                                    style={{ 
                                      fontSize: '0.62rem', 
                                      padding: '1px 5px',
                                      background: item.type === 'CREDIT' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                      color: item.type === 'CREDIT' ? '#10b981' : '#f87171',
                                      fontWeight: 700
                                    }}
                                  >
                                    {item.type === 'CREDIT' ? '📥 Pay-in' : '📤 Pay-out'}
                                  </span>
                                ) : item.isInvestment ? (
                                  <span 
                                    className="badge" 
                                    style={{ 
                                      fontSize: '0.62rem', 
                                      padding: '1px 5px',
                                      background: 'rgba(56, 189, 248, 0.15)',
                                      color: 'var(--accent-light)',
                                      fontWeight: 700
                                    }}
                                  >
                                    💼 Investment
                                  </span>
                                ) : (
                                  <span 
                                    className="badge" 
                                    style={{ 
                                      fontSize: '0.62rem', 
                                      padding: '1px 5px',
                                      background: 'var(--surface-hover)',
                                      color: 'var(--text-dim)',
                                      fontWeight: 650
                                    }}
                                  >
                                    Trade
                                  </span>
                                )}
                                <span style={{ color: item.isAdjustment ? 'var(--primary)' : 'var(--text-main)', fontWeight: item.isAdjustment ? 600 : 450 }}>
                                  {item.particulars}
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right', color: 'var(--color-loss)', fontFamily: 'var(--font-mono)' }}>
                              {item.netPnL < 0 ? (isPnlVisible ? formatCurrency(Math.abs(item.netPnL)) : '••••') : '-'}
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right', color: 'var(--color-win)', fontFamily: 'var(--font-mono)' }}>
                              {item.netPnL >= 0 ? (isPnlVisible ? formatCurrency(item.netPnL) : '••••') : '-'}
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right', fontWeight: 600, color: runningBal >= 0 ? 'var(--color-win)' : 'var(--color-loss)', fontFamily: 'var(--font-mono)' }}>
                              {isPnlVisible ? formatCurrency(runningBal) : '••••'}
                            </td>
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              {isAdjustment && !item.isInvestment && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (confirm('Delete this adjustment entry? This will reverse double-entry bank balances!')) {
                                      deleteCapitalAdjustment(item.id);
                                    }
                                  }}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    color: 'var(--color-loss)',
                                    cursor: 'pointer',
                                    padding: '4px',
                                    borderRadius: '4px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}
                                  title="Delete Adjustment"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </>
            ) : (
              /* Daily Summaries */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                   <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Daily Realized activity & capital flow summary grid:</span>
                   <span style={{ fontSize: '0.72rem', color: 'var(--primary)', fontStyle: 'italic', fontWeight: 500 }}>
                     💡 Tip: Switch to "Detailed" view (top-right) to view & delete individual capital adjustments.
                   </span>
                 </div>
                <table className="custom-table" style={{ width: '100%', fontSize: '0.78rem' }}>
                  <thead className="sticky-table-header">
                    <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ padding: '8px' }}>Date</th>
                      <th style={{ padding: '8px' }}>Activity / Particulars</th>
                      <th style={{ padding: '8px', textAlign: 'right' }}>Realized P&L</th>
                      <th style={{ padding: '8px', textAlign: 'right' }}>Charges</th>
                      <th style={{ padding: '8px', textAlign: 'right' }}>Net Impact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const daysMap: Record<string, { count: number; charges: number; tradingNet: number; deposits: number; withdrawals: number; investmentPurchases: number; investmentSales: number }> = {};
                      
                      const monthlyItems = detailedLedger.filter(item => item.date.substring(0, 7) === selectedMonthStr);

                      monthlyItems.forEach(item => {
                        if (!daysMap[item.date]) {
                          daysMap[item.date] = { count: 0, charges: 0, tradingNet: 0, deposits: 0, withdrawals: 0, investmentPurchases: 0, investmentSales: 0 };
                        }
                        if (item.isInvestment) {
                          if (item.type === 'DEBIT') {
                            daysMap[item.date].investmentPurchases += Math.abs(item.netPnL);
                          } else {
                            daysMap[item.date].investmentSales += item.netPnL;
                          }
                        } else if (item.isAdjustment) {
                          if (item.type === 'CREDIT') {
                            daysMap[item.date].deposits += item.netPnL;
                          } else {
                            daysMap[item.date].withdrawals += Math.abs(item.netPnL);
                          }
                        } else {
                          // Trade log
                          daysMap[item.date].count += 1;
                          daysMap[item.date].charges += item.charges;
                          daysMap[item.date].tradingNet += item.netPnL;
                        }
                      });
                      
                      const entries = Object.entries(daysMap).sort((a, b) => b[0].localeCompare(a[0]));

                      if (entries.length === 0) {
                        return (
                          <tr>
                            <td colSpan={5} style={{ padding: '24px', textTransform: 'none', color: 'var(--text-dim)', textAlign: 'center' }}>
                              No activity (trades or capital flows) recorded in this month.
                            </td>
                          </tr>
                        );
                      }

                      return entries.map(([day, stats]) => {
                        const netImpact = stats.tradingNet + stats.deposits - stats.withdrawals - stats.investmentPurchases + stats.investmentSales;
                        const grossPnL = stats.tradingNet + stats.charges;
                        const particulars = [];
                        if (stats.count > 0) particulars.push(`${stats.count} Trades`);
                        if (stats.deposits > 0) particulars.push(`Deposit +${formatCurrency(stats.deposits)}`);
                        if (stats.withdrawals > 0) particulars.push(`Withdrawal -${formatCurrency(stats.withdrawals)}`);
                        if (stats.investmentPurchases > 0) particulars.push(`Invested -${formatCurrency(stats.investmentPurchases)}`);
                        if (stats.investmentSales > 0) particulars.push(`Invested Exited +${formatCurrency(stats.investmentSales)}`);

                        return (
                          <tr key={day} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px', fontWeight: 600 }}>{day}</td>
                            <td style={{ padding: '8px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                {stats.count > 0 && (
                                  <span className="badge badge-primary-subtle" style={{ fontSize: '0.65rem', padding: '1px 6px' }}>
                                    {stats.count} Trade{stats.count > 1 ? 's' : ''}
                                  </span>
                                )}
                                {stats.deposits > 0 && (
                                  <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(16, 185, 129, 0.12)', color: 'var(--profit)', fontWeight: 650 }}>
                                    📥 Inflow +{formatCurrency(stats.deposits)}
                                  </span>
                                )}
                                {stats.withdrawals > 0 && (
                                  <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(239, 68, 68, 0.12)', color: 'var(--loss)', fontWeight: 650 }}>
                                    📤 Outflow -{formatCurrency(stats.withdrawals)}
                                  </span>
                                )}
                                {stats.investmentPurchases > 0 && (
                                  <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.12)', color: 'var(--accent-light)', fontWeight: 650 }}>
                                    💼 Invested -{formatCurrency(stats.investmentPurchases)}
                                  </span>
                                )}
                                {stats.investmentSales > 0 && (
                                  <span style={{ fontSize: '0.65rem', padding: '1px 6px', borderRadius: '4px', background: 'rgba(56, 189, 248, 0.12)', color: 'var(--accent-light)', fontWeight: 650 }}>
                                    💼 Exit +{formatCurrency(stats.investmentSales)}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right', fontWeight: 600, color: stats.count > 0 ? (grossPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)') : 'var(--text-muted)' }}>
                               {stats.count > 0 ? (isPnlVisible ? `${grossPnL >= 0 ? '+' : ''}${formatCurrency(grossPnL)}` : '••••') : '-'}
                             </td>
                            <td style={{ padding: '8px', textAlign: 'right', color: 'var(--text-muted)' }}>
                              {stats.count > 0 ? (isPnlVisible ? formatCurrency(stats.charges) : '••••') : '-'}
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, color: netImpact >= 0 ? 'var(--color-win)' : 'var(--color-loss)' }}>
                              {netImpact >= 0 ? '+' : ''}{isPnlVisible ? formatCurrency(netImpact) : '••••'}
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- TAB CONTENT 2: BANK LEDGER --- */}
      {activeLedgerTab === 'bank' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          
          {/* Bank Ledger Dedicated Toolbar */}
          <div 
            className="glass-card" 
            style={{ 
              padding: '6px 12px', 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              flexWrap: 'wrap', 
              gap: '8px',
              borderRadius: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <select
                value={selectedBankFilter}
                onChange={(e) => setSelectedBankFilter(e.target.value)}
                className="form-select"
                style={{ padding: '0 10px', fontSize: '0.75rem', height: '32px', width: 'auto', minWidth: '180px' }}
              >
                <option value="All">All Bank Accounts Combined</option>
                {bankAccounts.filter(b => b.active).map(b => (
                  <option key={b.id} value={b.id}>{b.bankName} - {b.accountHolderName}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button 
                className="btn btn-primary" 
                style={{ height: '32px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '5px' }} 
                onClick={() => {
                  setBankTxAccId(bankAccounts[0]?.id || '');
                  setIsBankTxOpen(true);
                }}
              >
                <Plus size={13} />
                <span>Log Bank Transaction</span>
              </button>

              <button 
                className="btn btn-secondary" 
                style={{ height: '32px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '5px', borderColor: 'rgba(56, 189, 248, 0.4)', color: 'var(--accent-light)', background: 'rgba(56, 189, 248, 0.06)' }}
                onClick={() => {
                  const activeBanks = bankAccounts.filter(b => b.active);
                  setTrFromBankId(activeBanks[0]?.id || '');
                  setTrToBankId(activeBanks[1]?.id || activeBanks[0]?.id || '');
                  setTrAmount('');
                  setTrNotes('');
                  setTrDate(formatLocalYYYYMMDD());
                  setTrTime(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
                  setTrError('');
                  setIsBankTransferOpen(true);
                }}
                title="Transfer money between your bank and wife's bank / accounts"
              >
                <ArrowLeftRight size={13} />
                <span>Bank Transfer</span>
              </button>

              <button 
                className="btn btn-secondary" 
                style={{ height: '32px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }} 
                onClick={exportBankLedgerCSV}
              >
                <Download size={12} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Bank balances 5-cards grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 650 }}>
                Combined All Banks Balance
              </span>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--color-win)', marginTop: '3px' }}>
                {isPnlVisible ? formatCurrency(bankAccounts.filter(b => b.active).reduce((sum, b) => sum + getBankSummary(b.id).currentBalance, 0)) : '••••'}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                Sum of {bankAccounts.filter(b => b.active).length} active bank accounts
              </span>
            </div>

            <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 650 }}>
                {selectedBankFilter === 'All' ? 'Combined Opening Balance' : 'Account Opening Balance'}
              </span>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', marginTop: '3px' }}>
                {isPnlVisible ? formatCurrency(bankSummary.startingBalance) : '••••'}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                Starting balance for {selectedFY}
              </span>
            </div>

            <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.03)', borderColor: 'rgba(16, 185, 129, 0.2)' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--profit)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                Total Inflows / Deposits (+)
              </span>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--profit)', marginTop: '3px' }}>
                {isPnlVisible ? `+${formatCurrency(bankSummary.totalInflows)}` : '+••••'}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                Deposits, transfers & pay-outs
              </span>
            </div>

            <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.03)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--loss)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                Total Outflows / Pay-ins (-)
              </span>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--loss)', marginTop: '3px' }}>
                {isPnlVisible ? `-${formatCurrency(bankSummary.totalOutflows)}` : '-••••'}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                Broker pay-ins, expenses & transfers
              </span>
            </div>

            <div className="glass-card" style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.04)', borderColor: 'rgba(56, 189, 248, 0.25)' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                {selectedBankFilter === 'All' ? 'Combined Net Balance' : 'Account Current Balance'}
              </span>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: bankSummary.currentBalance >= 0 ? 'var(--color-win)' : 'var(--color-loss)', marginTop: '3px' }}>
                {isPnlVisible ? formatCurrency(bankSummary.currentBalance) : '••••'}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: '2px', display: 'block' }}>
                Opening + Inflows - Outflows
              </span>
            </div>
          </div>

          {/* Transactions list */}
          <div className="glass-card" style={{ padding: '20px', overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0 }}>Bank Transaction History</h3>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {!selectedBankTxId && '💡 Click a row to select.'}
                </span>
                
                {selectedBankTxId && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        const tx = bankTransactions.find(t => t.id === selectedBankTxId);
                        if (tx) handleEditBankTxClick(tx);
                      }}
                      style={{ padding: '4px 10px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px', height: '28px' }}
                    >
                      <Edit2 size={11} />
                      <span>Edit Transaction</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        const tx = bankTransactions.find(t => t.id === selectedBankTxId);
                        if (!tx) return;
                        const isInternalTransfer = tx.category === 'Internal Transfer' || Boolean(tx.linkedBankTxId);
                        const isDoubleEntry = tx.category.startsWith('Broker') || tx.category === 'Subscription/Expense';
                        const msg = isInternalTransfer
                          ? 'This is a paired Bank-to-Bank transfer. Deleting this will also remove the corresponding transaction in the paired bank account. Proceed?'
                          : isDoubleEntry 
                          ? 'Deleting this transaction will also delete any linked broker pay-in/out or subscription expense ledger records. Proceed?'
                          : 'Are you sure you want to delete this bank transaction?';
                        if (confirm(msg)) {
                          deleteDirectBankTransaction(tx.id);
                          setSelectedBankTxId(null);
                        }
                      }}
                      style={{ padding: '4px 10px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px', height: '28px' }}
                    >
                      <Trash2 size={11} />
                      <span>Delete Transaction</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
              <thead className="sticky-table-header">
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)', background: 'var(--surface-subtle)' }}>
                  <th style={{ padding: '8px' }}>Date</th>
                  <th style={{ padding: '8px' }}>Bank Account</th>
                  <th style={{ padding: '8px' }}>Category</th>
                  <th style={{ padding: '8px' }}>Inflow / Outflow</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Amount (₹)</th>
                  <th style={{ padding: '8px' }}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {activeBankTxList.map((tx) => {
                  const bank = bankAccounts.find(b => b.id === tx.bankAccountId);
                  const isInflow = tx.type === 'DEPOSIT';
                  const isSelected = selectedBankTxId === tx.id;
                  return (
                    <tr 
                      key={tx.id} 
                      onClick={() => setSelectedBankTxId(isSelected ? null : tx.id)}
                      style={{ 
                        borderBottom: '1px solid var(--border-color)',
                        background: isSelected ? 'var(--primary-glow)' : 'transparent',
                        cursor: 'pointer'
                      }}
                    >
                      <td style={{ padding: '8px' }}>{tx.date} <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{tx.time}</span></td>
                       <td style={{ padding: '8px', fontWeight: 600 }}>
                         {bank ? (
                           <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                             <img 
                               src={getBankLogoSvg(bank.bankName)} 
                               alt={bank.bankName} 
                               style={{ width: '15px', height: '15px', borderRadius: '50%', objectFit: 'contain', background: '#fff', padding: '1px', border: '1px solid var(--border-color)' }} 
                             />
                             <span>{bank.bankName}</span>
                           </span>
                         ) : 'Unknown Bank'}
                       </td>
                      <td style={{ padding: '8px' }}>
                        <div style={{ color: tx.category === 'Internal Transfer' ? '#38bdf8' : 'var(--primary)', fontWeight: 550, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {tx.category === 'Internal Transfer' && <ArrowLeftRight size={11} />}
                          <span>{tx.category}</span>
                        </div>
                        {tx.brokerAccountId && (() => {
                          const brokerAcc = brokerAccounts.find(a => a.id === tx.brokerAccountId);
                          if (!brokerAcc) return null;
                          return (
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span>{isInflow ? '📥 from' : '📤 to'}</span> 
                              <strong>{brokerAcc.broker}</strong> 
                              <span style={{ opacity: 0.6 }}>({brokerAcc.accountName})</span>
                            </div>
                          );
                        })()}
                      </td>
                      <td style={{ padding: '8px' }}>
                        <span 
                          className="badge" 
                          style={{ 
                            fontSize: '0.65rem',
                            backgroundColor: isInflow ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)', 
                            color: isInflow ? 'var(--color-win)' : 'var(--color-loss)' 
                          }}
                        >
                          {isInflow ? 'Inflow (+)' : 'Outflow (-)'}
                        </span>
                      </td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                        {isPnlVisible ? formatCurrency(tx.amount) : '••••'}
                      </td>
                      <td style={{ padding: '8px', color: 'var(--text-muted)' }}>{tx.notes}</td>
                    </tr>
                  );
                })}
                {activeBankTxList.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: '24px', textTransform: 'none', color: 'var(--text-dim)', textAlign: 'center' }}>
                      No transactions recorded for this bank account.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

        </div>
      )}

      {/* --- TAB CONTENT 3: SUBSCRIPTIONS & EXPENSES --- */}
      {activeLedgerTab === 'subscriptions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Subscriptions Dedicated Toolbar */}
          <div 
            className="glass-card" 
            style={{ 
              padding: '8px 14px', 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              flexWrap: 'wrap', 
              gap: '10px',
              borderRadius: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Track algo licenses, charting tools, and software costs for {selectedFY}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button 
                className="btn btn-primary" 
                style={{ height: '32px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '5px' }} 
                onClick={() => {
                  setEditSubId(null);
                  setSubName('');
                  setSubAmount(0);
                  setSubNotes('');
                  setSubDate(formatLocalYYYYMMDD());
                  setSubFreq('Monthly');
                  setSubSource('Bank');
                  setSubBankAccId(bankAccounts.filter(b => b.active)[0]?.id || bankAccounts[0]?.id || '');
                  const defaultBrokerId = brokerAccounts.find(a => a.id === activeAccountId)?.id || brokerAccounts.filter(a => a.active)[0]?.id || brokerAccounts[0]?.id || '';
                  setSubBrokerAccId(defaultBrokerId);
                  setIsSubOpen(true);
                }}
              >
                <Plus size={13} />
                <span>Log Subscription</span>
              </button>

              <button 
                className="btn btn-secondary" 
                style={{ height: '32px', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }} 
                onClick={exportSubscriptionsCSV}
              >
                <Download size={12} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Subscription Summary Stats Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div className="glass-card" style={{ padding: '12px 16px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.04)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--loss)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                Total Subscription Charges ({selectedFY})
              </span>
              <div style={{ fontSize: '1.25rem', fontWeight: 850, color: 'var(--color-loss)', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>
                {isPnlVisible ? formatCurrency(totalSubscriptionPaid) : '••••'}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>
                Total licenses, data & software costs
              </span>
            </div>

            <div className="glass-card" style={{ padding: '12px 16px', borderRadius: '12px', background: 'rgba(56, 189, 248, 0.04)', borderColor: 'rgba(56, 189, 248, 0.2)' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
                Active Subscriptions Logged
              </span>
              <div style={{ fontSize: '1.25rem', fontWeight: 850, color: 'var(--accent-light)', fontFamily: 'var(--font-mono)', marginTop: '4px' }}>
                {activeSubscriptionExpenses.length} Record{activeSubscriptionExpenses.length === 1 ? '' : 's'}
              </div>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>
                Services tracked in financial year
              </span>
            </div>
          </div>

          <div className="glass-card" style={{ padding: '20px', overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0 }}>Subscriptions & Expenses Log</h3>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '2px', marginBottom: 0 }}>
                  Track algo software licenses, newsletter services, charting platform fees, etc.
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {!selectedSubId && '💡 Click a row to select.'}
                </span>

                {selectedSubId && (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        const sub = subscriptionExpenses.find(s => s.id === selectedSubId);
                        if (sub) {
                          setEditSubId(sub.id);
                          setSubName(sub.name);
                          setSubAmount(sub.amount);
                          setSubDate(sub.date);
                          setSubFreq(sub.frequency);
                          setSubSource(sub.paymentSource);
                          setSubBrokerAccId(sub.brokerAccountId || '');
                          setSubBankAccId(sub.bankAccountId || '');
                          setSubNotes(sub.notes || '');
                          setIsSubOpen(true);
                        }
                      }}
                      style={{ padding: '4px 10px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px', height: '28px' }}
                    >
                      <Edit2 size={11} />
                      <span>Edit Subscription</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => {
                        if (confirm('Delete this subscription? Linked double-entry ledger impacts will be reverted.')) {
                          deleteSubscriptionExpense(selectedSubId);
                          setSelectedSubId(null);
                        }
                      }}
                      style={{ padding: '4px 10px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '4px', height: '28px' }}
                    >
                      <Trash2 size={11} />
                      <span>Delete Subscription</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <table className="custom-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
              <thead className="sticky-table-header">
                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)', background: 'var(--surface-subtle)', userSelect: 'none' }}>
                  <th 
                    onClick={() => handleSubSort('date')} 
                    style={{ padding: '8px 10px', cursor: 'pointer', color: subSortField === 'date' ? 'var(--primary)' : 'var(--text-main)' }}
                    title="Click to sort by Date"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>DATE</span>
                      <ArrowUpDown size={11} color={subSortField === 'date' ? 'var(--primary)' : 'var(--text-muted)'} />
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSubSort('name')} 
                    style={{ padding: '8px 10px', cursor: 'pointer', color: subSortField === 'name' ? 'var(--primary)' : 'var(--text-main)' }}
                    title="Click to sort by Subscription Name"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>SUBSCRIPTION NAME</span>
                      <ArrowUpDown size={11} color={subSortField === 'name' ? 'var(--primary)' : 'var(--text-muted)'} />
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSubSort('frequency')} 
                    style={{ padding: '8px 10px', cursor: 'pointer', color: subSortField === 'frequency' ? 'var(--primary)' : 'var(--text-main)' }}
                    title="Click to sort by Frequency"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>FREQUENCY</span>
                      <ArrowUpDown size={11} color={subSortField === 'frequency' ? 'var(--primary)' : 'var(--text-muted)'} />
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSubSort('paidSource')} 
                    style={{ padding: '8px 10px', cursor: 'pointer', color: subSortField === 'paidSource' ? 'var(--primary)' : 'var(--text-main)' }}
                    title="Click to sort by Paid Source"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>PAID SOURCE</span>
                      <ArrowUpDown size={11} color={subSortField === 'paidSource' ? 'var(--primary)' : 'var(--text-muted)'} />
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSubSort('amount')} 
                    style={{ padding: '8px 10px', textAlign: 'right', cursor: 'pointer', color: subSortField === 'amount' ? 'var(--primary)' : 'var(--text-main)' }}
                    title="Click to sort by Amount"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                      <span>AMOUNT (₹)</span>
                      <ArrowUpDown size={11} color={subSortField === 'amount' ? 'var(--primary)' : 'var(--text-muted)'} />
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSubSort('notes')} 
                    style={{ padding: '8px 10px', cursor: 'pointer', color: subSortField === 'notes' ? 'var(--primary)' : 'var(--text-main)' }}
                    title="Click to sort by Notes"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>NOTES</span>
                      <ArrowUpDown size={11} color={subSortField === 'notes' ? 'var(--primary)' : 'var(--text-muted)'} />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedSubscriptionExpenses.map((sub) => {
                  let sourceLabel = '';
                  if (sub.paymentSource === 'Bank') {
                    const bank = bankAccounts.find(b => b.id === sub.bankAccountId);
                    sourceLabel = `Bank: ${bank ? bank.bankName : 'N/A'}`;
                  } else {
                    const acc = brokerAccounts.find(a => a.id === sub.brokerAccountId);
                    sourceLabel = `Broker: ${acc ? `${acc.broker} (${acc.accountName})` : 'N/A'}`;
                  }
                  const isSelected = selectedSubId === sub.id;
                  return (
                    <tr 
                      key={sub.id} 
                      onClick={() => setSelectedSubId(isSelected ? null : sub.id)}
                      style={{ 
                        borderBottom: '1px solid var(--border-color)',
                        background: isSelected ? 'var(--primary-glow)' : 'transparent',
                        cursor: 'pointer'
                      }}
                    >
                      <td style={{ padding: '8px' }}>{sub.date}</td>
                      <td style={{ padding: '8px', fontWeight: 650 }}>{sub.name}</td>
                      <td style={{ padding: '8px' }}>
                        <span className="badge badge-neutral" style={{ fontSize: '0.65rem' }}>{sub.frequency}</span>
                      </td>
                      <td style={{ padding: '8px', color: 'var(--primary)' }}>{sourceLabel}</td>
                      <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                        {isPnlVisible ? formatCurrency(sub.amount) : '••••'}
                      </td>
                      <td style={{ padding: '8px', color: 'var(--text-muted)' }}>{sub.notes}</td>
                    </tr>
                  );
                })}
                {activeSubscriptionExpenses.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: '24px', textTransform: 'none', color: 'var(--text-dim)', textAlign: 'center' }}>
                      No subscriptions logged. Keep track of licenses here.
                    </td>
                  </tr>
                )}
              </tbody>
              {activeSubscriptionExpenses.length > 0 && (
                <tfoot>
                  <tr style={{ borderTop: '2px solid var(--border-color)', background: 'var(--surface-subtle)', fontWeight: 700 }}>
                    <td colSpan={4} style={{ padding: '10px 8px', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Total Subscription Charges ({selectedFY})
                    </td>
                    <td style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--color-loss)', fontFamily: 'var(--font-mono)', fontSize: '0.88rem' }}>
                      {isPnlVisible ? formatCurrency(totalSubscriptionPaid) : '••••'}
                    </td>
                    <td style={{ padding: '10px 8px' }}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

        </div>
      )}

      {/* --- MODAL 1: ADD CAPITAL ADJUSTMENT --- */}
      {isAdjOpen && createPortal(
        <div className="modal-overlay" style={{ zIndex: 3100 }}>
          <div className="modal-content glass-card" style={{ width: '420px', padding: 0, overflow: 'visible' }}>
            <div className="modal-header">
              <h3>Log Broker Pay-in/Out</h3>
              <button onClick={() => setIsAdjOpen(false)} className="btn btn-secondary" style={{ border: 'none', padding: '4px' }}><X size={15}/></button>
            </div>
            <form onSubmit={handleAddAdjustmentSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
                {brokerError && <div style={{ color: 'var(--color-loss)', fontSize: '0.75rem' }}>{brokerError}</div>}
                
                <div style={{ display: 'flex', gap: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                    <input type="radio" checked={adjType === 'DEPOSIT'} onChange={() => setAdjType('DEPOSIT')} style={{ accentColor: 'var(--primary)' }} />
                    <span>Deposit (Pay-in)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                    <input type="radio" checked={adjType === 'WITHDRAWAL'} onChange={() => setAdjType('WITHDRAWAL')} style={{ accentColor: 'var(--color-loss)' }} />
                    <span>Withdrawal (Pay-out)</span>
                  </label>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Amount (₹)</label>
                  <input type="number" value={adjAmount || ''} onChange={(e) => setAdjAmount(parseFloat(e.target.value) || 0)} className="form-input" required />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Broker Account / User</label>
                  <select value={adjBrokerAccId} onChange={(e) => setAdjBrokerAccId(e.target.value)} className="form-select" required>
                    <option value="">Select Account</option>
                    {brokerAccounts.filter(a => a.active).map(acc => (
                      <option key={acc.id} value={acc.id}>{acc.accountName || 'Account'} ({acc.broker || 'Broker'})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Withdraw from/Deposit into Bank Account</label>
                  <select value={adjBankAccId} onChange={(e) => setAdjBankAccId(e.target.value)} className="form-select">
                    <option value="">No Bank Impact (Cash/Direct)</option>
                    {bankAccounts.filter(b => b.active).map(b => (
                      <option key={b.id} value={b.id}>{b.bankName} ({b.accountHolderName})</option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                    Double-entry: If selected, it logs opposing flow in Bank statement automatically.
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Date</label>
                    <input type="date" value={adjDate} onChange={(e) => setAdjDate(e.target.value)} className="form-input" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Time</label>
                    <input type="time" value={adjTime} onChange={(e) => setAdjTime(e.target.value)} className="form-input" required />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Notes</label>
                  <input type="text" value={adjNotes} onChange={(e) => setAdjNotes(e.target.value)} placeholder="e.g. Added capital for options trading" className="form-input" />
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-color)' }}>
                <button type="submit" className="btn btn-primary" style={{ fontSize: '0.75rem' }}>
                  <Save size={12} />
                  <span>Log Capital Adjustment</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* --- MODAL 2: ADD BANK TRANSACTION --- */}
      {isBankTxOpen && createPortal(
        <div className="modal-overlay" style={{ zIndex: 3100 }}>
          <div className="modal-content glass-card" style={{ width: '400px', padding: 0, overflow: 'visible' }}>
            <div className="modal-header">
              <h3>Log Bank Transaction</h3>
              <button onClick={() => setIsBankTxOpen(false)} className="btn btn-secondary" style={{ border: 'none', padding: '4px' }}><X size={15}/></button>
            </div>
            <form onSubmit={handleAddBankTxSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
                
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Select Bank Account</label>
                  <select value={bankTxAccId} onChange={(e) => setBankTxAccId(e.target.value)} className="form-select" required>
                    <option value="">Select Bank</option>
                    {bankAccounts.filter(b => b.active).map(b => (
                      <option key={b.id} value={b.id}>{b.bankName} ({b.accountHolderName})</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                    <input type="radio" checked={bankTxType === 'DEPOSIT'} onChange={() => { setBankTxType('DEPOSIT'); setBankTxCategory('Direct Deposit'); }} style={{ accentColor: 'var(--primary)' }} />
                    <span>Inflow / Deposit (+)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                    <input type="radio" checked={bankTxType === 'WITHDRAWAL'} onChange={() => { setBankTxType('WITHDRAWAL'); setBankTxCategory('Direct Withdrawal'); }} style={{ accentColor: 'var(--color-loss)' }} />
                    <span>Outflow / Withdrawal (-)</span>
                  </label>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Transaction Category</label>
                  <select 
                    value={bankTxCategory} 
                    onChange={(e) => {
                      const cat = e.target.value;
                      setBankTxCategory(cat);
                      if (cat === 'Broker Pay-in' || cat === 'Broker Pay-out') {
                        if (brokerAccounts.filter(b => b.active).length > 0) {
                          setBankTxBrokerAccId(brokerAccounts.filter(b => b.active)[0].id);
                        }
                      } else {
                        setBankTxBrokerAccId('');
                      }
                    }} 
                    className="form-select"
                  >
                    {bankTxType === 'DEPOSIT' ? (
                      <>
                        <option value="Direct Deposit">Direct Deposit (Capital)</option>
                        <option value="Salary">Salary Inflow</option>
                        <option value="Interest">Interest Credit</option>
                        <option value="Broker Pay-out">Broker Pay-out (Transfer to Bank)</option>
                      </>
                    ) : (
                      <>
                        <option value="Direct Withdrawal">Direct Withdrawal (Personal)</option>
                        <option value="Expense">Bank Charge</option>
                        <option value="Broker Pay-in">Broker Pay-in (Transfer to Broker)</option>
                      </>
                    )}
                  </select>
                </div>

                {(bankTxCategory === 'Broker Pay-in' || bankTxCategory === 'Broker Pay-out') && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Select Target Broker Account</label>
                    <select 
                      value={bankTxBrokerAccId} 
                      onChange={(e) => setBankTxBrokerAccId(e.target.value)} 
                      className="form-select" 
                      required
                    >
                      <option value="">Select Account</option>
                      {brokerAccounts.filter(a => a.active).map(a => (
                        <option key={a.id} value={a.id}>{a.accountName || 'Account'} ({a.broker || 'Broker'})</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Amount (₹)</label>
                  <input type="number" value={bankTxAmount || ''} onChange={(e) => setBankTxAmount(parseFloat(e.target.value) || 0)} className="form-input" required />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Date</label>
                    <input type="date" value={bankTxDate} onChange={(e) => setBankTxDate(e.target.value)} className="form-input" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Time</label>
                    <input type="time" value={bankTxTime} onChange={(e) => setBankTxTime(e.target.value)} className="form-input" required />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Notes / Description</label>
                  <input type="text" value={bankTxNotes} onChange={(e) => setBankTxNotes(e.target.value)} placeholder="e.g. Salary credited" className="form-input" />
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-color)' }}>
                <button type="submit" className="btn btn-primary" style={{ fontSize: '0.75rem' }}>
                  <Save size={12} />
                  <span>Log Bank Transaction</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* --- MODAL: EDIT BANK TRANSACTION --- */}
      {isEditBankTxOpen && createPortal(
        <div className="modal-overlay" style={{ zIndex: 3100 }}>
          <div className="modal-content glass-card" style={{ width: '400px', padding: 0, overflow: 'visible' }}>
            <div className="modal-header">
              <h3>Edit Bank Transaction</h3>
              <button onClick={() => { setIsEditBankTxOpen(false); setEditBankTxId(null); }} className="btn btn-secondary" style={{ border: 'none', padding: '4px' }}><X size={15}/></button>
            </div>
            <form onSubmit={handleEditBankTxSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
                
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Select Bank Account</label>
                  <select value={editBankTxAccId} onChange={(e) => setEditBankTxAccId(e.target.value)} className="form-select" required>
                    <option value="">Select Bank</option>
                    {bankAccounts.filter(b => b.active).map(b => (
                      <option key={b.id} value={b.id}>{b.bankName} ({b.accountHolderName})</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', gap: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                    <input type="radio" checked={editBankTxType === 'DEPOSIT'} onChange={() => { setEditBankTxType('DEPOSIT'); setEditBankTxCategory('Direct Deposit'); }} style={{ accentColor: 'var(--primary)' }} />
                    <span>Inflow / Deposit (+)</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                    <input type="radio" checked={editBankTxType === 'WITHDRAWAL'} onChange={() => { setEditBankTxType('WITHDRAWAL'); setEditBankTxCategory('Direct Withdrawal'); }} style={{ accentColor: 'var(--color-loss)' }} />
                    <span>Outflow / Withdrawal (-)</span>
                  </label>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Transaction Category</label>
                  <select 
                    value={editBankTxCategory} 
                    onChange={(e) => {
                      const cat = e.target.value;
                      setEditBankTxCategory(cat);
                      if (cat === 'Broker Pay-in' || cat === 'Broker Pay-out') {
                        if (brokerAccounts.filter(b => b.active).length > 0) {
                          setEditBankTxBrokerAccId(brokerAccounts.filter(b => b.active)[0].id);
                        }
                      } else {
                        setEditBankTxBrokerAccId('');
                      }
                    }} 
                    className="form-select"
                  >
                    {editBankTxType === 'DEPOSIT' ? (
                      <>
                        <option value="Direct Deposit">Direct Deposit (Capital)</option>
                        <option value="Salary">Salary Inflow</option>
                        <option value="Interest">Interest Credit</option>
                        <option value="Broker Pay-out">Broker Pay-out (Transfer to Bank)</option>
                      </>
                    ) : (
                      <>
                        <option value="Direct Withdrawal">Direct Withdrawal (Personal)</option>
                        <option value="Expense">Bank Charge</option>
                        <option value="Broker Pay-in">Broker Pay-in (Transfer to Broker)</option>
                      </>
                    )}
                  </select>
                </div>

                {(editBankTxCategory === 'Broker Pay-in' || editBankTxCategory === 'Broker Pay-out') && (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Select Target Broker Account</label>
                    <select 
                      value={editBankTxBrokerAccId} 
                      onChange={(e) => setEditBankTxBrokerAccId(e.target.value)} 
                      className="form-select" 
                      required
                    >
                      <option value="">Select Account</option>
                      {brokerAccounts.filter(a => a.active).map(a => (
                        <option key={a.id} value={a.id}>{a.accountName || 'Account'} ({a.broker || 'Broker'})</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Amount (₹)</label>
                  <input type="number" value={editBankTxAmount || ''} onChange={(e) => setEditBankTxAmount(parseFloat(e.target.value) || 0)} className="form-input" required />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Date</label>
                    <input type="date" value={editBankTxDate} onChange={(e) => setEditBankTxDate(e.target.value)} className="form-input" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Time</label>
                    <input type="time" value={editBankTxTime} onChange={(e) => setEditBankTxTime(e.target.value)} className="form-input" required />
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Notes / Description</label>
                  <input type="text" value={editBankTxNotes} onChange={(e) => setEditBankTxNotes(e.target.value)} placeholder="e.g. Salary credited" className="form-input" />
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-color)' }}>
                <button type="submit" className="btn btn-primary" style={{ fontSize: '0.75rem' }}>
                  <Save size={12} />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* --- MODAL: BANK TO BANK TRANSFER --- */}
      {isBankTransferOpen && createPortal(
        <div className="modal-overlay" style={{ zIndex: 3100 }}>
          <div className="modal-content glass-card" style={{ width: '440px', padding: 0, overflow: 'visible' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ArrowLeftRight size={16} color="#38bdf8" />
                <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Transfer Between Bank Accounts</h3>
              </div>
              <button onClick={() => setIsBankTransferOpen(false)} className="btn btn-secondary" style={{ border: 'none', padding: '4px' }}><X size={15}/></button>
            </div>
            <form onSubmit={handleBankTransferSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
                
                {trError && (
                  <div style={{ padding: '8px 12px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '6px', color: 'var(--loss)', fontSize: '0.78rem' }}>
                    {trError}
                  </div>
                )}

                {/* From Bank Account */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>From (Debited Account - Outflow)</label>
                  <select 
                    value={trFromBankId} 
                    onChange={(e) => {
                      setTrFromBankId(e.target.value);
                      if (trError) setTrError('');
                    }} 
                    className="form-select" 
                    required
                  >
                    <option value="">Select Source Bank</option>
                    {bankAccounts.filter(b => b.active).map(b => (
                      <option key={b.id} value={b.id}>{b.bankName} - {b.accountHolderName}</option>
                    ))}
                  </select>
                </div>

                {/* Swap button */}
                <div style={{ display: 'flex', justifyContent: 'center', margin: '-4px 0' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const temp = trFromBankId;
                      setTrFromBankId(trToBankId);
                      setTrToBankId(temp);
                    }}
                    className="btn btn-secondary"
                    style={{ padding: '3px 10px', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '4px', borderRadius: '12px', background: 'rgba(56, 189, 248, 0.08)', borderColor: 'rgba(56, 189, 248, 0.3)', color: 'var(--accent-light)' }}
                    title="Swap From and To banks"
                  >
                    <ArrowUpDown size={11} />
                    <span>Swap Accounts</span>
                  </button>
                </div>

                {/* To Bank Account */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>To (Credited Account - Inflow)</label>
                  <select 
                    value={trToBankId} 
                    onChange={(e) => {
                      setTrToBankId(e.target.value);
                      if (trError) setTrError('');
                    }} 
                    className="form-select" 
                    required
                  >
                    <option value="">Select Destination Bank</option>
                    {bankAccounts.filter(b => b.active).map(b => (
                      <option key={b.id} value={b.id}>{b.bankName} - {b.accountHolderName}</option>
                    ))}
                  </select>
                </div>

                {/* Amount */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Transfer Amount (₹)</label>
                  <input 
                    type="number" 
                    placeholder="Enter amount in ₹" 
                    value={trAmount === '' ? '' : trAmount} 
                    onChange={(e) => {
                      setTrAmount(e.target.value === '' ? '' : parseFloat(e.target.value));
                      if (trError) setTrError('');
                    }} 
                    className="form-input" 
                    min="1"
                    step="any"
                    required 
                  />
                </div>

                {/* Date and Time */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Date</label>
                    <input type="date" value={trDate} onChange={(e) => setTrDate(e.target.value)} className="form-input" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Time</label>
                    <input type="time" value={trTime} onChange={(e) => setTrTime(e.target.value)} className="form-input" required />
                  </div>
                </div>

                {/* Notes / Reason */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Notes / Description (Optional)</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Sent for household savings / personal..." 
                    value={trNotes} 
                    onChange={(e) => setTrNotes(e.target.value)} 
                    className="form-input" 
                  />
                </div>

                {/* Preview Callout */}
                {trFromBankId && trToBankId && trFromBankId !== trToBankId && (
                  <div style={{ padding: '8px 12px', background: 'rgba(56, 189, 248, 0.05)', border: '1px dashed rgba(56, 189, 248, 0.25)', borderRadius: '6px', fontSize: '0.74rem', color: 'var(--muted)', lineHeight: 1.4 }}>
                    Debit (-): <strong style={{ color: 'var(--loss)' }}>{bankAccounts.find(b => b.id === trFromBankId)?.bankName} ({bankAccounts.find(b => b.id === trFromBankId)?.accountHolderName})</strong>
                    <br />
                    Credit (+): <strong style={{ color: 'var(--profit)' }}>{bankAccounts.find(b => b.id === trToBankId)?.bankName} ({bankAccounts.find(b => b.id === trToBankId)?.accountHolderName})</strong>
                  </div>
                )}

              </div>
              <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={() => setIsBankTransferOpen(false)} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <ArrowLeftRight size={13} />
                  <span>Transfer Funds</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* --- MODAL 3: LOG SUBSCRIPTION EXPENSE --- */}
      {isSubOpen && createPortal(
        <div className="modal-overlay" style={{ zIndex: 3100 }}>
          <div className="modal-content glass-card" style={{ width: '400px', padding: 0, overflow: 'visible' }}>
            <div className="modal-header">
              <h3>{editSubId ? 'Edit Subscription Expense' : 'Log Subscription Expense'}</h3>
              <button 
                onClick={() => { 
                  setIsSubOpen(false); 
                  setEditSubId(null); 
                  setSubName(''); 
                  setSubAmount(0); 
                  setSubNotes(''); 
                }} 
                className="btn btn-secondary" 
                style={{ border: 'none', padding: '4px' }}
              >
                <X size={15}/>
              </button>
            </div>
            <form onSubmit={handleAddSubSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
                
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Subscription Name</label>
                  <input type="text" value={subName} onChange={(e) => setSubName(e.target.value)} placeholder="e.g. TradingView Pro / Tradetron" className="form-input" required />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Amount (₹)</label>
                  <input type="number" value={subAmount || ''} onChange={(e) => setSubAmount(parseFloat(e.target.value) || 0)} className="form-input" required />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Payment Date</label>
                    <input type="date" value={subDate} onChange={(e) => setSubDate(e.target.value)} className="form-input" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label style={{ fontSize: '0.72rem' }}>Frequency</label>
                    <select value={subFreq} onChange={(e) => setSubFreq(e.target.value as any)} className="form-select">
                      <option value="Monthly">Monthly</option>
                      <option value="Yearly">Yearly</option>
                      <option value="One-Time">One-Time</option>
                    </select>
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Payment Source</label>
                  <div style={{ display: 'flex', gap: '12px', marginTop: '4px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                      <input type="radio" checked={subSource === 'Bank'} onChange={() => setSubSource('Bank')} style={{ accentColor: 'var(--primary)' }} />
                      <span>Bank Account</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.75rem' }}>
                      <input type="radio" checked={subSource === 'Broker'} onChange={() => setSubSource('Broker')} style={{ accentColor: 'var(--color-loss)' }} />
                      <span>Broker Ledger</span>
                    </label>
                  </div>
                </div>

                {subSource === 'Bank' ? (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Deduct from Bank Account</label>
                    <select value={subBankAccId} onChange={(e) => setSubBankAccId(e.target.value)} className="form-select" required>
                      <option value="">Select Bank</option>
                      {bankAccounts.filter(b => b.active).map(b => (
                        <option key={b.id} value={b.id}>{b.bankName} ({b.accountHolderName})</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Deduct from Broker Ledger</label>
                    <select 
                      value={subBrokerAccId} 
                      onChange={(e) => setSubBrokerAccId(e.target.value)} 
                      className="form-select" 
                      required
                    >
                      <option value="">Select Broker Account</option>
                      {brokerAccounts.filter(a => a.active).map(acc => (
                        <option key={acc.id} value={acc.id}>
                          {acc.accountName || 'Account'} ({acc.broker || 'Broker'})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Notes</label>
                  <input type="text" value={subNotes} onChange={(e) => setSubNotes(e.target.value)} placeholder="e.g. Charting subscription fee" className="form-input" />
                </div>
              </div>

              <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-color)' }}>
                <button type="submit" className="btn btn-primary" style={{ fontSize: '0.75rem' }}>
                  <Save size={12} />
                  <span>{editSubId ? 'Save Changes' : 'Log Subscription Expense'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
