import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Inbox, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import './loan-applications.css';
import './account-forms.css';
import './reports.css';

type CrbFacilityRecord = {
  memberNo: string;
  borrowerName: string;
  nationalId: string;
  phone: string;
  accountNumber: string;
  facilityStatus: string;
  currency: string;
  disbursedPrincipalMinorUnits: number;
  outstandingPrincipalMinorUnits: number;
  arrearsMinorUnits: number;
  daysPastDue: number;
  classification: string;
  lastPaymentDate: string | null;
  guarantorCount: number;
};

type CrbExportResult = {
  batchId: string;
  asOfDate: string;
  format: string;
  recordCount: number;
  sha256Checksum: string;
  records: CrbFacilityRecord[];
};

type CrbExportBatchRow = {
  id: string;
  asOfDate: string;
  format: string;
  recordCount: number;
  sha256Checksum: string;
  generatedAt: string;
};

function formatTzs(minorUnits: number): string {
  return `TZS ${(minorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function statusTone(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (['active', 'performing', 'current', 'paid', 'completed'].includes(normalized)) return 'success';
  if (['watch', 'special mention', 'pending', 'restructured'].includes(normalized)) return 'warning';
  if (['substandard', 'doubtful', 'loss', 'overdue', 'delinquent', 'written off', 'closed'].includes(normalized)) return 'danger';
  return 'neutral';
}

export default function CrbExportReportPage() {
  const [asOfDate, setAsOfDate] = useState(todayIso);
  const [preview, setPreview] = useState<CrbExportResult | null>(null);
  const [history, setHistory] = useState<CrbExportBatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const loadHistory = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const rows = await apiGet<CrbExportBatchRow[]>('/api/reports/crb/history', controller.signal);
      if (!controller.signal.aborted) setHistory(Array.isArray(rows) ? rows : []);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Could not load CRB export history.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    return () => controllerRef.current?.abort();
  }, [loadHistory]);

  async function generatePreview() {
    setGenerating(true);
    try {
      const data = await apiGet<CrbExportResult>(`/api/reports/crb/export?format=json&asOfDate=${encodeURIComponent(asOfDate)}`);
      setPreview(data);
      notify.success({ title: 'CRB snapshot generated', message: `${data.recordCount} facility record(s) exported.` });
      await loadHistory();
    } catch (cause) {
      notify.error({ title: 'Export failed', message: isApiError(cause) ? cause.message : 'Could not generate CRB snapshot.' });
    } finally {
      setGenerating(false);
    }
  }

  async function downloadCsv() {
    setDownloading(true);
    try {
      const response = await fetch(`/api/reports/crb/export?format=csv&asOfDate=${encodeURIComponent(asOfDate)}`, {
        credentials: 'include',
      });
      if (!response.ok) {
        notify.error({ title: 'Download failed', message: 'Could not download CRB CSV export.' });
        return;
      }
      const csv = await response.text();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `crb-export-${asOfDate}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify.success({ title: 'CSV downloaded', message: `Saved crb-export-${asOfDate}.csv.` });
      await loadHistory();
    } catch {
      notify.error({ title: 'Download failed', message: 'Could not download CRB CSV export.' });
    } finally {
      setDownloading(false);
    }
  }

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={() => { void loadHistory(); }} />;

  return (
    <div className="report-page">
      <div className="shell-heading loans-page-heading report-page-header">
        <div className="report-page-heading">
          <h1>
            <ShieldCheck className="loans-title-icon" size={22} aria-hidden="true" />
            Credit Reference Bureau Export
          </h1>
        </div>
        <div className="panel-actions report-panel-actions">
          <ActionButton
            type="button"
            icon={<RefreshCw size={15} />}
            className="button-secondary report-download-action"
            disabled={generating}
            onClick={() => { void generatePreview(); }}
          >
            {generating ? 'Generating…' : 'Generate Preview'}
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Download size={15} />}
            className="button-secondary report-download-action"
            disabled={downloading}
            onClick={() => { void downloadCsv(); }}
          >
            {downloading ? 'Downloading…' : 'Download CSV'}
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel report-page-panel" aria-label="Generate CRB submission">
        <div className="report-filters report-crb-toolbar">
          <label className="accounts-filter-date report-filter-field-block" htmlFor="crb-as-of">
            <span>As-of date</span>
            <DatePicker id="crb-as-of" value={asOfDate} onChange={setAsOfDate} />
          </label>
          <div className="report-crb-actions">
            <ActionButton
              type="button"
              icon={<RefreshCw size={14} />}
              className="button-primary"
              disabled={generating}
              onClick={() => { void generatePreview(); }}
            >
              {generating ? 'Generating…' : 'Generate Preview'}
            </ActionButton>
            <ActionButton
              type="button"
              icon={<Download size={14} />}
              className="button-secondary"
              disabled={downloading}
              onClick={() => { void downloadCsv(); }}
            >
              {downloading ? 'Downloading…' : 'Download CSV'}
            </ActionButton>
          </div>
        </div>
      </section>

      {preview && (
        <section className="shell-panel report-page-panel" aria-label="CRB facility preview">
          <header className="report-card-subheader">
            <div>
              <h2>Preview — {preview.asOfDate}</h2>
              <p className="report-card-meta">
                {preview.recordCount} record(s) · SHA-256: <code>{preview.sha256Checksum}</code>
              </p>
            </div>
          </header>
          <div className="report-table-panel">
            <div className="loan-applications-table-wrap report-table-wrap">
              <table className="loan-applications-table report-data-table">
                <thead>
                  <tr>
                    <th scope="col">Member No</th>
                    <th scope="col">Borrower</th>
                    <th scope="col">National ID</th>
                    <th scope="col">Account</th>
                    <th scope="col">Status</th>
                    <th scope="col">Outstanding</th>
                    <th scope="col">Arrears</th>
                    <th scope="col">DPD</th>
                    <th scope="col">GN.675</th>
                    <th scope="col">Guarantors</th>
                  </tr>
                </thead>
                {preview.records.length > 0 && (
                  <tbody>
                    {preview.records.map((rec) => (
                      <tr key={rec.accountNumber}>
                        <td>{rec.memberNo}</td>
                        <td>{rec.borrowerName}</td>
                        <td>{rec.nationalId || '—'}</td>
                        <td>{rec.accountNumber}</td>
                        <td><span className={`report-status-badge is-${statusTone(rec.facilityStatus)}`}>{rec.facilityStatus}</span></td>
                        <td className="report-number-cell">{formatTzs(rec.outstandingPrincipalMinorUnits)}</td>
                        <td className="report-number-cell">{formatTzs(rec.arrearsMinorUnits)}</td>
                        <td className="report-number-cell">{rec.daysPastDue}</td>
                        <td><span className={`report-status-badge is-${statusTone(rec.classification)}`}>{rec.classification}</span></td>
                        <td className="report-number-cell">{rec.guarantorCount}</td>
                      </tr>
                    ))}
                  </tbody>
                )}
              </table>
            </div>
            {preview.records.length === 0 && (
              <div className="report-state-wrap">
                <div className="client-empty-state" role="status">
                  <Inbox size={32} strokeWidth={1.5} aria-hidden="true" />
                  <strong>No credit facilities found</strong>
                  <span>No credit facilities were returned for this snapshot date.</span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="shell-panel report-page-panel" aria-label="CRB export history">
        <header className="report-card-subheader">
          <h2>Export Batch History</h2>
        </header>
        <div className="report-table-panel">
          <div className="loan-applications-table-wrap report-table-wrap">
            <table className="loan-applications-table report-data-table">
              <thead>
                <tr>
                  <th scope="col">As-of date</th>
                  <th scope="col">Format</th>
                  <th scope="col">Records</th>
                  <th scope="col">SHA-256 checksum</th>
                  <th scope="col">Generated</th>
                </tr>
              </thead>
              {history.length > 0 && (
                <tbody>
                  {history.map((batch) => (
                    <tr key={batch.id}>
                      <td>{batch.asOfDate}</td>
                      <td><span className="report-status-badge is-neutral">{batch.format.toUpperCase()}</span></td>
                      <td className="report-number-cell">{batch.recordCount}</td>
                      <td><code title={batch.sha256Checksum}>{batch.sha256Checksum.slice(0, 16)}…</code></td>
                      <td>{batch.generatedAt.slice(0, 19).replace('T', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
          {history.length === 0 && (
            <div className="report-state-wrap">
              <div className="client-empty-state" role="status">
                <Inbox size={32} strokeWidth={1.5} aria-hidden="true" />
                <strong>No data available</strong>
                <span>No CRB export batches recorded yet. Generate a preview or download CSV above.</span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
