export type CalculatorSegment =
  | 'Equity Intraday'
  | 'Equity Delivery'
  | 'F&O Options'
  | 'F&O Futures'
  | 'Commodity / Currency';

export interface BrokerageInput {
  segment: CalculatorSegment;
  buyPrice: number;
  sellPrice: number;
  quantity: number;
  brokeragePerOrder?: number;
}

export interface BrokerageBreakdown {
  grossPnL: number;
  turnover: number;
  brokerage: number;
  sttOrCtt: number;
  exchangeTxn: number;
  sebiFee: number;
  stampDuty: number;
  gst: number;
  totalCharges: number;
  breakEvenPoints: number;
  netPnL: number;
}

export function calculateIndicativeBrokerage(input: BrokerageInput): BrokerageBreakdown {
  const buy = Math.max(0, Number.isFinite(input.buyPrice) ? input.buyPrice : 0);
  const sell = Math.max(0, Number.isFinite(input.sellPrice) ? input.sellPrice : 0);
  const qty = Math.max(0, Number.isFinite(input.quantity) ? input.quantity : 0);
  const perOrder = Math.max(0, Number.isFinite(input.brokeragePerOrder ?? 20) ? (input.brokeragePerOrder ?? 20) : 20);

  const buyVal = buy * qty;
  const sellVal = sell * qty;
  const turnover = buyVal + sellVal;
  const grossPnL = (sell - buy) * qty;

  let brokerage = 0;
  let sttOrCtt = 0;
  let exchangeTxn = 0;
  let stampDuty = 0;

  switch (input.segment) {
    case 'F&O Options':
      brokerage = qty > 0 ? perOrder * 2 : 0;
      sttOrCtt = sellVal * 0.001;
      exchangeTxn = turnover * 0.0003503;
      stampDuty = buyVal * 0.00003;
      break;
    case 'F&O Futures':
      brokerage = qty > 0 ? perOrder * 2 : 0;
      sttOrCtt = sellVal * 0.0002;
      exchangeTxn = turnover * 0.0000183;
      stampDuty = buyVal * 0.00002;
      break;
    case 'Equity Intraday':
      brokerage = qty > 0 ? Math.min(perOrder, buyVal * 0.0003) + Math.min(perOrder, sellVal * 0.0003) : 0;
      sttOrCtt = sellVal * 0.00025;
      exchangeTxn = turnover * 0.0000307;
      stampDuty = buyVal * 0.00003;
      break;
    case 'Equity Delivery':
      brokerage = 0;
      sttOrCtt = turnover * 0.001;
      exchangeTxn = turnover * 0.0000307;
      stampDuty = buyVal * 0.00015;
      break;
    case 'Commodity / Currency':
      brokerage = qty > 0 ? perOrder * 2 : 0;
      sttOrCtt = sellVal * 0.0001;
      exchangeTxn = turnover * 0.000021;
      stampDuty = buyVal * 0.00002;
      break;
  }

  const sebiFee = turnover * 0.000001;
  const gst = (brokerage + exchangeTxn + sebiFee) * 0.18;
  const totalCharges = brokerage + sttOrCtt + exchangeTxn + sebiFee + stampDuty + gst;
  const netPnL = grossPnL - totalCharges;
  const breakEvenPoints = qty > 0 ? totalCharges / qty : 0;

  return {
    grossPnL,
    turnover,
    brokerage,
    sttOrCtt,
    exchangeTxn,
    sebiFee,
    stampDuty,
    gst,
    totalCharges,
    breakEvenPoints,
    netPnL,
  };
}
