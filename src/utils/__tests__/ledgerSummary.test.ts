import { expect, it } from 'vitest'
import { bankStatement, postingTime, summarizeLedger } from '../ledgerSummary'
import { filterTradesByFY } from '../fyHelper'

it('posts overnight profit once, on exit across a financial year boundary', () => {
  const trade = { date:'2026-03-31', entryTime:'14:45', exitDate:'2026-04-01', exitTime:'09:25' }
  expect(filterTradesByFY([trade], 'FY 2025-26')).toHaveLength(0)
  expect(filterTradesByFY([trade], 'FY 2026-27').map(postingTime)).toEqual([{ date:'2026-04-01', time:'09:25' }])
})

it('reconciles cash flows without deducting charges twice', () => {
  const trade = {date:'2026-04-01', netPnL:95, charges:5, isAdjustment:false, isInvestment:false}
  const transfer = {...trade, netPnL:-30, isAdjustment:true, charges:0}
  const purchase = {...transfer, netPnL:-200, isInvestment:true}
  const sale = {...purchase, date:'2026-04-03', netPnL:220}
  const {days,total} = summarizeLedger([trade,transfer,purchase,sale],1000)
  expect(total).toEqual({trades:1, charges:5, net:95, payIn:0, payOut:-30, purchases:-200, sales:220, change:85, closing:1085})
  expect(days.map(([,d]) => d.closing)).toEqual([1085,865])
  expect(summarizeLedger([],1000).total.closing).toBe(1000)
})

it('shows newest first but calculates bank balances forward without sorting stored entries', () => {
  const credit = {date:'2026-04-02',time:'10:00',type:'DEPOSIT',amount:150.25}
  const debit = {...credit,type:'WITHDRAWAL',time:'9:15'}
  const entries = Object.freeze([credit,debit])
  expect(bankStatement(entries,500).map(x=>x.balance)).toEqual([500,349.75])
  expect(entries[0]).toBe(credit)
})

it('keeps equal pay-ins and pay-outs visible even when they cancel out', () => {
  const row = {date:'2026-05-01', netPnL:300, charges:0, isAdjustment:true, isInvestment:false}
  const {days} = summarizeLedger([row,{...row,netPnL:-300}],750)
  expect(days[0][1]).toMatchObject({payIn:300,payOut:-300,change:0,closing:750})
})
