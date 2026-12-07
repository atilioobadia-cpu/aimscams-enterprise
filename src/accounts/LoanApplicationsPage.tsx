import { useCallback, useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { apiGet, isApiError } from '../api/client';
import { DatePicker } from '../ui/DatePicker';
import { ArrowLeft, ArrowRight, Plus, Save, Search, X } from 'lucide-react';
import { usePagedRows } from '../ui/Pagination';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { closeDialogWithMotion } from '../ui/dialogMotion';
import LoanApplicationEditPage from './LoanApplicationEditPage';

import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { TableColumnsSplit } from 'lucide-react';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type ClientOption = { id: string; fullName: string; referenceNo: string; status: string };
type LoanProductOption = {
  id: string; name: string; status: string; interestRate: number; interestRateCalculationMethod: string;
  interestRatePeriod?: string | null;
  minimumLoanAmount: number; maximumLoanAmount: number; tenureMin: number; tenureMax: number;
  tenureUnit: string; gracePeriod: number; interestOnGracePeriod: boolean;
};

type LoanApplicationView = {
  id: string;
  linkedLoanAccountId?: string | null;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  stage: string;
  status: string;
  tenure: number;
  tenurePeriod: string;
  createdDate: string;
  loanAmount: number;
  interestRate?: number;
  interestRatePeriod?: string;
  interestCalculationMethod?: string;
  gracePeriod?: number;
  installmentStartDate?: string | null;
  debtCapacity?: number | null;
  economicSector?: string | null;
  description?: string | null;
  purpose?: string | null;
  paymentDestination?: string;
  remarks?: string | null;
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
  { value: '', label: 'Not configured' },
  { value: 'Month', label: 'Per Month' },
  { value: 'Year', label: 'Per Year' },
  { value: 'Week', label: 'Per Week' },
  { value: 'Day', label: 'Per Day' },
];

const sections = ['Application details', 'Additional details', 'Next of kin', 'Payment destination', 'Review and notes'];

export default function LoanApplicationsPage() {
  const { show } = useToast();
  const [applications, setApplications] = useState<LoanApplicationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [viewingApplication, setViewingApplication] = useState<LoanApplicationView | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);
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
  const [clientId, setClientId] = useState('');
  const [productName, setProductName] = useState('');
  const [productId, setProductId] = useState('');
  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [productOptions, setProductOptions] = useState<LoanProductOption[]>([]);
  const [formOptionsLoading, setFormOptionsLoading] = useState(false);
  const [formOptionsError, setFormOptionsError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [principalAmount, setPrincipalAmount] = useState('');
  const [tenure, setTenure] = useState('');
  const [tenurePeriod, setTenurePeriod] = useState('Months');
  const [interestRate, setInterestRate] = useState('3.5');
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
  const [installmentStartDate, setInstallmentStartDate] = useState('');

  const controllerRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const optionsControllerRef = useRef<AbortController | null>(null);
  const ALL_COLUMNS = ['Member name', 'Product', 'Loan officer', 'Stage', 'Status', 'Tenure', 'Tenure period', 'Created date', 'Loan amount', 'Actions'] as const;

  const query = search.trim().toLocaleLowerCase();
  const products = [...new Set(applications.map((a) => a.productName))].sort();
  const officers = [...new Set(applications.map((a) => a.loanOfficerName))].sort();
  const stages = [...new Set(applications.map((a) => a.stage))].sort();
  const filteredApplications = applications.filter((a) => {
    const matchesSearch = [a.memberName, a.productName, a.loanOfficerName, a.stage, a.status]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    const normalizedStatus = a.status.trim().toLocaleUpperCase();
    if (tab === 'pending' && normalizedStatus !== 'PENDING') return false;
    if (tab === 'approved' && normalizedStatus !== 'APPROVED') return false;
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
  const clientSelectOptions = [
    { value: '', label: 'Select a client' },
    ...clientOptions.map((client) => ({ value: client.id, label: `${client.fullName} · ${client.referenceNo}` })),
  ];
  const productSelectOptions = [
    { value: '', label: 'Select a loan product' },
    ...productOptions.map((product) => ({ value: product.id, label: product.name + (product.status ? ` · ${product.status}` : '') })),
  ];
  const selectedProduct = productOptions.find((product) => product.id === productId) ?? null;
  const hasProductLimits = !!selectedProduct && [
    selectedProduct.minimumLoanAmount,
    selectedProduct.maximumLoanAmount,
    selectedProduct.tenureMin,
    selectedProduct.tenureMax,
  ].some((limit) => limit > 0);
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
      if (!Array.isArray(data)) throw new Error('The loan application response was not a list.');
      setApplications(data.map((item) => ({
        ...item,
        createdDate: item.createdDate ?? item.createdAt ?? '',
        loanAmount: item.loanAmount ?? item.principalAmount ?? 0,
      })));
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan applications.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const loadFormOptions = useCallback(async () => {
    optionsControllerRef.current?.abort();
    const controller = new AbortController();
    optionsControllerRef.current = controller;
    setFormOptionsLoading(true);
    setFormOptionsError(null);
    try {
      const [clients, products] = await Promise.all([
        apiGet<unknown>('/api/clients', controller.signal),
        apiGet<unknown>('/api/settings/loan-products', controller.signal),
      ]);
      if (!Array.isArray(clients) || !Array.isArray(products)) {
        throw new Error('Client and loan product choices could not be read.');
      }
      setClientOptions(clients.filter((item): item is ClientOption =>
        typeof item?.id === 'string' && typeof item?.fullName === 'string' &&
        typeof item?.referenceNo === 'string' && typeof item?.status === 'string'));
      setProductOptions(products.filter((item): item is LoanProductOption =>
        typeof item?.id === 'string' && typeof item?.name === 'string'));
    } catch (cause) {
      if (controller.signal.aborted) return;
      setFormOptionsError(isApiError(cause) && cause.status === 403
        ? 'Your role cannot load the client or loan product choices.'
        : cause instanceof Error ? cause.message : 'Could not load client and loan product choices.');
    } finally {
      if (!controller.signal.aborted) setFormOptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      controllerRef.current?.abort();
      optionsControllerRef.current?.abort();
    };
  }, [load]);

  useEffect(() => {
    if (showForm && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [showForm]);

  useEffect(() => {
    if (detailId && detailDialogRef.current && !detailDialogRef.current.open) {
      detailDialogRef.current.showModal();
    }
  }, [detailId]);

  function openApplicationForm() {
    resetForm();
    setShowForm(true);
    setFormOptionsError(null);
    setFormError(null);
    void loadFormOptions();
  }

  function closeApplicationForm() {
    optionsControllerRef.current?.abort();
    closeDialogWithMotion(dialogRef.current, () => {
      setShowForm(false);
      resetForm();
    });
  }

  function advanceStep() {
    setFormError(null);
    if (step === 0 && (!clientId || !productId)) {
      setFormError('Select both a client and a loan product before continuing.');
      return;
    }
    if (step === 0 && (formOptionsLoading || formOptionsError)) {
      setFormError('Wait for the client and product choices to finish loading.');
      return;
    }
    const activeStep = dialogRef.current?.querySelectorAll<HTMLFieldSetElement>('fieldset')[step];
    const invalidField = activeStep?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input:invalid, select:invalid, textarea:invalid',
    );
    if (invalidField) {
      invalidField.focus();
      invalidField.reportValidity();
      return;
    }
    setStep((current) => Math.min(current + 1, sections.length - 1));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (!clientId || !productId) {
        setFormError('Select both a client and a loan product before saving.');
        setSaving(false);
        return;
      }
      const body = {
        clientId,
        memberName,
        productId,
        productName,
        principalAmount: Number(principalAmount),
        tenure: Number(tenure),
        tenurePeriod,
        interestRate: Number(interestRate),
        interestRatePeriod,
        interestCalculationMethod: calcMethod,
        gracePeriod: Number(gracePeriod),
        interestOnGrace: interestOnGrace === 'True',
        installmentStartDate: installmentStartDate ? new Date(`${installmentStartDate}T00:00:00`).toISOString() : null,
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
      closeApplicationForm();
      void load();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to create application.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setMemberName(''); setClientId(''); setProductName(''); setProductId(''); setPrincipalAmount(''); setTenure('');
    setTenurePeriod('Months'); setInterestRate('3.5'); setInterestRatePeriod('Month');
    setCalcMethod('REDUCING_BALANCE_EQUAL_INSTALLMENT'); setGracePeriod('0'); setInterestOnGrace('False');
    setDebtCapacity(''); setInsiderRelationship('None'); setEconomicSector(''); setDescription(''); setPurpose('');
    setNomineeName(''); setNomineePhone(''); setNomineeRelation(''); setNomineeIdNumber('');
    setPaymentDestination('CASH'); setBankName(''); setBankAccountName(''); setBankAccountNumber('');
    setMnoProvider(''); setMnoWalletNumber(''); setRemarks(''); setInstallmentStartDate('');
    setFormError(null);
    setStep(0);
  }

  async function changeApplicationStatus(application: LoanApplicationView, action: 'approve' | 'reject') {
    const response = await fetch(`/api/access/loan-applications/${application.id}/${action}`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...(await csrfHeaders()) },
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      show(err?.message || (action === 'approve' ? 'Failed to approve.' : 'Failed to reject.'), 'error');
      return;
    }
    show(action === 'approve' ? 'Application approved.' : 'Application rejected.', 'success');
    void load();
  }

  async function createLoanAccount(application: LoanApplicationView) {
    const response = await fetch(`/api/access/loan-applications/${application.id}/create-loan-account`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...(await csrfHeaders()) },
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      show(payload?.message || 'Could not create the loan account.', 'error');
      return;
    }
    show('Loan account created. Find it under Loans > New.', 'success');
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
        <div className="loan-applications-toolbar">
          <div className="loan-applications-tabs" role="tablist" aria-label="Application status">
            {(['pending', 'approved', 'all'] as const).map((t) => {
              const label = t === 'pending' ? 'Pending' : t === 'approved' ? 'Approved' : 'All';
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  className={tab === t ? 'is-active' : ''}
                  onClick={() => { setTab(t); setPage(1); }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={openApplicationForm}>
            New application
          </ActionButton>
        </div>
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search-loan-applications" aria-label="Search loan applications" value={search} placeholder="Search applications" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </span>
          </label>
          <PopupSelect
            ariaLabel="Product filter"
            label="Product"
            value={productFilter}
            options={[{ value: '', label: 'All products' }, ...products.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setProductFilter(value); setPage(1); }}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Loan officer filter"
            label="Loan officer"
            value={officerFilter}
            options={[{ value: '', label: 'All officers' }, ...officers.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setOfficerFilter(value); setPage(1); }}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Stage filter"
            label="Stage"
            value={stageFilter}
            options={[{ value: '', label: 'All stages' }, ...stages.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setStageFilter(value); setPage(1); }}
            floatingMenu
          />
          <div className="accounts-filter-actions">
          <button type="button" className="button-secondary" onClick={() => { setSearch(''); setProductFilter(''); setOfficerFilter(''); setStageFilter(''); setPage(1); }}>
            Clear filters
          </button>
          <button
            type="button"
            className="button-secondary accounts-columns-toggle"
            onClick={() => setShowColumnMenu((v) => !v)}
            aria-label="Show or hide columns"
            title="Columns"
            aria-expanded={showColumnMenu}
            aria-controls="loan-application-columns"
          >
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="loan-application-columns">
          {ALL_COLUMNS.map((column) => (
            <label key={column} className="clients-column-option">
              <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
              {column}
            </label>
          ))}
        </ColumnVisibilityMenu>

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
                    {colVisible('Actions') && <th scope="col">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((a, index) => {
                    const actions: RowAction[] = a.status === 'Pending' ? [
                      { ariaLabel: `Approve loan application ${a.memberName}`, label: 'Approve', onSelect: () => { void changeApplicationStatus(a, 'approve'); } },
                      { ariaLabel: `Reject loan application ${a.memberName}`, label: 'Reject', onSelect: () => { void changeApplicationStatus(a, 'reject'); }, danger: true },
                    ] : a.status.trim().toLocaleUpperCase() === 'APPROVED' && !a.linkedLoanAccountId ? [
                      { ariaLabel: `Create loan account for ${a.memberName}`, label: 'Create loan account', onSelect: () => { void createLoanAccount(a); } },
                    ] : [];
                    return (
                    <tr
                      key={a.id}
                      className="client-row-clickable"
                      tabIndex={0}
                      aria-label={`Open loan application for ${a.memberName}`}
                      onClick={() => setDetailId(a.id)}
                      onKeyDown={(event) => {
                        const fromAction = event.target instanceof HTMLElement && Boolean(event.target.closest('button'));
                        if (!fromAction && (event.key === 'Enter' || event.key === ' ')) {
                          event.preventDefault();
                          setDetailId(a.id);
                        }
                      }}
                    >
                      <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                      {colVisible('Member name') && <td>{a.memberName}</td>}
                      {colVisible('Product') && <td>{a.productName}</td>}
                      {colVisible('Loan officer') && <td>{a.loanOfficerName}</td>}
                      {colVisible('Stage') && <td>{a.stage}</td>}
                      {colVisible('Status') && <td>{a.status}</td>}
                      {colVisible('Tenure') && <td>{a.tenure}</td>}
                      {colVisible('Tenure period') && <td>{a.tenurePeriod}</td>}
                      {colVisible('Created date') && <td>{a.createdDate && !Number.isNaN(new Date(a.createdDate).getTime()) ? new Date(a.createdDate).toLocaleDateString() : '—'}</td>}
                      {colVisible('Loan amount') && <td>{`TSh ${a.loanAmount?.toLocaleString() ?? '0'}`}</td>}
                      {colVisible('Actions') && (
                        <td>
                          {actions.length > 0 ? (
                            <RowActionsMenu ariaLabel={`Actions for loan application ${a.memberName}`} items={actions} />
                          ) : (
                            <span aria-hidden="true">—</span>
                          )}
                        </td>
                      )}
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
            {pagination}
          </>
        )}
      </section>

      <Modal
        title="Loan application details"
        open={viewingApplication !== null}
        onClose={() => setViewingApplication(null)}
        footer={<ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setViewingApplication(null)}>Close</ActionButton>}
      >
        {viewingApplication && (
          <dl className="loan-account-detail-grid">
            <div><dt>Member</dt><dd>{viewingApplication.memberName || '—'}</dd></div>
            <div><dt>Loan product</dt><dd>{viewingApplication.productName || '—'}</dd></div>
            <div><dt>Application status</dt><dd>{viewingApplication.status || '—'}</dd></div>
            <div><dt>Application stage</dt><dd>{viewingApplication.stage || '—'}</dd></div>
            <div><dt>Requested amount</dt><dd>{`TSh ${viewingApplication.loanAmount.toLocaleString()}`}</dd></div>
            <div><dt>Tenure</dt><dd>{viewingApplication.tenure} {viewingApplication.tenurePeriod}</dd></div>
            <div><dt>Interest rate</dt><dd>{viewingApplication.interestRate ?? 3.5}% per {(viewingApplication.interestRatePeriod || 'Month').toLowerCase()}</dd></div>
            <div><dt>Interest method</dt><dd>{viewingApplication.interestCalculationMethod || '—'}</dd></div>
            <div><dt>Grace period</dt><dd>{viewingApplication.gracePeriod ?? '—'}</dd></div>
            <div><dt>Debt capacity</dt><dd>{viewingApplication.debtCapacity ?? '—'}</dd></div>
            <div><dt>Installment start</dt><dd>{viewingApplication.installmentStartDate ? new Date(viewingApplication.installmentStartDate).toLocaleDateString() : '—'}</dd></div>
            <div><dt>Payment destination</dt><dd>{viewingApplication.paymentDestination || '—'}</dd></div>
            <div><dt>Loan officer</dt><dd>{viewingApplication.loanOfficerName || '—'}</dd></div>
            <div><dt>Created</dt><dd>{viewingApplication.createdDate ? new Date(viewingApplication.createdDate).toLocaleDateString() : '—'}</dd></div>
            <div><dt>Economic sector</dt><dd>{viewingApplication.economicSector || '—'}</dd></div>
            <div><dt>Purpose</dt><dd>{viewingApplication.purpose || '—'}</dd></div>
            <div><dt>Description</dt><dd>{viewingApplication.description || '—'}</dd></div>
            <div><dt>Remarks</dt><dd>{viewingApplication.remarks || '—'}</dd></div>
          </dl>
        )}
      </Modal>

      {detailId && (
        <dialog
          ref={detailDialogRef}
          className="client-preview-dialog client-detail-dialog"
          onCancel={(event) => { event.preventDefault(); setDetailId(null); }}
        >
          <LoanApplicationEditPage applicationId={detailId} onClose={() => setDetailId(null)} />
        </dialog>
      )}

      {showForm && (
        <dialog
          ref={dialogRef}
          className="loan-application-dialog"
          onCancel={(event) => { event.preventDefault(); closeApplicationForm(); }}
        >
          <div className="loan-application-header">
            <h2>New loan application</h2>
            <button type="button" className="loan-application-close" onClick={closeApplicationForm} aria-label="Close" title="Close"><X size={16} aria-hidden="true" /></button>
          </div>
          <div className="loan-application-body">
            <form id="loan-application-form" onSubmit={handleSubmit}>
              <fieldset className="loan-application-fields" hidden={step < 0}>
                <legend>Application details</legend>
                <div className="loan-application-field"><span>Client/Member <span className="required-marker" aria-hidden="true">*</span></span>
                  <PopupSelect
                    ariaLabel="Client or member"
                    value={clientId}
                    options={clientSelectOptions}
                    onChange={(value) => {
                      setClientId(value);
                      const client = clientOptions.find((option) => option.id === value);
                      setMemberName(client?.fullName ?? '');
                      setFormError(null);
                    }}
                    disabled={formOptionsLoading || formOptionsError !== null}
                    floatingMenu
                  />
                </div>
                <div className="loan-application-field"><span>Product <span className="required-marker" aria-hidden="true">*</span></span>
                  <PopupSelect
                    ariaLabel="Loan product"
                    value={productId}
                    options={productSelectOptions}
                    onChange={(value) => {
                      const product = productOptions.find((option) => option.id === value);
                      setProductId(value);
                      setProductName(product?.name ?? '');
                      if (product) {
                        setInterestRate(String(product.interestRate ?? 3.5));
                        setGracePeriod(String(product.gracePeriod ?? 0));
                        setInterestOnGrace(product.interestOnGracePeriod ? 'True' : 'False');
                        setInterestRatePeriod(product.interestRatePeriod ?? 'Month');
                        const method = INTEREST_METHODS.find((option) => option.label.toLocaleLowerCase() === product.interestRateCalculationMethod?.toLocaleLowerCase());
                        if (method) setCalcMethod(method.value);
                        const period = TENURE_PERIODS.find((option) => option.value.toLocaleLowerCase() === product.tenureUnit?.toLocaleLowerCase());
                        if (period) setTenurePeriod(period.value);
                      }
                      setFormError(null);
                    }}
                    disabled={formOptionsLoading || formOptionsError !== null}
                    floatingMenu
                  />
                </div>
                {hasProductLimits && selectedProduct && <p className="loan-application-product-hint">Product limits: TSh {selectedProduct.minimumLoanAmount.toLocaleString()}–{selectedProduct.maximumLoanAmount.toLocaleString()} · {selectedProduct.tenureMin}–{selectedProduct.tenureMax} {selectedProduct.tenureUnit.toLocaleLowerCase()}</p>}
                <label><span className="required-label-text">Principal Amount (TSh) <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min={selectedProduct?.minimumLoanAmount || undefined} max={selectedProduct?.maximumLoanAmount || undefined} value={principalAmount} onChange={(e) => setPrincipalAmount(e.target.value)} required /></label>
                <label><span className="required-label-text">Tenure <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min={selectedProduct?.tenureMin || undefined} max={selectedProduct?.tenureMax || undefined} value={tenure} onChange={(e) => setTenure(e.target.value)} required /></label>
                <div className="loan-application-field"><span>Tenure period</span>
                  <PopupSelect ariaLabel="Tenure period" value={tenurePeriod} options={TENURE_PERIODS} onChange={setTenurePeriod} disabled={!selectedProduct} />
                </div>
                <label><span className="required-label-text">Interest Rate <span className="required-marker" aria-hidden="true">*</span></span><input type="number" step="0.1" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} readOnly={Boolean(selectedProduct)} required /></label>
                <div className="loan-application-field"><span>Interest rate period</span>
                  <PopupSelect ariaLabel="Interest rate period" value={interestRatePeriod} options={INTEREST_RATE_PERIODS} onChange={setInterestRatePeriod} disabled={!selectedProduct} />
                </div>
                <div className="loan-application-field"><span>Interest calculation method</span>
                  <PopupSelect ariaLabel="Interest calculation method" value={calcMethod} options={INTEREST_METHODS} onChange={setCalcMethod} disabled={!selectedProduct} />
                </div>
                <label><span>Grace Period</span><input type="number" value={gracePeriod} onChange={(e) => setGracePeriod(e.target.value)} readOnly={Boolean(selectedProduct)} /></label>
                <div className="loan-application-field"><span>Installment start date</span>
                  <DatePicker value={installmentStartDate} onChange={setInstallmentStartDate} ariaLabel="Installment start date" placeholder="Select a date" />
                </div>
                <div className="loan-application-field"><span>Interest on grace period</span>
                  <PopupSelect
                    ariaLabel="Interest on grace period"
                    value={interestOnGrace}
                    options={[{ value: 'False', label: 'No' }, { value: 'True', label: 'Yes' }]}
                    onChange={setInterestOnGrace}
                    disabled={!selectedProduct}
                  />
                </div>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step < 1}>
                <legend>Additional details</legend>
                <label><span>Debt Capacity</span><input type="number" value={debtCapacity} onChange={(e) => setDebtCapacity(e.target.value)} /></label>
                <label><span>Insider Relationship</span><input value={insiderRelationship} onChange={(e) => setInsiderRelationship(e.target.value)} /></label>
                <label><span>Economic Sector</span><input value={economicSector} onChange={(e) => setEconomicSector(e.target.value)} /></label>
                <label><span>Description</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
                <label><span>Purpose</span><input value={purpose} onChange={(e) => setPurpose(e.target.value)} /></label>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step < 2}>
                <legend>Next of kin</legend>
                <label><span>Full Name</span><input value={nomineeName} onChange={(e) => setNomineeName(e.target.value)} /></label>
                <label><span>Phone</span><input value={nomineePhone} onChange={(e) => setNomineePhone(e.target.value)} /></label>
                <label><span>Relation</span><input value={nomineeRelation} onChange={(e) => setNomineeRelation(e.target.value)} /></label>
                <label><span>ID Number</span><input value={nomineeIdNumber} onChange={(e) => setNomineeIdNumber(e.target.value)} /></label>
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step < 3}>
                <legend>Payment destination</legend>
                <div className="loan-application-field"><span>Destination</span>
                  <PopupSelect
                    ariaLabel="Payment destination"
                    value={paymentDestination}
                    options={[
                      { value: 'CASH', label: 'Cash at branch' },
                      { value: 'BANK', label: 'Bank transfer' },
                      { value: 'MNO', label: 'Mobile money' },
                    ]}
                    onChange={setPaymentDestination}
                  />
                </div>
                {paymentDestination === 'BANK' && (
                  <>
                    <label><span>Bank Name</span><input value={bankName} onChange={(e) => setBankName(e.target.value)} /></label>
                    <label><span>Account Name</span><input value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} /></label>
                    <label><span>Account Number</span><input value={bankAccountNumber} onChange={(e) => setBankAccountNumber(e.target.value)} /></label>
                  </>
                )}
                {paymentDestination === 'MNO' && (
                  <>
                    <label><span>Provider</span><input value={mnoProvider} onChange={(e) => setMnoProvider(e.target.value)} /></label>
                    <label><span>Wallet Number</span><input value={mnoWalletNumber} onChange={(e) => setMnoWalletNumber(e.target.value)} /></label>
                  </>
                )}
              </fieldset>

              <fieldset className="loan-application-fields" hidden={step < 4}>
                <legend>Review and notes</legend>
                <label><span>Application notes</span><textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} /></label>
              </fieldset>

              {formOptionsLoading && <LoadingState label="Loading clients and loan products…" />}
              {formOptionsError && <ErrorState message={formOptionsError} onRetry={() => void loadFormOptions()} />}
              {formError && <p className="form-error" role="alert">{formError}</p>}
            </form>
          </div>
          <footer className="loan-wizard-footer">
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeApplicationForm}>Cancel</ActionButton>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</ActionButton>
            {step < sections.length - 1 ? (
              <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" onClick={advanceStep}>Next</ActionButton>
            ) : (
              <ActionButton type="submit" form="loan-application-form" icon={<Save />} className="button-primary" disabled={saving || formOptionsLoading || formOptionsError !== null}>
                {saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving…</> : 'Save application'}
              </ActionButton>
            )}
          </footer>
        </dialog>
      )}
    </>
  );
}
