// biome-ignore-all lint/suspicious/noExplicitAny: product data from API is untyped
import { useCallback, useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { Link, useRouter } from '../routing/router';
import { PageHeader } from '../ui/PageHeader';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import { LoanProvisioningWorkspace } from '../ui/systemWorkspaces';
import './branches.css';

type Tab = 'loan' | 'savings' | 'interest' | 'fees' | 'provisioning';

export default function ProductsPage() {
  const [tab, setTab] = useState<Tab>('loan');

  return (
    <>
      <PageHeader title="Product setup" trail={[{ label: 'Settings' }, { label: 'Products' }]} />
      <section className="shell-panel" aria-label="Product setup">
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap' }}>
          {(['loan', 'savings', 'interest', 'fees', 'provisioning'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={tab === t ? 'button-primary' : 'button-secondary'}
              onClick={() => setTab(t)}
            >
              {t === 'loan' ? 'Loan product' : t === 'savings' ? 'Savings product' : t === 'interest' ? 'Interest rate' : t === 'fees' ? 'Fee & penalties' : 'Loan provisioning'}
            </button>
          ))}
        </div>

        {tab === 'loan' && <LoanProductTab />}
        {tab === 'savings' && <SavingsProductTab />}
        {tab === 'interest' && <InterestRateTab />}
        {tab === 'fees' && <FeePenaltiesTab />}
        {tab === 'provisioning' && <LoanProvisioningTab />}
      </section>
    </>
  );
}

function LoanProductTab() {
  const { navigate } = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const { page, pageSize, visibleRows, pagination } = usePagedRows(products, 'Loan products');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/loan-products', { credentials: 'include', signal: controller.signal });
      if (!res.ok) { if (res.status === 403) setForbidden(true); else setError('Could not load loan products.'); return; }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setProducts(data);
    } catch { if (controller.signal.aborted) return; setError('Could not load loan products.'); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { void load(); return () => controllerRef.current?.abort(); }, [load]);

  if (forbidden) return <ForbiddenState message="Your role cannot view products." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading loan products…" />;
  return (
    <>
      <div className="grid-toolbar">
        <Link className="button-primary" to="/settings/products/loan/new">New loan product</Link>
      </div>
      {products.length === 0 ? (
        <EmptyState title="No loan products." description="No loan products are configured." />
      ) : (
        <>
          <div className="branch-table-wrap">
            <table className="branch-table">
              <thead><tr><th scope="col" className="ui-serial-number">S/N</th><th scope="col">Name</th><th scope="col">Loan type</th><th scope="col">Interest rate</th><th scope="col">Loan amount</th><th scope="col">Tenure</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                {visibleRows.map((p, index) => (
                  <tr key={p.id}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    <th scope="row">{p.name}</th>
                    <td>{p.loanType || 'N/A'}</td>
                    <td>{p.interestRate}% per {p.interestRateType}</td>
                    <td>{p.minimumLoanAmount?.toLocaleString()} to {p.maximumLoanAmount?.toLocaleString()}</td>
                    <td>{p.tenureMin} - {p.tenureMax} {p.tenureUnit}</td>
                    <td>{p.status}</td>
                    <td>
                      <span className="resource-row-actions">
                        <RowActionsMenu
                          ariaLabel={`Actions for loan product ${p.name}`}
                          items={[{
                            ariaLabel: `Edit loan product ${p.name}`,
                            label: 'Edit',
                            onSelect: () => navigate(`/settings/products/loan/${p.id}/edit`),
                          }]}
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination}
        </>
      )}
    </>
  );
}

function SavingsProductTab() {
  const { navigate } = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const { page, pageSize, visibleRows, pagination } = usePagedRows(products, 'Savings products');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/savings-products', { credentials: 'include', signal: controller.signal });
      if (!res.ok) { if (res.status === 403) setForbidden(true); else setError('Could not load savings products.'); return; }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setProducts(data);
    } catch { if (controller.signal.aborted) return; setError('Could not load savings products.'); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { void load(); return () => controllerRef.current?.abort(); }, [load]);

  if (forbidden) return <ForbiddenState message="Your role cannot view products." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading savings products…" />;
  return (
    <>
      <div className="grid-toolbar">
        <Link className="button-primary" to="/settings/products/savings/new">New savings product</Link>
      </div>
      {products.length === 0 ? (
        <EmptyState title="No savings products." description="No savings products are configured." />
      ) : (
        <>
          <div className="branch-table-wrap">
            <table className="branch-table">
              <thead><tr><th scope="col" className="ui-serial-number">S/N</th><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Min balance</th><th scope="col">Min txn</th><th scope="col">Max txn</th><th scope="col">Primary</th><th scope="col">Interest payout</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                {visibleRows.map((p, index) => (
                  <tr key={p.id}>
                    <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                    <th scope="row">{p.name}</th>
                    <td>{p.type}</td>
                    <td>{p.minimumBalance?.toLocaleString()}</td>
                    <td>{p.minimumTransactionAmount?.toLocaleString()}</td>
                    <td>{p.maximumTransactionAmount?.toLocaleString()}</td>
                    <td>{p.primaryAccount ? 'Yes' : 'No'}</td>
                    <td>{p.allowInterestPayout ? 'Yes' : 'No'}</td>
                    <td>
                      <span className="resource-row-actions">
                        <RowActionsMenu
                          ariaLabel={`Actions for savings product ${p.name}`}
                          items={[{
                            ariaLabel: `Edit savings product ${p.name}`,
                            label: 'Edit',
                            onSelect: () => navigate(`/settings/products/savings/${p.id}/edit`),
                          }]}
                        />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination}
        </>
      )}
    </>
  );
}

function InterestRateTab() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const { page, pageSize, visibleRows, pagination } = usePagedRows(items, 'Interest rates');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/interest-rates', { credentials: 'include', signal: controller.signal });
      if (!res.ok) { if (res.status === 403) setForbidden(true); else setError('Could not load interest rates.'); return; }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setItems(data);
    } catch { if (controller.signal.aborted) return; setError('Could not load interest rates.'); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { void load(); return () => controllerRef.current?.abort(); }, [load]);

  if (forbidden) return <ForbiddenState message="Your role cannot view products." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading interest rates…" />;
  if (items.length === 0) return <EmptyState title="No interest rates." description="No interest rates are configured." />;
  return (
    <>
      <div className="branch-table-wrap">
        <table className="branch-table">
          <thead><tr><th scope="col" className="ui-serial-number">S/N</th><th scope="col">Name</th><th scope="col">Frequency type</th><th scope="col">Frequency</th><th scope="col">Start date</th><th scope="col">End date</th><th scope="col">Type</th></tr></thead>
          <tbody>
            {visibleRows.map((r, index) => (
              <tr key={r.id}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                <th scope="row">{r.name}</th>
                <td>{r.frequencyType}</td>
                <td>{r.frequency}</td>
                <td>{new Date(r.startDate).toLocaleDateString()}</td>
                <td>{new Date(r.endDate).toLocaleDateString()}</td>
                <td>{r.interestRateType}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination}
    </>
  );
}

function FeePenaltiesTab() {
  const { show } = useToast();
  const [charges, setCharges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [chargeName, setChargeName] = useState('');
  const [chargeType, setChargeType] = useState('');
  const [generalLedger, setGeneralLedger] = useState('');
  const [taxRates, setTaxRates] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  const { page, pageSize, visibleRows, pagination } = usePagedRows(charges, 'Charges');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/settings/charges', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load charges.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setCharges(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load charges.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); return () => controllerRef.current?.abort(); }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { chargeName, chargeFeeType: chargeType, generalLedgerCode: generalLedger, taxRates, taxInclusive: false };
      const res = await fetch('/api/settings/charges', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to create charge.');
      }
      show('Charge created.', 'success');
      setShowForm(false);
      setChargeName(''); setChargeType(''); setGeneralLedger(''); setTaxRates('');
      void load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to create charge.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (forbidden) return <ForbiddenState message="Your role cannot view products." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading charges�" />;
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-3)' }}>
        <button type="button" className="button-primary" onClick={() => setShowForm(true)}>Add charge</button>
      </div>
      {charges.length === 0 ? (
        <EmptyState title="No charges." description="No charges are configured." />
      ) : (
        <div className="branch-table-wrap">
          <table className="branch-table">
            <thead><tr><th scope="col" className="ui-serial-number">S/N</th><th scope="col">Charge name</th><th scope="col">Charge type</th><th scope="col">General ledger code</th><th scope="col">Value</th></tr></thead>
            <tbody>
              {visibleRows.map((c, index) => (
                <tr key={c.id}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  <th scope="row">{c.chargeName}</th>
                  <td>{c.chargeFeeType}</td>
                  <td>{c.component}</td>
                  <td>{c.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pagination}
      {showForm && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: 520, maxHeight: '90vh', overflow: 'auto' }}>
            <h2>Add charge</h2>
            <form onSubmit={handleSubmit}>
              <fieldset>
                <legend>Charge details</legend>
                <label>Charge Name *<input value={chargeName} onChange={(e) => setChargeName(e.target.value)} required /></label>
                <label>Charge Type *
                  <select value={chargeType} onChange={(e) => setChargeType(e.target.value)} required>
                    <option value="">Select an option</option>
                    <option value="Percentage">Percentage</option>
                    <option value="Fixed">Fixed</option>
                  </select>
                </label>
                <label>General Ledger Code *<input value={generalLedger} onChange={(e) => setGeneralLedger(e.target.value)} required /></label>
                <label>Tax Rates<input value={taxRates} onChange={(e) => setTaxRates(e.target.value)} /></label>
              </fieldset>
              <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end', marginTop: 'var(--space-3)' }}>
                <button type="button" className="button-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="button-primary" disabled={saving}>
                  {saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving�</> : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
function LoanProvisioningTab() {
  return <LoanProvisioningWorkspace />;
}



