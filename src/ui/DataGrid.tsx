import { useState, type ReactNode } from 'react';
import { clickableRowProps } from './rowClick';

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
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
  footer?: ReactNode;
  serialOffset?: number;
};

export function DataGrid<T>({ caption, columns, rows, rowKey, onRowClick, empty, footer, serialOffset = 0 }: DataGridProps<T>) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const allSelected = rows.length > 0 && rows.every((row) => selected.has(rowKey(row)));
  return (
    <>
      <div className="grid-wrap">
        <table className="data-grid">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-select-column"><input type="checkbox" aria-label={`Select all ${caption}`} checked={allSelected} onChange={(event) => setSelected((current) => { const next = new Set(current); for (const row of rows) { if (event.target.checked) next.add(rowKey(row)); else next.delete(rowKey(row)); } return next; })} /></th>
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
              <tr key={rowKey(row)} {...(onRowClick ? clickableRowProps(() => onRowClick(row)) : {})}>
                <td className="ui-select-column"><input type="checkbox" aria-label={`Select ${rowKey(row)}`} checked={selected.has(rowKey(row))} onChange={(event) => setSelected((current) => { const next = new Set(current); if (event.target.checked) next.add(rowKey(row)); else next.delete(rowKey(row)); return next; })} /></td>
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
                <td colSpan={columns.length + 2}>{empty}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {footer && <div className="grid-footer">{footer}</div>}
    </>
  );
}
