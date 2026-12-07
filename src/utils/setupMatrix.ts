import type { BrokerAccount, Trade } from '../types';

export interface SetupMatrixCell {
  trades: number;
  wins: number;
  winRate: number;
  netPnL: number;
  charges: number;
  expectancy: number;
}

export interface SetupMatrixRow {
  setup: string;
  total: SetupMatrixCell;
  byAccount: Record<string, SetupMatrixCell>;
}

export interface SetupMatrixColumn {
  key: string;
  label: string;
  broker: string;
}

function emptyCell(): SetupMatrixCell {
  return { trades: 0, wins: 0, winRate: 0, netPnL: 0, charges: 0, expectancy: 0 };
}

function finalizeCell(c: SetupMatrixCell): SetupMatrixCell {
  if (c.trades === 0) return c;
  return {
    ...c,
    winRate: (c.wins / c.trades) * 100,
    expectancy: c.netPnL / c.trades,
  };
}

export function buildSetupBrokerMatrix(
  trades: Trade[],
  brokerAccounts: BrokerAccount[]
): { columns: SetupMatrixColumn[]; rows: SetupMatrixRow[] } {
  const accountMap = new Map<string, BrokerAccount>();
  for (const acc of brokerAccounts) {
    accountMap.set(acc.id, acc);
  }

  const colMap = new Map<string, SetupMatrixColumn>();
  const rowMap = new Map<string, { total: SetupMatrixCell; byAccount: Map<string, SetupMatrixCell> }>();

  for (const t of trades) {
    const setupName = (t.strategy || '').trim() || 'No Setup';
    const acc = t.brokerAccountId ? accountMap.get(t.brokerAccountId) : undefined;
    const colKey = acc ? acc.id : (t.broker || 'Other');
    const colLabel = acc ? `${acc.broker} (${acc.accountName})` : (t.broker || 'Other');
    const colBroker = acc ? acc.broker : (t.broker || 'Other');

    if (!colMap.has(colKey)) {
      colMap.set(colKey, { key: colKey, label: colLabel, broker: colBroker });
    }

    let row = rowMap.get(setupName);
    if (!row) {
      row = { total: emptyCell(), byAccount: new Map() };
      rowMap.set(setupName, row);
    }

    const charges = (t.brokerage || 0) + (t.taxes || 0);
    const isWin = t.netPnL > 0 ? 1 : 0;

    row.total.trades += 1;
    row.total.wins += isWin;
    row.total.netPnL += t.netPnL;
    row.total.charges += charges;

    const cell = row.byAccount.get(colKey) || emptyCell();
    cell.trades += 1;
    cell.wins += isWin;
    cell.netPnL += t.netPnL;
    cell.charges += charges;
    row.byAccount.set(colKey, cell);
  }

  const columns = Array.from(colMap.values()).sort((a, b) => a.label.localeCompare(b.label));
  const rows: SetupMatrixRow[] = Array.from(rowMap.entries())
    .map(([setup, data]) => {
      const byAccount: Record<string, SetupMatrixCell> = {};
      for (const [k, cell] of data.byAccount.entries()) {
        byAccount[k] = finalizeCell(cell);
      }
      return {
        setup,
        total: finalizeCell(data.total),
        byAccount,
      };
    })
    .sort((a, b) => b.total.netPnL - a.total.netPnL);

  return { columns, rows };
}
