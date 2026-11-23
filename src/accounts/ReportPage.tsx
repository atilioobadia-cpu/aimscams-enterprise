import { useState } from 'react';
import '../accounts/loan-applications.css';

interface ReportPageProps {
  title: string;
  periodLabel?: string;
  filters?: string[];
  hasMonthFilter?: boolean;
  hasDownload?: boolean;
  hasLedgerAccountFilter?: boolean;
  hasEntryTypeFilter?: boolean;
  hasPostingDateFilter?: boolean;
  hasAssetStatusFilter?: boolean;
  hasReconcileButton?: boolean;
  hasSettingsButton?: boolean;
  hasShowAllEntriesFilter?: boolean;
}

export default function ReportPage({
  title,
  periodLabel,
  filters = ['Filter by Date Range'],
  hasMonthFilter = false,
  hasDownload = true,
  hasLedgerAccountFilter = false,
  hasEntryTypeFilter = false,
  hasPostingDateFilter = false,
  hasAssetStatusFilter = false,
  hasReconcileButton = false,
  hasSettingsButton = false,
  hasShowAllEntriesFilter = false,
}: ReportPageProps) {
  const [showDateRangeDialog, setShowDateRangeDialog] = useState(false);
  const [showLedgerAccountDialog, setShowLedgerAccountDialog] = useState(false);
  const [showEntryTypeDialog, setShowEntryTypeDialog] = useState(false);
  const [showPostingDateDialog, setShowPostingDateDialog] = useState(false);
  const [showAssetStatusDialog, setShowAssetStatusDialog] = useState(false);
  const [showShowAllEntriesDialog, setShowShowAllEntriesDialog] = useState(false);

  const subtitle = periodLabel || `${title} from Jan 1, 2026 to Nov 21, 2026`;

  const allFilters = [...filters];
  if (hasPostingDateFilter && !allFilters.includes('Filter by Posting date')) allFilters.push('Filter by Posting date');
  if (hasLedgerAccountFilter && !allFilters.includes('Filter by Ledger Account')) allFilters.push('Filter by Ledger Account');
  if (hasEntryTypeFilter && !allFilters.includes('Filter by Entry Type')) allFilters.push('Filter by Entry Type');
  if (hasAssetStatusFilter && !allFilters.includes('Filter by Asset Status')) allFilters.push('Filter by Asset Status');
  if (hasShowAllEntriesFilter && !allFilters.includes('Filter by Show All Entries')) allFilters.push('Filter by Show All Entries');

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>{title}</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label={title}>
        <div className="shell-panel-header">
          <h2 id="report-title">{title === 'Trial Balance Report' ? 'Trial Balance' : title}</h2>
          <div className="panel-actions">
            {hasReconcileButton && <button type="button" className="button-secondary">Reconcile Statement</button>}
            {hasSettingsButton && <button type="button" className="button-secondary">Reconciliation Settings</button>}
            {hasDownload && (
              <button type="button" className="button-secondary">Download</button>
            )}
          </div>
        </div>
        <div style={{ padding: 'var(--space-2) var(--space-4)' }}>
          <p style={{ margin: 0, fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>{subtitle}</p>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Period range
            <select defaultValue="01-Jan-2026 to 31-Dec-2026">
              <option value="01-Jan-2026 to 31-Dec-2026">01-Jan-2026 to 31-Dec-2026</option>
            </select>
          </label>
          {hasMonthFilter && (
            <label>Month
              <select defaultValue="November">
                <option value="November">November</option>
              </select>
            </label>
          )}
          {allFilters.map((f) => (
            <button key={f} type="button" className="button-secondary" onClick={() => {
              if (f === 'Filter by Date Range' || f === 'Filter by Date range') setShowDateRangeDialog(true);
              else if (f === 'Filter by Posting date') setShowPostingDateDialog(true);
              else if (f === 'Filter by Ledger Account') setShowLedgerAccountDialog(true);
              else if (f === 'Filter by Entry Type') setShowEntryTypeDialog(true);
              else if (f === 'Filter by Asset Status') setShowAssetStatusDialog(true);
              else if (f === 'Filter by Show All Entries') setShowShowAllEntriesDialog(true);
            }}>{f}</button>
          ))}
        </div>

        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col">No data available</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available for the selected criteria.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {showDateRangeDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Date Range</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowDateRangeDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Date range filter</legend>
                <label>Condition
                  <select><option value="On">On</option></select>
                </label>
                <label>Value
                  <select><option value="">Select Date Range</option></select>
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

      {showLedgerAccountDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Ledger Account</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowLedgerAccountDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Ledger account filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="">Select ledger account</option></select>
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

      {showEntryTypeDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Entry Type</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowEntryTypeDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Entry type filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="">Select entry type</option></select>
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

      {showPostingDateDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Posting Date</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowPostingDateDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Posting date filter</legend>
                <label>Condition
                  <select><option value="On">On</option></select>
                </label>
                <label>Value
                  <select><option value="">Select Date Range</option></select>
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

      {showAssetStatusDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Asset Status</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowAssetStatusDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Asset status filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="All">All</option></select>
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

      {showShowAllEntriesDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Show All Entries</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowShowAllEntriesDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Show all entries filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="All">All</option></select>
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
    </>
  );
}