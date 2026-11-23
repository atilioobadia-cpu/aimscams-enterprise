import { useState } from 'react';
import { ArrowRight, TableColumnsSplit, Upload, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Id', 'File', 'Batch Reference Id', 'Date', 'Status', 'Total Records', 'Uploaded Records', 'Uploaded By', 'Actions'] as const;

export default function MemberImportPage() {
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [showUploadWizard, setShowUploadWizard] = useState(false);

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Member import</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Member import">
        <div className="shell-panel-header">
          <h2 id="member-import-title">Members</h2>
          <p style={{ margin: 0, fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Import credit union members with user relationships</p>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Upload />} className="button-primary" onClick={() => setShowUploadWizard(true)}>Upload Member</ActionButton>
            <button type="button" className="button-secondary">Member Template</button>
          </div>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
          </label>
          <button type="button" className="button-secondary" onClick={() => setShowStatusDialog(true)}>Status</button>
          <select defaultValue="Add Filters">
            <option value="Add Filters">Add Filters</option>
          </select>
          <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
          <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        </div>
        {showColumnMenu && (
          <div className="clients-column-menu">
            {ALL_COLUMNS.map((column) => (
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
                <th scope="col" className="ui-serial-number">S/N</th>
                {ALL_COLUMNS.map((col) => (
                  colVisible(col) && <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={ALL_COLUMNS.length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {showStatusDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Status</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowStatusDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Status filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="">Select status</option></select>
                </label>
              </fieldset>
              <div className="loan-application-actions">
                <button type="button" className="button-secondary" disabled>Clear</button>
                <button type="button" className="button-primary" disabled>Apply</button>
              </div>
            </form>
          </div>
        </dialog>
      )}

      {showUploadWizard && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Upload Member</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowUploadWizard(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <div style={{ marginBottom: 'var(--space-3)' }}>
              <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)' }}>
                <span style={{ fontWeight: 600, color: 'var(--color-primary, #006da3)' }}>1. Upload File</span>
                <span style={{ color: 'var(--color-text-muted)' }}>2. Field Mapping</span>
                <span style={{ color: 'var(--color-text-muted)' }}>3. Validation And Preview</span>
                <span style={{ color: 'var(--color-text-muted)' }}>4. Result</span>
              </div>
              <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Upload Your File</h3>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-3)' }}>Select a CSV or Excel file to import</p>
              <button type="button" className="button-secondary">Choose File</button>
              <span style={{ marginLeft: 'var(--space-2)', color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>No file chosen</span>
              <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginTop: 'var(--space-2)' }}>Supported formats: CSV, Excel (.xlsx, .xls). Maximum file size: 10MB.</p>
            </div>
            <div className="loan-application-actions">
              <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowUploadWizard(false)}>Cancel</ActionButton>
              <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled>Next</ActionButton>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
