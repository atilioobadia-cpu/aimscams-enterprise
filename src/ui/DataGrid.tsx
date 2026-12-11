import type { ReactNode } from 'react';

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  align?: 'left' | 'right';
  width?: string;
};

type DataGridProps<T> = {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  footer?: ReactNode;
  serialOffset?: number;
};

export function DataGrid<T>({ caption, columns, rows, rowKey, empty, footer, serialOffset = 0 }: DataGridProps<T>) {
  return (
    <>
      <div className="grid-wrap">
        <table className="data-grid">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              {columns.map((column) => (
                <th key={column.key} scope="col" style={{ textAlign: column.align ?? 'left', width: column.width }}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={rowKey(row)}>
                <td className="ui-serial-number">{serialOffset + index + 1}</td>
                {columns.map((column) => (
                  <td key={column.key} style={{ textAlign: column.align ?? 'left' }}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && empty !== undefined && (
              <tr className="data-grid-empty">
                <td colSpan={Math.max(columns.length + 1, 1)}>{empty}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {footer && <div className="grid-footer">{footer}</div>}
    </>
  );
}
