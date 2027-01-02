// biome-ignore-all lint/suspicious/noExplicitAny: product data from API is untyped
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Package, Plus, RotateCcw, Save, Search, TableColumnsSplit, Trash2, X } from 'lucide-react';
import { clearCsrfToken, csrfHeaders } from '../api/csrf';
import { useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DataGrid, type Column } from '../ui/DataGrid';
import { DatePicker } from '../ui/DatePicker';
import { formatDate } from '../ui/format';
import { DialogShell } from '../ui/DialogShell';
import { DetailSections } from '../ui/DetailSections';
import { PageHeader } from '../ui/PageHeader';
import { usePagedRows } from '../ui/Pagination';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import { LoanProvisioningWorkspace } from './LoanProvisioningWorkspace';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { SearchableSelect, type SearchableOption } from '../ui/SearchableSelect';
import './ProductSettings.css';

type Tab = 'loan' | 'savings' | 'interest' | 'fees' | 'provisioning';
type ProductRow = { id: string; [key: string]: unknown };
type ProductPermissions = {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};
type ProductFieldKind = 'text' | 'number' | 'date' | 'select' | 'radio' | 'textarea';
type ProductField = {
  key: string;
  label: string;
  kind?: ProductFieldKind;
  options?: readonly string[];
  required?: boolean;
  section?: string;
};
type ProductDraft = Record<string, string | number>;
type RecordDialogState<T extends ProductRow> = { mode: 'view' | 'edit' | 'create'; record: T };
type ChargeDraft = {
  loanProductId: string;
  chargeName: string;
  chargeFeeType: string;
  component: string;
  value: string;
  paymentMode: string;
  incomeLedgerId: string;
  generalLedgerCode: string;
  taxRates: string;
};
type ChargeEditorOptions = {
  productOptions: SearchableOption[];
  productsLoading: boolean;
  productsUnavailable: boolean;
  ledgerOptions: SearchableOption[];
  ledgersLoading: boolean;
  ledgersUnavailable: boolean;
};

type ProductRegister<T extends ProductRow> = {
  rows: T[];
  loading: boolean;
  error: string | null;
  forbidden: boolean;
  search: string;
  page: number;
  pageSize: number;
  visibleRows: T[];
  pagination: ReactNode;
  updateSearch: (value: string) => void;
  clearSearch: () => void;
  reload: () => Promise<void>;
  openDelete: (id: string, name: string) => void;
  dialog: ReactNode;
};

function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'N/A';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  return String(value);
}

function money(value: unknown): string {
  return typeof value === 'number'
    ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : 'N/A';
}

function dateValue(value: unknown): string {
  if (!value) return 'N/A';
  return formatDate(String(value));
}

function dateInputValue(value: unknown): string {
  if (!value) return '';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const loanDetailFields: readonly ProductField[] = [
  { key: 'name', label: 'Name', section: 'Summary' },
  { key: 'status', label: 'Status', section: 'Summary' },
  { key: 'loanType', label: 'Loan type', section: 'Summary' },
  { key: 'minimumLoanAmount', label: 'Minimum loan amount', kind: 'number', section: 'Terms' },
  { key: 'maximumLoanAmount', label: 'Maximum loan amount', kind: 'number', section: 'Terms' },
  { key: 'tenureMin', label: 'Minimum tenure', kind: 'number', section: 'Terms' },
  { key: 'tenureMax', label: 'Maximum tenure', kind: 'number', section: 'Terms' },
  { key: 'tenureUnit', label: 'Tenure unit', section: 'Terms' },
  { key: 'gracePeriod', label: 'Grace period', kind: 'number', section: 'Terms' },
  { key: 'interestOnGracePeriod', label: 'Interest on grace period', section: 'Terms' },
  { key: 'multiplierOnSavings', label: 'Multiplier on savings', kind: 'number', section: 'Terms' },
  { key: 'multiplierOnShares', label: 'Multiplier on shares', kind: 'number', section: 'Terms' },
  { key: 'beforeDueDateNotificationDays', label: 'Before due date notification days', kind: 'number', section: 'Settings' },
  { key: 'gracePeriodBeforeArrear', label: 'Number of grace period before moving into arrear', kind: 'number', section: 'Settings' },
  { key: 'overDueDateNotificationDays', label: 'Over due date notification days', kind: 'number', section: 'Settings' },
  { key: 'daysBeforeNPA', label: 'Number of days before becoming NPA', kind: 'number', section: 'Settings' },
  { key: 'afterDefaultNotificationDays', label: 'After default notification days', kind: 'number', section: 'Settings' },
  { key: 'loanProvisioning', label: 'Loan provisioning', section: 'Settings' },
  { key: 'enableMultipleDisbursements', label: 'Enable multiple disbursements (loan tranche)', section: 'Settings' },
  { key: 'enableMultipleLoans', label: 'Enable multiple loans', section: 'Settings' },
  { key: 'quickLoan', label: 'Quick loan', section: 'Settings' },
  { key: 'excludeHolidaysOnArrears', label: 'Exclude holidays on arrears', section: 'Settings' },
  { key: 'interestRate', label: 'Interest rate', section: 'Interest' },
  { key: 'interestRateType', label: 'Interest rate type', section: 'Interest' },
  { key: 'interestRatePeriod', label: 'Interest rate period', section: 'Interest' },
  { key: 'interestRateCalculationMethod', label: 'Interest rate calculation method', section: 'Interest' },
  { key: 'fixedYearlyInterest', label: 'Fixed yearly interest', section: 'Interest' },
  { key: 'configureType', label: 'Configure type', section: 'Interest' },
  { key: 'accrualInterestCalculationTerm', label: 'Accrual interest calculation term', section: 'Interest' },
  { key: 'accrueInterestAfterMaturity', label: 'Accrue interest after maturity', section: 'Interest' },
  { key: 'capOnPrincipalBorrowed', label: '% cap on principal Borrowed is required', kind: 'number', section: 'Interest' },
  { key: 'repaymentStrategy', label: 'Repayment strategy', section: 'Repayments' },
  { key: 'advancePaymentStrategy', label: 'Advance payment strategy', section: 'Repayments' },
  { key: 'advancePaymentsAdjustment', label: 'Advance payments adjustment', section: 'Repayments' },
  { key: 'preClosureInterestCalculation', label: 'Pre-closure interest calculation', section: 'Repayments' },
  { key: 'recalculateInterestOnRepayment', label: 'Recalculate interest on repayment', section: 'Repayments' },
  { key: 'recalculateInterestOnAccrual', label: 'Recalculate interest on accrual', section: 'Repayments' },
  { key: 'interestCompoundingOn', label: 'Interest compounding on', section: 'Repayments' },
  { key: 'guarantors', label: 'Guarantors', section: 'Guarantors and collateral' },
  { key: 'minimumGuarantors', label: 'Minimum number of guarantors', kind: 'number', section: 'Guarantors and collateral' },
  { key: 'collateralType', label: 'Collateral type', section: 'Guarantors and collateral' },
  { key: 'collateralRatio', label: 'Collateral ratio', kind: 'number', section: 'Guarantors and collateral' },
];

const savingsDetailFields: readonly ProductField[] = [
  { key: 'name', label: 'Name' },
  { key: 'type', label: 'Type' },
  { key: 'accountNumber', label: 'Account number' },
  { key: 'generalLedgerCode', label: 'General ledger code' },
  { key: 'description', label: 'Description' },
];

const INTEREST_RATE_FREQUENCY_OPTIONS = ['Daily', 'Weekly', 'Monthly', 'Quartely', 'Yearly'] as const;

const interestRateFields: readonly ProductField[] = [
  { key: 'name', label: 'Name', required: true },
  { key: 'description', label: 'Description', kind: 'textarea' },
  { key: 'frequencyType', label: 'Frequency type', kind: 'select', options: [...INTEREST_RATE_FREQUENCY_OPTIONS] },
  { key: 'frequency', label: 'Frequency', kind: 'number', required: true },
  { key: 'startDate', label: 'Start date', kind: 'date' },
  { key: 'endDate', label: 'End date', kind: 'date' },
  { key: 'interestRateType', label: 'Interest rate type', kind: 'radio', options: ['Fixed', 'Variable'], required: true },
];

const CHARGE_TYPE_OPTIONS = ['Percentage', 'Fixed'] as const;
const CHARGE_COMPONENT_OPTIONS = ['Loan Amount'] as const;
const CHARGE_PAYMENT_MODE_OPTIONS = [
  'Payment Upon Processing And Disbursement',
  'Payment Upon Loan Repayment',
] as const;

function emptyChargeDraft(): ChargeDraft {
  return {
    loanProductId: '', chargeName: '', chargeFeeType: 'Percentage', component: 'Loan Amount',
    value: '', paymentMode: 'Payment Upon Processing And Disbursement', incomeLedgerId: '',
    generalLedgerCode: '', taxRates: '',
  };
}

function chargeDraftFromRecord(record: ProductRow): ChargeDraft {
  return {
    loanProductId: String(record.loanProductId ?? ''),
    chargeName: String(record.chargeName ?? ''),
    chargeFeeType: String(record.chargeFeeType ?? 'Percentage'),
    component: String(record.component ?? 'Loan Amount'),
    value: String(record.value ?? ''),
    paymentMode: String(record.paymentMode ?? 'Payment Upon Processing And Disbursement'),
    incomeLedgerId: String(record.incomeLedgerId ?? ''),
    generalLedgerCode: String(record.generalLedgerCode ?? record.incomeLedgerId ?? ''),
    taxRates: String(record.taxRates ?? ''),
  };
}

function draftFromRecord<T extends ProductRow>(record: T, fields: readonly ProductField[]): ProductDraft {
  const draft: ProductDraft = {};
  for (const field of fields) {
    if (field.kind === 'number') draft[field.key] = Number(record[field.key] ?? 0);
    else if (field.kind === 'date') draft[field.key] = dateInputValue(record[field.key]);
    else draft[field.key] = String(record[field.key] ?? '');
  }
  return draft;
}

function ProductRowActions({
  resource,
  name,
  permissions,
  onView,
  onEdit,
  onDelete,
}: {
  resource: string;
  name: string;
  permissions: ProductPermissions;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const items: RowAction[] = [
    ...(permissions.canView ? [{
      ariaLabel: `View ${resource} ${name}`,
      label: 'View',
      onSelect: onView,
    }] : []),
    ...(permissions.canEdit && onEdit ? [{
      ariaLabel: `Edit ${resource} ${name}`,
      label: 'Edit',
      onSelect: onEdit,
    }] : []),
    ...(permissions.canDelete && onDelete ? [{
      ariaLabel: `Delete ${resource} ${name}`,
      label: 'Delete',
      danger: true,
      onSelect: onDelete,
    }] : []),
  ];

  return (
    <span className="resource-row-actions">
      <RowActionsMenu ariaLabel={`Actions for ${resource} ${name}`} items={items} />
    </span>
  );
}

function groupedFields(fields: readonly ProductField[]): ReadonlyArray<[string, readonly ProductField[]]> {
  const groups = new Map<string, ProductField[]>();
  for (const field of fields) {
    const section = field.section ?? '';
    const current = groups.get(section) ?? [];
    current.push(field);
    groups.set(section, current);
  }
  return Array.from(groups.entries());
}

function ProductRecordDialog<T extends ProductRow>({
  title,
  state,
  fields,
  saving = false,
  onSave,
  onClose,
}: {
  title: string;
  state: RecordDialogState<T> | null;
  fields: readonly ProductField[];
  saving?: boolean;
  onSave?: (record: T, draft: ProductDraft, mode: 'edit' | 'create') => Promise<void> | void;
  onClose: () => void;
}) {
  const formId = useId();
  const [draft, setDraft] = useState<ProductDraft>({});
  const groups = useMemo(() => groupedFields(fields), [fields]);

  useEffect(() => {
    if (state && state.mode !== 'view') setDraft(draftFromRecord(state.record, fields));
  }, [state, fields]);

  const editing = state?.mode === 'edit';
  const creating = state?.mode === 'create';
  const formMode = editing || creating;
  return (
    <DialogShell
      title={creating ? `Create ${title}` : editing ? `Edit ${title}` : `${title} details`}
      open={state !== null}
      onClose={() => { if (!saving) onClose(); }}
      className="product-wizard"
      footer={formMode ? (
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={onClose}>Cancel</ActionButton>
          <ActionButton type="submit" form={formId} icon={<Save />} className="button-primary" disabled={saving || !onSave}>{saving ? 'Saving…' : creating ? 'Create' : 'Save'}</ActionButton>
        </>
      ) : (
        <ActionButton type="button" icon={<X />} className="button-primary" onClick={onClose}>Close</ActionButton>
      )}
    >
      {state === null ? null : formMode && onSave ? (
        <form
          id={formId}
          className="product-form"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave(state.record, draft, state.mode === 'create' ? 'create' : 'edit');
          }}
        >
          <fieldset>
            <legend>{title} details</legend>
            {fields.map((field) => {
              const controlId = `${formId}-${field.key}`;
              const currentValue = String(draft[field.key] ?? '');
              const selectOptions = Array.from(new Set([...currentValue ? [currentValue] : [], ...(field.options ?? [])]));
              return (
                <div className="product-form-field" key={field.key}>
                  <label htmlFor={controlId}>{field.label}{field.required ? ' *' : ''}</label>
                  {field.kind === 'select' ? (
                    <PopupSelect
                      ariaLabel={field.label}
                      value={currentValue}
                      options={[
                        { value: '', label: 'Select an option' },
                        ...selectOptions.map((option) => ({ value: option, label: option })),
                      ]}
                      onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value }))}
                      floatingMenu
                    />
                  ) : field.kind === 'radio' ? (
                    <div className="product-radio-group" role="radiogroup" aria-label={field.label}>
                      {selectOptions.filter((option) => option !== '').map((option, index) => (
                        <label key={option} htmlFor={`${controlId}-${index}`}>
                          <input
                            id={`${controlId}-${index}`}
                            type="radio"
                            name={controlId}
                            value={option}
                            checked={currentValue === option}
                            onChange={() => setDraft((current) => ({ ...current, [field.key]: option }))}
                            required={field.required}
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  ) : field.kind === 'date' ? (
                    <DatePicker
                      id={controlId}
                      ariaLabel={field.label}
                      value={currentValue}
                      onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value }))}
                      required={field.required}
                    />
                  ) : field.kind === 'textarea' ? (
                    <textarea
                      id={controlId}
                      value={currentValue}
                      onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                      required={field.required}
                    />
                  ) : (
                    <input
                      id={controlId}
                      type={field.kind === 'number' ? 'number' : 'text'}
                      value={currentValue}
                      onChange={(event) => setDraft((current) => ({
                        ...current,
                        [field.key]: field.kind === 'number' ? Number(event.target.value) : event.target.value,
                      }))}
                      required={field.required}
                    />
                  )}
                </div>
              );
            })}
          </fieldset>
        </form>
      ) : (
        <div className="product-detail-groups">
          {groups.map(([section, sectionFields]) => (
            <fieldset className="product-detail-section" key={section || 'details'}>
              {section && <legend>{section}</legend>}
               <DetailSections sections={[{
                  title: '',
                  fields: sectionFields.map((field) => ({
                   label: field.label,
                   value: field.kind === 'date' ? dateValue(state.record[field.key]) : displayValue(state.record[field.key]),
                 })),
               }]} />
            </fieldset>
          ))}
        </div>
      )}
    </DialogShell>
  );
}

function ChargeEditorDialog({
  state,
  options,
  saving = false,
  onSave,
  onClose,
}: {
  state: RecordDialogState<ProductRow> | null;
  options: ChargeEditorOptions;
  saving?: boolean;
  onSave?: (record: ProductRow, draft: ChargeDraft, mode: 'edit' | 'create') => Promise<void> | void;
  onClose: () => void;
}) {
  const formId = useId();
  const [draft, setDraft] = useState<ChargeDraft>(emptyChargeDraft());

  useEffect(() => {
    if (state) setDraft(chargeDraftFromRecord(state.record));
  }, [state]);

  const editing = state?.mode === 'edit';
  const creating = state?.mode === 'create';
  const formMode = editing || creating;
  const chargeTypeOptions = useMemo(() => {
    const current = draft.chargeFeeType;
    const documented: readonly string[] = CHARGE_TYPE_OPTIONS;
    return current && !documented.includes(current) ? [current, ...documented] : [...documented];
  }, [draft.chargeFeeType]);
  const canSave = Boolean(draft.chargeName.trim() && draft.chargeFeeType.trim() && draft.component.trim() &&
    draft.paymentMode.trim() && draft.incomeLedgerId && draft.value.trim() &&
    (CHARGE_TYPE_OPTIONS.includes(draft.chargeFeeType as typeof CHARGE_TYPE_OPTIONS[number]) ||
      (editing && draft.chargeFeeType === String(state?.record.chargeFeeType ?? ''))) &&
    Number.isFinite(Number(draft.value)) && Number(draft.value) >= 0) &&
    (!creating || Boolean(draft.loanProductId && !options.productsLoading && !options.productsUnavailable));

  return (
    <DialogShell
      title={creating ? 'Add charge' : editing ? 'Edit charge' : 'Charge details'}
      open={state !== null}
      onClose={() => { if (!saving) onClose(); }}
      className="product-wizard product-charge-editor"
      footer={formMode ? (
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={onClose}>Cancel</ActionButton>
          <ActionButton type="submit" form={formId} icon={<Save />} className="button-primary" disabled={saving || !onSave || !canSave}>{saving ? 'Saving…' : creating ? 'Create' : 'Update'}</ActionButton>
        </>
      ) : (
        <ActionButton type="button" icon={<X />} className="button-primary" onClick={onClose}>Close</ActionButton>
      )}
    >
      {state === null ? null : formMode && onSave ? (
        <form
          id={formId}
          className="product-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!canSave || saving) return;
            void onSave(state.record, draft, state.mode === 'create' ? 'create' : 'edit');
          }}
        >
          <fieldset>
            <legend>Charge details</legend>
            <p role="status">Configure the amount, payment timing, and income ledger used when this charge posts.</p>
            {creating && <div className="product-form-field">
              <label htmlFor={`${formId}-product`}>Loan product <span className="required-marker" aria-hidden="true">*</span></label>
              <SearchableSelect
                id={`${formId}-product`}
                name="loanProductId"
                aria-label="Loan product"
                options={options.productOptions}
                value={draft.loanProductId}
                onChange={(value) => setDraft((current) => ({ ...current, loanProductId: value }))}
                disabled={options.productsLoading || options.productsUnavailable}
                filterOnly={!options.productsLoading && options.productOptions.length === 0}
                emptyMessage={options.productsLoading ? 'Loading…' : options.productsUnavailable ? 'Unavailable' : 'No products'}
                placeholder={options.productsLoading ? 'Loading…' : 'Select a loan product'}
              />
            </div>}
            <div className="product-form-field">
              <label htmlFor={`${formId}-charge-name`}>Charge Name <span className="required-marker" aria-hidden="true">*</span></label>
              <input
                id={`${formId}-charge-name`}
                aria-label="Charge Name"
                value={draft.chargeName}
                onChange={(event) => setDraft((current) => ({ ...current, chargeName: event.target.value }))}
                required
              />
            </div>
            <div className="product-form-field">
              <PopupSelect
                ariaLabel="Calculation type"
                label="Calculation type *"
                value={draft.chargeFeeType}
                options={[{ value: '', label: 'Select an option' }, ...chargeTypeOptions.map((option) => ({ value: option, label: option }))]}
                onChange={(value) => setDraft((current) => ({ ...current, chargeFeeType: value }))}
                floatingMenu
              />
            </div>
            <div className="product-form-field">
              <label htmlFor={`${formId}-value`}>{draft.chargeFeeType === 'Percentage' ? 'Rate (%)' : 'Amount'} <span className="required-marker" aria-hidden="true">*</span></label>
              <input
                id={`${formId}-value`}
                aria-label={draft.chargeFeeType === 'Percentage' ? 'Rate (%)' : 'Amount'}
                type="number"
                min="0"
                step="0.01"
                value={draft.value}
                onChange={(event) => setDraft((current) => ({ ...current, value: event.target.value }))}
                required
              />
            </div>
            <div className="product-form-field">
              <PopupSelect
                ariaLabel="Charge component"
                label="Charge component *"
                value={draft.component}
                options={CHARGE_COMPONENT_OPTIONS.map((option) => ({ value: option, label: option }))}
                onChange={(value) => setDraft((current) => ({ ...current, component: value }))}
                floatingMenu
              />
            </div>
            <div className="product-form-field">
              <PopupSelect
                ariaLabel="Payment timing"
                label="Payment timing *"
                value={draft.paymentMode}
                options={CHARGE_PAYMENT_MODE_OPTIONS.map((option) => ({ value: option, label: option }))}
                onChange={(value) => setDraft((current) => ({ ...current, paymentMode: value }))}
                floatingMenu
              />
            </div>
            <div className="product-form-field">
              <label htmlFor={`${formId}-ledger`}>General Ledger Code</label>
              <SearchableSelect
                id={`${formId}-ledger`}
                name="generalLedgerCode"
                aria-label="General Ledger Code"
                options={options.ledgerOptions}
                value={draft.incomeLedgerId}
                onChange={(value) => setDraft((current) => ({ ...current, incomeLedgerId: value, generalLedgerCode: value }))}
                fallbackLabel={draft.generalLedgerCode}
                disabled={options.ledgersLoading || options.ledgersUnavailable || options.ledgerOptions.length === 0}
                filterOnly={!options.ledgersLoading && (options.ledgersUnavailable || options.ledgerOptions.length === 0)}
                emptyMessage={options.ledgersLoading ? 'Loading…' : options.ledgersUnavailable ? 'Unavailable' : 'No options'}
                placeholder="Select an income ledger"
              />
              <small>Select the income ledger that receives the posted charge.</small>
            </div>
            <p role="note">Tax assignment is not configured for charges yet.</p>
          </fieldset>
        </form>
      ) : (
        <dl className="resource-details">
          <div><dt>Account Number</dt><dd>{displayValue(state.record.accountNumber)}</dd></div>
          <div><dt>Charge Name</dt><dd>{displayValue(state.record.chargeName)}</dd></div>
          <div><dt>Charge Type</dt><dd>{displayValue(state.record.chargeFeeType ?? state.record.chargeType ?? state.record.type)}</dd></div>
          <div><dt>General Ledger Code</dt><dd>{displayValue(options.ledgerOptions.find((item) => item.value === String(state.record.incomeLedgerId ?? ''))?.label)}</dd></div>
          <div><dt>Tax Rates</dt><dd>{displayValue(state.record.taxRates)}</dd></div>
        </dl>
      )}
    </DialogShell>
  );
}

export default function ProductsPage() {
  const [tab, setTab] = useState<Tab>('loan');
  const { can } = useAuth();
  const { navigate } = useRouter();
  const permissions: ProductPermissions = {
    canView: can('settings.product.view'),
    canCreate: can('settings.product.create'),
    canEdit: can('settings.product.edit'),
    canDelete: can('settings.product.delete'),
  };

  return (
    <>
      <PageHeader title="Product Setup" icon={<Package size={20} />} trail={[{ label: 'Settings' }, { label: 'Products' }]} />
      <section className="shell-panel products-panel" aria-label="Product setup">
        <PageTabs idPrefix="product-settings" ariaLabel="Product setup sections" options={[
          { value: 'loan', label: 'Loan product' }, { value: 'savings', label: 'Savings product' }, { value: 'interest', label: 'Interest rate' }, { value: 'fees', label: 'Fee & penalties' }, { value: 'provisioning', label: 'Loan provisioning' },
        ]} value={tab} onChange={setTab} className="products-tabs" />

        <div id="product-settings-panel" aria-labelledby={`product-settings-tab-${tab}`} role="tabpanel">
          {tab === 'loan' && <LoanProductTab permissions={permissions} onCreate={() => navigate('/settings/products/loan/new')} />}
          {tab === 'savings' && <SavingsProductTab permissions={permissions} onCreate={() => navigate('/settings/products/savings/new')} />}
          {tab === 'interest' && <InterestRateTab permissions={permissions} />}
          {tab === 'fees' && <FeePenaltiesTab permissions={permissions} />}
          {tab === 'provisioning' && <LoanProvisioningWorkspace />}
        </div>
      </section>
    </>
  );
}

function useProductList<T extends ProductRow>(endpoint: string, label: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState('');
  const controllerRef = useRef<AbortController | null>(null);

  const filtered = useMemo(
    () => rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search.trim().toLowerCase())),
    [rows, search],
  );
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filtered, label);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const response = await fetch(endpoint, { credentials: 'include', signal: controller.signal });
      if (!response.ok) {
        if (response.status === 403) setForbidden(true);
        else setError(`Could not load ${label.toLowerCase()}.`);
        return;
      }
      const data: T[] = await response.json();
      if (controller.signal.aborted) return;
      setRows(data);
    } catch {
      if (!controller.signal.aborted) setError(`Could not load ${label.toLowerCase()}.`);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [endpoint, label]);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return {
    rows,
    loading,
    error,
    forbidden,
    search,
    page,
    pageSize,
    visibleRows,
    pagination,
    updateSearch: (value: string) => { setSearch(value); setPage(1); },
    clearSearch: () => { setSearch(''); setPage(1); },
    reload: load,
  };
}

function useProductRegister<T extends ProductRow>(endpoint: string, label: string, deleteLabel: string): ProductRegister<T> {
  const list = useProductList<T>(endpoint, label);
  const deletion = useProductDelete(endpoint, deleteLabel, list.reload);
  return { ...list, openDelete: deletion.open, dialog: deletion.dialog };
}

function ProductListPanel<T extends ProductRow>({
  register,
  columns,
  searchLabel,
  emptyHint,
  permissions,
  createLabel,
  onCreate,
  onRowClick,
  columnMenuId,
}: {
  register: ProductRegister<T>;
  columns: Column<T>[];
  searchLabel: string;
  emptyHint: string;
  permissions: ProductPermissions;
  createLabel?: string;
  onCreate?: () => void;
  onRowClick?: (row: T) => void;
  columnMenuId: string;
}) {
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    () => new Set(columns.map((column) => column.key)),
  );
  const hasFilters = Boolean(register.search.trim());
  const displayedColumns = columns.filter((column) => visibleColumns.has(column.key));

  if (register.forbidden) {
    return <ForbiddenState message="Your role cannot view products." />;
  }

  return (
    <>
      <div className="products-toolbar">
        <ProductSearch value={register.search} onChange={register.updateSearch} label={searchLabel} />
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={register.clearSearch} disabled={!hasFilters}>Clear filters</ActionButton>
        {columns.length > 1 && (
          <button
            type="button"
            className="button-secondary accounts-columns-toggle"
            onClick={() => setShowColumnMenu((current) => !current)}
            aria-label="Show or hide columns"
            title="Columns"
            aria-expanded={showColumnMenu}
            aria-controls={columnMenuId}
          >
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        )}
        {permissions.canCreate && createLabel && onCreate && (
          <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={onCreate}>{createLabel}</ActionButton>
        )}
      </div>
      <ColumnVisibilityMenu open={showColumnMenu} id={columnMenuId}>
        {columns.map((column) => (
          <label key={column.key} className="clients-column-option">
            <input
              type="checkbox"
              checked={visibleColumns.has(column.key)}
              onChange={() => setVisibleColumns((current) => {
                const next = new Set(current);
                if (next.has(column.key)) next.delete(column.key);
                else next.add(column.key);
                return next;
              })}
            />
            {column.header}
          </label>
        ))}
      </ColumnVisibilityMenu>
      {register.error ? (
        <ErrorState message={register.error} onRetry={() => void register.reload()} />
      ) : register.loading ? (
        <LoadingState label={`Loading ${searchLabel}…`} />
      ) : (
        <DataGrid
          caption={searchLabel}
          columns={displayedColumns}
          rows={register.visibleRows}
          serialOffset={(register.page - 1) * register.pageSize}
          rowKey={(row) => row.id}
          onRowClick={onRowClick}
          empty={(
            <EmptyState
              title={hasFilters ? `No matching ${searchLabel}.` : `No ${searchLabel}.`}
              description={hasFilters ? 'Change the search term to see other products.' : emptyHint}
            />
          )}
          footer={register.pagination}
        />
      )}
      {register.dialog}
    </>
  );
}

function LoanProductTab({ permissions, onCreate }: { permissions: ProductPermissions; onCreate: () => void }) {
  const register = useProductRegister<any>('/api/settings/loan-products', 'Loan products', 'loan product');
  const { navigate } = useRouter();
  const [viewing, setViewing] = useState<RecordDialogState<any> | null>(null);
  const columns: Column<any>[] = [
    { key: 'name', header: 'Name', render: (product) => displayValue(product.name) },
    { key: 'interestRate', header: 'Interest rate', render: (product) => product.interestRate == null || !product.interestRateType ? 'N/A' : `${product.interestRate}% ${product.interestRateType}${product.interestRatePeriod ? ` per ${product.interestRatePeriod}` : ' Â· Period not configured'}` },
    { key: 'minimumLoanAmount', header: 'Loan amount', render: (product) => `${money(product.minimumLoanAmount)} to ${money(product.maximumLoanAmount)}` },
    { key: 'tenureMin', header: 'Tenure', render: (product) => product.tenureMin == null || product.tenureMax == null || !product.tenureUnit ? 'N/A' : `${product.tenureUnit} ${product.tenureMin} to ${product.tenureMax}` },
    { key: 'status', header: 'Status', render: (product) => displayValue(product.status) },
  ];
  if (permissions.canView || permissions.canEdit || permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (product) => (
        <ProductRowActions
          resource="loan product"
          name={displayValue(product.name)}
          permissions={permissions}
          onView={() => setViewing({ mode: 'view', record: product })}
          onEdit={() => navigate(`/settings/products/loan/${product.id}/edit`)}
          onDelete={() => register.openDelete(product.id, product.name)}
        />
      ),
    });
  }

  return (
    <>
      <ProductListPanel
        register={register}
        columns={columns}
        searchLabel="loan products"
        onRowClick={(product) => setViewing({ mode: 'view', record: product })}
        emptyHint="No loan products are configured."
        permissions={permissions}
        createLabel="New loan product"
        onCreate={onCreate}
        columnMenuId="loan-product-columns"
      />
      <ProductRecordDialog title="Loan product" state={viewing} fields={loanDetailFields} onClose={() => setViewing(null)} />
    </>
  );
}

function SavingsProductTab({ permissions, onCreate }: { permissions: ProductPermissions; onCreate: () => void }) {
  const register = useProductRegister<any>('/api/settings/savings-products', 'Savings products', 'savings product');
  const { navigate } = useRouter();
  const [viewing, setViewing] = useState<RecordDialogState<any> | null>(null);
  const columns: Column<any>[] = [
    { key: 'name', header: 'Name', render: (product) => displayValue(product.name) },
    { key: 'type', header: 'Type', render: (product) => displayValue(product.type) },
    { key: 'accountNumber', header: 'Account number', render: (product) => displayValue(product.accountNumber) },
    { key: 'generalLedgerCode', header: 'General ledger code', render: (product) => displayValue(product.generalLedgerCode) },
    { key: 'description', header: 'Description', render: (product) => displayValue(product.description) },
  ];
  if (permissions.canView || permissions.canEdit || permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (product) => (
        <ProductRowActions
          resource="savings product"
          name={displayValue(product.name)}
          permissions={permissions}
          onView={() => setViewing({ mode: 'view', record: product })}
          onEdit={() => navigate(`/settings/products/savings/${product.id}/edit`)}
          onDelete={() => register.openDelete(product.id, product.name)}
        />
      ),
    });
  }

  return (
    <>
      <ProductListPanel
        register={register}
        columns={columns}
        searchLabel="savings products"
        onRowClick={(product) => setViewing({ mode: 'view', record: product })}
        emptyHint="No savings products are configured."
        permissions={permissions}
        createLabel="New savings product"
        onCreate={onCreate}
        columnMenuId="savings-product-columns"
      />
      <ProductRecordDialog title="Savings product" state={viewing} fields={savingsDetailFields} onClose={() => setViewing(null)} />
    </>
  );
}

function InterestRateTab({ permissions }: { permissions: ProductPermissions }) {
  const register = useProductRegister<any>('/api/settings/interest-rates', 'Interest rates', 'interest rate');
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [dialog, setDialog] = useState<RecordDialogState<any> | null>(null);
  const [saving, setSaving] = useState(false);
  const columns: Column<any>[] = [
    { key: 'name', header: 'Name', render: (rate) => displayValue(rate.name) },
    { key: 'startDate', header: 'Start date', render: (rate) => dateValue(rate.startDate) },
    { key: 'endDate', header: 'End date', render: (rate) => dateValue(rate.endDate) },
    { key: 'interestRateType', header: 'Type', render: (rate) => displayValue(rate.interestRateType) },
  ];
  if (permissions.canView || permissions.canEdit || permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (rate) => (
        <ProductRowActions
          resource="interest rate"
          name={displayValue(rate.name)}
          permissions={permissions}
          onView={() => setDialog({ mode: 'view', record: rate })}
          onEdit={() => setDialog({ mode: 'edit', record: rate })}
          onDelete={() => register.openDelete(rate.id, rate.name)}
        />
      ),
    });
  }

  async function save(rate: any, draft: ProductDraft, mode: 'edit' | 'create') {
    setSaving(true);
    try {
      const startDate = String(draft.startDate ?? '') || dateInputValue(rate?.startDate);
      const endDate = String(draft.endDate ?? '') || dateInputValue(rate?.endDate);
      const body: Record<string, unknown> = {
        name: String(draft.name ?? ''),
        description: String(draft.description ?? ''),
        frequencyType: String(draft.frequencyType ?? ''),
        frequency: Number(draft.frequency ?? 0),
        interestRateType: String(draft.interestRateType ?? 'Fixed'),
      };
      if (startDate) body.startDate = startDate;
      if (endDate) body.endDate = endDate;
      const creating = mode === 'create';
      const url = creating ? '/api/settings/interest-rates' : `/api/settings/interest-rates/${encodeURIComponent(rate.id)}`;
      const send = async () => fetch(url, {
        method: creating ? 'POST' : 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      let response = await send();
      let error = await response.clone().json().catch(() => null) as {
        code?: string;
        message?: string;
        detail?: string;
        error?: string;
        title?: string;
        errors?: Record<string, string[]>;
      } | null;
      // A token cached earlier in the page can become stale when the session
      // cookie rotates. Refresh it and retry this idempotent update once.
      if (!response.ok && error?.code === 'csrf-token-invalid') {
        clearCsrfToken();
        response = await send();
        error = await response.clone().json().catch(() => null);
      }
      if (!response.ok) {
        const validationMessage = error?.errors
          ? Object.values(error.errors).flat().filter(Boolean).join(' ')
          : '';
        const codeMessage = error?.code === 'database-unavailable'
          ? 'The service could not reach the database. Try again shortly.'
          : error?.code === 'csrf-token-invalid'
            ? 'Your security token could not be refreshed. Reload the page and try again.'
            : response.status === 401
              ? 'Your session has expired. Sign in again.'
              : response.status === 403
                ? 'Your role cannot update interest rates.'
                : '';
        throw new Error(error?.message || error?.detail || error?.error || error?.title || validationMessage || codeMessage || `Failed to ${creating ? 'create' : 'update'} interest rate (HTTP ${response.status}).`);
      }
      show(creating ? 'Interest rate created.' : 'Interest rate updated.', 'success');
      setDialog(null);
      void register.reload();
    } catch (error) {
      const message = error instanceof TypeError
        ? 'Could not connect to the service. Check that the API is running and try again.'
        : error instanceof Error
          ? error.message
          : 'Failed to save interest rate.';
      show(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ProductListPanel
        register={register}
        columns={columns}
        searchLabel="interest rates"
        onRowClick={(rate) => setDialog({ mode: 'view', record: rate })}
        emptyHint="No interest rates are configured."
        permissions={permissions}
        createLabel="Add new"
        onCreate={() => setDialog({ mode: 'create', record: { id: '', interestRateType: 'Fixed' } })}
        columnMenuId="interest-rate-columns"
      />
      <ProductRecordDialog
        title="Interest rate"
        state={dialog}
        fields={interestRateFields}
        saving={saving}
        onSave={(rate, draft, mode) => save(rate, draft, mode)}
        onClose={() => setDialog(null)}
      />
    </>
  );
}

function FeePenaltiesTab({ permissions }: { permissions: ProductPermissions }) {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const register = useProductRegister<any>('/api/settings/charges', 'Charges', 'fee or penalty');
  const [dialog, setDialog] = useState<RecordDialogState<ProductRow> | null>(null);
  const [saving, setSaving] = useState(false);
  const [ledgerOptions, setLedgerOptions] = useState<SearchableOption[]>([]);
  const [productOptions, setProductOptions] = useState<SearchableOption[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsUnavailable, setProductsUnavailable] = useState(false);
  const [ledgersLoading, setLedgersLoading] = useState(true);
  const [ledgersUnavailable, setLedgersUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLedgersLoading(true);
    setLedgersUnavailable(false);

    void fetch('/api/settings/loan-products', { credentials: 'include', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Products unavailable');
        const products: unknown = await response.json();
        if (!Array.isArray(products)) throw new Error('Products unavailable');
        const choices: SearchableOption[] = [];
        for (const product of products) {
          if (product && typeof product === 'object' && typeof product.id === 'string' && typeof product.name === 'string')
            choices.push({ value: product.id, label: product.name });
        }
        if (!controller.signal.aborted) setProductOptions(choices);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProductsUnavailable(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setProductsLoading(false);
      });

    // Use the server's income-only list because charge posting rejects other
    // ledger classes.
    void fetch('/api/settings/management-fee-ledgers', { credentials: 'include', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Income ledgers unavailable');
        const ledgers: unknown = await response.json();
        if (!Array.isArray(ledgers)) throw new Error('Income ledgers unavailable');
        if (controller.signal.aborted) return;
        setLedgerOptions(ledgers
          .filter((ledger) => ledger && typeof ledger.id === 'string' && typeof ledger.code === 'string' && typeof ledger.name === 'string')
          .map((ledger) => ({ value: ledger.id, label: `${ledger.code} · ${ledger.name}` })));
      })
      .catch(() => {
        if (!controller.signal.aborted) setLedgersUnavailable(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLedgersLoading(false);
      });

    return () => controller.abort();
  }, []);

  const columns: Column<any>[] = [
    { key: 'accountNumber', header: 'Account number', render: (charge) => displayValue(charge.accountNumber) },
    { key: 'chargeName', header: 'Charge name', render: (charge) => displayValue(charge.chargeName) },
    { key: 'chargeFeeType', header: 'Calculation type', render: (charge) => displayValue(charge.chargeFeeType) },
    { key: 'value', header: 'Value', render: (charge) => charge.chargeFeeType === 'Percentage' ? `${displayValue(charge.value)}%` : displayValue(charge.value) },
    { key: 'paymentMode', header: 'Payment timing', render: (charge) => displayValue(charge.paymentMode) },
    { key: 'generalLedgerCode', header: 'Income ledger', render: (charge) => displayValue(ledgerOptions.find((item) => item.value === String(charge.incomeLedgerId ?? ''))?.label) },
    { key: 'taxRates', header: 'Tax rates', render: (charge) => displayValue(charge.taxRates) },
    { key: 'taxInclusive', header: 'Tax inclusive', render: (charge) => displayValue(charge.taxInclusive) },
  ];
  if (permissions.canView || permissions.canEdit || permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (charge) => (
        <ProductRowActions
          resource="charge"
          name={displayValue(charge.chargeName)}
          permissions={permissions}
          onView={() => setDialog({ mode: 'view', record: charge })}
          onEdit={() => setDialog({ mode: 'edit', record: charge })}
          onDelete={() => register.openDelete(charge.id, charge.chargeName)}
        />
      ),
    });
  }

  async function saveCharge(charge: ProductRow, draft: ChargeDraft, mode: 'edit' | 'create') {
    setSaving(true);
    try {
      const documented = {
        chargeName: draft.chargeName,
        chargeFeeType: draft.chargeFeeType,
        component: draft.component,
        value: Number(draft.value),
        paymentMode: draft.paymentMode,
        incomeLedgerId: draft.incomeLedgerId,
      };
      const body = mode === 'create'
        ? { ...documented, loanProductId: draft.loanProductId }
        : { ...documented, paymentUponLoanRepayment: charge.paymentUponLoanRepayment == null ? null : String(charge.paymentUponLoanRepayment) };
      const creating = mode === 'create';
      const response = await fetch(creating ? '/api/settings/charges' : `/api/settings/charges/${encodeURIComponent(charge.id)}`, {
        method: creating ? 'POST' : 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.message || error?.error || `Failed to ${creating ? 'create' : 'update'} charge.`);
      }
      show(creating ? 'Charge created.' : 'Charge updated.', 'success');
      setDialog(null);
      void register.reload();
    } catch (error) {
      show(error instanceof Error ? error.message : 'Failed to save charge.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const editorOptions: ChargeEditorOptions = {
    productOptions,
    productsLoading,
    productsUnavailable,
    ledgerOptions,
    ledgersLoading,
    ledgersUnavailable,
  };

  return (
    <>
      <ProductListPanel
        register={register}
        columns={columns}
        searchLabel="charges"
        onRowClick={(charge) => setDialog({ mode: 'view', record: charge })}
        emptyHint="No charges are configured."
        permissions={permissions}
        createLabel="Add charge"
        onCreate={() => setDialog({ mode: 'create', record: { id: '' } })}
        columnMenuId="charge-columns"
      />
      <ChargeEditorDialog
        state={dialog}
        options={editorOptions}
        saving={saving}
        onSave={(charge, draft, mode) => saveCharge(charge, draft, mode)}
        onClose={() => setDialog(null)}
      />
    </>
  );
}

function useProductDelete(endpoint: string, label: string, onDeleted: () => Promise<void> | void) {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [pending, setPending] = useState<{ id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function confirm() {
    if (!pending) return;
    setSaving(true);
    try {
      const response = await fetch(`${endpoint}/${encodeURIComponent(pending.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || `Could not delete ${label}.`);
      }
      show(`Deleted ${pending.name}.`, 'success');
      setPending(null);
      await onDeleted();
    } catch (error) {
      show(error instanceof Error ? error.message : `Could not delete ${label}.`, 'error');
    } finally {
      setSaving(false);
    }
  }

  return {
    open: (id: string, name: string) => setPending({ id, name }),
    dialog: (
      <DialogShell
        title={`Delete ${label}`}
        open={pending !== null}
        onClose={() => { if (!saving) setPending(null); }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => setPending(null)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={saving} onClick={() => void confirm()}>{saving ? 'Deleting…' : 'Delete'}</ActionButton>
        </>}
      >
        <p>Delete {pending?.name}? Existing references may prevent deletion.</p>
      </DialogShell>
    ),
  };
}

function ProductSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="product-search">
      <span className="product-search-label">Search</span>
      <span className="product-search-control"><Search size={16} aria-hidden="true" /><input id={`search-${label.replace(/\s+/g, '-')}`} name={`search-${label.replace(/\s+/g, '-')}`} type="search" aria-label={`Search ${label}`} value={value} placeholder={`Search ${label}`} onChange={(event) => onChange(event.target.value)} /></span>
    </label>
  );
}
