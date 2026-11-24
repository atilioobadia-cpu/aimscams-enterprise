// biome-ignore-all lint/suspicious/noExplicitAny: product data from API is untyped
import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, RotateCcw, Search, X, Trash2 } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { Link, useRouter } from '../routing/router';
import { PageHeader } from '../ui/PageHeader';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import { ActionButton } from '../ui/ActionButton';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';
import { LoanProvisioningWorkspace } from '../ui/systemWorkspaces';
import './ProductSettings.css';

type Tab = 'loan' | 'savings' | 'interest' | 'fees' | 'provisioning';

export default function ProductsPage() {
  const [tab, setTab] = useState<Tab>('loan');

  return (
    <>
      <PageHeader title="Product setup" trail={[{ label: 'Settings' }, { label: 'Products' }]} />
      <section className="shell-panel" aria-label="Product setup">
        <div className="products-tabs" role="tablist" aria-label="Product settings">
          {(['loan', 'savings', 'interest', 'fees', 'provisioning'] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={tab === t ? 'is-active' : ''}
              role="tab"
              aria-selected={tab === t}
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
  const [search, setSearch] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  const filteredProducts = products.filter((product) => JSON.stringify(product).toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filteredProducts, 'Loan products');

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
  const deletion = useProductDelete('/api/settings/loan-products', 'loan product', load);

  if (forbidden) return <ForbiddenState message="Your role cannot view products." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading loan products…" />;
  return (
    <>
      <div className="products-toolbar">
        <label className="clients-search accounts-search"><span className="visually-hidden">Search loan products</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search loan products" onChange={(event) => setSearch(event.target.value)} /></span></label>
        {search && <button type="button" className="button-secondary" onClick={() => setSearch('')}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>}
        <Link className="button-primary" to="/settings/products/loan/new"><Plus size={15} aria-hidden="true" />New loan product</Link>
      </div>
      {filteredProducts.length === 0 ? (
        <EmptyState title={products.length ? 'No matching loan products.' : 'No loan products.'} description={products.length ? 'Try another search term or clear the filter.' : 'No loan products are configured.'} />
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
                          }, { ariaLabel: 'Delete loan product ' + p.name, label: 'Delete', onSelect: () => deletion.open(p.id, p.name) }]}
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
      {deletion.dialog}
    </>
  );
}

function SavingsProductTab() {
  const { navigate } = useRouter();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  const filteredProducts = products.filter((product) => JSON.stringify(product).toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filteredProducts, 'Savings products');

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
  const deletion = useProductDelete('/api/settings/savings-products', 'savings product', load);

  if (forbidden) return <ForbiddenState message="Your role cannot view products." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading savings products…" />;
  return (
    <>
      <div className="products-toolbar">
        <label className="clients-search accounts-search"><span className="visually-hidden">Search savings products</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search savings products" onChange={(event) => setSearch(event.target.value)} /></span></label>
        {search && <button type="button" className="button-secondary" onClick={() => setSearch('')}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>}
        <Link className="button-primary" to="/settings/products/savings/new"><Plus size={15} aria-hidden="true" />New savings product</Link>
      </div>
      {filteredProducts.length === 0 ? (
        <EmptyState title={products.length ? 'No matching savings products.' : 'No savings products.'} description={products.length ? 'Try another search term or clear the filter.' : 'No savings products are configured.'} />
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
                          }, { ariaLabel: 'Delete savings product ' + p.name, label: 'Delete', onSelect: () => deletion.open(p.id, p.name) }]}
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
      {deletion.dialog}
    </>
  );
}

function InterestRateTab() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  const filteredItems = items.filter((item) => JSON.stringify(item).toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filteredItems, 'Interest rates');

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
  const deletion = useProductDelete('/api/settings/interest-rates', 'interest rate', load);

  if (forbidden) return <ForbiddenState message="Your role cannot view products." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading interest rates…" />;
  if (filteredItems.length === 0) return <><div className="products-toolbar"><ProductSearch value={search} onChange={setSearch} label="interest rates" />{search && <button type="button" className="button-secondary" onClick={() => setSearch('')}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>}</div><EmptyState title={items.length ? 'No matching interest rates.' : 'No interest rates.'} description={items.length ? 'Try another search term or clear the filter.' : 'No interest rates are configured.'} /></>;
  return (
    <>
      <div className="products-toolbar"><ProductSearch value={search} onChange={setSearch} label="interest rates" />{search && <button type="button" className="button-secondary" onClick={() => setSearch('')}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>}</div>
      <div className="branch-table-wrap">
        <table className="branch-table">
          <thead><tr><th scope="col" className="ui-serial-number">S/N</th><th scope="col">Name</th><th scope="col">Frequency type</th><th scope="col">Frequency</th><th scope="col">Start date</th><th scope="col">End date</th><th scope="col">Type</th><th scope="col">Actions</th></tr></thead>
          <tbody>
            {visibleRows.map((r, index) => (
              <tr key={r.id}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                <th scope="row">{r.name}</th>
                <td>{r.frequencyType}</td>
                <td>{r.frequency}</td>
                <td>{new Date(r.startDate).toLocaleDateString()}</td>
                <td>{new Date(r.endDate).toLocaleDateString()}</td>
                <td>{r.interestRateType}</td><td><RowActionsMenu ariaLabel={'Actions for interest rate ' + r.name} items={[{ ariaLabel: 'Delete interest rate ' + r.name, label: 'Delete', onSelect: () => deletion.open(r.id, r.name) }]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination}
      {deletion.dialog}
    </>
  );
}

function FeePenaltiesTab() {
  const { show } = useToast();
  const [charges, setCharges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [chargeName, setChargeName] = useState('');
  const [chargeType, setChargeType] = useState('');
  const [generalLedger, setGeneralLedger] = useState('');
  const [taxRates, setTaxRates] = useState('');
  const controllerRef = useRef<AbortController | null>(null);
  const filteredCharges = charges.filter((charge) => JSON.stringify(charge).toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filteredCharges, 'Charges');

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
  const deletion = useProductDelete('/api/settings/charges', 'fee or penalty', load);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!chargeType) { show('Select a charge type.', 'error'); return; }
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
      <div className="products-toolbar">
        <ProductSearch value={search} onChange={setSearch} label="charges" />
        {search && <button type="button" className="button-secondary" onClick={() => setSearch('')}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>}
        <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowForm(true)}>Add charge</ActionButton>
      </div>
      {filteredCharges.length === 0 ? (
        <EmptyState title={charges.length ? 'No matching charges.' : 'No charges.'} description={charges.length ? 'Try another search term or clear the filter.' : 'No charges are configured.'} />
      ) : (
        <div className="branch-table-wrap">
          <table className="branch-table">
            <thead><tr><th scope="col" className="ui-serial-number">S/N</th><th scope="col">Charge name</th><th scope="col">Charge type</th><th scope="col">General ledger code</th><th scope="col">Value</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {visibleRows.map((c, index) => (
                <tr key={c.id}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  <th scope="row">{c.chargeName}</th>
                  <td>{c.chargeFeeType}</td>
                  <td>{c.component}</td>
                  <td>{c.value}</td><td><RowActionsMenu ariaLabel={'Actions for charge ' + c.chargeName} items={[{ ariaLabel: 'Delete charge ' + c.chargeName, label: 'Delete', onSelect: () => deletion.open(c.id, c.chargeName) }]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pagination}
      <Modal
        title="Add charge"
        open={showForm}
        onClose={() => setShowForm(false)}
        className="product-wizard product-charge-editor"
        footer={<><ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowForm(false)}>Cancel</ActionButton><ActionButton type="submit" form="charge-form" icon={<Plus />} className="button-primary" disabled={saving}>{saving ? 'Saving…' : 'Create charge'}</ActionButton></>}
      >
        <form id="charge-form" className="product-form" onSubmit={handleSubmit}>
          <fieldset>
            <legend>Charge details</legend>
            <label>Charge Name *<input value={chargeName} onChange={(e) => setChargeName(e.target.value)} required /></label>
            <div className="product-form-field"><PopupSelect ariaLabel="Charge Type" label="Charge Type *" value={chargeType} options={[{ value: '', label: 'Select an option' }, { value: 'Percentage', label: 'Percentage' }, { value: 'Fixed', label: 'Fixed' }]} onChange={setChargeType} floatingMenu /></div>
            <label>General Ledger Code *<input value={generalLedger} onChange={(e) => setGeneralLedger(e.target.value)} required /></label>
            <label>Tax Rates<input value={taxRates} onChange={(e) => setTaxRates(e.target.value)} /></label>
          </fieldset>
        </form>
      </Modal>
      {deletion.dialog}
    </>
  );
}


function useProductDelete(endpoint: string, label: string, onDeleted: () => Promise<void> | void) {
  const { show } = useToast();
  const [pending, setPending] = useState<{ id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function confirm() {
    if (!pending) return;
    setSaving(true);
    try {
      const response = await fetch(endpoint + '/' + encodeURIComponent(pending.id), {
        method: 'DELETE',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || ('Could not delete ' + label + '.'));
      }
      show('Deleted ' + pending.name + '.', 'success');
      setPending(null);
      await onDeleted();
    } catch (error) {
      show(error instanceof Error ? error.message : ('Could not delete ' + label + '.'), 'error');
    } finally {
      setSaving(false);
    }
  }

  return {
    open: (id: string, name: string) => setPending({ id, name }),
    dialog: <Modal title={'Delete ' + label} open={pending !== null} onClose={() => { if (!saving) setPending(null); }} footer={<><ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => setPending(null)}>Cancel</ActionButton><ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={saving} onClick={() => void confirm()}>{saving ? 'Deleting…' : 'Delete'}</ActionButton></>}>
      <p>Delete {pending?.name}? Existing references may prevent deletion.</p>
    </Modal>,
  };
}
function ProductSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return <label className="clients-search accounts-search"><span className="visually-hidden">Search {label}</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={value} placeholder={`Search ${label}`} onChange={(event) => onChange(event.target.value)} /></span></label>;
}
function LoanProvisioningTab() {
  return <LoanProvisioningWorkspace />;
}
