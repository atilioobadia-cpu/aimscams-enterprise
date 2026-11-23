import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

interface ReportPageProps {
  title: string;
  filters?: string[];
  columns?: string[];
}

export default function ReportPage({ title, filters = [], columns = [] }: ReportPageProps) {
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(columns.length ? columns : ['No data']));

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const cols = columns.length ? columns : ['No data available'];
  const colVisible = (name: string) => visibleColumns.has(name);

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>{title}</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label={title}>
        <div className="shell-panel-header">
          <h2 id="report-title">{title}</h2>
          <div className="panel-actions">
            <button type="button" className="button-secondary">Download</button>
          </div>
        </div>
        <div style={{ padding: 'var(--space-2) var(--space-4)' }}>
          <p style={{ margin: 0, fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>{title} from Jan 1, 2026 to Nov 21, 2026</p>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
          {filters.map((f) => {
            const label = f.replace(/ combobox:.*/, '').replace(/ menu button.*/, '').replace(/`/g, '').trim();
            if (label.includes('Submit') || label.includes('Clear') || label.includes('Download')) {
              if (label.includes('Submit')) return <button key={f} type="button" className="button-primary">Submit</button>;
              if (label.includes('Clear')) return <button key={f} type="button" className="button-secondary">Clear</button>;
              return null;
            }
            return (
              <label key={f}>{label}
                <select><option value="">{label}</option></select>
              </label>
            );
          })}
          <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        </div>
        {showColumnMenu && (
          <div className="clients-column-menu">
            {cols.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
          </div>
        )}
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                {cols.map((col) => (
                  colVisible(col) && <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={cols.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}