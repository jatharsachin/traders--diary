type Posting = {
  date: string
  netPnL: number
  charges: number
  isAdjustment: boolean
  isInvestment: boolean
}

export function postingTime(t: {date: string, entryTime: string, exitDate?: string, exitTime?: string}) {
  return { date: t.exitDate || t.date, time: t.exitTime || t.entryTime }
}

export function chronological(a: {date: string, time?: string}, b: typeof a) {
  return a.date.localeCompare(b.date) ||
    (a.time || '00:00').padStart(5, '0').localeCompare((b.time || '00:00').padStart(5, '0'))
}

// Input is chronological. Stored net P&L already includes charges.
export function summarizeLedger(rows: readonly Posting[], opening: number) {
  const empty = () => ({ trades: 0, net: 0, charges: 0, payIn: 0, payOut: 0, purchases: 0, sales: 0, change: 0, closing: opening })
  const total = empty()
  const days = new Map<string, ReturnType<typeof empty>>()
  for (const row of rows) {
    const day = days.get(row.date) ?? empty()
    for (const bucket of [day, total]) {
      bucket.change += row.netPnL
      if (row.isInvestment) bucket[row.netPnL < 0 ? 'purchases' : 'sales'] += row.netPnL
      else if (row.isAdjustment) bucket[row.netPnL < 0 ? 'payOut' : 'payIn'] += row.netPnL
      else {
        bucket.trades++
        bucket.net += row.netPnL
        bucket.charges += row.charges
      }
    }
    total.closing += row.netPnL
    day.closing = total.closing
    days.set(row.date, day)
  }
  return { total, days: Array.from(days).reverse() }
}

export function bankStatement<T extends {date: string, time?: string, type: string, amount: number}>(
  rows: readonly T[], opening: number
) {
  let balance = opening
  return [...rows].sort(chronological).map(tx => {
    balance += tx.type === 'DEPOSIT' ? tx.amount : -tx.amount
    return { tx, balance }
  }).reverse()
}
