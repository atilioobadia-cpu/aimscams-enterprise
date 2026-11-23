import { useCallback, useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { ArrowLeft, ArrowRight, Plus, Save } from 'lucide-react';
import { usePagedRows } from '../ui/Pagination';
import { ActionButton } from '../ui/ActionButton';

import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { TableColumnsSplit } from 'lucide-react';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type LoanApplicationView = {
  id: string;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  stage: string;
  status: string;
  tenure: number;
  tenurePeriod: string;
  createdDate: string;
  loanAmount: number;
};

const TENURE_PERIODS = [
  { value: 'Months', label: 'Months' },
  { value: 'Weeks', label: 'Weeks' },
  { value: 'Days', label: 'Days' },
];

const INTEREST_METHODS = [
  { value: 'REDUCING_BALANCE_EQUAL_INSTALLMENT', label: 'Reducing Balance With Equal Installment' },
  { value: 'REDUCING_BALANCE_EQUAL_PRINCIPAL', label: 'Reducing balance with equal principal' },
  { value: 'FLAT_RATE', label: 'Flat rate' },
];

const INTEREST_RATE_PERIODS = [
  { value: 'Month', label: 'Per Month' },
  { value: 'Year', label: 'Per Year' },
  { value: 'Week', label: 'Per Week' },
];

const sections = ['Application details', 'Additional details', 'Next of kin', 'Payment destination', 'Loan documents'];

export default function LoanApplicationsPage() {
  const { show } = useToast();
  const [applications, setApplications] = useState<LoanApplicationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'pending' | 'approved' | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [officerFilter, setOfficerFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(['Member name', 'Product', 'Loan officer', 'Stage', 'Status', 'Tenure', 'Tenure period', 'Created date', 'Loan amount', 'Actions']));
  const [step, setStep] = useState(0);

  const [memberName, setMemberName] = useState('');
  const [productName, setProductName] = useState('');
  const [principalAmount, setPrincipalAmount] = useState('');
  const [tenure, setTenure] = useState('');
  const [tenurePeriod, setTenurePeriod] = useState('Months');
  const [interestRate, setInterestRate] = useState('');
  const [interestRatePeriod, setInterestRatePeriod] = useState('Month');
  const [calcMethod, setCalcMethod] = useState('REDUCING_BALANCE_EQUAL_INSTALLMENT');
  const [gracePeriod, setGracePeriod] = useState('0');
  const [interestOnGrace, setInterestOnGrace] = useState('False');

  const [debtCapacity, setDebtCapacity] = useState('');
  const [insiderRelationship, setInsiderRelationship] = useState('None');
  const [economicSector, setEconomicSector] = useState('');
  const [description, setDescription] = useState('');
  const [purpose, setPurpose] = useState('');

  const [nomineeName, setNomineeName] = useState('');
  const [nomineePhone, setNomineePhone] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('');
  const [nomineeIdNumber, setNomineeIdNumber] = useState('');

  const [paymentDestination, setPaymentDestination] = useState('CASH');
  const [bankName, setBankName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [mnoProvider, setMnoProvider] = useState('');
  const [mnoWalletNumber, setMnoWalletNumber] = useState('');

  const [remarks, setRemarks] = useState('');

  const controllerRef = useRef<AbortController | null>(null);
  const ALL_COLUMNS = ['Member name', 'Product', 'Loan officer', 'Stage', 'Status', 'Tenure', 'Tenure period', 'Created date', 'Loan amount', 'Actions'] as const;

  const query = search.trim().toLocaleLowerCase();
  const products = [...new Set(applications.map((a) => a.productName))].sort();
  const officers = [...new Set(applications.map((a) => a.loanOfficerName))].sort();
  const stages = [...new Set(applications.map((a) => a.stage))].sort();
  const filteredApplications = applications.filter((a) => {
    const matchesSearch = [a.memberName, a.productName, a.loanOfficerName, a.stage, a.status]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    if (tab === 'pending' && a.status !== 'Pending') return false;
    if (tab === 'approved' && a.status !== 'Approved') return false;
    if (productFilter && a.productName !== productFilter) return false;
    if (officerFilter && a.loanOfficerName !== officerFilter) return false;
    if (stageFilter && a.stage !== stageFilter) return false;
    return matchesSearch;
  });

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filteredApplications, 'Loan applications');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/access/loan-applications', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load loan applications.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setApplications(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan applications.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        memberName,
        productName: '',
        principalAmount: Number(principalAmount),
        tenure: Number(tenure),
        tenurePeriod,
        interestRate: Number(interestRate),
        interestRatePeriod,
        interestCalculationMethod: calcMethod,
        gracePeriod: Number(gracePeriod),
        interestOnGrace: interestOnGrace === 'True',
        debtCapacity: debtCapacity ? Number(debtCapacity) : null,
        insiderRelationship,
        economicSector: economicSector || null,
        description: description || null,
        purpose: purpose || null,
        nomineeName: nomineeName || null,
        nomineePhone: nomineePhone || null,
        nomineeRelation: nomineeRelation || null,
        nomineeIdNumber: nomineeIdNumber || null,
        paymentDestination,
        bankName: bankName || null,
        bankAccountName: bankAccountName || null,
        bankAccountNumber: bankAccountNumber || null,
        mnoProvider: mnoProvider || null,
        mnoWalletNumber: mnoWalletNumber || null,
        remarks: remarks || null,
      };
      const res = await fetch('/api/access/loan-applications', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to create application.');
      }
      show('Application created.', 'success');
      setShowForm(false);
      resetForm();
      void load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to create application.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setMemberName(''); setProductName(''); setPrincipalAmount(''); setTenure('');
    setTenurePeriod('Months'); setInterestRate(''); setInterestRatePeriod('Month');
    setCalcMethod('REDUCING_BALANCE_EQUAL_INSTALLMENT'); setGracePeriod('0'); setInterestOnGrace('False');
    setDebtCapacity(''); setInsiderRelationship('None'); setEconomicSector(''); setDescription(''); setPurpose('');
    setNomineeName(''); setNomineePhone(''); setNomineeRelation(''); setNomineeIdNumber('');
    setPaymentDestination('CASH'); setBankName(''); setBankAccountName(''); setBankAccountNumber('');
    setMnoProvider(''); setMnoWalletNumber(''); setRemarks('');
    setStep(0);
  }

  async function changeApplicationStatus(application: LoanApplicationView, action: 'approve' | 'reject') {
    const response = await fetch(`/api/access/loan-applications/${application.id}/${action}`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...(await csrfHeaders()) },
    });
    if (!response.ok) {
      show(action === 'approve' ? 'Failed to approve.' : 'Failed to reject.', 'error');
      return;
    }
    show(action === 'approve' ? 'Application approved.' : 'Application rejected.', 'success');
    void load();
  }

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Loan applications</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Loan applications">
        <div className="shell-panel-header">
          <div className="panel-actions" style={{ marginLeft: 'auto' }}>
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowForm(true)}>New loan application</ActionButton>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: 'var(--space-3) var(--space-4)' }}>
          {(['pending', 'approved', 'all'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => { setTab(t); setPage(1); }}>
              {t === 'pending' ? 'Pending' : t === 'approved' ? 'Approved' : 'All'}
            </button>
          ))}
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search loaded applications
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
          </label>
          <label>Product
            <select value={productFilter} onChange={(event) => { setProductFilter(event.target.value); setPage(1); }}>
              <option value="">All products</option>
              {products.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label>Loan officer
            <select value={officerFilter} onChange={(event) => { setOfficerFilter(event.target.value); setPage(1); }}>
              <option value="">All officers</option>
              {officers.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label>Stage
            <select value={stageFilter} onChange={(event) => { setStageFilter(event.target.value); setPage(1); }}>
              <option value="">All stages</option>
              {stages.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => { setSearch(''); setProductFilter(''); setOfficerFilter(''); setStageFilter(''); setPage(1); }}>Clear filters</button>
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

        {forbidden ? (
          <ForbiddenState message="Your role cannot view loan applications." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading loan applications…" />
        ) : (
          <>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {colVisible('Member name') && <th scope="col">Member name</th>}
                    {colVisible('Product') && <th scope="col">Product</th>}
                    {colVisible('Loan officer') && <th scope="col">Loan officer</th>}
                    {colVisible('Stage') && <th scope="col">Stage</th>}
                    {colVisible('Status') && <th scope="col">Status</th>}
                    {colVisible('Tenure') && <th scope="col">Tenure</th>}
                    {colVisible('Tenure period') && <th scope="col">Tenure period</th>}
                    {colVisible('Created date') && <th scope="col">Created date</th>}
                    {colVisible('Loan amount') && <th scope="col">Loan amount</th>}
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((a, index) => {
                    const actions: RowAction[] = a.status === 'Pending' ? [
                      { ariaLabel: `Approve loan application ${a.memberName}`, label: 'Approve', onSelect: () => { void changeApplicationStatus(a, 'approve'); } },
                      { ariaLabel: `Reject loan application ${a.memberName}`, label: 'Reject', onSelect: () => { void changeApplicationStatus(a, 'reject'); }, danger: true },
                    ] : [];
                    return (
                    <tr key={a.id} className="client-row-clickable" onClick={() => {}} style={{ cursor: 'default' }}>
                      <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                      {colVisible('Member name') && <td>{a.memberName}</td>}
                      {colVisible('Product') && <td>{a.productName}</td>}
                      {colVisible('Loan officer') && <td>{a.loanOfficerName}</td>}
                      {colVisible('Stage') && <td>{a.stage}</td>}
                      {colVisible('Status') && <td>{a.status}</td>}
                      {colVisible('Tenure') && <td>{a.tenure}</td>}
                      {colVisible('Tenure period') && <td>{a.tenurePeriod}</td>}
                      {colVisible('Created date') && <td>{new Date(a.createdDate).toLocaleDateString()}</td>}
                      {colVisible('Loan amount') && <td>{a.loanAmount?.toLocaleString()}</td>}
                      <td onClick={(e) => e.stopPropagation()}>
                        {a.status === 'Pending' ? (
                          <RowActionsMenu ariaLabel={`Actions for loan application ${a.memberName}`} items={actions} />
                        ) : (
                          <span aria-hidden="true">—</span>
                        )}
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
              {visibleRows.length === 0 && (
                <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                  <p className="clients-state" role="status" style={{ textAlign: 'center' }}>No loan applications match the filters.</p>
                </div>
              )}
            </div>
            {visibleRows.length === 0 ? (
              <nav className="grid-footer ui-pagination" aria-label="Loan applications pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 loan applications</span>
                </div>
                <div className="ui-pagination-controls">
                  <button type="button" aria-label="Previous page" disabled>Previous</button>
                  <span>Page 1 of 1</span>
                  <button type="button" aria-label="Next page" disabled>Next</button>
                </div>
              </nav>
            ) : pagination}
          </>
        )}
      </section>

      {showForm && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>New loan application</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowForm(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form onSubmit={handleSubmit}>
              <p role="status" className="client-preview-progress">Section {step + 1} of {sections.length}: {sections[step]}</p>
              <fieldset className="loan-application-fields" hidden={step !== 0}>
                <legend>Application details</legend>
                <label>Client/Member *<input value={memberName} onChange={(e) => setMemberName(e.target.value)} required /></label>
                <label>Product *<input value={productName} onChange={(e) => setProductName(e.target.value)} required /></label>
                <label>Principal Amount (TSh) *<input type="number" value={principalAmount} onChange={(e) => setPrincipalAmount(e.target.value)} required /></label>
                <label>Tenure *<input type="number" value={tenure} onChange={(e) => setTenure(e.target.value)} required /></label>
                <label>Tenure period
                  <select value={tenurePeriod} onChange={(e) => setTenurePeriod(e.target.value)}>
                    {TENURE_PERIODS.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
                  </select>
                </label>
                <label>Interest Rate *<input type="number" step="0.1" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} required /></label>
                <label>Interest Rate Period
                  <select value={interestRatePeriod} onChange={(e) => setInterestRatePeriod(e.target.value)}>
                    {INTEREST_RATE_PERIODS.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
                  </select>
                </label>
                <label>Interest Calculation Method
                  <select value={calcMethod} onChange={(e) => setCalcMethod(e.target.value)}>
                    {INTEREST_METHODS.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
                  </select>
                </label>
                <label>Grace Period<input type="number" value={gracePeriod} onChange={(e) => setGracePeriod(e.target.value)} /></label>
                <label>Interest On Grace Period
                  <select value={interestOnGrace} onChange={(e) => setInterestOnGrace(e.target.value)}>
                    <option value="False">False</option>
                    <option value="True">True</option>
                  </select>
                </label>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 1}>
                <legend>Additional details</legend>
                <label>Debt Capacity<input type="number" value={debtCapacity} onChange={(e) => setDebtCapacity(e.target.value)} /></label>
                <label>Insider Relationship<input value={insiderRelationship} onChange={(e) => setInsiderRelationship(e.target.value)} /></label>
                <label>Economic Sector<input value={economicSector} onChange={(e) => setEconomicSector(e.target.value)} /></label>
                <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
                <label>Purpose<input value={purpose} onChange={(e) => setPurpose(e.target.value)} /></label>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 2}>
                <legend>Next of kin</legend>
                <label>Full Name<input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} /></label>
                <label>Phone<input value={nomineePhone} onChange={(e) => setNomineePhone(e.target.value)} /></label>
                <label>Relation<input value={nomineeRelation} onChange={(e) => setNomineeRelation(e.target.value)} /></label>
                <label>ID Number<input value={nomineeIdNumber} onChange={(e) => setNomineeIdNumber(e.target.value)} /></label>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 3}>
                <legend>Payment destination</legend>
                <label>Destination
                  <select value={paymentDestination} onChange={(e) => setPaymentDestination(e.target.value)}>
                    <option value="CASH">Cash at branch</option>
                    <option value="BANK">Bank transfer</option>
                    <option value="MNO">Mobile money</option>
                  </select>
                </label>
                {paymentDestination === 'BANK' && (
                  <>
                    <label>Bank Name<input value={bankName} onChange={(e) => setBankName(e.target.value)} /></label>
                    <label>Account Name<input value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} /></label>
                    <label>Account Number<input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} /></label>
                  </>
                )}
                {paymentDestination === 'MNO' && (
                  <>
                    <label>Provider<input value={mnoProvider} onChange={(e) => setMnoProvider(e.target.value)} /></label>
                    <label>Wallet Number<input value={mnoWalletNumber} onChange={(e) => setMnoWalletNumber(e.target.value)} /></label>
                  </>
                )}
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step !== 4}>
                <legend>Loan documents</legend>
                <label>Document type<input autoComplete="off" /></label>
                <label>Document reference<input autoComplete="off" /></label>
                <label>Notes<textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} /></label>
              </fieldset>

              <div className="loan-application-actions">
                <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
                <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={step === sections.length - 1} onClick={() => setStep(step + 1)}>Next</ActionButton>
                <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>
                  {saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving…</> : 'Save'}
                </ActionButton>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </>
  );
}
