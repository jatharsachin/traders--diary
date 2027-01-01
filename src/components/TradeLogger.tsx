import { canPerformAction, tradeAllowance } from '../utils/subscriptionEntitlements';
import { brokerOption } from '../utils/brandLogos';
import { exitDialog, slideSelection } from '../utils/motion';
import { TradeOptionEditor, useTradeChoices } from './ui/TradeOptionEditor';
import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTradeStore } from '../store/useTradeStore';
import type { Segment, Product, Broker, TradeAction, Emotion, Mistake } from '../types';
import { getTradeMistakes } from '../types';
import { X, Save, ShieldAlert, Check, AlertTriangle, Copy, Zap, CheckCircle2, Image as ImageIcon, Trash2 } from 'lucide-react';
import { getFinancialYear, formatLocalYYYYMMDD } from '../utils/fyHelper';
import { getLotSize, extractSymbolRoot } from '../utils/lotSizeHelper';
import { savePastedChartImage, deleteChartImage } from '../utils/chartStorage';
import { ChartPreview } from './ui/ChartPreview';
import { calculateBreakEvenPoints } from '../utils/proFeatures';
import { readUserScopedStorage, writeUserScopedStorage, removeUserScopedStorage } from '../utils/userScopedStorage';

interface TradeTemplate {
  name: string;
  symbol: string;
  segment: Segment;
  product: Product;
  brokerAccountId: string;
  strategy: string;
}

interface TradeLoggerProps {
  isOpen: boolean;
  onClose: () => void;
  editTradeId?: string | null;
  duplicateTradeId?: string | null;
  activeAccountId?: string;
  onSwitchToGlobalMarket?: (scope: 'perpetual_futures' | 'forex') => void;
}

const DEFAULT_FORM_STATE = {
  brokerAccountId: '',
  date: formatLocalYYYYMMDD(),
  entryTime: new Date().toTimeString().slice(0, 5),
  exitTime: new Date(Date.now() + 15 * 60 * 1000).toTimeString().slice(0, 5), // Default 15 mins hold
  exitDate: '',
  segment: 'F&O' as Segment,
  product: 'Intraday' as Product,
  action: 'BUY' as TradeAction,
  symbol: '',
  qty: 1,
  entryPrice: 0,
  exitPrice: 0,
  slippagePoints: 0,
  stopLoss: 0,
  target: 0,
  strategy: '',
  rulesFollowed: [] as string[],
  emotion: 'Calm' as Emotion,
  mistake: 'None' as Mistake,
  notes: '',
  chartUrl: '',
  strikePrice: 0,
  optionType: 'CE' as 'CE' | 'PE' | 'None',
  setupType: 'None' as 'Breakout' | 'Pullback' | 'Reversal' | 'Range Bound' | 'None',
  useManualCharges: false,
  manualBrokerage: 0,
  manualTaxes: 0,
  holdingType: 'Short Term' as 'Short Term' | 'Long Term',
  broker: 'Zerodha' as Broker,
};

const DEFAULT_LOT_SIZES: Record<string, number> = {
  BANKNIFTY: 15,
  FINNIFTY: 25,
  MIDCPNIFTY: 50,
  NIFTY: 65,
  SENSEX: 20, // Updated current BSE Sensex lot size (editable & remembered)
  BANKEX: 15,
  CRUDEOIL: 100,
  CRUDEOILM: 10,
  NATURALGAS: 1250,
  NATGASMINI: 250,
  GOLD: 100,
  GOLDM: 10,
  SILVER: 30,
  SILVERM: 5,
  COPPER: 2500,
  ZINC: 5000,
  USDINR: 1000,
  EURINR: 1000,
  GBPINR: 1000,
  JPYINR: 1000,
};

export const getPersistedLotSizes = (): Record<string, number> => {
  try {
    const raw = localStorage.getItem('traders_diary_custom_lot_sizes');
    if (raw) {
      return { ...DEFAULT_LOT_SIZES, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.error('Failed to parse traders_diary_custom_lot_sizes', e);
  }
  return { ...DEFAULT_LOT_SIZES };
};

export const saveCustomLotSize = (key: string, lotSize: number): void => {
  if (!key || isNaN(lotSize) || lotSize <= 0) return;
  try {
    const current = getPersistedLotSizes();
    current[key.toUpperCase()] = lotSize;
    localStorage.setItem('traders_diary_custom_lot_sizes', JSON.stringify(current));
  } catch (e) {
    console.error('Failed to save custom lot size', e);
  }
};

const guessLotSize = (symbol: string, tradeDate?: string): number => {
  const root = extractSymbolRoot(symbol);
  const custom = getPersistedLotSizes();
  if (root) {
    const official = getLotSize(symbol, tradeDate);
    if (official !== null) return official;
    if (custom[root]) return custom[root];
  }
  const sym = symbol.toUpperCase();
  const orderedKeys = [
    'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTY', 'SENSEX', 'BANKEX',
    'CRUDEOILM', 'CRUDEOIL', 'NATGASMINI', 'NATURALGAS',
    'GOLDM', 'GOLD', 'SILVERM', 'SILVER', 'COPPER', 'ZINC',
    'USDINR', 'EURINR', 'GBPINR', 'JPYINR',
  ];
  for (const k of orderedKeys) {
    const idx = sym.indexOf(k);
    if (idx !== -1) {
      const afterIdx = idx + k.length;
      if (afterIdx === sym.length || !/[A-Z0-9]/.test(sym[afterIdx])) {
        return custom[k] || DEFAULT_LOT_SIZES[k] || 1;
      }
    }
  }
  return 1;
};

const TRADING_RULES = [
  'System Executed',
  'Risk Limit OK',
  'API & Tech OK',
  'Exit Plan Followed',
  'No Manual Override',
  'Slippage Checked',
  '10K Rule'
];

const EMOTIONS: { value: Emotion; label: string; emoji: string }[] = [
  { value: 'Calm', label: 'Calm', emoji: '😌' },
  { value: 'Greedy', label: 'Greedy', emoji: '🤑' },
  { value: 'Fearful', label: 'Fearful', emoji: '😰' },
  { value: 'Impatient', label: 'Impatient', emoji: '⏱️' },
  { value: 'Revengeful', label: 'Revenge', emoji: '😡' },
];

const MISTAKES: Mistake[] = [
  'None',
  'FOMO Entry',
  'Overtrading',
  'No Setup',
  'Moving SL',
  'Early Exit',
  'Late Exit',
  'Panic Exit',
  'Greed Hold',
  'Manual Intervention',
  'Tech / API Issue',
  '10K Rule'
];

export function TradeLogger({ isOpen, onClose, editTradeId, duplicateTradeId, activeAccountId, onSwitchToGlobalMarket }: TradeLoggerProps) {
  const { addTrade, editTrade, trades, setups, selectedFY, defaultBroker, brokerAccounts, sessionUser } = useTradeStore();
  const lastTrade = trades.length > 0 ? trades[trades.length - 1] : undefined;
  const [formData, setFormData] = useState(DEFAULT_FORM_STATE);
  const [selectedMistakes, setSelectedMistakes] = useState<Mistake[]>([]);
  const [tagsInput, setTagsInput] = useState('');
  const [showTagsField, setShowTagsField] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [keepOpenAfterSave, setKeepOpenAfterSave] = useState(false);
  const [isQuickEntry, setIsQuickEntry] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tdp_quick_entry_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [tradeTemplates, setTradeTemplates] = useState<TradeTemplate[]>(() => {
    try {
      const raw = readUserScopedStorage('tdp_trade_templates');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const toggleQuickEntryMode = () => {
    const next = !isQuickEntry;
    setIsQuickEntry(next);
    setShowMoreOptions(false);
    try {
      localStorage.setItem('tdp_quick_entry_mode', String(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleSaveTemplate = () => {
    const sym = (formData.symbol || '').trim().toUpperCase();
    if (!sym) return;
    const label = `${sym} (${formData.segment}${formData.strategy ? ` · ${formData.strategy}` : ''})`;
    const nextTpl: TradeTemplate = {
      name: label,
      symbol: sym,
      segment: formData.segment,
      product: formData.product,
      brokerAccountId: formData.brokerAccountId,
      strategy: formData.strategy || '',
    };
    const nextList = [nextTpl, ...tradeTemplates.filter((t) => t.name !== label)].slice(0, 12);
    setTradeTemplates(nextList);
    try {
      writeUserScopedStorage('tdp_trade_templates', JSON.stringify(nextList));
    } catch {
      // ignore storage errors
    }
    setSuccessMessage(`Template "${label}" saved (prefills symbol/segment/account/setup only).`);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const handleApplyTemplate = (name: string) => {
    const tpl = tradeTemplates.find((t) => t.name === name);
    if (!tpl) return;
    setFormData((prev) => ({
      ...prev,
      symbol: tpl.symbol,
      segment: tpl.segment,
      product: tpl.product,
      brokerAccountId: tpl.brokerAccountId || prev.brokerAccountId,
      strategy: tpl.strategy,
    }));
  };

  const duplicateWarning = useMemo(() => {
    if (editTradeId) return '';
    const sym = (formData.symbol || '').trim().toUpperCase();
    if (!sym || !formData.date) return '';
    const qty = Number(formData.qty) || 0;
    const price = Number(formData.entryPrice) || 0;
    const match = trades.find((t) => {
      if (t.date !== formData.date) return false;
      if ((t.symbol || '').trim().toUpperCase() !== sym) return false;
      if (formData.brokerAccountId && t.brokerAccountId && t.brokerAccountId !== formData.brokerAccountId) return false;
      const qtySimilar = qty > 0 && t.qty > 0 && Math.abs(t.qty - qty) / Math.max(t.qty, qty) <= 0.2;
      const priceSimilar = price > 0 && t.entryPrice > 0 && Math.abs(t.entryPrice - price) / Math.max(t.entryPrice, price) <= 0.02;
      return qtySimilar || priceSimilar;
    });
    if (!match) return '';
    return `Possible duplicate trade: ${match.symbol} on ${match.date} (Qty ${match.qty} @ ₹${match.entryPrice}) already exists. You can still save if intentional.`;
  }, [editTradeId, formData.date, formData.symbol, formData.brokerAccountId, formData.qty, formData.entryPrice, trades]);

  const breakEvenInfo = useMemo(() => {
    const qty = Number(formData.qty) || 0;
    const price = Number(formData.entryPrice) || 0;
    if (qty <= 0 || price <= 0) return null;
    return calculateBreakEvenPoints({
      segment: formData.segment,
      product: formData.product,
      action: formData.action,
      symbol: formData.symbol || 'NIFTY',
      qty,
      price,
      optionType: formData.optionType,
    });
  }, [formData.segment, formData.product, formData.action, formData.symbol, formData.qty, formData.entryPrice, formData.optionType]);

  const mistakeOptions = useTradeChoices('mistake tag', sessionUser?.id, MISTAKES, selectedMistakes);
  const ruleOptions = useTradeChoices('checklist rule', sessionUser?.id, TRADING_RULES, formData.rulesFollowed || []);
  const toggleMistakeTag = (m: Mistake) => {
    const next = m === 'None' ? [] : selectedMistakes.includes(m)
      ? selectedMistakes.filter(item => item !== m)
      : [...selectedMistakes, m];
    setSelectedMistakes(next);
    setFormData(prev => ({ ...prev, mistake: next.join(', ') || 'None' }));
  };

  const [lotsInput, setLotsInput] = useState<string>('');
  const [lotSizeInput, setLotSizeInput] = useState<string>('65');
  const [underlyingIndex, setUnderlyingIndex] = useState<string>('NIFTY');

  // Spread / Multi-Leg States
  const [isMultiLeg, setIsMultiLeg] = useState(false);
  const [editingLeg1Id, setEditingLeg1Id] = useState<string | null>(null);
  const [editingLeg2Id, setEditingLeg2Id] = useState<string | null>(null);
  const [leg2Action, setLeg2Action] = useState<TradeAction>('BUY');
  const [leg2Strike, setLeg2Strike] = useState<number>(0);
  const [leg2OptionType, setLeg2OptionType] = useState<'CE' | 'PE' | 'None'>('CE');
  const [leg2EntryPrice, setLeg2EntryPrice] = useState<number>(0);
  const [leg2ExitPrice, setLeg2ExitPrice] = useState<number>(0);
  const [leg2Symbol, setLeg2Symbol] = useState<string>('');

  const prevSymbolPrefixRef = useRef('');

  const [usePartialExits, setUsePartialExits] = useState(false);

  const getFYDateLimits = () => {
    if (selectedFY && selectedFY !== 'All') {
      const match = selectedFY.match(/FY (\d{4})/);
      if (match) {
        const startYear = parseInt(match[1], 10);
        return {
          min: `${startYear}-04-01`,
          max: `${startYear + 1}-03-31`
        };
      }
    }
    return { min: undefined, max: undefined };
  };
  const fyLimits = getFYDateLimits();
  const [partialExits, setPartialExits] = useState<{ id: string; qty: number; price: number; time: string }[]>([
    { id: '1', qty: 0, price: 0, time: new Date().toTimeString().slice(0, 5) }
  ]);

  // Sync partial exits to total qty, exit price, and final exit time
  useEffect(() => {
    if (usePartialExits) {
      const validExits = partialExits.filter(e => e.qty > 0 && e.price > 0);
      if (validExits.length > 0) {
        const totalQty = validExits.reduce((sum, e) => sum + e.qty, 0);
        const weightedSum = validExits.reduce((sum, e) => sum + (e.qty * e.price), 0);
        const avgPrice = Math.round((weightedSum / totalQty) * 100) / 100;
        
        let latestTime = formData.exitTime;
        const validTimes = validExits.filter(e => e.time);
        if (validTimes.length > 0) {
          validTimes.sort((a, b) => a.time.localeCompare(b.time));
          latestTime = validTimes[validTimes.length - 1].time;
        }

        setFormData(prev => ({
          ...prev,
          qty: totalQty,
          exitPrice: avgPrice,
          exitTime: latestTime
        }));

        if (formData.segment === 'F&O') {
          const lSize = parseFloat(lotSizeInput) || 1;
          const computedLots = totalQty / lSize;
          setLotsInput(Number.isInteger(computedLots) ? computedLots.toString() : computedLots.toFixed(2));
        }
      }
    }
  }, [partialExits, usePartialExits, lotSizeInput, formData.segment]);

  // Load existing data if editing
  useEffect(() => {
    if (editTradeId) {
      const existing = trades.find((t) => t.id === editTradeId);
      if (existing) {
        // Detect if this trade is part of a 2-leg spread / hedge
        const isSpreadLeg2 = existing.tags?.includes('#spread_leg2') || existing.tags?.includes('#hedge_leg') || (existing.notes && existing.notes.includes('Hedge Leg for'));
        const isSpreadLeg1 = existing.tags?.includes('#spread_leg1');
        const isHedged = existing.tags?.includes('#hedged');

        let leg1: typeof existing | undefined = undefined;
        let leg2: typeof existing | undefined = undefined;

        if (isSpreadLeg2) {
          leg2 = existing;
          leg1 = trades.find(t => 
            t.id !== existing.id &&
            t.date === existing.date &&
            t.entryTime === existing.entryTime &&
            (t.brokerAccountId === existing.brokerAccountId || t.broker === existing.broker) &&
            (t.tags?.includes('#spread_leg1') || t.tags?.includes('#hedged') || t.strategy === existing.strategy)
          );
        } else if (isSpreadLeg1) {
          leg1 = existing;
          leg2 = trades.find(t => 
            t.id !== existing.id &&
            t.date === existing.date &&
            t.entryTime === existing.entryTime &&
            (t.brokerAccountId === existing.brokerAccountId || t.broker === existing.broker) &&
            (t.tags?.includes('#spread_leg2') || t.tags?.includes('#hedge_leg') || (t.notes && t.notes.includes('Hedge Leg')))
          );
        } else if (isHedged) {
          const sibling = trades.find(t => 
            t.id !== existing.id &&
            t.date === existing.date &&
            t.entryTime === existing.entryTime &&
            (t.brokerAccountId === existing.brokerAccountId || t.broker === existing.broker) &&
            t.tags?.includes('#hedged')
          );
          if (sibling) {
            if (existing.action === 'SELL' || existing.tags?.includes('#spread_leg1')) {
              leg1 = existing;
              leg2 = sibling;
            } else {
              leg1 = sibling;
              leg2 = existing;
            }
          }
        }

        if (leg1 && leg2) {
          // Paired hedge spread found! Load both legs into the form.
          setEditingLeg1Id(leg1.id);
          setEditingLeg2Id(leg2.id);
          setIsMultiLeg(true);

          let detectedLeg2Strike = leg2.strikePrice || 0;
          let detectedLeg2OptionType = leg2.optionType || 'CE';
          if ((!detectedLeg2Strike || detectedLeg2Strike === 0) && leg2.symbol) {
            const leg2Match = leg2.symbol.toUpperCase().match(/\b(\d{4,6})\s*(CE|PE)\b/);
            if (leg2Match) {
              detectedLeg2Strike = parseFloat(leg2Match[1]);
              if (!leg2.optionType || leg2.optionType === 'None') {
                detectedLeg2OptionType = leg2Match[2] as 'CE' | 'PE';
              }
            }
          }

          setLeg2Action(leg2.action);
          setLeg2Strike(detectedLeg2Strike);
          setLeg2OptionType(detectedLeg2OptionType);
          setLeg2EntryPrice(leg2.entryPrice);
          setLeg2ExitPrice(leg2.exitPrice);
          setLeg2Symbol(leg2.symbol);

          const initialManualBrokerage = leg1.manualBrokerage !== undefined && leg1.manualBrokerage > 0
            ? leg1.manualBrokerage
            : (leg1.brokerage !== undefined ? leg1.brokerage : 0);

          const initialManualTaxes = leg1.manualTaxes !== undefined && leg1.manualTaxes > 0
            ? leg1.manualTaxes
            : (leg1.taxes !== undefined ? leg1.taxes : 0);

          const cleanNotes = (leg1.notes || '').replace(/\(Hedge Leg.*?\)/gi, '').trim();
          const cleanTags = (leg1.tags || []).filter(t => !['#spread_leg1', '#spread_leg2', '#hedge_leg', '#hedged'].includes(t.toLowerCase()));

          setSelectedMistakes(getTradeMistakes(leg1));
          setFormData({
            date: leg1.date,
            entryTime: leg1.entryTime,
            exitTime: leg1.exitTime,
            exitDate: leg1.exitDate || leg1.date,
            segment: leg1.segment,
            product: leg1.product,
            action: leg1.action,
            symbol: leg1.symbol,
            qty: leg1.qty,
            entryPrice: leg1.entryPrice,
            exitPrice: leg1.exitPrice,
            slippagePoints: leg1.slippagePoints,
            stopLoss: leg1.stopLoss,
            target: leg1.target,
            strategy: leg1.strategy,
            rulesFollowed: leg1.rulesFollowed || [],
            emotion: leg1.emotion,
            mistake: leg1.mistake,
            notes: cleanNotes,
            chartUrl: leg1.chartUrl || '',
            strikePrice: leg1.strikePrice || 0,
            optionType: leg1.optionType || 'None',
            setupType: leg1.setupType || 'None',
            useManualCharges: leg1.useManualCharges || false,
            manualBrokerage: initialManualBrokerage,
            manualTaxes: initialManualTaxes,
            holdingType: leg1.holdingType || 'Short Term',
            broker: leg1.broker || 'Other',
            brokerAccountId: leg1.brokerAccountId || '',
          });
          setTagsInput(cleanTags.join(', ').replace(/#/g, ''));

          const guessedSz = guessLotSize(leg1.symbol || leg2.symbol);
          setLotSizeInput(guessedSz.toString());
          setLotsInput((leg1.qty / guessedSz).toString());
          const match = (leg1.symbol || leg2.symbol).toUpperCase().match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
          if (match) {
            setUnderlyingIndex(match[1]);
          }
          return;
        }

        // Single trade edit
        setEditingLeg1Id(existing.id);
        setEditingLeg2Id(null);
        setIsMultiLeg(false);

        const initialManualBrokerage = existing.manualBrokerage !== undefined && existing.manualBrokerage > 0
          ? existing.manualBrokerage
          : (existing.brokerage !== undefined ? existing.brokerage : 0);

        const initialManualTaxes = existing.manualTaxes !== undefined && existing.manualTaxes > 0
          ? existing.manualTaxes
          : (existing.taxes !== undefined ? existing.taxes : 0);

        setSelectedMistakes(getTradeMistakes(existing));
        setFormData({
          date: existing.date,
          entryTime: existing.entryTime,
          exitTime: existing.exitTime,
          exitDate: existing.exitDate || existing.date,
          segment: existing.segment,
          product: existing.product,
          action: existing.action,
          symbol: existing.symbol,
          qty: existing.qty,
          entryPrice: existing.entryPrice,
          exitPrice: existing.exitPrice,
          slippagePoints: existing.slippagePoints,
          stopLoss: existing.stopLoss,
          target: existing.target,
          strategy: existing.strategy,
          rulesFollowed: existing.rulesFollowed || [],
          emotion: existing.emotion,
          mistake: existing.mistake,
          notes: existing.notes,
          chartUrl: existing.chartUrl || '',
          strikePrice: existing.strikePrice || 0,
          optionType: existing.optionType || 'None',
          setupType: existing.setupType || 'None',
          useManualCharges: existing.useManualCharges || false,
          manualBrokerage: initialManualBrokerage,
          manualTaxes: initialManualTaxes,
          holdingType: existing.holdingType || 'Short Term',
          broker: existing.broker || 'Other',
          brokerAccountId: existing.brokerAccountId || '',
        });
        setTagsInput(existing.tags ? existing.tags.join(', ').replace(/#/g, '') : '');

        if (existing.partialExits && existing.partialExits.length > 0) {
          setUsePartialExits(true);
          setPartialExits(existing.partialExits);
        } else {
          setUsePartialExits(false);
          setPartialExits([{ id: '1', qty: 0, price: 0, time: new Date().toTimeString().slice(0, 5) }]);
        }

        // Set lots and lot size on edit load
        const guessedSz = guessLotSize(existing.symbol);
        setLotSizeInput(guessedSz.toString());
        setLotsInput((existing.qty / guessedSz).toString());
        if (existing.symbol) {
          const match = existing.symbol.toUpperCase().match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
          if (match) {
            setUnderlyingIndex(match[1]);
          }
        }
      }
    } else if (duplicateTradeId) {
      // Quick Re-Entry / Duplicate Mode: Clone existing trade properties, but set today's date & current time
      setEditingLeg1Id(null);
      setEditingLeg2Id(null);
      setIsMultiLeg(false);

      const existing = trades.find((t) => t.id === duplicateTradeId);
      if (existing) {
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const currentTimeStr = now.toTimeString().slice(0, 5);
        const exitTimeStr = new Date(Date.now() + 15 * 60 * 1000).toTimeString().slice(0, 5);

        const cleanNotes = existing.notes ? `[Re-Entry] ${existing.notes}` : '[Re-Entry]';
        const cleanTags = (existing.tags || []).filter(t => !['#spread_leg1', '#spread_leg2', '#hedge_leg', '#hedged'].includes(t.toLowerCase()));

        setSelectedMistakes([]);
        setFormData({
          date: todayStr,
          entryTime: currentTimeStr,
          exitTime: exitTimeStr,
          exitDate: todayStr,
          segment: existing.segment,
          product: existing.product,
          action: existing.action,
          symbol: existing.symbol,
          qty: existing.qty,
          entryPrice: existing.entryPrice,
          exitPrice: 0,
          slippagePoints: 0,
          stopLoss: existing.stopLoss || 0,
          target: existing.target || 0,
          strategy: existing.strategy || '',
          rulesFollowed: existing.rulesFollowed || [],
          emotion: 'Calm',
          mistake: 'None',
          notes: cleanNotes,
          chartUrl: '',
          strikePrice: existing.strikePrice || 0,
          optionType: existing.optionType || 'None',
          setupType: existing.setupType || 'None',
          useManualCharges: false,
          manualBrokerage: 0,
          manualTaxes: 0,
          holdingType: existing.holdingType || 'Short Term',
          broker: existing.broker || 'Other',
          brokerAccountId: existing.brokerAccountId || '',
        });
        setTagsInput(cleanTags.join(', ').replace(/#/g, ''));

        const guessedSz = guessLotSize(existing.symbol);
        setLotSizeInput(guessedSz.toString());
        setLotsInput((existing.qty / guessedSz).toString());
        if (existing.symbol) {
          const match = existing.symbol.toUpperCase().match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
          if (match) {
            setUnderlyingIndex(match[1]);
          }
        }
      }
    } else {
      setEditingLeg1Id(null);
      setEditingLeg2Id(null);
      setIsMultiLeg(false);
      const draft = readUserScopedStorage('traders_diary_draft_trade');
      if (draft) {
        try {
          const parsed = JSON.parse(draft);
          setSelectedMistakes(getTradeMistakes(parsed));
          setFormData(parsed);
          setTagsInput(parsed.tagsInput || '');
          if (parsed.symbol) {
            const guessedSz = guessLotSize(parsed.symbol);
            setLotSizeInput(guessedSz.toString());
            if (parsed.qty) setLotsInput((parsed.qty / guessedSz).toString());
            const match = parsed.symbol.toUpperCase().match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
            if (match) {
              setUnderlyingIndex(match[1]);
            }
          }
          return;
        } catch (e) {
          console.error("Failed to parse draft trade", e);
        }
      }

      const getDefaultDateForFY = (fy: string): string => {
        const todayStr = formatLocalYYYYMMDD();
        if (fy === 'All') return todayStr;
        
        const todayFY = getFinancialYear(todayStr);
        if (todayFY === fy) return todayStr;

        const match = fy.match(/FY (\d{4})/);
        if (match) {
          const startYear = match[1];
          return `${startYear}-04-01`; 
        }
        return todayStr;
      };

      const selectedIds = activeAccountId && activeAccountId !== 'Combined'
        ? activeAccountId.split(',').map(s => s.trim()).filter(Boolean)
        : [];
      const matchedAcc = (selectedIds.length > 0 ? brokerAccounts.find((a) => selectedIds.includes(a.id)) : undefined) || brokerAccounts.find(a => a.active) || brokerAccounts[0];
      const initialBroker = matchedAcc ? matchedAcc.broker : (lastTrade ? (lastTrade.broker || defaultBroker) : defaultBroker);
      const initialAccId = matchedAcc ? matchedAcc.id : '';
      const initialDate = getDefaultDateForFY(selectedFY);

      const savedLastSegment = localStorage.getItem('traders_diary_last_logged_segment') as Segment | null;
      const validSegments: Segment[] = ['Equity', 'F&O', 'Commodity', 'Currency'];
      const initialSegment: Segment =
        savedLastSegment && validSegments.includes(savedLastSegment)
          ? savedLastSegment
          : lastTrade
          ? lastTrade.segment
          : 'F&O';

      const savedLastProduct = localStorage.getItem('traders_diary_last_logged_product') as Product | null;
      const initialProduct: Product =
        savedLastProduct === 'Intraday' || savedLastProduct === 'Delivery'
          ? savedLastProduct
          : lastTrade
          ? lastTrade.product
          : 'Intraday';

      setSelectedMistakes([]);
      setFormData({
        ...DEFAULT_FORM_STATE,
        broker: initialBroker,
        brokerAccountId: initialAccId,
        segment: initialSegment,
        product: initialProduct,
        strategy: lastTrade ? (lastTrade.strategy || '') : (setups.length > 0 ? setups[0].name : ''),
        date: initialDate,
        entryTime: new Date().toTimeString().slice(0, 5),
        exitTime: new Date(Date.now() + 15 * 60 * 1000).toTimeString().slice(0, 5),
        exitDate: initialDate,
        useManualCharges: false,
        manualBrokerage: 0,
        manualTaxes: 0,
        holdingType: 'Short Term',
        qty: 1,
        entryPrice: 0,
        exitPrice: 0,
        slippagePoints: 0,
        stopLoss: 0,
        target: 0,
        rulesFollowed: [],
        emotion: 'Calm',
        mistake: 'None',
        notes: '',
        strikePrice: 0,
        optionType: 'None',
        setupType: 'None',
      });
      setTagsInput('');
      setLotsInput('');
      setLotSizeInput(lastTrade && lastTrade.segment === 'F&O' ? guessLotSize(lastTrade.symbol).toString() : '65');
      if (lastTrade && lastTrade.segment === 'F&O' && lastTrade.symbol) {
        const match = lastTrade.symbol.toUpperCase().match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
        if (match) {
          setUnderlyingIndex(match[1]);
        }
      } else {
        setUnderlyingIndex('NIFTY');
      }
      setIsMultiLeg(false);
      setLeg2Action('BUY');
      setLeg2Strike(0);
      setLeg2OptionType('CE');
      setLeg2EntryPrice(0);
      setLeg2ExitPrice(0);
      setLeg2Symbol('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editTradeId, duplicateTradeId, isOpen, selectedFY, activeAccountId]);

  // Keyboard Escape key listener to close modal safely with unsaved work confirmation
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (duplicateTradeId || formData.entryPrice > 0 || formData.exitPrice > 0) {
          if (window.confirm('Do you want to discard this trade entry and close?')) {
            handleClose();
          }
        } else {
          handleClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, duplicateTradeId, formData.entryPrice, formData.exitPrice]);

  // Sync lots and quantity when lots or lot size changes
  const handleLotsChange = (val: string) => {
    setLotsInput(val);
    const l = parseFloat(val);
    const sz = parseFloat(lotSizeInput) || 1;
    if (!isNaN(l) && l >= 0) {
      setFormData((prev) => ({ ...prev, qty: Math.round(l * sz) }));
    }
  };

  const handleLotSizeChange = (val: string) => {
    setLotSizeInput(val);
    const sz = parseFloat(val) || 1;
    const l = parseFloat(lotsInput);
    if (!isNaN(l) && l >= 0) {
      setFormData((prev) => ({ ...prev, qty: Math.round(l * sz) }));
    } else if (formData.qty > 0) {
      setLotsInput((formData.qty / sz).toString());
    }

    // Automatically persist the user's customized lot size for this index/symbol so it never resets
    if (sz > 0) {
      const match = formData.symbol.toUpperCase().match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
      const key = match ? match[1] : (underlyingIndex || formData.symbol.trim().split(' ')[0].toUpperCase());
      if (key) {
        saveCustomLotSize(key, sz);
      }
    }
  };

  // Watch symbol to auto-detect lot sizes AND auto-fill optionType, strikePrice, segment
  useEffect(() => {
    if (!isOpen) return;
    const sym = formData.symbol.toUpperCase().trim();
    if (!sym) return;

    // Detect index, stock, commodity & currency option format like: NIFTY 22400 CE, CRUDEOIL 6200 PE, USDINR 84.50 CE
    const optionMatch = sym.match(/(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX|[A-Z]{3,12})?\s*(\d+(?:\.\d+)?)\s*(CE|PE)/i);

    if (optionMatch) {
      const detectedStrike = parseFloat(optionMatch[2]);
      const detectedType = optionMatch[3].toUpperCase() as 'CE' | 'PE';
      const isCommoditySym = /(CRUDEOIL|GOLD|SILVER|NATURALGAS|NATGAS|COPPER|ZINC)/i.test(sym);
      const isCurrencySym = /(USDINR|EURINR|GBPINR|JPYINR)/i.test(sym);

      setFormData((prev) => {
        const targetSegment: Segment =
          prev.segment === 'Commodity' || isCommoditySym
            ? 'Commodity'
            : prev.segment === 'Currency' || isCurrencySym
            ? 'Currency'
            : 'F&O';
        if (
          prev.segment !== targetSegment ||
          prev.strikePrice !== detectedStrike ||
          prev.optionType !== detectedType
        ) {
          return {
            ...prev,
            segment: targetSegment,
            strikePrice: detectedStrike,
            optionType: detectedType,
          };
        }
        return prev;
      });
    } else if (sym.includes('FUT') || sym.includes('FUTURES')) {
      // Future contracts (keep Commodity/Currency if already selected or matched)
      const isCommoditySym = /(CRUDEOIL|GOLD|SILVER|NATURALGAS|NATGAS|COPPER|ZINC)/i.test(sym);
      const isCurrencySym = /(USDINR|EURINR|GBPINR|JPYINR)/i.test(sym);
      setFormData((prev) => {
        const targetSegment: Segment =
          prev.segment === 'Commodity' || isCommoditySym
            ? 'Commodity'
            : prev.segment === 'Currency' || isCurrencySym
            ? 'Currency'
            : 'F&O';
        if (prev.segment !== targetSegment || prev.optionType !== 'None' || prev.strikePrice !== 0) {
          return {
            ...prev,
            segment: targetSegment,
            optionType: 'None',
            strikePrice: 0,
          };
        }
        return prev;
      });
    }

    // Auto-detect lot sizes if segment supports lots (only for new entries to prevent overwriting manual inputs)
    if (formData.segment !== 'Equity' && formData.symbol && isOpen && !editTradeId) {
      const prefix = formData.symbol.trim().split(' ')[0].toUpperCase();
      if (prefix !== prevSymbolPrefixRef.current) {
        prevSymbolPrefixRef.current = prefix;
        const guessed = guessLotSize(formData.symbol);
        setLotSizeInput(guessed.toString());
        
        const l = parseFloat(lotsInput);
        if (!isNaN(l) && l >= 0) {
          setFormData((prev) => ({ ...prev, qty: Math.round(l * guessed) }));
        } else if (formData.qty > 0) {
          setLotsInput((formData.qty / guessed).toString());
        }
      }
    }
  }, [formData.symbol, formData.segment, isOpen, lotsInput, editTradeId]);

  // Dynamically auto-construct symbol from index, strike price, and option type
  useEffect(() => {
    if (formData.segment === 'F&O' && formData.strikePrice > 0 && formData.optionType !== 'None' && isOpen) {
      const currentPrefix = formData.symbol.trim().split(' ')[0].toUpperCase();
      const isKnownIndex = ['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'SENSEX', 'BANKEX'].includes(currentPrefix);
      if (formData.symbol.trim() && !isKnownIndex && currentPrefix !== underlyingIndex) {
        return; // Preserve stock option ticker (e.g. RELIANCE 2800 CE)
      }
      const newSymbol = `${underlyingIndex} ${formData.strikePrice} ${formData.optionType}`;
      if (formData.symbol !== newSymbol) {
        setFormData(prev => ({
          ...prev,
          symbol: newSymbol
        }));
      }
    }
  }, [underlyingIndex, formData.strikePrice, formData.optionType, formData.segment, isOpen]);

  // Sync Leg 2's Option Type with Leg 1 by default when creating new multi-leg
  useEffect(() => {
    if (isMultiLeg && !editingLeg2Id) {
      setLeg2OptionType(formData.optionType);
    }
  }, [formData.optionType, isMultiLeg, editingLeg2Id]);

  // Dynamic Leg 2 Symbol Generation
  useEffect(() => {
    if (formData.segment === 'F&O' && leg2Strike > 0 && leg2OptionType !== 'None' && isOpen) {
      setLeg2Symbol(`${underlyingIndex} ${leg2Strike} ${leg2OptionType}`);
    }
  }, [underlyingIndex, leg2Strike, leg2OptionType, formData.segment, isOpen]);

  // Auto-detect Leg 2 strike if symbol is typed/loaded
  useEffect(() => {
    if (leg2Symbol && (!leg2Strike || leg2Strike === 0)) {
      const match = leg2Symbol.toUpperCase().match(/\b(\d{4,6})\s*(CE|PE)\b/);
      if (match) {
        setLeg2Strike(parseFloat(match[1]));
        if (!leg2OptionType || leg2OptionType === 'None') {
          setLeg2OptionType(match[2] as 'CE' | 'PE');
        }
      }
    }
  }, [leg2Symbol, leg2Strike, leg2OptionType]);

  // Save draft to localStorage as user types
  useEffect(() => {
    if (!editTradeId && isOpen) {
      writeUserScopedStorage('traders_diary_draft_trade', JSON.stringify({
        ...formData,
        tagsInput
      }));
    }
  }, [formData, tagsInput, editTradeId, isOpen]);

  // V5: Unique symbols from existing trades for autocomplete
  const existingSymbols = useMemo(() => {
    const seen = new Set<string>();
    trades.forEach((t) => {
      const sym = (t.symbol || '').trim();
      if (sym) seen.add(sym);
    });
    return Array.from(seen).sort();
  }, [trades]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    const type = e.target.type;

    if (name === 'useManualCharges') {
      const isChecked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({
        ...prev,
        useManualCharges: isChecked,
      }));
      return;
    }
    
    if (name === 'segment') {
      const nextSegment = value as Segment;
      if (nextSegment !== 'F&O') {
        setIsMultiLeg(false);
      }
      setFormData((prev) => {
        const isDerivativeSym = /\b(\d+(?:\.\d+)?\s*(CE|PE)|FUT|FUTURES)\b/i.test(prev.symbol.trim());
        const isEquityQuickSym = ['RELIANCE', 'HDFCBANK', 'TCS', 'INFY', 'SBIN', 'ICICIBANK'].includes(
          prev.symbol.trim().toUpperCase()
        );
        return {
          ...prev,
          segment: nextSegment,
          ...(nextSegment === 'Equity'
            ? {
                optionType: 'None',
                strikePrice: 0,
                symbol: isDerivativeSym ? '' : prev.symbol,
              }
            : {
                symbol: isEquityQuickSym || isDerivativeSym ? '' : prev.symbol,
              }),
        };
      });
      if (nextSegment === 'Commodity') {
        setLotSizeInput(guessLotSize('CRUDEOIL').toString());
      } else if (nextSegment === 'Currency') {
        setLotSizeInput(guessLotSize('USDINR').toString());
      } else if (nextSegment === 'F&O') {
        setLotSizeInput(guessLotSize(underlyingIndex || 'NIFTY').toString());
      }
      return;
    }

    let parsedVal: string | number | boolean = value;
    if (name === 'symbol') {
      parsedVal = value.toUpperCase();
    } else if (type === 'checkbox') {
      parsedVal = (e.target as HTMLInputElement).checked;
    } else if (['qty', 'entryPrice', 'exitPrice', 'slippagePoints', 'stopLoss', 'target', 'strikePrice', 'manualBrokerage', 'manualTaxes'].includes(name)) {
      parsedVal = parseFloat(value) || 0;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: parsedVal,
    }));

    if (name === 'qty') {
      const q = parseFloat(value) || 0;
      const sz = parseFloat(lotSizeInput) || 1;
      setLotsInput((q / sz).toString());
    }
  };

  const handleRuleToggle = (rule: string) => {
    setFormData((prev) => {
      const current = prev.rulesFollowed || [];
      const rules = current.includes(rule)
        ? current.filter((r) => r !== rule)
        : [...current, rule];
      return { ...prev, rulesFollowed: rules };
    });
  };


  const handleQuickSymbol = (sym: string) => {
    setFormData((prev) => ({
      ...prev,
      symbol: sym,
      optionType: 'None',
      strikePrice: 0,
    }));
  };

  const handleQuickDerivative = (
    targetSegment: Segment,
    base: string,
    kind: 'CE' | 'PE' | 'FUT',
    defaultStrike = 0
  ) => {
    const lotSz = guessLotSize(base);
    const sym = kind === 'FUT' ? `${base} FUT` : `${base} ${defaultStrike} ${kind}`;
    const currentLots = parseFloat(lotsInput) || 1;
    if (isNaN(parseFloat(lotsInput))) {
      setLotsInput('1');
    }
    setLotSizeInput(lotSz.toString());
    if (targetSegment === 'F&O') {
      setUnderlyingIndex(base);
    }
    setFormData((prev) => ({
      ...prev,
      segment: targetSegment,
      optionType: kind === 'FUT' ? 'None' : kind,
      strikePrice: kind === 'FUT' ? 0 : defaultStrike,
      symbol: sym,
      qty: Math.round(currentLots * lotSz),
    }));
  };

  const handleQuickIndexOption = (index: 'NIFTY' | 'SENSEX', type: 'CE' | 'PE') => {
    const strike = index === 'NIFTY' ? 23000 : 80000;
    handleQuickDerivative('F&O', index, type, strike);
  };

  const handleSave = (shouldKeepOpen: boolean = keepOpenAfterSave) => {
    if (editTradeId) {
      const guard = canPerformAction(useTradeStore.getState().access, 'edit_trade');
      if (!guard.allowed) { setError(guard.reason || 'Read-only access'); return; }
    }
    setError('');
    setSuccessMessage('');

    // Validations
    if (isMultiLeg) {
      if (formData.qty <= 0) {
        setError('Quantity must be greater than zero.');
        return;
      }
      if (formData.entryPrice <= 0 || formData.exitPrice < 0 || isNaN(formData.exitPrice)) {
        setError('Leg 1 Entry Price must be > 0 and Exit Price cannot be negative.');
        return;
      }
      if (leg2EntryPrice <= 0 || leg2ExitPrice < 0 || isNaN(leg2ExitPrice)) {
        setError('Leg 2 Entry Price must be > 0 and Exit Price cannot be negative.');
        return;
      }
      if (!leg2Strike) {
        setError('Please enter Leg 2 Strike Price.');
        return;
      }
      if (!formData.strikePrice) {
        setError('Please enter Leg 1 Strike Price.');
        return;
      }
    } else {
      if (!formData.symbol.trim()) {
        setError('Please enter a valid Trading Symbol.');
        return;
      }
      if (formData.qty <= 0) {
        setError('Quantity must be greater than zero.');
        return;
      }
      if (formData.entryPrice <= 0 || formData.exitPrice < 0 || isNaN(formData.exitPrice)) {
        setError('Entry Price must be greater than zero and Exit Price cannot be negative.');
        return;
      }
    }

    // Validate that trade date falls within the selected Financial Year
    if (selectedFY !== 'All') {
      const match = selectedFY.match(/FY (\d{4})/);
      if (match) {
        const startYear = parseInt(match[1], 10);
        const startStr = `${startYear}-04-01`;
        const endStr = `${startYear + 1}-03-31`;
        if (formData.date < startStr || formData.date > endStr) {
          setError(`Selected date (${formData.date}) falls outside the active Financial Year range (${selectedFY}: ${startStr} to ${endStr}). Please select a valid date or change the active FY selector.`);
          return;
        }
      }
    }

    const parsedTags = tagsInput
      .split(',')
      .map((tag) => tag.trim().toLowerCase())
      .filter((tag) => tag.length > 0)
      .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`));

    let finalSymbol = formData.symbol;
    if (formData.segment === 'F&O') {
      if (formData.strikePrice > 0 && formData.optionType !== 'None') {
        finalSymbol = `${underlyingIndex} ${formData.strikePrice} ${formData.optionType}`;
      }
    }

    const cleanMistakes = selectedMistakes.filter(m => m !== 'None');
    const finalMistakeStr = cleanMistakes.length > 0 ? cleanMistakes.join(', ') : 'None';

    if (isMultiLeg) {
      if (formData.segment === 'F&O' && (!leg2Strike || leg2Strike <= 0)) {
        setError('Please enter a valid Strike Price for Leg 2 (Hedge Leg).');
        return;
      }

      const leg1Symbol = finalSymbol || `${underlyingIndex} ${formData.strikePrice} ${formData.optionType}`;
      const calculatedLeg2Symbol = (leg2Strike > 0 && leg2OptionType !== 'None')
        ? `${underlyingIndex} ${leg2Strike} ${leg2OptionType}`
        : (leg2Symbol || `${underlyingIndex} ${leg2Strike} ${leg2OptionType}`);

      const cleanTags = parsedTags.filter(t => !['#spread_leg1', '#spread_leg2', '#hedge_leg', '#hedged'].includes(t.toLowerCase()));
      const finalExitDate = formData.product === 'Delivery' ? (formData.exitDate || formData.date) : formData.date;
      const spreadGroupId = `spread-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const finalTradeData = {
        ...formData,
        mistake: finalMistakeStr,
        mistakes: cleanMistakes,
        symbol: leg1Symbol,
        exitDate: finalExitDate,
        groupId: spreadGroupId,
        tags: [...cleanTags, '#spread_leg1', '#hedged'],
      };

      const finalTrade2Data = {
        ...formData,
        mistake: finalMistakeStr,
        mistakes: cleanMistakes,
        id: editingLeg2Id || (crypto.randomUUID ? crypto.randomUUID() : `trade-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`),
        action: leg2Action,
        strikePrice: leg2Strike,
        optionType: leg2OptionType,
        symbol: calculatedLeg2Symbol,
        entryPrice: leg2EntryPrice,
        exitPrice: leg2ExitPrice,
        exitDate: finalExitDate,
        groupId: spreadGroupId,
        tags: [...cleanTags, '#spread_leg2', '#hedge_leg', '#hedged'],
        notes: (formData.notes ? formData.notes.replace(/\(Hedge Leg.*?\)/gi, '').trim() + ' ' : '') + `(Hedge Leg for ${leg1Symbol})`,
      };

      const denied = tradeAllowance(useTradeStore.getState().access, trades, editingLeg1Id && editingLeg2Id ? [] : editTradeId ? [finalTrade2Data] : [finalTradeData, finalTrade2Data]);
      if (denied) { setError(denied); return; }
      if (editingLeg1Id && editingLeg2Id) {
        if (!window.confirm('Are you sure you want to update both hedge spread legs?')) return;
        editTrade(editingLeg1Id, finalTradeData);
        editTrade(editingLeg2Id, finalTrade2Data);
      } else if (editTradeId) {
        if (!window.confirm('Are you sure you want to update this trade into a hedge spread?')) return;
        editTrade(editTradeId, finalTradeData);
        addTrade(finalTrade2Data);
      } else {
        addTrade(finalTradeData);
        addTrade(finalTrade2Data);
      }
    } else {
      const finalTradeData = {
        ...formData,
        mistake: finalMistakeStr,
        mistakes: cleanMistakes,
        symbol: finalSymbol,
        exitDate: formData.product === 'Delivery' ? (formData.exitDate || formData.date) : formData.date,
        tags: parsedTags,
        partialExits: usePartialExits ? partialExits.filter(e => e.qty > 0 && e.price > 0) : undefined,
      };

      if (editTradeId) {
        if (!window.confirm('Are you sure you want to update this trade log?')) return;
        editTrade(editTradeId, finalTradeData);
      } else {
        // Fast instant save without blocking popups
        const denied = tradeAllowance(useTradeStore.getState().access, trades, [finalTradeData]);
        if (denied) { setError(denied); return; }
        addTrade(finalTradeData);
      }
    }
    
    // Remember last logged segment & product for next trade entry
    try {
      localStorage.setItem('traders_diary_last_logged_segment', formData.segment);
      localStorage.setItem('traders_diary_last_logged_product', formData.product);
    } catch (e) {
      console.error('Error saving last logged segment', e);
    }

    // Persist the current lot size for this underlying index or symbol
    try {
      const activeLotSz = parseFloat(lotSizeInput);
      if (!isNaN(activeLotSz) && activeLotSz > 0) {
        const symbolToMatch = (finalSymbol || formData.symbol || '').toUpperCase();
        const match = symbolToMatch.match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
        const key = match ? match[1] : (underlyingIndex || symbolToMatch.trim().split(' ')[0]);
        if (key) {
          saveCustomLotSize(key, activeLotSz);
        }
      }
    } catch (e) {
      console.error('Error saving lot size on submit', e);
    }

    if (shouldKeepOpen) {
      setSuccessMessage(`✓ Re-entry for ${finalSymbol || formData.symbol} saved successfully! Form is ready for your next trade.`);
      const now = new Date();
      const currentTimeStr = now.toTimeString().slice(0, 5);
      const exitTimeStr = new Date(Date.now() + 15 * 60 * 1000).toTimeString().slice(0, 5);
      setFormData(prev => ({
        ...prev,
        entryTime: currentTimeStr,
        exitTime: exitTimeStr,
        exitPrice: 0,
      }));
      setUsePartialExits(false);
      setPartialExits([{ id: '1', qty: 0, price: 0, time: currentTimeStr }]);
      setTimeout(() => setSuccessMessage(''), 5000);
    } else {
      removeUserScopedStorage('traders_diary_draft_trade');
      onClose();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSave(keepOpenAfterSave);
  };

  // V5: Copy last trade setup (symbol, segment, product, account, strategy — never qty/prices/dates)
  const handleCopyLastTrade = () => {
    if (!trades || trades.length === 0) return;
    const latest = [...trades].sort((a, b) => {
      const dCmp = (b.date || '').localeCompare(a.date || '');
      if (dCmp !== 0) return dCmp;
      return (b.entryTime || '').localeCompare(a.entryTime || '');
    })[0];
    if (!latest) return;
    setFormData((prev) => ({
      ...prev,
      symbol: latest.symbol || prev.symbol,
      segment: latest.segment || prev.segment,
      product: latest.product || prev.product,
      brokerAccountId: latest.brokerAccountId || prev.brokerAccountId,
      broker: latest.broker || prev.broker,
      strategy: latest.strategy || prev.strategy,
    }));
  };

  const handleClose = () => {
    // Remember last logged segment & product for next trade entry
    try {
      localStorage.setItem('traders_diary_last_logged_segment', formData.segment);
      localStorage.setItem('traders_diary_last_logged_product', formData.product);
    } catch (e) {
      console.error('Error saving last logged segment', e);
    }

    // Persist the current lot size for this underlying index or symbol
    try {
      const activeLotSz = parseFloat(lotSizeInput);
      if (!isNaN(activeLotSz) && activeLotSz > 0) {
        const symbolToMatch = (formData.symbol || '').toUpperCase();
        const match = symbolToMatch.match(/^(NIFTY|BANKNIFTY|FINNIFTY|MIDCPNIFTY|SENSEX|BANKEX)/);
        const key = match ? match[1] : (underlyingIndex || symbolToMatch.trim().split(' ')[0]);
        if (key) {
          saveCustomLotSize(key, activeLotSz);
        }
      }
    } catch (e) {
      console.error('Error saving lot size on close', e);
    }

    removeUserScopedStorage('traders_diary_draft_trade');
    onClose();
  };

  return createPortal(
    <div ref={exitDialog} className="modal-overlay" style={{ zIndex: 99999 }}>
      <div 
        className="modal-content glass-card animate-fade-in" 
        style={{ padding: 0, maxHeight: '90vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h2>
              {duplicateTradeId 
                ? 'Quick Re-Entry / Duplicate Trade' 
                : editTradeId 
                  ? (isMultiLeg ? 'Edit Hedged Spread (2 Legs)' : 'Edit Options/Equity Log') 
                  : (isMultiLeg ? 'Log Hedged Spread (2 Legs)' : 'Log Options/Equity Trade')
              }
            </h2>
            {!editTradeId && !duplicateTradeId && onSwitchToGlobalMarket && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                  padding: 2,
                  borderRadius: 9999,
                  background: 'var(--surface-elevated)',
                  border: '1px solid var(--border)',
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '3px 9px',
                    borderRadius: 9999,
                    background: 'var(--action)',
                    color: 'var(--accent-text)',
                  }}
                >
                  Indian
                </span>
                <button
                  type="button"
                  onClick={() => onSwitchToGlobalMarket('perpetual_futures')}
                  style={{
                    fontSize: 11,
                    fontWeight: 500,
                    padding: '3px 9px',
                    borderRadius: 9999,
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--muted)',
                    cursor: 'pointer',
                  }}
                >
                  Perpetual Futures
                </button>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`tdp-btn tdp-btn--sm ${isQuickEntry ? 'tdp-btn--primary' : 'tdp-btn--secondary'}`}
              onClick={toggleQuickEntryMode}
              title="Toggle compact Quick Entry mode (advanced fields collapse under More)"
            >
              <Zap size={13} />
              <span>{isQuickEntry ? 'Quick Mode' : 'Full Form'}</span>
            </button>
            {!editTradeId && tradeTemplates.length > 0 && (
              <select
                aria-label="Apply trade template"
                className="form-input"
                style={{ width: 'auto', height: '30px', padding: '2px 8px', fontSize: '0.74rem' }}
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handleApplyTemplate(e.target.value);
                  e.target.value = '';
                }}
              >
                <option value="">Templates ({tradeTemplates.length})</option>
                {tradeTemplates.map((tpl) => (
                  <option key={tpl.name} value={tpl.name}>{tpl.name}</option>
                ))}
              </select>
            )}
            {!editTradeId && formData.symbol.trim() && (
              <button
                type="button"
                className="tdp-btn tdp-btn--secondary tdp-btn--sm"
                onClick={handleSaveTemplate}
                title="Save symbol, segment, product, account & setup as a reusable template (no qty/price/date)"
              >
                <span>Save Template</span>
              </button>
            )}
            {!editTradeId && trades.length > 0 && (
              <button
                type="button"
                className="tdp-btn tdp-btn--secondary tdp-btn--sm"
                onClick={handleCopyLastTrade}
                title="Prefill symbol, segment, product, account & strategy from your last trade"
              >
                <Copy size={13} />
                <span>Copy last trade</span>
              </button>
            )}
            <button type="button" className="btn-secondary" style={{ padding: '6px', borderRadius: '50%', border: 'none', background: 'transparent' }} onClick={handleClose}>
              <X size={18} />
            </button>
          </div>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flexGrow: 1 }}>
          <div className="modal-body" style={{ overflowY: 'auto', flexGrow: 1, padding: '20px' }}>
            {successMessage && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'rgba(52, 211, 153, 0.15)',
                  border: '1px solid rgba(52, 211, 153, 0.4)',
                  color: 'var(--color-win)',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  fontSize: '0.82rem',
                  fontWeight: 650
                }}
              >
                <CheckCircle2 size={16} />
                <span>{successMessage}</span>
              </div>
            )}

            {duplicateTradeId && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'rgba(234, 179, 8, 0.1)',
                  border: '1px solid rgba(234, 179, 8, 0.35)',
                  color: 'var(--warning)',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  fontSize: '0.8rem'
                }}
              >
                <Copy size={16} />
                <span>
                  <strong>Quick Re-Entry Mode:</strong> Pre-filled setup from <strong>{formData.symbol}</strong>. Your original trade is 100% safe. Adjust prices or time, and save as a brand new trade.
                </span>
              </div>
            )}
            {duplicateWarning && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.4)',
                  color: 'var(--warning)',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  marginBottom: '12px',
                  fontSize: '0.78rem'
                }}
              >
                <AlertTriangle size={16} />
                <span>{duplicateWarning}</span>
              </div>
            )}

            {breakEvenInfo && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  backgroundColor: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  color: 'var(--accent-light)',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  marginBottom: '12px',
                  fontSize: '0.75rem',
                  fontFamily: 'var(--font-mono)'
                }}
              >
                <span>Break-Even Move: <strong>+{breakEvenInfo.pointsRequired.toFixed(2)} pts ({breakEvenInfo.pctRequired.toFixed(2)}%)</strong></span>
                <span>Est. Round-Trip Charges: <strong>₹{breakEvenInfo.totalCharges.toFixed(2)}</strong></span>
              </div>
            )}

            {error && (
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px', 
                  backgroundColor: 'var(--color-loss-bg)', 
                  border: '1px solid var(--color-loss-border)', 
                  color: 'var(--color-loss)',
                  padding: '12px',
                  borderRadius: '8px',
                  marginBottom: '16px',
                  fontSize: '0.85rem'
                }}
              >
                <ShieldAlert size={16} />
                <span>{error}</span>
              </div>
            )}

            {/* Grid 1: Basic Metadata */}
                <div 
                  style={{ 
                    display: 'grid', 
                    gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', 
                    gap: '12px', 
                    marginBottom: '16px' 
                  }}
                >
                  <div className="form-group">
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      name="date"
                      min={fyLimits.min}
                      max={fyLimits.max}
                      value={formData.date}
                      onChange={handleChange}
                      className="form-input"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Entry Time</label>
                    <input
                      type="time"
                      name="entryTime"
                      value={formData.entryTime}
                      onChange={handleChange}
                      className="form-input"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Exit Time</label>
                    <input
                      type="time"
                      name="exitTime"
                      value={formData.exitTime}
                      onChange={handleChange}
                      className="form-input"
                      style={usePartialExits ? { background: 'var(--surface-subtle)', color: 'var(--text-muted)', cursor: 'not-allowed' } : {}}
                      required
                      disabled={usePartialExits}
                    />
                  </div>
                  {formData.product === 'Delivery' && (
                    <div className="form-group">
                      <label className="form-label" style={{ color: 'var(--color-win)', fontWeight: 600 }}>Exit Date</label>
                      <input
                        type="date"
                        name="exitDate"
                        min={fyLimits.min}
                        max={fyLimits.max}
                        value={formData.exitDate || formData.date}
                        onChange={handleChange}
                        className="form-input"
                        style={{ borderColor: 'var(--color-win-border)' }}
                        required
                      />
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Product</label>
                    <select
                      name="product"
                      value={formData.product}
                      onChange={handleChange}
                      className="form-select"
                    >
                      <option value="Intraday">Intraday (MIS)</option>
                      <option value="Delivery">Overnight / Positional (NRML/CNC)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Segment</label>
                    <select
                      name="segment"
                      value={formData.segment}
                      onChange={handleChange}
                      className="form-select"
                    >
                      <option value="Equity">Equity</option>
                      <option value="F&O">F&O (Index/Stock)</option>
                      <option value="Commodity">Commodity</option>
                      <option value="Currency">Currency</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Active Account</label>
                    <select
                      name="brokerAccountId"
                      value={formData.brokerAccountId}
                      onChange={(e) => {
                        const accId = e.target.value;
                        const matched = brokerAccounts.find(a => a.id === accId);
                        setFormData(prev => ({
                          ...prev,
                          brokerAccountId: accId,
                          broker: matched ? matched.broker : 'Other'
                        }));
                      }}
                      className="form-select"
                    >
                      {(() => {
                        const selectedIds = activeAccountId && activeAccountId !== 'Combined'
                          ? activeAccountId.split(',').map(s => s.trim()).filter(Boolean)
                          : [];
                        const visibleAccounts = selectedIds.length > 0
                          ? brokerAccounts.filter(a => a.active && (selectedIds.includes(a.id) || a.id === formData.brokerAccountId))
                          : brokerAccounts.filter(a => a.active);
                        return visibleAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id} {...brokerOption(acc.broker)}>
                            {acc.accountName} ({acc.broker})
                          </option>
                        ));
                      })()}
                      {formData.brokerAccountId && !brokerAccounts.find(a => a.id === formData.brokerAccountId) && (
                        <option value={formData.brokerAccountId}>
                          {formData.broker} Account (Inactive)
                        </option>
                      )}
                      {brokerAccounts.length === 0 && <option value="">Other / Direct</option>}
                    </select>
                  </div>
                </div>

                {/* Conditionally Render F&O Options Fields */}
                {formData.segment === 'F&O' && (
                  <>
                    {/* Spread Mode Toggle */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(59, 130, 246, 0.05)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(59, 130, 246, 0.15)', marginBottom: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input 
                          type="checkbox" 
                          id="isMultiLeg" 
                          checked={isMultiLeg} 
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setIsMultiLeg(checked);
                            if (checked) {
                              setFormData(prev => ({ ...prev, action: 'SELL' }));
                              setLeg2Action('BUY');
                            }
                          }} 
                          style={{ accentColor: 'var(--primary)', cursor: 'pointer' }}
                        />
                        <label htmlFor="isMultiLeg" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-main)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>🛡️ Hedge Mode</span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 400 }}>(Spread / 2-Leg Trade)</span>
                        </label>
                      </div>

                      {isMultiLeg && editingLeg1Id && editingLeg2Id && (
                        <span style={{ fontSize: '0.72rem', color: 'var(--color-win)', background: 'var(--color-win-bg)', border: '1px solid var(--color-win-border)', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                          ✓ Paired Spread Linked (Leg 1 + Leg 2)
                        </span>
                      )}
                    </div>

                    {/* Quick Options Header / Presets */}
                    <div 
                      className="grid-logger-fo" 
                      style={{ 
                        marginBottom: '16px',
                        background: 'rgba(59, 130, 246, 0.03)',
                        border: '1px solid rgba(59, 130, 246, 0.1)',
                        padding: '12px',
                        borderRadius: '8px',
                        display: 'grid',
                        gridTemplateColumns: !isMultiLeg ? 'repeat(3, 1fr)' : 'repeat(3, 1fr)',
                        gap: '16px'
                      }}
                    >
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ color: 'var(--primary)' }}>Underlying Index</label>
                        <select
                          value={underlyingIndex}
                          onChange={(e) => {
                            const idx = e.target.value;
                            setUnderlyingIndex(idx);
                            const defaultLot = guessLotSize(idx);
                            setLotSizeInput(defaultLot.toString());
                            
                            const currentLots = parseFloat(lotsInput);
                            if (!isNaN(currentLots) && currentLots >= 0) {
                              setFormData(prev => ({ ...prev, qty: Math.round(currentLots * defaultLot) }));
                            } else if (formData.qty > 0) {
                              setLotsInput((formData.qty / defaultLot).toString());
                            }
                          }}
                          className="form-select"
                          style={{ borderColor: 'var(--primary-glow)' }}
                        >
                          <option value="NIFTY">NIFTY (Lot: {guessLotSize('NIFTY')})</option>
                          <option value="BANKNIFTY">BANKNIFTY (Lot: {guessLotSize('BANKNIFTY')})</option>
                          <option value="FINNIFTY">FINNIFTY (Lot: {guessLotSize('FINNIFTY')})</option>
                          <option value="MIDCPNIFTY">MIDCPNIFTY (Lot: {guessLotSize('MIDCPNIFTY')})</option>
                          <option value="SENSEX">SENSEX (Lot: {guessLotSize('SENSEX')})</option>
                          <option value="BANKEX">BANKEX (Lot: {guessLotSize('BANKEX')})</option>
                        </select>
                      </div>

                      {!isMultiLeg && (
                        <>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ color: 'var(--primary)' }}>Strike Price</label>
                            <input
                              type="number"
                              name="strikePrice"
                              value={formData.strikePrice || ''}
                              onChange={handleChange}
                              placeholder="e.g. 22400"
                              className="form-input"
                              style={{ borderColor: 'var(--primary-glow)' }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ color: 'var(--primary)' }}>Option Type</label>
                            <select
                              name="optionType"
                              value={formData.optionType}
                              onChange={handleChange}
                              className="form-select"
                              style={{ borderColor: 'var(--primary-glow)' }}
                            >
                              <option value="None">Futures / None</option>
                              <option value="CE">CE (Call Option)</option>
                              <option value="PE">PE (Put Option)</option>
                            </select>
                          </div>
                        </>
                      )}

                      {isMultiLeg && (
                        <>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ color: 'var(--violet)', fontWeight: 650 }}>Lots</label>
                            <input
                              type="number"
                              step="any"
                              value={lotsInput}
                              onChange={(e) => handleLotsChange(e.target.value)}
                              placeholder="e.g. 2"
                              className="form-input"
                              style={{ borderColor: 'var(--border-strong)' }}
                              required
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ color: 'var(--violet)', fontWeight: 650 }}>Total Quantity</label>
                            <input
                              type="number"
                              name="qty"
                              value={formData.qty}
                              onChange={handleChange}
                              className="form-input"
                              style={{ borderColor: 'var(--border-strong)' }}
                              required
                            />
                          </div>
                        </>
                      )}
                    </div>

                    {isMultiLeg && (
                      /* Two leg side-by-side card layout */
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
                        {/* Leg 1 Card */}
                        <div className="glass-card" style={{ padding: '16px', background: formData.action === 'BUY' ? 'rgba(52, 211, 153, 0.04)' : 'rgba(239, 68, 68, 0.04)', border: formData.action === 'BUY' ? '1px solid rgba(52, 211, 153, 0.15)' : '1px solid rgba(239, 68, 68, 0.15)' }}>
                          <h4 style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>Leg 1: Selling/Main Leg</span>
                          </h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Action</label>
                                <select
                                  name="action"
                                  value={formData.action}
                                  onChange={handleChange}
                                  className="form-select"
                                  style={{ color: formData.action === 'BUY' ? 'var(--color-win)' : 'var(--color-loss)', fontWeight: 600 }}
                                >
                                  <option value="BUY">BUY / Long</option>
                                  <option value="SELL">SELL / Short</option>
                                </select>
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Option Type</label>
                                <select
                                  name="optionType"
                                  value={formData.optionType}
                                  onChange={handleChange}
                                  className="form-select"
                                >
                                  <option value="CE">CE</option>
                                  <option value="PE">PE</option>
                                </select>
                              </div>
                            </div>

                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label">Strike Price</label>
                              <input
                                type="number"
                                name="strikePrice"
                                value={formData.strikePrice || ''}
                                onChange={handleChange}
                                placeholder="e.g. 22400"
                                className="form-input"
                                required
                              />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Entry Price</label>
                                <input
                                  type="number"
                                  name="entryPrice"
                                  value={formData.entryPrice || ''}
                                  onChange={handleChange}
                                  step="0.05"
                                  placeholder="0.00"
                                  className="form-input"
                                  required
                                />
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Exit Price</label>
                                <input
                                  type="number"
                                  name="exitPrice"
                                  value={formData.exitPrice || ''}
                                  onChange={handleChange}
                                  step="0.05"
                                  placeholder="0.00"
                                  className="form-input"
                                  required
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Leg 2 Card */}
                        <div className="glass-card" style={{ padding: '16px', background: leg2Action === 'BUY' ? 'rgba(52, 211, 153, 0.04)' : 'rgba(239, 68, 68, 0.04)', border: leg2Action === 'BUY' ? '1px solid rgba(52, 211, 153, 0.15)' : '1px solid rgba(239, 68, 68, 0.15)' }}>
                          <h4 style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>Leg 2: Hedge Leg</span>
                          </h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Action</label>
                                <select
                                  value={leg2Action}
                                  onChange={(e) => setLeg2Action(e.target.value as TradeAction)}
                                  className="form-select"
                                  style={{ color: leg2Action === 'BUY' ? 'var(--color-win)' : 'var(--color-loss)', fontWeight: 600 }}
                                >
                                  <option value="BUY">BUY / Long</option>
                                  <option value="SELL">SELL / Short</option>
                                </select>
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Option Type</label>
                                <select
                                  value={leg2OptionType}
                                  onChange={(e) => setLeg2OptionType(e.target.value as 'CE' | 'PE' | 'None')}
                                  className="form-select"
                                >
                                  <option value="CE">CE</option>
                                  <option value="PE">PE</option>
                                </select>
                              </div>
                            </div>

                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label">Strike Price</label>
                              <input
                                type="number"
                                value={leg2Strike || ''}
                                onChange={(e) => setLeg2Strike(parseFloat(e.target.value) || 0)}
                                placeholder="e.g. 22500"
                                className="form-input"
                                required
                              />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Entry Price</label>
                                <input
                                  type="number"
                                  value={leg2EntryPrice || ''}
                                  onChange={(e) => setLeg2EntryPrice(parseFloat(e.target.value) || 0)}
                                  step="0.05"
                                  placeholder="0.00"
                                  className="form-input"
                                  required
                                />
                              </div>
                              <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Exit Price</label>
                                <input
                                  type="number"
                                  value={leg2ExitPrice || ''}
                                  onChange={(e) => setLeg2ExitPrice(parseFloat(e.target.value) || 0)}
                                  step="0.05"
                                  placeholder="0.00"
                                  className="form-input"
                                  required
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Grid 2: Symbol & Broker & Product & Action */}
                {!isMultiLeg && (
                  <div 
                    style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', 
                      gap: '16px', 
                      marginBottom: '16px' 
                    }}
                  >
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Symbol / Ticker</label>
                      <input
                        type="text"
                        name="symbol"
                        list="tdp-trade-symbols"
                        value={formData.symbol}
                        onChange={handleChange}
                        placeholder={
                          formData.segment === 'Equity'
                            ? 'e.g. RELIANCE, HDFCBANK, TCS'
                            : formData.segment === 'Commodity'
                            ? 'e.g. GOLD, SILVER, CRUDEOIL'
                            : formData.segment === 'Currency'
                            ? 'e.g. USDINR, EURINR'
                            : 'e.g. NIFTY 23000 CE'
                        }
                        className="form-input"
                        required
                      />
                      <datalist id="tdp-trade-symbols">
                        {existingSymbols.map((sym) => (
                          <option key={sym} value={sym} />
                        ))}
                      </datalist>
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Action</label>
                      <select
                        name="action"
                        value={formData.action}
                        onChange={handleChange}
                        className="form-select"
                        style={{
                          color: formData.action === 'BUY' ? 'var(--color-win)' : 'var(--color-loss)',
                          fontWeight: 600,
                        }}
                      >
                        <option value="BUY" style={{ color: 'var(--color-win)' }}>BUY / Long</option>
                        <option value="SELL" style={{ color: 'var(--color-loss)' }}>SELL / Short</option>
                      </select>
                    </div>
                  </div>
                )}

                {isMultiLeg && (
                  /* Shared details for multi-leg mode */
                  <div 
                    style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', 
                      gap: '16px', 
                      marginBottom: '16px' 
                    }}
                  >

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Slippage (Pts)</label>
                      <input
                        type="number"
                        name="slippagePoints"
                        value={formData.slippagePoints}
                        onChange={handleChange}
                        step="0.05"
                        className="form-input"
                      />
                    </div>
                  </div>
                )}

                {/* Segment-Aware Quick Auto-Fill Tags (Futures & Options) */}
                {formData.segment === 'F&O' && (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 650 }}>Quick F&amp;O:</span>
                    <button
                      type="button"
                      onClick={() => handleQuickIndexOption('NIFTY', 'CE')}
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.75rem', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.2)', color: 'var(--primary)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}
                    >
                      + NIFTY CE
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickIndexOption('NIFTY', 'PE')}
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.75rem', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)', color: 'var(--color-loss)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}
                    >
                      + NIFTY PE
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickIndexOption('SENSEX', 'CE')}
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.75rem', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.2)', color: 'var(--primary)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}
                    >
                      + SENSEX CE
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickIndexOption('SENSEX', 'PE')}
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.75rem', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)', color: 'var(--color-loss)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}
                    >
                      + SENSEX PE
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickDerivative('F&O', 'NIFTY', 'FUT')}
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.75rem', background: 'rgba(168, 85, 247, 0.1)', border: '1px solid rgba(168, 85, 247, 0.25)', color: 'var(--violet)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}
                    >
                      + NIFTY FUT
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickDerivative('F&O', 'BANKNIFTY', 'FUT')}
                      className="btn"
                      style={{ padding: '4px 10px', fontSize: '0.75rem', background: 'rgba(168, 85, 247, 0.1)', border: '1px solid rgba(168, 85, 247, 0.25)', color: 'var(--violet)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}
                    >
                      + BANKNIFTY FUT
                    </button>
                  </div>
                )}

                {formData.segment === 'Equity' && !isMultiLeg && (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 650 }}>Quick Equity:</span>
                    {['RELIANCE', 'HDFCBANK', 'TCS', 'INFY', 'SBIN', 'ICICIBANK'].map((stock) => (
                      <button
                        key={stock}
                        type="button"
                        onClick={() => handleQuickSymbol(stock)}
                        className="btn"
                        style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.22)', color: 'var(--profit)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}
                      >
                        + {stock}
                      </button>
                    ))}
                  </div>
                )}

                {formData.segment === 'Commodity' && !isMultiLeg && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 650 }}>Quick Commodity:</span>
                      <button type="button" onClick={() => handleQuickDerivative('Commodity', 'CRUDEOIL', 'CE', 6200)} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.22)', color: 'var(--primary)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                        + CRUDEOIL CE
                      </button>
                      <button type="button" onClick={() => handleQuickDerivative('Commodity', 'CRUDEOIL', 'PE', 6200)} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.22)', color: 'var(--color-loss)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                        + CRUDEOIL PE
                      </button>
                      <button type="button" onClick={() => handleQuickDerivative('Commodity', 'GOLD', 'CE', 75000)} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.22)', color: 'var(--primary)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                        + GOLD CE
                      </button>
                      <button type="button" onClick={() => handleQuickDerivative('Commodity', 'GOLD', 'PE', 75000)} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.22)', color: 'var(--color-loss)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                        + GOLD PE
                      </button>
                      <button type="button" onClick={() => handleQuickDerivative('Commodity', 'SILVER', 'FUT')} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.22)', color: 'var(--warning)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                        + SILVER FUT
                      </button>
                      <button type="button" onClick={() => handleQuickDerivative('Commodity', 'NATURALGAS', 'FUT')} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.22)', color: 'var(--warning)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                        + NATURALGAS FUT
                      </button>
                    </div>
                  </div>
                )}

                {formData.segment === 'Currency' && !isMultiLeg && (
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 650 }}>Quick Currency:</span>
                    <button type="button" onClick={() => handleQuickDerivative('Currency', 'USDINR', 'CE', 84.5)} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.22)', color: 'var(--primary)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                      + USDINR CE
                    </button>
                    <button type="button" onClick={() => handleQuickDerivative('Currency', 'USDINR', 'PE', 84.5)} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.22)', color: 'var(--color-loss)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                      + USDINR PE
                    </button>
                    <button type="button" onClick={() => handleQuickDerivative('Currency', 'USDINR', 'FUT')} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.22)', color: 'var(--accent-light)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                      + USDINR FUT
                    </button>
                    <button type="button" onClick={() => handleQuickDerivative('Currency', 'EURINR', 'FUT')} className="btn" style={{ padding: '4px 10px', fontSize: '0.74rem', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.22)', color: 'var(--accent-light)', height: '28px', cursor: 'pointer', borderRadius: '6px' }}>
                      + EURINR FUT
                    </button>
                  </div>
                )}

                {/* Commodity / Currency Contract Type & Strike Price */}
                {(formData.segment === 'Commodity' || formData.segment === 'Currency') && !isMultiLeg && (
                  <div
                    style={{
                      marginBottom: '16px',
                      background: 'rgba(245, 158, 11, 0.04)',
                      border: '1px solid rgba(245, 158, 11, 0.14)',
                      padding: '12px',
                      borderRadius: '8px',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '16px',
                    }}
                  >
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ color: 'var(--warning)', fontWeight: 600 }}>Contract Type</label>
                      <select
                        name="optionType"
                        value={formData.optionType}
                        onChange={handleChange}
                        className="form-select"
                        style={{ borderColor: 'rgba(245, 158, 11, 0.25)' }}
                      >
                        <option value="None">Futures / None</option>
                        <option value="CE">CE (Call Option)</option>
                        <option value="PE">PE (Put Option)</option>
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ color: 'var(--warning)', fontWeight: 600 }}>Strike Price (if Option)</label>
                      <input
                        type="number"
                        step="any"
                        name="strikePrice"
                        value={formData.strikePrice || ''}
                        onChange={handleChange}
                        placeholder={formData.optionType === 'None' ? 'N/A for Futures' : 'e.g. 6200'}
                        disabled={formData.optionType === 'None'}
                        className="form-input"
                        style={{ borderColor: 'rgba(245, 158, 11, 0.25)' }}
                      />
                    </div>
                  </div>
                )}

                {/* Conditionally Render Equity Delivery Holding Type (STCG vs LTCG) */}
                {formData.segment === 'Equity' && formData.product === 'Delivery' && (
                  <div 
                    style={{ 
                      marginBottom: '16px',
                      background: 'rgba(16, 185, 129, 0.04)',
                      border: '1px solid rgba(16, 185, 129, 0.1)',
                      padding: '12px',
                      borderRadius: '8px',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '16px'
                    }}
                  >
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ color: 'var(--color-win)', fontWeight: 600 }}>Capital Gains Holding Duration</label>
                      <select
                        name="holdingType"
                        value={formData.holdingType}
                        onChange={handleChange}
                        className="form-select"
                        style={{ borderColor: 'rgba(16, 185, 129, 0.2)' }}
                      >
                        <option value="Short Term">Short Term / Swing (&lt; 1 Year) [STCG 20%]</option>
                        <option value="Long Term">Long Term Investment (&gt; 1 Year) [LTCG 12.5%]</option>
                      </select>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                      Used to calculate correct Indian capital gains taxes. STCG is taxed at 20%. LTCG is taxed at 12.5% after ₹1.25L exemption.
                    </div>
                  </div>
                )}

            {/* Conditionally Render Derivative Lot Calculator (F&O, Commodity, Currency) */}
            {formData.segment !== 'Equity' && !isMultiLeg && (
              <div 
                className="grid-logger-fo" 
                style={{ 
                  marginBottom: '16px',
                  background: 'rgba(191, 87, 242, 0.03)',
                  border: '1px solid rgba(191, 87, 242, 0.08)',
                  padding: '12px',
                  borderRadius: '8px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '16px'
                }}
              >
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ color: 'var(--violet)', fontWeight: 600 }}>Lots</label>
                  <input
                    type="number"
                    step="any"
                    value={lotsInput}
                    onChange={(e) => handleLotsChange(e.target.value)}
                    placeholder="e.g. 2"
                    className="form-input"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ color: 'var(--violet)', fontWeight: 600 }}>Lot Size</label>
                  <input
                    type="number"
                    value={lotSizeInput}
                    onChange={(e) => handleLotSizeChange(e.target.value)}
                    placeholder="e.g. 75"
                    className="form-input"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ color: 'var(--violet)', fontWeight: 600 }}>Total Quantity</label>
                  <input
                    type="number"
                    name="qty"
                    value={formData.qty}
                    onChange={handleChange}
                    className="form-input"
                    style={{ borderColor: 'var(--border-strong)', ...(usePartialExits ? { background: 'var(--surface-subtle)', color: 'var(--text-muted)', cursor: 'not-allowed' } : {}) }}
                    required
                    disabled={usePartialExits}
                  />
                </div>
              </div>
            )}

            {/* Grid 3: Trade Execution Numbers */}
            {!isMultiLeg && (
              <div 
                style={{ 
                  display: 'grid', 
                  gridTemplateColumns: formData.segment !== 'Equity' ? 'repeat(3, 1fr)' : 'repeat(4, 1fr)', 
                  gap: '16px', 
                  marginBottom: '16px' 
                }}
              >
                {formData.segment === 'Equity' && (
                  <div className="form-group">
                    <label className="form-label">Qty</label>
                    <input
                      type="number"
                      name="qty"
                      value={formData.qty}
                      onChange={handleChange}
                      min="1"
                      className="form-input"
                      style={usePartialExits ? { background: 'var(--surface-subtle)', color: 'var(--text-muted)', cursor: 'not-allowed' } : {}}
                      required
                      disabled={usePartialExits}
                    />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Entry Price</label>
                  <input
                    type="number"
                    name="entryPrice"
                    value={formData.entryPrice || ''}
                    onChange={handleChange}
                    step="0.05"
                    placeholder="0.00"
                    className="form-input"
                    required
                  />
                </div>
                <div className="form-group" style={{ position: 'relative' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Exit Price</label>
                    <button 
                      type="button"
                      onClick={() => {
                        const active = !usePartialExits;
                        setUsePartialExits(active);
                        if (active && partialExits.length === 1 && partialExits[0].qty === 0) {
                          setPartialExits([{ id: '1', qty: formData.qty || 0, price: formData.exitPrice || 0, time: formData.exitTime || new Date().toTimeString().slice(0, 5) }]);
                        }
                      }}
                      style={{ background: 'none', border: 'none', color: 'var(--violet)', fontSize: '0.72rem', cursor: 'pointer', padding: 0, lineHeight: 1 }}
                    >
                      {usePartialExits ? "← Single Exit" : "+ Partial Exits"}
                    </button>
                  </div>
                  {!usePartialExits ? (
                    <input
                      type="number"
                      name="exitPrice"
                      value={formData.exitPrice || ''}
                      onChange={handleChange}
                      step="0.05"
                      placeholder="0.00"
                      className="form-input"
                      required
                    />
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', height: '36px', background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0 10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Avg: ₹{formData.exitPrice || '0.00'} (Calc)
                    </div>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Slippage (Pts)</label>
                  <input
                    type="number"
                    name="slippagePoints"
                    value={formData.slippagePoints}
                    onChange={handleChange}
                    step="0.05"
                    className="form-input"
                  />
                </div>
              </div>
            )}

            {/* Partial Exits Legs Row list */}
            {usePartialExits && (
              <div 
                className="glass-card" 
                style={{ 
                  padding: '12px 16px', 
                  marginBottom: '16px', 
                  border: '1px dashed var(--border-color)', 
                  background: 'var(--surface-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-main)' }}>Partial Exit Legs</span>
                  <button 
                    type="button" 
                    onClick={() => setPartialExits([...partialExits, { id: Date.now().toString(), qty: 0, price: 0, time: new Date().toTimeString().slice(0, 5) }])}
                    className="btn btn-secondary" 
                    style={{ padding: '3px 8px', fontSize: '0.7rem', height: '24px' }}
                  >
                    + Add Leg
                  </button>
                </div>

                {partialExits.map((leg, idx) => (
                  <div key={leg.id} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <div style={{ flex: '1.2' }}>
                      <input 
                        type="number" 
                        placeholder="Qty (Units)" 
                        value={leg.qty || ''} 
                        onChange={(e) => {
                          const updated = [...partialExits];
                          updated[idx].qty = parseFloat(e.target.value) || 0;
                          setPartialExits(updated);
                        }}
                        className="form-input"
                        style={{ height: '30px', fontSize: '0.78rem' }}
                        required
                      />
                    </div>
                    <div style={{ flex: '1.2' }}>
                      <input 
                        type="number" 
                        placeholder="Exit Price" 
                        value={leg.price || ''} 
                        onChange={(e) => {
                          const updated = [...partialExits];
                          updated[idx].price = parseFloat(e.target.value) || 0;
                          setPartialExits(updated);
                        }}
                        className="form-input"
                        style={{ height: '30px', fontSize: '0.78rem' }}
                        step="0.05"
                        required
                      />
                    </div>
                    <div style={{ flex: '1' }}>
                      <input 
                        type="time" 
                        value={leg.time || ''} 
                        onChange={(e) => {
                          const updated = [...partialExits];
                          updated[idx].time = e.target.value;
                          setPartialExits(updated);
                        }}
                        className="form-input"
                        style={{ height: '30px', fontSize: '0.78rem', padding: '0 4px' }}
                        required
                      />
                    </div>
                    {partialExits.length > 1 && (
                      <button 
                        type="button" 
                        onClick={() => {
                          setPartialExits(partialExits.filter(l => l.id !== leg.id));
                        }}
                        style={{ background: 'none', border: 'none', color: 'var(--color-loss)', cursor: 'pointer', fontSize: '0.85rem', padding: '4px' }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Charges & Contract Notes Notice */}
            <div style={{ 
              borderTop: '1px solid var(--border-color)', 
              paddingTop: '14px', 
              marginBottom: '16px',
              background: 'rgba(59, 130, 246, 0.03)',
              border: '1px solid rgba(59, 130, 246, 0.12)',
              borderRadius: '8px',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 650, color: 'var(--text-main)', display: 'block' }}>
                    Streamlined Trade Logging
                  </span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                    Exact daily brokerage & govt taxes can be entered directly from your broker's contract note via the <strong>Contract Notes</strong> tab at day-end.
                  </span>
                </div>
              </div>
            </div>

            {/* Grid 4: Setup & Strategy */}
            <div className="grid-2col-equal-small" style={{ marginBottom: '16px', gap: '16px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Strategy</label>
                <select
                  name="strategy"
                  value={formData.strategy}
                  onChange={handleChange}
                  className="form-select"
                >
                  {setups.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  {setups.length === 0 && <option value="">No setups defined</option>}
                </select>
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Setup Type</label>
                <select
                  name="setupType"
                  value={formData.setupType}
                  onChange={handleChange}
                  className="form-select"
                >
                  <option value="None">None</option>
                  <option value="Breakout">Breakout</option>
                  <option value="Pullback">Pullback</option>
                  <option value="Reversal">Reversal</option>
                  <option value="Range Bound">Range Bound</option>
                </select>
              </div>
            </div>

            {isQuickEntry && (
              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px', marginBottom: '12px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ height: '30px', padding: '0 12px', fontSize: '0.75rem' }}
                  onClick={() => setShowMoreOptions((prev) => !prev)}
                >
                  {showMoreOptions ? 'Hide Advanced Psychology & Notes' : 'More (Psychology, Notes, Tags & Chart)'}
                </button>
              </div>
            )}

            {(!isQuickEntry || showMoreOptions) && (
            <>
            {/* Psychology: Emotions & Mistakes */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '0.95rem', marginBottom: '12px' }}>Trading Psychology & Emotions</h3>
              
              <div className="form-group">
                <label className="form-label">Dominant Emotion</label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {EMOTIONS.map((emo) => {
                    const isSelected = formData.emotion === emo.value;
                    return (
                      <button
                        type="button"
                        key={emo.value}
                        ref={isSelected ? slideSelection : undefined}
                        onClick={() => setFormData((prev) => ({ ...prev, emotion: emo.value }))}
                        className="btn"
                        style={{
                          flex: '1',
                          minWidth: '90px',
                          padding: '8px 12px',
                          fontSize: '0.85rem',
                          background: isSelected ? 'var(--primary)' : 'var(--bg-card)',
                          border: `1.5px solid ${isSelected ? 'var(--primary)' : 'var(--border-color)'}`,
                          color: isSelected ? '#fff' : 'var(--text-main)',
                        }}
                      >
                        <span style={{ marginRight: '6px' }}>{emo.emoji}</span>
                        {emo.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-group" style={{ marginTop: '16px' }}>
                <TradeOptionEditor {...mistakeOptions} toggle={toggleMistakeTag}>
                  <label className="form-label" style={{ marginBottom: 0 }}>Execution Mistake Tag(s)</label>
                  {selectedMistakes.length > 0 && (
                    <span style={{ fontSize: '0.72rem', color: '#ff6b6b', fontWeight: 650, background: 'rgba(255, 69, 58, 0.1)', padding: '2px 8px', borderRadius: '12px', border: '1px solid rgba(255, 69, 58, 0.25)' }}>
                      {selectedMistakes.length} tag{selectedMistakes.length > 1 ? 's' : ''} selected
                    </span>
                  )}
                </TradeOptionEditor>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {mistakeOptions.choices.map((m) => {
                    const isNone = m === 'None';
                    const isSelected = isNone 
                      ? selectedMistakes.length === 0 
                      : selectedMistakes.includes(m);
                    return (
                      <button
                        type="button"
                        key={m} aria-pressed={isSelected}
                        onClick={() => toggleMistakeTag(m)}
                        className="btn trade-choice"
                        style={{
                          padding: '6px 12px',
                          fontSize: '0.78rem',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'all 0.15s ease',
                          cursor: 'pointer',
                          background: isSelected 
                            ? (isNone ? 'var(--color-win-bg)' : 'rgba(255, 69, 58, 0.18)') 
                            : 'var(--bg-card)',
                          border: isSelected 
                            ? `1.5px solid ${isNone ? 'var(--color-win)' : 'var(--color-loss)'}` 
                            : '1.5px solid var(--border-color)',
                          color: isSelected 
                            ? (isNone ? 'var(--color-win)' : '#ff6b6b') 
                            : 'var(--text-dim)',
                          fontWeight: isSelected ? 650 : 400,
                          boxShadow: isSelected ? (isNone ? '0 0 8px rgba(16, 185, 129, 0.2)' : '0 0 8px rgba(255, 69, 58, 0.25)') : 'none'
                        }}
                      >
                        {isSelected ? (
                          <Check size={12} color={isNone ? 'var(--color-win)' : '#ff6b6b'} />
                        ) : (
                          isNone ? <Check size={12} /> : <AlertTriangle size={12} />
                        )}
                        <span>{isNone ? 'No Mistake (Clean Trade)' : m}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Checklist Rules */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginBottom: '16px' }}>
              <TradeOptionEditor {...ruleOptions} toggle={handleRuleToggle}>
                <h3 style={{ fontSize: '0.92rem', margin: 0 }}>Rule Checklist Compliance</h3>
              </TradeOptionEditor>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                {(() => {
                  return ruleOptions.choices.map((rule) => {
                    const isChecked = formData.rulesFollowed?.includes(rule) ?? false;
                    return (
                      <button
                        type="button"
                        key={rule} aria-pressed={isChecked} className="trade-choice"
                        onClick={() => handleRuleToggle(rule)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          background: isChecked ? 'var(--primary-glow)' : 'var(--bg-card)',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: `1.5px solid ${isChecked ? 'var(--primary)' : 'var(--border-color)'}`,
                          color: isChecked ? 'var(--text-main)' : 'var(--text-muted)',
                          fontWeight: isChecked ? 600 : 400,
                          transition: 'all 0.15s ease',
                          textAlign: 'left'
                        }}
                      >
                        <span>{rule}</span>
                        <div 
                          style={{ 
                            width: '16px', 
                            height: '16px', 
                            borderRadius: '4px', 
                            border: `1.5px solid ${isChecked ? 'var(--primary)' : 'var(--border-color)'}`,
                            background: isChecked ? 'var(--primary)' : 'transparent',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {isChecked && <Check size={11} color="#ffffff" strokeWidth={3} />}
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Notes */}
            <div className="form-group" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
              <label className="form-label">Trade Notes & Reflections</label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Write trade setup notes, mistakes, post-market feelings..."
                rows={3}
                className="form-textarea"
                style={{ marginBottom: '14px' }}
              />
            </div>

            {/* Chart Screenshot (Ctrl+V Paste) or TradingView Link */}
            <div className="form-group" style={{ marginBottom: '14px' }}>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <ImageIcon size={13} color="var(--primary)" />
                  Chart Screenshot (Ctrl+V Paste) / TradingView Link
                </span>
                {formData.chartUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      if (formData.chartUrl) deleteChartImage(formData.chartUrl);
                      setFormData(prev => ({ ...prev, chartUrl: '' }));
                    }}
                    style={{ background: 'none', border: 'none', color: 'var(--color-loss)', fontSize: '0.7rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', padding: 0 }}
                  >
                    <Trash2 size={11} /> Remove Chart
                  </button>
                )}
              </label>
              <input
                type="text"
                name="chartUrl"
                value={formData.chartUrl?.startsWith('idb://') || formData.chartUrl?.startsWith('data:image') ? '[Chart Screenshot Stored in IndexedDB — Zero LocalStorage Load]' : (formData.chartUrl || '')}
                readOnly={Boolean(formData.chartUrl?.startsWith('idb://') || formData.chartUrl?.startsWith('data:image'))}
                onChange={(e) => setFormData(prev => ({ ...prev, chartUrl: e.target.value }))}
                onPaste={async (e) => {
                  const items = e.clipboardData?.items;
                  if (!items) return;
                  for (let i = 0; i < items.length; i++) {
                    if (items[i].type.startsWith('image/')) {
                      e.preventDefault();
                      const file = items[i].getAsFile();
                      if (!file) return;
                      try {
                        const chartRef = await savePastedChartImage(file);
                        setFormData(prev => ({ ...prev, chartUrl: chartRef }));
                      } catch (err) {
                        console.error('Failed to store chart image:', err);
                      }
                      break;
                    }
                  }
                }}
                placeholder="Paste image with Ctrl+V here OR paste TradingView snapshot URL..."
                className="form-input"
              />
              {formData.chartUrl && <ChartPreview chartUrl={formData.chartUrl} alt="Trade Chart Preview" maxHeight="190px" />}
            </div>

            {/* Collapsible Custom Tags */}
            <div style={{ marginTop: '12px', marginBottom: '16px' }}>
              <button
                type="button"
                onClick={() => setShowTagsField(!showTagsField)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: 0,
                  fontWeight: 600
                }}
              >
                {showTagsField ? '[-]' : '[+]'} Show Custom Tags input (never used)
              </button>

              {showTagsField && (
                <div className="form-group" style={{ marginTop: '10px' }}>
                  <label className="form-label">Custom Tags (comma separated)</label>
                  <input
                    type="text"
                    placeholder="e.g. scalp, expiry, fomo, rangebound"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="form-input"
                  />
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '4px', display: 'block' }}>
                    Separate tags with commas. Hashtag prefix (#) will be added automatically.
                  </span>
                </div>
              )}
            </div>
            </>
            )}
          </div>
          
          <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button type="button" className="btn btn-secondary" onClick={handleClose}>
                Cancel
              </button>
              {(duplicateTradeId || !editTradeId) && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.74rem', color: 'var(--text-muted)', cursor: 'pointer', userSelect: 'none' }}>
                  <input
                    type="checkbox"
                    checked={keepOpenAfterSave}
                    onChange={(e) => setKeepOpenAfterSave(e.target.checked)}
                    style={{ accentColor: 'var(--primary)', cursor: 'pointer' }}
                  />
                  <span>Keep open for continuous re-entries</span>
                </label>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {(duplicateTradeId || !editTradeId) && (
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="btn btn-secondary pill-button"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: 'rgba(234, 179, 8, 0.15)',
                    border: '1px solid rgba(234, 179, 8, 0.4)',
                    color: 'var(--warning)',
                    fontWeight: 650
                  }}
                  title="Save this trade and keep window open with the same setup for faster consecutive trade entries"
                >
                  <Zap size={15} />
                  <span>Save &amp; Add Another (Keep Open)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="btn btn-primary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 650 }}
              >
                <Save size={16} />
                <span>{duplicateTradeId ? 'Save & Close' : editTradeId ? 'Update Log' : 'Save & Close'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
