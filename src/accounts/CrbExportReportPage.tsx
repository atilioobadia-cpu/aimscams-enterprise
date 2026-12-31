import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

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
    <div className="page account-form-page">
      <PageHeader title="Credit Reference Bureau export" />

      <div className="card account-form-card-wide">
        <h3>Generate submission</h3>
        <div className="account-form-grid">
          <label className="account-form-field" htmlFor="crb-as-of">
            As-of date
            <DatePicker id="crb-as-of" value={asOfDate} onChange={setAsOfDate} />
          </label>
          <div className="account-form-actions" style={{ gap: 8 }}>
            <ActionButton type="button" icon={<RefreshCw size={14} />} className="button-secondary" disabled={generating} onClick={() => { void generatePreview(); }}>
              {generating ? 'Generating…' : 'Generate preview'}
            </ActionButton>
            <ActionButton type="button" icon={<Download size={14} />} className="button-primary" disabled={downloading} onClick={() => { void downloadCsv(); }}>
              {downloading ? 'Downloading…' : 'Download CSV'}
            </ActionButton>
          </div>
        </div>
      </div>

      {preview && (
        <div className="card account-form-card-wide">
          <h3>Preview — {preview.asOfDate} ({preview.recordCount} records)</h3>
          <p className="account-form-note">SHA-256 checksum: <code>{preview.sha256Checksum}</code></p>
          {preview.records.length === 0 ? (
            <EmptyState title="No credit facilities found for this snapshot." />
          ) : (
            <section className="account-form-table-wrap" aria-label="CRB facility preview">
              <table>
                <thead>
                  <tr>
                    <th>Member No</th>
                    <th>Borrower</th>
                    <th>National ID</th>
                    <th>Account</th>
                    <th>Status</th>
                    <th>Outstanding</th>
                    <th>Arrears</th>
                    <th>DPD</th>
                    <th>GN.675</th>
                    <th>Guarantors</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.records.map((rec) => (
                    <tr key={rec.accountNumber}>
                      <td>{rec.memberNo}</td>
                      <td>{rec.borrowerName}</td>
                      <td>{rec.nationalId || '—'}</td>
                      <td>{rec.accountNumber}</td>
                      <td>{rec.facilityStatus}</td>
                      <td>{formatTzs(rec.outstandingPrincipalMinorUnits)}</td>
                      <td>{formatTzs(rec.arrearsMinorUnits)}</td>
                      <td>{rec.daysPastDue}</td>
                      <td>{rec.classification}</td>
                      <td>{rec.guarantorCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}

      <div className="card account-form-card-wide">
        <h3>Export batch history</h3>
        {history.length === 0 ? (
          <EmptyState title="No CRB export batches recorded yet." />
        ) : (
          <section className="account-form-table-wrap" aria-label="CRB export history">
            <table>
              <thead>
                <tr>
                  <th>As-of date</th>
                  <th>Format</th>
                  <th>Records</th>
                  <th>SHA-256 checksum</th>
                  <th>Generated</th>
                </tr>
              </thead>
              <tbody>
                {history.map((batch) => (
                  <tr key={batch.id}>
                    <td>{batch.asOfDate}</td>
                    <td>{batch.format}</td>
                    <td>{batch.recordCount}</td>
                    <td><code title={batch.sha256Checksum}>{batch.sha256Checksum.slice(0, 16)}…</code></td>
                    <td>{batch.generatedAt.slice(0, 19).replace('T', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </div>
  );
}
