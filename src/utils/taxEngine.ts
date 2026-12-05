import type { Segment, Product, TradeAction, BrokerChargesConfig } from '../types';
import { STATUTORY_RATES } from '../data/chargeRates';

interface TaxResult {
  brokerage: number;
  stt: number;
  exchangeTx: number;
  sebiFee: number;
  stampDuty: number;
  gst: number;
  totalCharges: number;
}

export function isOptionContract(
  optionType?: 'CE' | 'PE' | 'None',
  symbol?: string
): boolean {
  if (optionType === 'CE' || optionType === 'PE') return true;
  if (optionType === 'None') return false;
  if (!symbol) return false;
  return /\b\d+(?:\.\d+)?\s*(CE|PE)$/i.test(symbol.trim());
}

/**
 * Calculates Indian Stock Market brokerage, taxes, and other charges.
 * Uses official rates from src/data/chargeRates.ts.
 */
export function calculateIndianTaxesAndBrokerage(
  segment: Segment,
  product: Product,
  action: TradeAction,
  qty: number,
  entryPrice: number,
  exitPrice: number,
  chargesConfig?: BrokerChargesConfig,
  isOption?: boolean,
  partialExits?: { qty: number; price: number }[],
  _strategy?: string,
  symbol?: string,
  optionType?: 'CE' | 'PE' | 'None'
): TaxResult {
  if (!qty || qty <= 0 || isNaN(qty) || isNaN(entryPrice) || isNaN(exitPrice)) {
    return {
      brokerage: 0,
      stt: 0,
      exchangeTx: 0,
      sebiFee: 0,
      stampDuty: 0,
      gst: 0,
      totalCharges: 0,
    };
  }

  // Determine buy and sell prices/values based on trade action (BUY = Long, SELL = Short)
  const validPartialExits = (partialExits || []).filter(
    (leg) => leg && leg.qty > 0 && leg.price > 0
  );
  const partialExitsValue = validPartialExits.reduce(
    (sum, leg) => sum + leg.qty * leg.price,
    0
  );

  const isLong = action === 'BUY';
  const buyValue = isLong
    ? qty * (entryPrice || 0)
    : validPartialExits.length > 0
    ? partialExitsValue
    : qty * (exitPrice || 0);
  const sellValue = isLong
    ? validPartialExits.length > 0
      ? partialExitsValue
      : qty * (exitPrice || 0)
    : qty * (entryPrice || 0);
  const totalTurnover = buyValue + sellValue;

  let brokerage = 0;
  let stt = 0;
  let exchangeTx = 0;
  let sebiFee = 0;
  let stampDuty = 0;
  let gst = 0;

  const exitLegsCount = validPartialExits.length > 0 ? validPartialExits.length : 1;

  // Helper for percentage brokerage exit legs calculation
  const calcExitBrokerage = (ratePct: number, maxFee: number) => {
    if (validPartialExits.length > 0) {
      return validPartialExits.reduce((sum, leg) => {
        const legValue = leg.qty * leg.price;
        return sum + Math.min(maxFee, legValue * (ratePct / 100));
      }, 0);
    }
    return Math.min(maxFee, sellValue * (ratePct / 100));
  };

  const symUpper = (symbol || '').toUpperCase();
  const isBSE = symUpper.includes('SENSEX') || symUpper.includes('BANKEX') || symUpper.includes('BSE');

  // Options detection: optionType first, then strict strike+CE/PE suffix regex (never by price or substring)
  const isOptionCalculated = isOption !== undefined
    ? isOption
    : isOptionContract(optionType, symbol);

  // 1. Brokerage & Exchange Tx Charges
  if (segment === 'Equity') {
    if (product === 'Delivery') {
      // Equity Delivery
      if (chargesConfig) {
        const buyBroker = Math.min(chargesConfig.deliveryMaxFee || Infinity, buyValue * (chargesConfig.deliveryRatePct / 100));
        const sellBroker = calcExitBrokerage(chargesConfig.deliveryRatePct, chargesConfig.deliveryMaxFee || Infinity);
        brokerage = buyBroker + sellBroker;
      } else {
        brokerage = 0; // Default Dhan / Zerodha Delivery is ₹0
      }
      exchangeTx = totalTurnover * (isBSE ? STATUTORY_RATES.equityDelivery.bseExchangeTxRate.value : STATUTORY_RATES.equityDelivery.nseExchangeTxRate.value);
      stt = totalTurnover * STATUTORY_RATES.equityDelivery.sttBuyRate.value;
      stampDuty = buyValue * STATUTORY_RATES.equityDelivery.stampDutyBuyRate.value;
    } else {
      // Equity Intraday (MIS)
      if (chargesConfig) {
        const buyBroker = Math.min(chargesConfig.intradayMaxFee || Infinity, buyValue * (chargesConfig.intradayRatePct / 100));
        const sellBroker = calcExitBrokerage(chargesConfig.intradayRatePct, chargesConfig.intradayMaxFee || Infinity);
        brokerage = buyBroker + sellBroker;
      } else {
        const buyBroker = Math.min(20, buyValue * 0.0003); // 0.03% or ₹20 max
        const sellBroker = calcExitBrokerage(0.03, 20);
        brokerage = buyBroker + sellBroker;
      }
      exchangeTx = totalTurnover * (isBSE ? STATUTORY_RATES.equityIntraday.bseExchangeTxRate.value : STATUTORY_RATES.equityIntraday.nseExchangeTxRate.value);
      stt = sellValue * STATUTORY_RATES.equityIntraday.sttSellRate.value;
      stampDuty = buyValue * STATUTORY_RATES.equityIntraday.stampDutyBuyRate.value;
    }
  } else if (segment === 'F&O') {
    if (isOptionCalculated) {
      // Equity & Index Options
      if (chargesConfig) {
        const flatFee = chargesConfig.optionsFlatFee ?? 20;
        const entryBroker = flatFee;
        const exitBroker = flatFee * exitLegsCount;
        brokerage = entryBroker + exitBroker; // Flat ₹20 per executed order
      } else {
        brokerage = 20 * (1 + exitLegsCount); // Default ₹20 per order
      }
      exchangeTx = totalTurnover * (isBSE ? STATUTORY_RATES.foOptions.bseExchangeTxRate.value : STATUTORY_RATES.foOptions.nseExchangeTxRate.value);
      stt = sellValue * STATUTORY_RATES.foOptions.sttSellRate.value;
      stampDuty = buyValue * STATUTORY_RATES.foOptions.stampDutyBuyRate.value;
    } else {
      // Equity & Index Futures
      if (chargesConfig) {
        const buyBroker = Math.min(chargesConfig.futuresMaxFee || Infinity, buyValue * (chargesConfig.futuresRatePct / 100));
        const sellBroker = calcExitBrokerage(chargesConfig.futuresRatePct, chargesConfig.futuresMaxFee || Infinity);
        brokerage = buyBroker + sellBroker;
      } else {
        const buyBroker = Math.min(20, buyValue * 0.0003);
        const sellBroker = calcExitBrokerage(0.03, 20);
        brokerage = buyBroker + sellBroker;
      }
      exchangeTx = totalTurnover * STATUTORY_RATES.foFutures.nseExchangeTxRate.value;
      stt = sellValue * STATUTORY_RATES.foFutures.sttSellRate.value;
      stampDuty = buyValue * STATUTORY_RATES.foFutures.stampDutyBuyRate.value;
    }
  } else if (segment === 'Commodity') {
    // MCX Commodity Charges
    if (isOptionCalculated) {
      // Commodity Options
      if (chargesConfig) {
        const flatFee = chargesConfig.optionsFlatFee ?? 20;
        brokerage = flatFee * (1 + exitLegsCount);
      } else {
        brokerage = 20 * (1 + exitLegsCount);
      }
      exchangeTx = totalTurnover * STATUTORY_RATES.commodityOptions.mcxExchangeTxRate.value;
      stt = sellValue * STATUTORY_RATES.commodityOptions.cttSellRate.value;
      stampDuty = buyValue * STATUTORY_RATES.commodityOptions.stampDutyBuyRate.value;
    } else {
      // Commodity Futures
      if (chargesConfig) {
        const buyBroker = Math.min(chargesConfig.futuresMaxFee || Infinity, buyValue * (chargesConfig.futuresRatePct / 100));
        const sellBroker = calcExitBrokerage(chargesConfig.futuresRatePct, chargesConfig.futuresMaxFee || Infinity);
        brokerage = buyBroker + sellBroker;
      } else {
        const buyBroker = Math.min(20, buyValue * 0.0002);
        const sellBroker = calcExitBrokerage(0.02, 20);
        brokerage = buyBroker + sellBroker;
      }
      exchangeTx = totalTurnover * STATUTORY_RATES.commodityFutures.mcxExchangeTxRate.value;
      stt = sellValue * STATUTORY_RATES.commodityFutures.cttSellRate.value;
      stampDuty = buyValue * STATUTORY_RATES.commodityFutures.stampDutyBuyRate.value;
    }
  } else if (segment === 'Currency') {
    // CDS charges (No STT)
    if (isOptionCalculated) {
      if (chargesConfig) {
        const flatFee = chargesConfig.optionsFlatFee ?? 20;
        brokerage = flatFee * (1 + exitLegsCount);
      } else {
        brokerage = 20 * (1 + exitLegsCount);
      }
      exchangeTx = totalTurnover * STATUTORY_RATES.currencyOptions.nseExchangeTxRate.value;
      stt = STATUTORY_RATES.currencyOptions.sttSellRate.value;
      stampDuty = buyValue * STATUTORY_RATES.currencyOptions.stampDutyBuyRate.value;
    } else {
      if (chargesConfig) {
        const buyBroker = Math.min(chargesConfig.futuresMaxFee || Infinity, buyValue * (chargesConfig.futuresRatePct / 100));
        const sellBroker = calcExitBrokerage(chargesConfig.futuresRatePct, chargesConfig.futuresMaxFee || Infinity);
        brokerage = buyBroker + sellBroker;
      } else {
        const buyBroker = Math.min(20, buyValue * 0.0003);
        const sellBroker = calcExitBrokerage(0.03, 20);
        brokerage = buyBroker + sellBroker;
      }
      exchangeTx = totalTurnover * STATUTORY_RATES.currencyFutures.nseExchangeTxRate.value;
      stt = STATUTORY_RATES.currencyFutures.sttSellRate.value;
      stampDuty = buyValue * STATUTORY_RATES.currencyFutures.stampDutyBuyRate.value;
    }
  }

  // 3. SEBI Turnover Fee (Rs 10 / Crore = 0.000001 of total turnover)
  sebiFee = totalTurnover * STATUTORY_RATES.sebiTurnoverFeeRate.value;

  // 4. GST (18% on Brokerage + Exchange Tx + SEBI Fee)
  gst = (brokerage + exchangeTx + sebiFee) * STATUTORY_RATES.gstRate.value;

  // Round values to 2 decimal places
  brokerage = Math.round(brokerage * 100) / 100;
  stt = Math.round(stt * 100) / 100;
  exchangeTx = Math.round(exchangeTx * 100) / 100;
  sebiFee = Math.round(sebiFee * 100) / 100;
  stampDuty = Math.round(stampDuty * 100) / 100;
  gst = Math.round(gst * 100) / 100;

  const totalCharges = Math.round((brokerage + stt + exchangeTx + sebiFee + stampDuty + gst) * 100) / 100;

  return {
    brokerage,
    stt,
    exchangeTx,
    sebiFee,
    stampDuty,
    gst,
    totalCharges,
  };
}
