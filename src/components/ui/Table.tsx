import React from 'react';

export interface TableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'left' | 'right';
  numeric?: boolean;
  render: (row: T, index: number) => React.ReactNode;
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  emptyState?: React.ReactNode;
  maxHeight?: string | number;
}

export function Table<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  emptyState,
  maxHeight,
}: TableProps<T>) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="tdp-table-wrap" style={maxHeight ? { maxHeight, overflowY: 'auto' } : undefined}>
      <table className="tdp-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                data-align={col.align || (col.numeric ? 'right' : 'left')}
                data-numeric={col.numeric ? 'true' : undefined}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr
              key={rowKey(row, idx)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  data-align={col.align || (col.numeric ? 'right' : 'left')}
                  data-numeric={col.numeric ? 'true' : undefined}
                >
                  {col.render(row, idx)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
