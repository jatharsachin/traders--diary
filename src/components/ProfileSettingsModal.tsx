import { selectableRow, SelectionActions } from './ui/SelectionActions';
import { assertWriteAllowed } from '../utils/subscriptionEntitlements';
import { canCreateBrokerAccount } from '../utils/subscriptionEntitlements';
import { exitDialog, slideSelection } from '../utils/motion';
import React, { useState, useEffect } from 'react';
import { useTradeStore } from '../store/useTradeStore';
import type { Broker, BrokerChargesConfig } from '../types';
import { filterTradesByFY } from '../utils/fyHelper';
import { brokerOption, BROKER_LOGOS, getBankLogoSvg } from '../utils/brandLogos';
import { syncTradeBatch } from '../utils/supabaseClient';
import { parseKotakNeoText, matchExecutionsIntoTrades, parseZerodhaTradebook, parseDhanTradebook } from '../utils/statementParser';
import {
  X, User, ShieldAlert, Save, Download, Upload,
  Database, Trash2, IndianRupee, Settings, Plus,
  Percent, HelpCircle, ExternalLink, Lock, Copy, BookOpen, TrendingUp
} from 'lucide-react';
import { ENABLE_GLOBAL_MARKETS } from '../config/featureFlags';
import { GlobalMarketsSettingsTab } from '../modules/globalMarkets/GlobalMarketsSettingsTab';
import { STATUTORY_RATES, OFFICIAL_BROKER_SCHEDULES } from '../data/chargeRates';
import { OFFICIAL_LOT_SIZES } from '../data/lotSizes';
import { OFFICIAL_EXPIRY_RULES } from '../data/expiryCalendar';
import rlsMigrationSql from '../../supabase/migrations/20261205_fix_rls.sql?raw';
import { TwoFactorSettings } from './TwoFactorSettings';
import { DeviceSessionSettings } from './DeviceSessionSettings';
import {
  listSafetySnapshots,
  restoreFromSafetySnapshot,
  type SafetySnapshotSummary,
} from '../utils/safetySnapshot';
import { getStoredUiDensity, setStoredUiDensity, type UiDensity } from '../utils/uiDensity';
import {
  loadRiskGuardSettings,
  saveRiskGuardSettings,
  loadMonthlyGoal,
  saveMonthlyGoal,
  type RiskGuardSettings,
} from '../utils/proFeatures';
import { toast } from '../utils/toast';

function BankLogoBadge({ bankName }: { bankName: string }) {
  const localLogo = getBankLogoSvg(bankName);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      <img
        src={localLogo}
        alt={bankName}
        style={{
          width: '16px',
          height: '16px',
          borderRadius: '50%',
          objectFit: 'contain',
          background: '#fff',
          padding: '1.5px',
          border: '1px solid var(--border-color)'
        }}
      />
      <span>{bankName}</span>
    </span>
  );
}

function BrokerLogoIcon({ broker }: { broker: Broker }) {
  const localLogo = BROKER_LOGOS[broker] || BROKER_LOGOS['Other'];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
      <img
        src={localLogo}
        alt={broker}
        style={{
          width: '16px',
          height: '16px',
          borderRadius: '20%',
          objectFit: 'contain',
          background: '#fff',
          padding: '1px',
          border: '1px solid var(--border-color)'
        }}
      />
      <span>{broker}</span>
    </span>
  );
}

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  useTwoRowHeader: boolean;
  setUseTwoRowHeader: (val: boolean) => void;
  initialTab?: 'profile' | 'charges' | 'backup' | 'security' | 'data' | 'reference' | 'perpetuals' | 'danger';
  autoOpenImport?: boolean;
}

export function ProfileSettingsModal({ 
  isOpen, 
  onClose, 
  useTwoRowHeader, 
  setUseTwoRowHeader,
  initialTab = 'profile',
  autoOpenImport = false
}: ProfileSettingsModalProps) {
  const { 
    trades, 
    baseCapital, 
    resetToMockData,
    bulkImportTrades,
    sessionUser,
    signOutUser,
    userName,
    userAvatar,
    setProfile,
    activeBrokers,
    setActiveBrokers,
    
    // NEW STATES & ACTIONS
    brokerAccounts,
    bankAccounts,
    brokerCharges,
    addBrokerAccount,
    editBrokerAccount,
    deleteBrokerAccount,
    addBankAccount,
    editBankAccount,
    deleteBankAccount,
    updateBrokerCharges,
    lockedFYs,
    toggleLockFY,
    capitalAdjustments,
    investments,
    weeklyRetrospectives,
    bankTransactions,
    subscriptionExpenses,
    noTradeDays
  } = useTradeStore();

  const [pickedBrokerId, pickBroker] = useState<string | null>(null);
  const [pickedBankId, pickBank] = useState<string | null>(null);
  const pickedBroker = brokerAccounts.find(a => a.id === pickedBrokerId);
  const pickedBank = bankAccounts.find(a => a.id === pickedBankId);
  const [activeTab, setActiveTab] = useState<'profile' | 'charges' | 'backup' | 'security' | 'data' | 'reference' | 'perpetuals' | 'danger'>('profile');

  // Profile forms
  const [uiDensity, setUiDensity] = useState<UiDensity>(() => getStoredUiDensity());
  const [riskGuard, setRiskGuard] = useState<RiskGuardSettings>(() => loadRiskGuardSettings());
  const [monthlyGoalInput, setMonthlyGoalInput] = useState<string>(() => {
    const g = loadMonthlyGoal();
    return g ? String(g) : '';
  });
  const [profileNameInput, setProfileNameInput] = useState(userName);
  const [profileAvatarInput, setProfileAvatarInput] = useState(userAvatar);
  
  // Custom Profile Pic (Base64)
  const [customPicError, setCustomPicError] = useState('');

  // Weekend Review Reminder preference
  const [isWeekendReminderEnabled, setIsWeekendReminderEnabled] = useState(() => localStorage.getItem('traders_diary_weekend_reminder') !== 'false');

  // Add Account Form
  const [newAccBroker, setNewAccBroker] = useState<Broker>('Zerodha');
  const [newAccName, setNewAccName] = useState('');
  const [newAccCapital, setNewAccCapital] = useState('100000');
  const [newAccStartDate, setNewAccStartDate] = useState('');

  // Add Bank Form
  const [newBankName, setNewBankName] = useState('');
  const [newBankHolder, setNewBankHolder] = useState('');
  const [newBankBalance, setNewBankBalance] = useState('50000');

  // Charges Form State
  const [selectedChargesBroker, setSelectedChargesBroker] = useState<Broker>('Zerodha');
  const [deliveryRate, setDeliveryRate] = useState('0');
  const [deliveryMax, setDeliveryMax] = useState('0');
  const [intradayRate, setIntradayRate] = useState('0.03');
  const [intradayMax, setIntradayMax] = useState('20');
  const [optionsFlat, setOptionsFlat] = useState('20');
  const [futuresRate, setFuturesRate] = useState('0.03');
  const [futuresMax, setFuturesMax] = useState('20');

  // CSV Settings
  const [csvImportMode, setCsvImportMode] = useState<'append' | 'overwrite'>('append');

  // State for Interactive Importer
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFormat, setImportFormat] = useState<'KotakNeo' | 'Zerodha' | 'Dhan'>('Zerodha');
  const [importPastedText, setImportPastedText] = useState('');
  const [parsedImportTrades, setParsedImportTrades] = useState<ReturnType<typeof matchExecutionsIntoTrades>>([]);
  const [isReviewingImport, setIsReviewingImport] = useState(false);

  // Danger Zone confirmation
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [yeSelectedFY, setYeSelectedFY] = useState('FY 2026-27');
  const [safetySnapshots, setSafetySnapshots] = useState<SafetySnapshotSummary[]>(() => listSafetySnapshots(localStorage, sessionUser?.id));

  // Sync inputs on open only (avoid resetting tab while editing charges/profile)
  useEffect(() => {
    if (isOpen) {
      if (initialTab) setActiveTab(initialTab);
      if (autoOpenImport) {
        setActiveTab('backup');
        setIsImportModalOpen(true);
      }
      setProfileNameInput(userName);
      setProfileAvatarInput(userAvatar);
      setResetConfirmInput('');
      setSafetySnapshots(listSafetySnapshots(localStorage, sessionUser?.id));

      const firstActive = brokerCharges.find(c => c.broker === selectedChargesBroker) || brokerCharges[0];
      if (firstActive) {
        setChargesForm(firstActive);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab, autoOpenImport]);

  // Escape key closes ProfileSettingsModal (or nested import modal first)
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isImportModalOpen) setIsImportModalOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isImportModalOpen, onClose]);

  const setChargesForm = (config: BrokerChargesConfig) => {
    setDeliveryRate(config.deliveryRatePct.toString());
    setDeliveryMax(config.deliveryMaxFee.toString());
    setIntradayRate(config.intradayRatePct.toString());
    setIntradayMax(config.intradayMaxFee.toString());
    setOptionsFlat(config.optionsFlatFee.toString());
    setFuturesRate(config.futuresRatePct.toString());
    setFuturesMax(config.futuresMaxFee.toString());
  };

  const handleBrokerChargesChange = (broker: Broker) => {
    setSelectedChargesBroker(broker);
    const config = brokerCharges.find(c => c.broker === broker);
    if (config) {
      setChargesForm(config);
    }
  };



  if (!isOpen) return null;

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileNameInput.trim()) {
      toast.warning('Please enter a display name.');
      return;
    }
    setProfile(profileNameInput.trim(), profileAvatarInput);
    toast.success('Display profile saved successfully!');
  };

  // Image to compressed WebP converter (prevents localStorage quota loss & syncs to cloud)
  const handleCustomPicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomPicError('');
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) {
        setCustomPicError('Image size must be less than 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result !== 'string') return;
        const img = new Image();
        img.onload = () => {
          const size = 192;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
          const compressed = canvas.toDataURL('image/webp', 0.85);
          setProfileAvatarInput(compressed);
          setProfile(profileNameInput.trim() || userName, compressed);
          toast.success('Profile photo compressed & synced to cloud!');
        };
        img.onerror = () => setCustomPicError('Failed to decode image file.');
        img.src = reader.result;
      };
      reader.onerror = () => {
        setCustomPicError('Failed to read image file.');
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // CRUD Handlers
  const handleAddAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) {
      toast.warning('Please enter account holder name.');
      return;
    }
    const cap = parseFloat(newAccCapital) || 0;
    if (cap < 0) {
      toast.warning('Starting capital cannot be negative.');
      return;
    }
    const limit = canCreateBrokerAccount(useTradeStore.getState().access, brokerAccounts.length);
    if (!limit.allowed) { toast.warning(limit.reason || 'Account limit reached'); return; }
    addBrokerAccount({
      broker: newAccBroker,
      accountName: newAccName.trim(),
      startingCapital: cap,
      active: true,
      startDate: newAccStartDate || undefined
    });
    
    // Auto add to active list if not already
    if (!activeBrokers.includes(newAccBroker)) {
      setActiveBrokers([...activeBrokers, newAccBroker]);
    }
    
    setNewAccName('');
    setNewAccCapital('100000');
    setNewAccStartDate('');
    toast.success('Broker Account successfully added!');
  };

  const handleAddBankSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankName.trim() || !newBankHolder.trim()) {
      toast.warning('Please fill out all bank details.');
      return;
    }
    const bal = parseFloat(newBankBalance) || 0;
    addBankAccount({
      bankName: newBankName.trim(),
      accountHolderName: newBankHolder.trim(),
      startingBalance: bal,
      active: true
    });
    setNewBankName('');
    setNewBankHolder('');
    setNewBankBalance('50000');
    toast.success('Bank Account successfully added!');
  };

  const handleSaveCharges = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedCharges = brokerCharges.map((config) => {
      if (config.broker === selectedChargesBroker) {
        return {
          broker: selectedChargesBroker,
          deliveryRatePct: parseFloat(deliveryRate) || 0,
          deliveryMaxFee: parseFloat(deliveryMax) || 0,
          intradayRatePct: parseFloat(intradayRate) || 0,
          intradayMaxFee: parseFloat(intradayMax) || 0,
          optionsFlatFee: parseFloat(optionsFlat) || 0,
          futuresRatePct: parseFloat(futuresRate) || 0,
          futuresMaxFee: parseFloat(futuresMax) || 0
        };
      }
      return config;
    });

    updateBrokerCharges(updatedCharges);
    toast.success(`Successfully updated master charges configuration for ${selectedChargesBroker}!`);
  };

  const handleExportBackup = () => {
    try {
      const backupData = {
        trades,
        baseCapital,
        brokerAccounts,
        bankAccounts,
        brokerCharges,
        userName,
        userAvatar,
        activeBrokers,
        capitalAdjustments,
        investments,
        weeklyRetrospectives,
        bankTransactions,
        subscriptionExpenses,
        noTradeDays
      };
      const dataStr = JSON.stringify(backupData, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
      const filename = `tradediary_backup_${new Date().toISOString().split('T')[0]}.json`;
      
      const link = document.createElement('a');
      link.setAttribute('href', dataUri);
      link.setAttribute('download', filename);
      link.click();
      toast.success('Backup snapshot downloaded successfully!');
    } catch {
      toast.error('Failed to generate backup JSON file.');
    }
  };

  const handleExportCSV = () => {
    try {
      if (trades.length === 0) {
        toast.error('No trade logs available to export yet.');
        return;
      }
      const headers = [
        'Date', 'Entry Time', 'Exit Time', 'Symbol', 'Segment', 'Product', 'Action',
        'Qty', 'Entry Price', 'Exit Price', 'Gross P&L', 'Brokerage', 'Taxes', 'Net P&L', 'Strategy', 'Notes'
      ];
      const sanitize = (v: unknown) => {
        let s = String(v ?? '');
        if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
        return `"${s.replace(/"/g, '""')}"`;
      };
      const rows = trades.map((t) => [
        t.date, t.entryTime, t.exitTime, t.symbol, t.segment, t.product, t.action,
        t.qty, t.entryPrice, t.exitPrice, t.grossPnL, t.brokerage, t.taxes, t.netPnL,
        t.strategy || '', t.notes || ''
      ]);
      const csv = [headers.map(sanitize).join(','), ...rows.map((r) => r.map(sanitize).join(','))].join('\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TradeDiary_TradeLogs_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${trades.length} trade logs to CSV!`);
    } catch {
      toast.error('Failed to export trade logs as CSV.');
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = async (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed && Array.isArray(parsed.trades)) {
            const overwrite = window.confirm("Are you sure you want to restore this JSON snapshot? This will replace your current data.");
            if (overwrite) {
              const guard = assertWriteAllowed(useTradeStore.getState().access, 'import_or_restore');
              if (!guard.allowed) return void toast.error(guard.reason || 'Read-Only Mode');
              const userId = sessionUser?.id;
              if (userId !== useTradeStore.getState().sessionUser?.id) throw new Error('Account changed.');
              if (parsed.trades.some((trade: Record<string, unknown>) =>
                !trade || typeof trade.symbol !== 'string' || !trade.symbol.trim() ||
                typeof trade.date !== 'string' || !trade.date || !Number.isFinite(Number(trade.qty)) ||
                !Number.isFinite(Number(trade.entryPrice)))) {
                throw new Error('Invalid trade in backup. Nothing was restored.');
              }
              const phrase = window.prompt('Type DELETE MY DATA to overwrite existing trades with this JSON backup:');
              if (phrase !== 'DELETE MY DATA') {
                toast.warning('Restore cancelled. Confirmation phrase did not match.');
                return;
              }
              const fields = {
                brokerAccounts: 'broker_accounts', bankAccounts: 'bank_accounts', brokerCharges: 'broker_charges',
                userName: 'user_name', userAvatar: 'user_avatar', capitalAdjustments: 'capital_adjustments',
                investments: 'investments', weeklyRetrospectives: 'weekly_retrospectives',
                bankTransactions: 'bank_transactions', subscriptionExpenses: 'subscription_expenses', noTradeDays: 'notradedays'
              };
              const metadata: Record<string, unknown> = {};
              for (const [field, key] of Object.entries(fields)) {
                const value = parsed[field];
                if (value == null || value === '') continue;
                const valid = field === 'userName' || field === 'userAvatar' ? typeof value === 'string'
                  : field === 'weeklyRetrospectives' ? typeof value === 'object' && !Array.isArray(value)
                  : Array.isArray(value);
                if (!valid) throw new Error('Invalid backup field: ' + field);
                metadata[key] = value;
              }
              await bulkImportTrades(parsed.trades, true, { confirmPhrase: phrase, metadata });
              toast.success("System database successfully restored!");
              window.location.reload();
            }
          } else {
            toast.error("Invalid backup JSON format.");
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Failed to restore snapshot file.');
        }
      };
    }
  };

  const handleParseImport = () => {
    if (!importPastedText.trim()) {
      toast.warning("Please paste or upload statement text first.");
      return;
    }

    try {
      let executions: ReturnType<typeof parseKotakNeoText> = [];
      let brokerName: Broker = 'Kotak Neo';
      if (importFormat === 'KotakNeo') {
        executions = parseKotakNeoText(importPastedText);
        brokerName = 'Kotak Neo';
      } else if (importFormat === 'Zerodha') {
        executions = parseZerodhaTradebook(importPastedText);
        brokerName = 'Zerodha';
      } else if (importFormat === 'Dhan') {
        executions = parseDhanTradebook(importPastedText);
        brokerName = 'Dhan';
      }

      if (executions.length === 0) {
        toast.warning(`No valid trade executions found for ${importFormat}. Make sure you copied or uploaded the tradebook file correctly.`);
        return;
      }
      const matched = matchExecutionsIntoTrades(executions, brokerName);
      setParsedImportTrades(matched);
      setIsReviewingImport(true);
    } catch (e) {
      toast.error("Parsing error: " + (e instanceof Error ? e.message : String(e)));
    }
  };

  const handleConfirmImport = async () => {
    if (parsedImportTrades.length === 0) return;
    const overwrite = csvImportMode === 'overwrite';
    try {
      if (overwrite) {
        const phrase = window.prompt('Overwrite mode replaces all existing trades. Type DELETE MY DATA to confirm:');
        if (phrase !== 'DELETE MY DATA') {
          toast.warning('Overwrite import cancelled.');
          return;
        }
        await bulkImportTrades(parsedImportTrades, true, { confirmPhrase: phrase });
      } else {
        await bulkImportTrades(parsedImportTrades, false);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Import failed.');
      return;
    }
    toast.success(`Successfully imported ${parsedImportTrades.length} trades into your diary!`);
    setIsImportModalOpen(false);
    setIsReviewingImport(false);
    setImportPastedText('');
    setParsedImportTrades([]);
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        setImportPastedText(event.target?.result as string || '');
      };
    }
  };

  return (
    <div ref={exitDialog} className="modal-overlay" style={{ zIndex: 3000 }}>
      <div 
        className="modal-content glass-card animate-fade-in" 
        style={{ 
          width: '840px', 
          maxWidth: '92vw', 
          height: '630px', 
          maxHeight: '90vh', 
          padding: 0, 
          display: 'flex', 
          flexDirection: 'column', 
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
          border: '1px solid var(--border-color-active)'
        }}
      >
        
        {/* Header */}
        <div 
          style={{ 
            padding: '16px 20px', 
            borderBottom: '1px solid var(--border-color)', 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            background: 'var(--surface-subtle)' 
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Settings size={18} color="var(--primary)" />
            <h2 style={{ fontSize: '1.08rem', fontWeight: 800, margin: 0, letterSpacing: '-0.01em', color: 'var(--text)' }}>
              Traders Settings & Master Profile
            </h2>
          </div>
          <button 
            onClick={onClose} 
            className="btn btn-secondary" 
            style={{ width: '28px', height: '28px', padding: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-hover)', border: 'none' }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Body Container */}
        <div style={{ display: 'flex', flexGrow: 1, overflow: 'hidden' }}>
          
          {/* Sidebar */}
          <div 
            style={{ 
              width: '210px', 
              borderRight: '1px solid var(--border-color)', 
              background: 'var(--surface-subtle)', 
              display: 'flex', 
              flexDirection: 'column', 
              gap: '6px', 
              padding: '16px', 
              flexShrink: 0 
            }}
          >
            <button 
              ref={activeTab === 'profile' ? slideSelection : undefined}
              onClick={() => setActiveTab('profile')} 
              className={`btn ${activeTab === 'profile' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px' }}
            >
              <User size={14} color="#3b82f6" />
              <span>Profile & Accounts</span>
            </button>

            <button 
              ref={activeTab === 'charges' ? slideSelection : undefined}
              onClick={() => setActiveTab('charges')} 
              className={`btn ${activeTab === 'charges' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px' }}
            >
              <Percent size={14} color="#ec4899" />
              <span>Charges Master</span>
            </button>

            <button 
              ref={activeTab === 'backup' ? slideSelection : undefined}
              onClick={() => setActiveTab('backup')} 
              className={`btn ${activeTab === 'backup' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px' }}
            >
              <Database size={14} color="#eab308" />
              <span>Backup & Spreadsheet</span>
            </button>

            <button 
              ref={activeTab === 'security' ? slideSelection : undefined}
              onClick={() => setActiveTab('security')} 
              className={`btn ${activeTab === 'security' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px' }}
            >
              <Lock size={14} color="#10b981" />
              <span>Security</span>
            </button>
            <button 
              type="button"
              ref={activeTab === 'data' ? slideSelection : undefined}
              onClick={() => setActiveTab('data')} 
              className={`btn ${activeTab === 'data' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px' }}
            >
              <Database size={14} />
              <span>Data</span>
            </button>
            <button 
              type="button"
              ref={activeTab === 'reference' ? slideSelection : undefined}
              onClick={() => setActiveTab('reference')} 
              className={`btn ${activeTab === 'reference' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px' }}
            >
              <BookOpen size={14} />
              <span>Reference data</span>
            </button>

            {ENABLE_GLOBAL_MARKETS && (
              <button
                type="button"
                ref={activeTab === 'perpetuals' ? slideSelection : undefined}
                onClick={() => setActiveTab('perpetuals')}
                className={`btn ${activeTab === 'perpetuals' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px' }}
              >
                <TrendingUp size={14} />
                <span>Perpetual Futures</span>
              </button>
            )}

            <div style={{ flexGrow: 1 }} />

            <button 
              ref={activeTab === 'danger' ? slideSelection : undefined}
              onClick={() => setActiveTab('danger')} 
              className={`btn ${activeTab === 'danger' ? 'btn-danger' : 'btn-secondary'}`}
              style={{ border: 'none', justifyContent: 'flex-start', fontSize: '0.8rem', padding: '8px 12px', gap: '8px', color: activeTab === 'danger' ? '#fff' : 'var(--color-loss)' }}
            >
              <ShieldAlert size={14} color="#ef4444" />
              <span>Danger Zone</span>
            </button>
          </div>

          {/* Content Area */}
          <div style={{ flexGrow: 1, padding: '20px', overflowY: 'auto', background: 'var(--surface-elevated)' }}>
            
            {/* TAB 1: Profile & Accounts */}
            {activeTab === 'profile' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                
                {/* UI Density Toggle (Compact vs Comfortable) */}
                <div className="glass-card" style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)' }}>Interface Density</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Adjust card &amp; table spacing (stored under UI-only key tdp_ui_density)</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {(['comfortable', 'compact'] as UiDensity[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setUiDensity(mode);
                          setStoredUiDensity(mode);
                        }}
                        className={`btn ${uiDensity === mode ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ padding: '6px 12px', fontSize: '0.76rem', textTransform: 'capitalize' }}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Risk Guard & Monthly Goal (stored under new tdp_* UI keys) */}
                <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)' }}>Risk Guard &amp; Monthly P&amp;L Goal</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Non-blocking daily risk warnings &amp; monthly progress bar (stored under tdp_risk_guard / tdp_monthly_goal)</div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: '10px' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Max Daily Loss (₹)</span>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="e.g. 5000"
                        value={riskGuard.maxDailyLoss ?? ''}
                        onChange={(e) => setRiskGuard((p) => ({ ...p, maxDailyLoss: e.target.value ? Number(e.target.value) : null }))}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Max Trades / Day</span>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="e.g. 5"
                        value={riskGuard.maxTradesPerDay ?? ''}
                        onChange={(e) => setRiskGuard((p) => ({ ...p, maxTradesPerDay: e.target.value ? Number(e.target.value) : null }))}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Max Daily Charges (₹)</span>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="e.g. 1000"
                        value={riskGuard.maxDailyCharges ?? ''}
                        onChange={(e) => setRiskGuard((p) => ({ ...p, maxDailyCharges: e.target.value ? Number(e.target.value) : null }))}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Monthly P&amp;L Target (₹)</span>
                      <input
                        type="number"
                        className="form-input"
                        placeholder="e.g. 50000"
                        value={monthlyGoalInput}
                        onChange={(e) => setMonthlyGoalInput(e.target.value)}
                      />
                    </label>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '6px 14px', fontSize: '0.76rem' }}
                      onClick={() => {
                        saveRiskGuardSettings(riskGuard);
                        saveMonthlyGoal(monthlyGoalInput ? Number(monthlyGoalInput) : null);
                        toast.success('Risk Guard & Monthly Goal saved!');
                      }}
                    >
                      Save Limits &amp; Goal
                    </button>
                  </div>
                </div>

                {/* Profile configurations */}
                <div className="glass-card" style={{ padding: '16px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '12px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <User size={14} color="var(--primary)" />
                    Profile Configurations
                  </h3>
                  
                  <form onSubmit={handleProfileSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
<div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginBottom: '16px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '16px', width: '100%' }}>
                      {/* Profile Photo Preview */}
                      <div style={{ position: 'relative', width: '64px', height: '64px', borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--primary)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-elevated)' }}>
                        {profileAvatarInput && profileAvatarInput.startsWith('data:image/') ? (
                          <img src={profileAvatarInput} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="profile preview" />
                        ) : (
                          <div style={{
                            width: '100%',
                            height: '100%',
                            background: 'linear-gradient(135deg, var(--primary) 0%, rgba(6, 182, 212, 0.4) 100%)',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '1.6rem'
                          }}>
                            {(profileNameInput || 'S').charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flex: 1, flexDirection: 'column', gap: '10px' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Display Name</label>
                          <input 
                            type="text" 
                            value={profileNameInput} 
                            onChange={(e) => setProfileNameInput(e.target.value)} 
                            className="form-input" 
                            placeholder="e.g. Sachin"
                            required 
                          />
                        </div>
                        
                        {/* Custom profile upload */}
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Upload Photo</label>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <input 
                              type="file" 
                              accept="image/*" 
                              onChange={handleCustomPicUpload} 
                              style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }} 
                            />
                            {profileAvatarInput && profileAvatarInput.startsWith('data:image/') && (
                              <button 
                                type="button" 
                                className="btn btn-secondary" 
                                style={{ padding: '2px 8px', fontSize: '0.65rem', color: 'var(--color-loss)', cursor: 'pointer' }}
                                onClick={() => setProfileAvatarInput('bull')}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          {customPicError && <div style={{ color: 'var(--color-loss)', fontSize: '0.62rem', marginTop: '2px' }}>{customPicError}</div>}
                        </div>
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: '14px' }}>
                      <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={useTwoRowHeader}
                          onChange={(e) => {
                            setUseTwoRowHeader(e.target.checked);
                            localStorage.setItem('traders_diary_two_row_header', e.target.checked ? 'true' : 'false');
                          }}
                          style={{ cursor: 'pointer', accentColor: 'var(--primary)' }}
                        />
                        <span>Use Traditional Top Header Layout (Uncheck for Modern Sidebar)</span>
                      </label>
                      <p style={{ fontSize: '0.65rem', color: 'var(--text-dim)', margin: '2px 0 0 20px' }}>
                        Unchecking switches to a modern left sidebar layout that utilizes screen side-space on wide displays.
                      </p>
                    </div>

                    <div className="form-group" style={{ marginBottom: '14px' }}>
                      <label className="form-label" style={{ fontSize: '0.75rem', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={isWeekendReminderEnabled}
                          onChange={(e) => {
                            setIsWeekendReminderEnabled(e.target.checked);
                            localStorage.setItem('traders_diary_weekend_reminder', e.target.checked ? 'true' : 'false');
                          }}
                          style={{ cursor: 'pointer', accentColor: 'var(--primary)' }}
                        />
                        <span>Weekend Notes & Mistakes Review Reminders</span>
                      </label>
                      <p style={{ fontSize: '0.65rem', color: 'var(--text-dim)', margin: '2px 0 0 20px' }}>
                        Show reminders and banners on Saturday & Sunday to review trade notes and execution mistakes.
                      </p>
                    </div>

                    <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start', padding: '6px 12px', fontSize: '0.75rem' }}>
                      <Save size={12} />
                      <span>Save Display Profile</span>
                    </button>
                  </form>
                </div>

                {/* Broker Accounts Panel */}
                <div className="glass-card" style={{ padding: '16px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Settings size={14} color="var(--primary)" />
                    Broker Accounts (Multiple Users)
                  </h3>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                    Configure multiple trading accounts under different brokers (e.g. Dhan-Sachin vs. Dhan-Wife).
                  </p>
                    <SelectionActions label={pickedBroker?.accountName} hint="Select a broker account"
                      disableDelete={brokerAccounts.length <= 1} remove={() => {
                        if (pickedBroker && confirm('Delete broker account ' + pickedBroker.accountName + '?')) deleteBrokerAccount(pickedBroker.id);
                      }} />
                  <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '6px', marginBottom: '12px', background: 'var(--surface-elevated)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'var(--surface-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '8px' }}>User/Account Name</th>
                          <th style={{ padding: '8px' }}>Broker</th>
                          <th style={{ padding: '8px' }}>Starting Capital</th>
                          <th style={{ padding: '8px' }}>Trading Start Date</th>
                          <th style={{ padding: '8px', textAlign: 'center' }}>Active</th>
                        </tr>
                      </thead>
                      <tbody>
                        {brokerAccounts.map((acc) => (
                          <tr key={acc.id} {...selectableRow(acc.id, pickedBrokerId, pickBroker)} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px', fontWeight: 600 }}>{acc.accountName}</td>
                            <td style={{ padding: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <BrokerLogoIcon broker={acc.broker} />
                            </td>
                            <td style={{ padding: '8px' }}>
                              <input 
                                type="number" 
                                value={acc.startingCapital} 
                                onChange={(e) => editBrokerAccount(acc.id, { startingCapital: parseFloat(e.target.value) || 0 })}
                                style={{ width: '90px', background: 'transparent', border: 'none', borderBottom: '1px dashed var(--border-color)', color: 'var(--text)', fontSize: '0.75rem', outline: 'none' }}
                              />
                            </td>
                            <td style={{ padding: '8px' }}>
                              <input 
                                type="date" 
                                value={acc.startDate || ''} 
                                onChange={(e) => editBrokerAccount(acc.id, { startDate: e.target.value || undefined })}
                                style={{ width: '120px', background: 'transparent', border: 'none', borderBottom: '1px dashed var(--border-color)', color: 'var(--text)', fontSize: '0.75rem', outline: 'none' }}
                                title="Date when trading started for this account"
                              />
                            </td>
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              <input 
                                type="checkbox" 
                                checked={acc.active} 
                                onChange={() => editBrokerAccount(acc.id, { active: !acc.active })}
                                style={{ accentColor: 'var(--primary)' }}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <form onSubmit={handleAddAccountSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'flex-end', background: 'var(--surface-subtle)', padding: '10px', borderRadius: '6px', border: '1px dashed var(--border-color)' }}>
                    <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '100px' }}>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Broker</label>
                      <select value={newAccBroker} onChange={(e) => setNewAccBroker(e.target.value as Broker)} className="form-select" style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px' }}>
                        {Object.keys(BROKER_LOGOS).map(name => (
                          <option key={name} value={name} {...brokerOption(name)}>{name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, flex: 2, minWidth: '120px' }}>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Account Holder Name</label>
                      <input type="text" value={newAccName} onChange={(e) => setNewAccName(e.target.value)} placeholder="e.g. Sachin / Wife" className="form-input" style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px' }} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '100px' }}>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Starting Capital</label>
                      <input type="number" value={newAccCapital} onChange={(e) => setNewAccCapital(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px' }} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '115px' }}>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Trading Start Date</label>
                      <input type="date" value={newAccStartDate} onChange={(e) => setNewAccStartDate(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px' }} />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ height: '28px', padding: '0 10px', fontSize: '0.72rem' }}>
                      <Plus size={12} />
                      <span>Add</span>
                    </button>
                  </form>
                </div>

                {/* Bank Accounts Panel */}
                <div className="glass-card" style={{ padding: '16px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <IndianRupee size={14} color="var(--primary)" />
                    Linked Bank Accounts (Double-Entry Ledger)
                  </h3>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                    Manage multiple bank accounts. Adjusting capital will trigger opposite transactional flows in these bank statements.
                  </p>
                    <SelectionActions label={pickedBank && pickedBank.bankName + ' · ' + pickedBank.accountHolderName}
                      hint="Select a bank account" disableDelete={bankAccounts.length <= 1} remove={() => {
                        if (pickedBank && confirm('Delete bank account ' + pickedBank.bankName + ' for ' + pickedBank.accountHolderName + '?')) deleteBankAccount(pickedBank.id);
                      }} />
                  <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '6px', marginBottom: '12px', background: 'var(--surface-elevated)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'var(--surface-subtle)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '8px' }}>Bank Name</th>
                          <th style={{ padding: '8px' }}>Holder Name</th>
                          <th style={{ padding: '8px' }}>Starting Balance</th>
                          <th style={{ padding: '8px', textAlign: 'center' }}>Active</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bankAccounts.map((bank) => (
                          <tr key={bank.id} {...selectableRow(bank.id, pickedBankId, pickBank)} style={{ borderBottom: '1px solid var(--border-color)' }}>
                            <td style={{ padding: '8px', fontWeight: 600 }}>
                              <BankLogoBadge bankName={bank.bankName} />
                            </td>
                            <td style={{ padding: '8px' }}>{bank.accountHolderName}</td>
                            <td style={{ padding: '8px' }}>
                              <input 
                                type="number" 
                                value={bank.startingBalance} 
                                onChange={(e) => editBankAccount(bank.id, { startingBalance: parseFloat(e.target.value) || 0 })}
                                style={{ width: '90px', background: 'transparent', border: 'none', borderBottom: '1px dashed var(--border-color)', color: 'var(--text)', fontSize: '0.75rem', outline: 'none' }}
                              />
                            </td>
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              <input 
                                type="checkbox" 
                                checked={bank.active} 
                                onChange={() => editBankAccount(bank.id, { active: !bank.active })}
                                style={{ accentColor: 'var(--primary)' }}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <form onSubmit={handleAddBankSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'flex-end', background: 'var(--surface-subtle)', padding: '10px', borderRadius: '6px', border: '1px dashed var(--border-color)' }}>
                    <div className="form-group" style={{ marginBottom: 0, flex: 1.5, minWidth: '100px' }}>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Bank Name (e.g. SBI, HDFC)</label>
                      <input type="text" value={newBankName} onChange={(e) => setNewBankName(e.target.value)} placeholder="e.g. SBI" className="form-input" style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px' }} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, flex: 1.5, minWidth: '120px' }}>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Holder Name</label>
                      <input type="text" value={newBankHolder} onChange={(e) => setNewBankHolder(e.target.value)} placeholder="e.g. Sachin" className="form-input" style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px' }} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '90px' }}>
                      <label style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Starting Bal</label>
                      <input type="number" value={newBankBalance} onChange={(e) => setNewBankBalance(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px' }} required />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ height: '28px', padding: '0 10px', fontSize: '0.72rem' }}>
                      <Plus size={12} />
                      <span>Add Bank</span>
                    </button>
                  </form>
                </div>

                {/* Financial Years Lock Manager */}
                <div className="glass-card" style={{ padding: '16px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldAlert size={14} color="var(--primary)" />
                    Financial Years Data Locking (Security Safeguard)
                  </h3>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                    Lock historical financial years to prevent accidental deletions, edits, or modifications. Lock status can be toggled with confirmation.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {['FY 2026-27'].map((fy) => {
                      const isLocked = lockedFYs.includes(fy);
                      return (
                        <div 
                          key={fy} 
                          style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            alignItems: 'center', 
                            padding: '8px 12px', 
                            background: 'var(--surface-subtle)', 
                            border: '1px solid var(--border-color)', 
                            borderRadius: '8px' 
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: '0.78rem', color: 'var(--text-main)' }}>{fy}</strong>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginLeft: '8px' }}>
                              {isLocked ? '🔒 Locked (Read-Only)' : '🔓 Unlocked (Editable)'}
                            </span>
                          </div>
                          
                          <button
                            type="button"
                            className={`btn ${isLocked ? 'btn-secondary' : 'btn-danger'}`}
                            style={{ 
                              padding: '4px 10px', 
                              fontSize: '0.7rem', 
                              height: '26px',
                              borderRadius: '6px',
                              border: 'none',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                            onClick={() => {
                              if (isLocked) {
                                if (window.confirm(`Are you sure you want to UNLOCK editing for ${fy}? Editing old logs might affect your past tax data. Proceed with caution.`)) {
                                  toggleLockFY(fy);
                                }
                              } else {
                                if (window.confirm(`Are you sure you want to LOCK editing for ${fy}? This will protect all trades and adjustments logged in this year from edits or deletes.`)) {
                                  toggleLockFY(fy);
                                }
                              }
                            }}
                          >
                            {isLocked ? 'Unlock Year' : 'Lock Year'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Broker Charges Configuration Master */}
            {activeTab === 'charges' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="glass-card" style={{ padding: '16px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Percent size={14} color="var(--primary)" />
                    Broker Charges Master Configurations
                  </h3>
                  <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                    Customize brokerage rates for each broker to automate charge estimations on trades. Rates can be adjusted anytime as rules evolve.
                  </p>

                  <div style={{ display: 'flex', gap: '16px', alignItems: 'stretch' }}>
                    
                    {/* Left: Broker list */}
                    <div style={{ width: '150px', display: 'flex', flexDirection: 'column', gap: '4px', borderRight: '1px solid var(--border-color)', paddingRight: '12px', flexShrink: 0 }}>
                      {['Zerodha', 'Groww', 'Angel One', 'Upstox', 'Fyers', 'Dhan', 'Kotak Neo', 'Other'].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => handleBrokerChargesChange(b as Broker)}
                          className={`btn ${selectedChargesBroker === b ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ border: 'none', justifyContent: 'flex-start', padding: '6px 10px', fontSize: '0.72rem', height: '28px' }}
                        >
                          <img src={BROKER_LOGOS[b]} alt="" className="broker-charge-icon" />
                          {b}
                        </button>
                      ))}
                    </div>

                    {/* Right: Selected Broker Overrides Form */}
                    <form onSubmit={handleSaveCharges} style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '0.8rem', color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {selectedChargesBroker} Fee Structure
                      </h4>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        
                        {/* Equity Delivery */}
                        <div style={{ background: 'var(--surface-subtle)', padding: '10px', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-main)', display: 'block', marginBottom: '8px' }}>Equity Delivery</span>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                              <label style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Rate (%)</label>
                              <input type="number" step="0.001" value={deliveryRate} onChange={(e) => setDeliveryRate(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.75rem', padding: '2px 6px' }} />
                            </div>
                            <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                              <label style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Max Cap (₹)</label>
                              <input type="number" value={deliveryMax} onChange={(e) => setDeliveryMax(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.75rem', padding: '2px 6px' }} />
                            </div>
                          </div>
                        </div>

                        {/* Equity Intraday */}
                        <div style={{ background: 'var(--surface-subtle)', padding: '10px', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-main)', display: 'block', marginBottom: '8px' }}>Equity Intraday</span>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                              <label style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Rate (%)</label>
                              <input type="number" step="0.001" value={intradayRate} onChange={(e) => setIntradayRate(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.75rem', padding: '2px 6px' }} />
                            </div>
                            <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                              <label style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Max Cap (₹)</label>
                              <input type="number" value={intradayMax} onChange={(e) => setIntradayMax(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.75rem', padding: '2px 6px' }} />
                            </div>
                          </div>
                        </div>

                        {/* Options Flat Fee */}
                        <div style={{ background: 'var(--surface-subtle)', padding: '10px', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-main)', display: 'block', marginBottom: '8px' }}>F&O Options</span>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Flat Fee per order (₹)</label>
                            <input type="number" value={optionsFlat} onChange={(e) => setOptionsFlat(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.75rem', padding: '2px 6px' }} />
                          </div>
                        </div>

                        {/* Futures Rates */}
                        <div style={{ background: 'var(--surface-subtle)', padding: '10px', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-main)', display: 'block', marginBottom: '8px' }}>F&O Futures / General</span>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                              <label style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Rate (%)</label>
                              <input type="number" step="0.001" value={futuresRate} onChange={(e) => setFuturesRate(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.75rem', padding: '2px 6px' }} />
                            </div>
                            <div className="form-group" style={{ marginBottom: 0, flex: 1 }}>
                              <label style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Max Cap (₹)</label>
                              <input type="number" value={futuresMax} onChange={(e) => setFuturesMax(e.target.value)} className="form-input" style={{ height: '28px', fontSize: '0.75rem', padding: '2px 6px' }} />
                            </div>
                          </div>
                        </div>

                      </div>

                      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start', padding: '6px 14px', fontSize: '0.75rem', marginTop: '6px' }}>
                        <Save size={12} />
                        <span>Save Broker Charges Override</span>
                      </button>
                    </form>
                  </div>
                </div>

                {/* Indian Tax Engine Info card */}
                <div className="glass-card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: '8px', background: 'var(--surface-subtle)' }}>
                  <HelpCircle size={15} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-main)', display: 'block', marginBottom: '2px' }}>Regulatory Calculations</span>
                    <p style={{ margin: 0, fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: '1.3' }}>
                      In addition to your customized brokerage rates, the system dynamically calculates standard Indian government levies (STT/CTT, GST @ 18% on brokerage+tx fee, Exchange Tx charges, Stamp Duty, and SEBI Turnover fees) based on the asset segment.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Backup & Spreadsheet */}
            {activeTab === 'backup' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Cloud Database Synchronization */}
                <div className="glass-card" style={{ padding: '20px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '10px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Database size={16} color="var(--primary)" />
                    Cloud Database Synchronization
                  </h3>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '14px', lineHeight: '1.4' }}>
                    Synchronize your local diary data (trades, investments, bank logs, settings, and subscription logs) directly with your online Supabase cloud database.
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                    <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-win)', boxShadow: '0 0 8px var(--color-win)' }} />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-main)', fontWeight: 600 }}>Sync Status: Connected to Cloud</span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button 
                      type="button" 
                      className="btn btn-primary" 
                      onClick={async () => {
                        if (window.confirm("Are you sure you want to pull all data from the cloud? This will overwrite your local storage data with the online database (trades, investments, bank logs, and subscription logs).")) {
                          const success = await useTradeStore.getState().pullTradesFromCloud();
                          if (success) {
                            toast.success("Successfully synchronized and pulled all online data from Supabase cloud database to local diary!");
                            window.location.reload();
                          } else {
                            toast.error("Failed to sync. Please ensure you are logged in and connected to the internet.");
                          }
                        }
                      }} 
                      style={{ fontSize: '0.75rem', height: '32px' }}
                    >
                      <Download size={13} />
                      <span>Pull Online Logs to Local</span>
                    </button>

                    <button 
                      type="button" 
                      className="btn btn-secondary" 
                      onClick={async () => {
                        const guard = assertWriteAllowed(useTradeStore.getState().access, 'import_or_restore');
                        if (!guard.allowed) return void toast.error(guard.reason || 'Read-Only Mode');
                        if (window.confirm("Are you sure you want to push all local data to the cloud? This will overwrite the online database with your current local data.")) {
                          const state = useTradeStore.getState();
                          try {
                            if (!state.sessionUser) throw new Error('Session expired.');
                            await syncTradeBatch(state.sessionUser.id, state.trades, 'push', {
                              investments: state.investments, capital_adjustments: state.capitalAdjustments,
                              setups: state.setups, weekly_retrospectives: state.weeklyRetrospectives,
                              broker_accounts: state.brokerAccounts, bank_accounts: state.bankAccounts,
                              broker_charges: state.brokerCharges, subscription_expenses: state.subscriptionExpenses,
                              bank_transactions: state.bankTransactions
                            });
                            toast.success("Successfully pushed all local logs, trades, and configurations to Supabase cloud database!");
                          } catch (e) {
                            toast.error("Sync push failed: " + (e instanceof Error ? e.message : String(e)));
                          }
                        }
                      }} 
                      style={{ fontSize: '0.75rem', height: '32px', border: '1px solid var(--border-color)' }}
                    >
                      <Upload size={13} />
                      <span>Push Local Logs to Cloud</span>
                    </button>
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '20px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '10px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Database size={16} color="var(--primary)" />
                    Database Snapshots (JSON)
                  </h3>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '14px', lineHeight: '1.4' }}>
                    Export a full snapshot file of your trading accounts, bank balances, setups, and diary history to restore or migrate browsers.
                  </p>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button type="button" className="btn btn-primary" onClick={handleExportBackup} style={{ fontSize: '0.75rem', height: '32px' }}>
                      <Download size={13} />
                      <span>Export JSON Snapshot</span>
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => document.getElementById('modal-json-file')?.click()} style={{ fontSize: '0.75rem', height: '32px' }}>
                      <Upload size={13} />
                      <span>Restore JSON File</span>
                    </button>
                    <input id="modal-json-file" type="file" accept=".json" onChange={handleImportBackup} style={{ display: 'none' }} />
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '20px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '10px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Percent size={16} color="var(--color-win)" />
                    Excel/CSV Spreadsheet Logs Sync
                  </h3>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                    Bulk import trade logs from CSV spreadsheets. Download our template first to align column names.
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.75rem', padding: '10px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)', borderRadius: '6px', width: 'fit-content', marginBottom: '14px' }}>
                    <span style={{ color: 'var(--text-dim)', fontWeight: 650 }}>Import Mode:</span>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                      <input type="radio" name="modalCsvMode" checked={csvImportMode === 'append'} onChange={() => setCsvImportMode('append')} style={{ accentColor: 'var(--primary)' }} />
                      <span>Append</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                      <input type="radio" name="modalCsvMode" checked={csvImportMode === 'overwrite'} onChange={() => setCsvImportMode('overwrite')} style={{ accentColor: 'var(--color-loss)' }} />
                      <span style={{ color: csvImportMode === 'overwrite' ? 'var(--color-loss)' : 'inherit' }}>Overwrite</span>
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-primary" onClick={handleExportCSV} style={{ fontSize: '0.75rem', height: '32px' }}>
                      <Download size={13} />
                      <span>Export Logs (CSV)</span>
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={() => setIsImportModalOpen(true)} style={{ fontSize: '0.75rem', height: '32px' }}>
                      <Upload size={13} />
                      <span>Bulk Import / Auto-Match Statements</span>
                    </button>
                  </div>
                </div>

                {/* Restore from safety snapshot */}
                <div className="glass-card" style={{ padding: '20px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldAlert size={16} color="#10b981" />
                    Restore from safety snapshot
                  </h3>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '12px', lineHeight: '1.4' }}>
                    Automatic daily snapshots captured on app startup (last 7 days kept). Restoring replaces local storage keys after confirmation.
                  </p>
                  {safetySnapshots.length === 0 ? (
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', padding: '10px', borderRadius: '6px', background: 'var(--surface-elevated)' }}>
                      No safety snapshots found yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {safetySnapshots.map((snap) => (
                        <div
                          key={snap.key}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '8px',
                            padding: '10px 12px',
                            borderRadius: '8px',
                            background: 'var(--surface-elevated)',
                            border: '1px solid var(--border-color)',
                          }}
                        >
                          <div style={{ fontSize: '0.72rem' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{snap.date}</div>
                            <div style={{ color: 'var(--text-dim)', fontSize: '0.68rem' }}>
                              Trades: {snap.counts.trades} | Bank: {snap.counts.bankTransactions} | Subs: {snap.counts.subscriptions} | Accounts: {snap.counts.brokerAccounts}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ fontSize: '0.72rem', height: '28px', padding: '0 10px' }}
                            onClick={() => {
                              const phrase = window.prompt(`Restore snapshot ${snap.date}? Type DELETE MY DATA to confirm:`);
                              if (phrase !== 'DELETE MY DATA') {
                                toast.warning('Snapshot restore cancelled.');
                                return;
                              }
                              try {
                                const current = useTradeStore.getState();
                                if (current.sessionUser?.id !== sessionUser?.id || !assertWriteAllowed(current.access, 'import_or_restore').allowed) {
                                  throw new Error('Restore unavailable for this account.');
                                }
                                restoreFromSafetySnapshot(snap.key, { confirmPhrase: phrase }, localStorage, sessionUser?.id);
                                sessionStorage.setItem('tdp_local_restore_' + sessionUser?.id, '1');
                                toast.success(`Restored safety snapshot (${snap.date}). Reloading...`);
                                window.location.reload();
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : 'Failed to restore snapshot.');
                              }
                            }}
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: Security (2FA + Multi-Device + RLS SQL) */}
            {activeTab === 'security' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <TwoFactorSettings />
                <DeviceSessionSettings />
                <div className="glass-card" style={{ padding: '20px', border: '1px solid rgba(16, 185, 129, 0.28)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                    <h3 style={{ fontSize: '0.92rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <Lock size={16} color="#10b981" />
                      Supabase Row-Level Security (RLS) Migration
                    </h3>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: '0.75rem', height: '32px' }}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(rlsMigrationSql);
                          toast.success('RLS SQL copied to clipboard!');
                        } catch {
                          toast.error('Failed to copy SQL.');
                        }
                      }}
                    >
                      <Copy size={13} />
                      <span>Copy SQL</span>
                    </button>
                  </div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--profit)', fontWeight: 600, marginBottom: '12px' }}>
                    तुमचा डेटा सुरक्षित ठेवण्यासाठी हा SQL कोड Supabase Dashboard → SQL Editor मध्ये पेस्ट करून Run करा.
                  </p>
                  <pre
                    style={{
                      margin: 0,
                      padding: '12px',
                      borderRadius: '8px',
                      background: 'var(--bg)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      fontSize: '0.7rem',
                      fontFamily: 'var(--font-mono)',
                      overflowX: 'auto',
                      maxHeight: '320px',
                      lineHeight: 1.45,
                    }}
                  >
                    {rlsMigrationSql}
                  </pre>
                </div>
              </div>
            )}

            {/* TAB: Data (1-Click Export + Latest Safety Snapshot) */}
            {activeTab === 'data' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="glass-card" style={{ padding: '20px', border: '1px solid rgba(56, 189, 248, 0.28)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '10px' }}>
                    <h3 style={{ fontSize: '0.92rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <Database size={16} color="#38bdf8" />
                      Export All Local Data (JSON)
                    </h3>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleExportBackup}
                      style={{ fontSize: '0.78rem', height: '34px' }}
                    >
                      <Download size={14} />
                      <span>Download Full JSON</span>
                    </button>
                  </div>
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                    Downloads a complete, portable JSON backup of your trades, bank ledger, broker accounts, strategies, notes, and settings from this browser.
                  </p>
                </div>

                <div className="glass-card" style={{ padding: '20px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 10px 0', color: 'var(--text-main)' }}>
                    Latest Automatic Safety Snapshot
                  </h3>
                  {safetySnapshots.length === 0 ? (
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: 0 }}>
                      No daily safety snapshots recorded yet. A snapshot is automatically saved once per day on app load.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                      <div style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                        Latest Snapshot: {safetySnapshots[0].date} ({new Date(safetySnapshots[0].createdAt).toLocaleString()})
                      </div>
                      <div style={{ color: 'var(--text-muted)', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span>Trades: <strong>{safetySnapshots[0].counts.trades}</strong></span>
                        <span>Bank Entries: <strong>{safetySnapshots[0].counts.bankTransactions}</strong></span>
                        <span>Subscriptions: <strong>{safetySnapshots[0].counts.subscriptions}</strong></span>
                        <span>Accounts: <strong>{safetySnapshots[0].counts.brokerAccounts}</strong></span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        Total daily snapshots stored: {safetySnapshots.length} (restore available in Backup &amp; Spreadsheet tab).
                      </div>
                    </div>
                  )}
                </div>

                {(() => {
                  let totalBytes = 0;
                  try {
                    for (let i = 0; i < localStorage.length; i += 1) {
                      const key = localStorage.key(i);
                      if (!key) continue;
                      const val = localStorage.getItem(key) ?? '';
                      totalBytes += (key.length + val.length) * 2;
                    }
                  } catch {
                    totalBytes = 0;
                  }
                  const usedMb = totalBytes / (1024 * 1024);
                  const isHighUsage = usedMb > 3;
                  const pct = Math.min(100, Math.round((usedMb / 5) * 100));
                  return (
                    <div
                      className="glass-card"
                      style={{
                        padding: '18px 20px',
                        border: isHighUsage
                          ? '1px solid rgba(245, 158, 11, 0.45)'
                          : '1px solid var(--border-color)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
                          Browser Storage Usage (Read-Only)
                        </h3>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: isHighUsage ? '#fbbf24' : 'var(--text-muted)' }}>
                          {usedMb.toFixed(2)} MB / ~5.00 MB ({pct}%)
                        </span>
                      </div>
                      <div style={{ width: '100%', height: '6px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.16)', overflow: 'hidden', marginBottom: '8px' }}>
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            background: isHighUsage ? '#f59e0b' : '#38bdf8',
                            borderRadius: '999px',
                          }}
                        />
                      </div>
                      <p style={{ fontSize: '0.74rem', color: isHighUsage ? '#fbbf24' : 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                        {isHighUsage
                          ? 'Warning: Browser localStorage exceeds 3 MB. Export a JSON backup above and clear old safety snapshots if needed.'
                          : 'Healthy storage headroom. All local keys remain untouched and read-only during inspection.'}
                      </p>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* TAB: Reference Data (Official Sourced Rates, Lots, Expiries) */}
            {activeTab === 'reference' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="glass-card" style={{ padding: '14px 18px', border: '1px solid rgba(245, 158, 11, 0.35)', background: 'rgba(245, 158, 11, 0.06)' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--warning)', fontWeight: 600 }}>
                    टिप: कर (Tax) भरण्यापूर्वी किंवा मोठ्या ट्रेडपूर्वी अधिकृत NSE/BSE/Broker संकेतस्थळावर दर तपासून घ्या. जिथे &quot;Needs verification&quot; लिहिले आहे, ते दर अद्याप अधिकृत पानावरून घेतलेले नाहीत.
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '18px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 10px 0', color: 'var(--text-main)' }}>
                    Official Statutory Tax &amp; Exchange Rates
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', fontSize: '0.75rem' }}>
                    <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>F&amp;O Options STT (Sell)</div>
                      <div style={{ color: 'var(--accent-light)', fontWeight: 600 }}>{(STATUTORY_RATES.foOptions.sttSellRate.value * 100).toFixed(3)}%</div>
                      <a href={STATUTORY_RATES.foOptions.sttSellRate.sourceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--text-muted)', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        Source ({STATUTORY_RATES.foOptions.sttSellRate.fetchedAt}) <ExternalLink size={10} />
                      </a>
                    </div>
                    <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>F&amp;O Futures STT (Sell)</div>
                      <div style={{ color: 'var(--accent-light)', fontWeight: 600 }}>{(STATUTORY_RATES.foFutures.sttSellRate.value * 100).toFixed(3)}%</div>
                      <a href={STATUTORY_RATES.foFutures.sttSellRate.sourceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--text-muted)', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        Source ({STATUTORY_RATES.foFutures.sttSellRate.fetchedAt}) <ExternalLink size={10} />
                      </a>
                    </div>
                    <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>Equity Intraday STT (Sell)</div>
                      <div style={{ color: 'var(--accent-light)', fontWeight: 600 }}>{(STATUTORY_RATES.equityIntraday.sttSellRate.value * 100).toFixed(4)}%</div>
                      <a href={STATUTORY_RATES.equityIntraday.sttSellRate.sourceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--text-muted)', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        Source ({STATUTORY_RATES.equityIntraday.sttSellRate.fetchedAt}) <ExternalLink size={10} />
                      </a>
                    </div>
                    <div style={{ padding: '10px', borderRadius: '8px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>SEBI Fee &amp; GST</div>
                      <div style={{ color: 'var(--accent-light)', fontWeight: 600 }}>₹10/Cr + {(STATUTORY_RATES.gstRate.value * 100).toFixed(0)}% GST</div>
                      <a href={STATUTORY_RATES.gstRate.sourceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--text-muted)', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                        Source ({STATUTORY_RATES.gstRate.fetchedAt}) <ExternalLink size={10} />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '18px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 10px 0', color: 'var(--text-main)' }}>
                    Broker Schedules &amp; Verification Status
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.75rem' }}>
                    {Object.entries(OFFICIAL_BROKER_SCHEDULES).map(([broker, sched]) => (
                      <div key={broker} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '6px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{broker}</span>
                        {sched.sourceUrl ? (
                          <a href={sched.sourceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--profit)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            Options ₹{sched.optionsFlatFee ?? '—'} · Verified ({sched.fetchedAt}) <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span style={{ color: 'var(--warning)' }}>Needs verification / Not fetched</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '18px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, margin: '0 0 10px 0', color: 'var(--text-main)' }}>
                    Index Lot Sizes &amp; Expiry Rules
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px', fontSize: '0.74rem', marginBottom: '12px' }}>
                    {OFFICIAL_LOT_SIZES.map((entry) => (
                      <div key={entry.symbolRoot} style={{ padding: '8px 10px', borderRadius: '6px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{entry.symbolRoot}</div>
                        {entry.lotSize !== null ? (
                          <div style={{ color: 'var(--accent-light)' }}>Lot: {entry.lotSize} (from {entry.effectiveFrom})</div>
                        ) : (
                          <div style={{ color: 'var(--warning)' }}>Needs verification / Not fetched</div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.72rem' }}>
                    {OFFICIAL_EXPIRY_RULES.map((rule) => {
                      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
                      return (
                        <a
                          key={rule.symbolRoot}
                          href={rule.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={{ padding: '5px 9px', borderRadius: '6px', background: 'var(--surface-subtle)', border: '1px solid var(--border-color)', color: 'var(--text-muted)', textDecoration: 'none' }}
                        >
                          <strong style={{ color: 'var(--text-main)' }}>{rule.symbolRoot}</strong> ({rule.exchange}): {days[rule.expiryDayOfWeek]} ({rule.hasWeekly ? 'Weekly + Monthly' : 'Monthly'})
                        </a>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: Perpetual Futures Master Setup */}
            {ENABLE_GLOBAL_MARKETS && activeTab === 'perpetuals' && (
              <GlobalMarketsSettingsTab />
            )}

            {/* TAB 4: Danger Zone */}
            {activeTab === 'danger' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                
                {/* Year-End Rollover & Lock Card */}
                <div className="glass-card" style={{ padding: '20px', border: '1.5px solid var(--primary)', background: 'var(--primary-glow)' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Database size={16} color="var(--primary)" />
                    Year-End Rollover & FY Close
                  </h3>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '14px', lineHeight: '1.4' }}>
                    This will close the active Financial Year, carry forward the capital balances of all active broker accounts to the next Financial Year as opening deposits, and automatically lock the completed year from future edits.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-main)' }}>Select Year to Close:</span>
                      <select 
                        value={yeSelectedFY} 
                        onChange={(e) => setYeSelectedFY(e.target.value)} 
                        className="form-select" 
                        style={{ height: '28px', fontSize: '0.72rem', padding: '2px 8px', maxWidth: '120px' }}
                      >
                        <option value="FY 2026-27">FY 2026-27</option>
                      </select>
                      
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ height: '28px', fontSize: '0.72rem', padding: '0 12px' }}
                        onClick={() => {
                          const match = yeSelectedFY.match(/FY (\d{4})/);
                          if (!match) return;
                          const startYear = parseInt(match[1], 10);
                          const nextYear = startYear + 1;
                          const nextYearStr = `FY ${nextYear}-${(nextYear + 1).toString().slice(-2)}`;

                          // Perform carry forward rollover for each active broker account
                          const activeAccounts = brokerAccounts.filter(a => a.active);
                          if (activeAccounts.length === 0) {
                            toast.warning("No active broker accounts found to perform rollover.");
                            return;
                          }

                          if (window.confirm(`[STEP 1/2] Are you sure you want to perform the Year-End Rollover for ${yeSelectedFY}? This will calculate the closing balances of all ${activeAccounts.length} active broker accounts and carry them forward to ${nextYearStr}.`)) {
                            if (window.confirm(`[STEP 2/2] Final Confirmation: Do you want to proceed and LOCK editing for ${yeSelectedFY}? Once completed, past records of this year cannot be modified unless explicitly unlocked.`)) {
                              
                              // Perform rollover for each account
                              activeAccounts.forEach(acc => {
                                // Filter trades by FY and broker account
                                const accTrades = trades.filter(t => t.brokerAccountId === acc.id);
                                const fyTrades = filterTradesByFY(accTrades, yeSelectedFY);
                                const accNetPnL = fyTrades.reduce((sum, t) => sum + t.netPnL, 0);

                                // Adjustments
                                const accAdjustments = capitalAdjustments.filter(a => {
                                  const matchFY = filterTradesByFY([a], yeSelectedFY).length > 0;
                                  return matchFY && a.brokerAccountId === acc.id;
                                });
                                const accNetAdj = accAdjustments.reduce((sum, a) => a.type === 'DEPOSIT' ? sum + a.amount : sum - a.amount, 0);

                                const endingBalance = acc.startingCapital + accNetPnL + accNetAdj;
                                const nextFYDate = `${nextYear}-04-01`;

                                // Delete duplicate rollover if exists
                                const existing = capitalAdjustments.find(a => 
                                  a.date === nextFYDate && 
                                  a.notes?.startsWith("Rollover Carry-Forward") &&
                                  a.brokerAccountId === acc.id
                                );
                                if (existing) {
                                  useTradeStore.getState().deleteCapitalAdjustment(existing.id);
                                }

                                // Log carry forward deposit
                                useTradeStore.getState().addCapitalAdjustment({
                                  date: nextFYDate,
                                  time: "09:00",
                                  type: 'DEPOSIT',
                                  amount: Math.round(endingBalance * 100) / 100,
                                  notes: `Rollover Carry-Forward from ${yeSelectedFY}`,
                                  broker: acc.broker,
                                  brokerAccountId: acc.id
                                });
                              });

                              // Lock the year
                              if (!lockedFYs.includes(yeSelectedFY)) {
                                toggleLockFY(yeSelectedFY);
                              }

                              toast.success(`Successfully completed Year-End process for ${yeSelectedFY}! Closing balances have been carried forward to ${nextYearStr} opening capital, and the year ${yeSelectedFY} is now locked.`);
                            }
                          }
                        }}
                      >
                        Run Year-End Process
                      </button>
                    </div>
                  </div>
                </div>

                <div className="glass-card" style={{ padding: '20px', border: '1.5px solid rgba(239, 68, 68, 0.25)', background: 'rgba(239, 68, 68, 0.02)' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '8px', color: 'var(--color-loss)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldAlert size={16} color="var(--color-loss)" />
                    System Reset Danger Zone
                  </h3>
                  <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '14px', lineHeight: '1.4' }}>
                    Resetting will wipe all trades, weekly retrospectives, setups, adjustments, and preferences, restoring original guest mock data. This is irreversible.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-main)' }}>To confirm, type <strong style={{ color: 'var(--color-loss)' }}>RESET</strong>:</span>
                      <input 
                        type="text" 
                        value={resetConfirmInput} 
                        onChange={(e) => setResetConfirmInput(e.target.value)} 
                        placeholder="Type DELETE MY DATA"
                        className="form-input" 
                        style={{ maxWidth: '170px', height: '28px', fontSize: '0.78rem', borderColor: resetConfirmInput === 'DELETE MY DATA' ? 'var(--color-loss)' : 'var(--border-color)' }}
                      />
                      <button 
                        type="button" 
                        className="btn btn-danger" 
                        disabled={!import.meta.env.DEV || resetConfirmInput !== 'DELETE MY DATA'}
                        onClick={() => {
                          if (window.confirm('Wipe local DEV storage and restore mock data?')) {
                            resetToMockData({ confirmPhrase: resetConfirmInput });
                            setResetConfirmInput('');
                            toast.info('System reset successfully completed.');
                            onClose();
                          }
                        }}
                        style={{ opacity: import.meta.env.DEV && resetConfirmInput === 'DELETE MY DATA' ? 1 : 0.5, cursor: import.meta.env.DEV && resetConfirmInput === 'DELETE MY DATA' ? 'pointer' : 'not-allowed', height: '28px', fontSize: '0.75rem' }}
                      >
                        <Trash2 size={12} />
                        <span>{import.meta.env.DEV ? 'Confirm Reset Database' : 'Disabled in Production'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* SaaS Account Details */}
                <div className="glass-card" style={{ padding: '20px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '12px', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <User size={16} color="var(--primary)" />
                    Active SaaS Account Details
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px' }}>
                      <span>Email:</span>
                      <strong style={{ color: 'var(--text-main)' }}>{sessionUser?.email || 'Guest Session'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '6px' }}>
                      <span>User ID:</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--text-main)' }}>{sessionUser?.id || 'N/A'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px' }}>
                      <span>Sync Provider:</span>
                      <span style={{ color: 'var(--text-main)' }}>{sessionUser?.app_metadata?.provider || 'None (Local Cache)'}</span>
                    </div>
                    {sessionUser && (
                      <button 
                        type="button" 
                        className="btn btn-danger" 
                        onClick={() => { if (window.confirm('Sign out?')) { signOutUser(); onClose(); } }}
                        style={{ width: '100%', justifyContent: 'center', marginTop: '6px' }}
                      >
                        <span>Sign Out of Account</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
            
          </div>
        </div>
      </div>

      {/* Interactive Statement Importer Modal Overlay */}
      {isImportModalOpen && (
        <div ref={exitDialog} className="modal-overlay" style={{ zIndex: 4000, background: 'rgba(0,0,0,0.7)', position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="modal-content glass-card animate-fade-in" style={{ width: '780px', maxWidth: '92vw', height: '520px', maxHeight: '85vh', padding: '24px', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid var(--border-color-active)', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
            
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                  <Upload size={18} color="var(--primary)" />
                  Kotak Neo Excel / CSV Statement Importer
                </h3>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                  Paste raw text copied directly from your Kotak Neo Excel/CSV transaction statements. We will auto-match buys and sells.
                </p>
              </div>
              <button type="button" onClick={() => { setIsImportModalOpen(false); setIsReviewingImport(false); }} style={{ background: 'none', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: '4px' }}>
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              
              {!isReviewingImport ? (
                <>
                  <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-dim)' }}>Select Format:</span>
                      <select value={importFormat} onChange={(e) => setImportFormat(e.target.value as typeof importFormat)} className="form-select" style={{ fontSize: '0.75rem', height: '32px', padding: '4px 8px' }}>
                        <option value="Zerodha" {...brokerOption('Zerodha')}>Zerodha Tradebook CSV (Kite / Console)</option>
                        <option value="Dhan" {...brokerOption('Dhan')}>Dhan Tradebook CSV</option>
                        <option value="KotakNeo" {...brokerOption('Kotak Neo')}>Kotak Neo Transaction Statement (Excel Columns)</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-dim)' }}>Upload CSV File:</span>
                      <input type="file" accept=".csv,.txt,.xls,.xlsx" onChange={handleImportFileChange} style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 650, color: 'var(--text-dim)' }}>
                      {importFormat === 'KotakNeo' 
                        ? 'Paste Excel Data (Copy cells from Trade Date to STT/CTT and paste below):' 
                        : `Paste ${importFormat} Tradebook CSV Content (or upload the file above):`}
                    </span>
                    <textarea 
                      value={importPastedText} 
                      onChange={(e) => setImportPastedText(e.target.value)} 
                      placeholder={importFormat === 'Zerodha' 
                        ? "symbol,isin,trade_date,exchange,segment,series,trade_type,auction,quantity,price,order_id,trade_id,order_execution_time\nNIFTY24NOV24000CE,,2024-11-12,NFO,FO,EQ,buy,false,50,120.5,12345678,98765432,2024-11-12 09:25:34"
                        : importFormat === 'Dhan'
                        ? "Trade Date,Exchange,Segment,Trading Symbol,Buy/Sell,Quantity,Price,Order ID,Trade ID\n12-11-2024,NSE,Equity,RELIANCE,BUY,10,1250,123456,78910"
                        : "05/03/2026\t09:41:50\t09:41:50\tCoal India Ltd\tINE522F01014\tNSE\tKotak Neo\tSell\tCash\t160\t448.55\t71768\t2.2\t10\t3.27\t15.47\t8.96"}
                      className="form-input" 
                      style={{ flex: 1, minHeight: '180px', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', padding: '12px', background: 'var(--surface-elevated)', resize: 'none' }}
                    />
                  </div>
                </>
              ) : (
                /* Review / Preview Panel */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', height: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      🔍 Parsed {parsedImportTrades.length} matched trades from Kotak Neo:
                    </span>
                    <button type="button" onClick={() => setIsReviewingImport(false)} className="btn btn-secondary" style={{ fontSize: '0.7rem', padding: '4px 10px', height: '26px' }}>
                      Back to Paste
                    </button>
                  </div>
                  
                  <div style={{ flex: 1, border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'auto', background: 'var(--surface-elevated)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ background: 'var(--surface-subtle)', color: 'var(--text-dim)', borderBottom: '1px solid var(--border-color)' }}>
                          <th style={{ padding: '8px' }}>Date</th>
                          <th style={{ padding: '8px' }}>Symbol</th>
                          <th style={{ padding: '8px' }}>Type</th>
                          <th style={{ padding: '8px', textAlign: 'center' }}>Qty</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Buy Px</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Sell Px</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Net P&L</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedImportTrades.map((t, idx) => {
                          const netPnL = t.action === 'BUY' 
                            ? (t.exitPrice - t.entryPrice) * t.qty - t.manualBrokerage! - t.manualTaxes!
                            : (t.entryPrice - t.exitPrice) * t.qty - t.manualBrokerage! - t.manualTaxes!;
                          return (
                            <tr key={idx} style={{ borderBottom: '1px solid var(--border)' }}>
                              <td style={{ padding: '8px', color: 'var(--text-muted)' }}>{t.date}</td>
                              <td style={{ padding: '8px', fontWeight: 600, color: 'var(--text-main)' }}>{t.symbol}</td>
                              <td style={{ padding: '8px' }}>
                                <span style={{ fontSize: '0.62rem', padding: '2px 6px', borderRadius: '4px', background: t.product === 'Intraday' ? 'rgba(59,130,246,0.15)' : 'rgba(168,85,247,0.15)', color: t.product === 'Intraday' ? '#3b82f6' : '#a855f7', fontWeight: 700 }}>
                                  {t.product}
                                </span>
                              </td>
                              <td style={{ padding: '8px', textAlign: 'center', color: 'var(--text-muted)' }}>{t.qty}</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>₹{t.entryPrice.toFixed(2)}</td>
                              <td style={{ padding: '8px', textAlign: 'right', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>₹{t.exitPrice.toFixed(2)}</td>
                              <td style={{ padding: '8px', textAlign: 'right', fontWeight: 700, color: netPnL >= 0 ? 'var(--color-win)' : 'var(--color-loss)', fontFamily: 'var(--font-mono)' }}>
                                ₹{Math.round(netPnL).toLocaleString('en-IN')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => { setIsImportModalOpen(false); setIsReviewingImport(false); }} style={{ fontSize: '0.75rem', height: '32px' }}>
                Cancel
              </button>
              {!isReviewingImport ? (
                <button type="button" className="btn btn-primary" onClick={handleParseImport} style={{ fontSize: '0.75rem', height: '32px' }}>
                  Analyze & Parse Data
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={handleConfirmImport} style={{ fontSize: '0.75rem', height: '32px' }}>
                  Confirm Import {parsedImportTrades.length} Trades
                </button>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
