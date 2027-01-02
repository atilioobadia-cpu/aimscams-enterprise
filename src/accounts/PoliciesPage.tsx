import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Pencil, Plus, RotateCcw, Save, Search, Shield, X } from 'lucide-react';import { apiGet, apiGetCached, apiSend, isApiError } from '../api/client';
import {
  CREDIT_APPROVAL_SECTION,
  CREDIT_BASIC_FIELDS,
  CREDIT_EDIT_SECTIONS,
  CREDIT_VIEW_SECTIONS,
  cloneContent,
  formatPolicyValue,
  isRecord,
  readField,
  readTable,
  sectionHasContent,
  writeField,
  writeTable,
  type JsonRecord,
  type PolicyColumn,
  type PolicyField,
  type PolicyLookup,
  type PolicySection,
} from './creditPolicySchema';
import { ActionButton } from '../ui/ActionButton';
import { formatDate } from '../ui/format';
import { DatePicker } from '../ui/DatePicker';
import { FormPopupSelect } from '../ui/FormPopupSelect';
import { SearchableSelect, type SearchableOption } from '../ui/SearchableSelect';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { PageTabs } from '../ui/PageTabs';
import { ErrorState, LoadingState } from '../ui/States';
import { DetailSections } from '../ui/DetailSections';
import { notify } from '../ui/notify';
import '../client-preview-dialog.css';
import '../clients-preview.css';
import './policies.css';

type PolicyStatus = 'Draft' | 'Approved' | 'Active' | 'Inactive';
type MembershipPolicy = {
  id: string; code: string; name: string; description: string | null; status: PolicyStatus; memberType: 'Individual' | 'Group';
  isSavings: boolean; isShares: boolean; isFees: boolean; isMemberActivation: boolean; selfOnboardingPolicy: boolean;
  minNextOfKin: number; maxNextOfKin: number; dormantDays: number; allowWithdraw: boolean; autoActiveUponDeposit: boolean;
  enableMemberVerification: boolean; verificationType: string | null; configuration: Record<string, unknown> | null; updatedAt: string;
};
type CreditPolicy = { id: string; code: string; name: string; description: string | null; status: PolicyStatus; content: Record<string, unknown> | null };
type SystemUserView = { id: string; email: string; fullName: string | null; isActive: boolean };
type ChargeLookupView = { chargeName: string; chargeFeeType?: string | null };
type LedgerLookupView = { name: string; code: string };
type SavingsProductView = { id: string; name: string; type: string };
type PolicyLookupOptions = Partial<Record<PolicyLookup, SearchableOption[]>>;
type Holiday = { id: string; name: string; holidayDate: string; branchId: string | null; isRecurring: boolean };
type Branch = { id: string; name: string };
type Tab = 'membership' | 'credit' | 'holidays';
type PolicyDraftImportSummary = { created: string[]; enriched: string[]; alreadyConfigured: string[] };
const TABS: { value: Tab; label: string }[] = [
  { value: 'membership', label: 'Membership Policy' },
  { value: 'credit', label: 'Credit Product Policy' },
  { value: 'holidays', label: 'Holidays' },
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function dateKeyOf(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatHolidayDate(value: string) {
  const key = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return value;
  const year = Number(match[1]); const month = Number(match[2]); const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return value;
  return formatDate(date);
}

function MembershipPolicyDetail({ policy, onBack, onEdit }: { policy: MembershipPolicy; onBack: () => void; onEdit: () => void }) {
  const bool = (value: boolean) => value ? 'Yes' : 'No';
  return <>
    <div className="policy-detail-summary">
      <div><h2>{policy.name}</h2><p>Membership Policy · {policy.memberType}</p></div>
      <DetailSections sections={[{ title: 'Policy summary', fields: [
  { label: 'Member Type', value: policy.memberType },
  { label: 'Status', value: policy.status },
  { label: 'Version', value: 'Not tracked' },
  { label: 'Last Updated', value: policy.updatedAt ? formatDate(policy.updatedAt) : 'N/A' },
]}]} />
      <div className="panel-actions"><ActionButton type="button" icon={<Pencil />} className="button-secondary" onClick={onEdit}>Edit</ActionButton><ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={onBack}>Back</ActionButton></div>
    </div>
    <section className="policy-detail-panel" aria-label="Membership policy details">
      <h3>Details</h3>
      <div className="policy-detail-description"><h4>{policy.name}</h4><DetailSections sections={[{ title: 'Description', fields: [
  { label: 'Description', value: policy.description || 'N/A' },
  { label: 'Policy Code', value: policy.code },
]}]} /></div>
      <div className="policy-detail-grid">
        <article><h4>Member Activation</h4><DetailSections sections={[{ title: 'Member Activation', fields: [
  { label: 'Enable Member Verification Required', value: bool(policy.enableMemberVerification) },
  { label: 'Verification Type', value: policy.verificationType || 'N/A' },
]}]} /></article>
        <article><h4>Member Dormancy</h4><DetailSections sections={[{ title: 'Member Dormancy', fields: [
  { label: 'Dormant Days', value: policy.dormantDays },
  { label: 'Allow Withdraw', value: bool(policy.allowWithdraw) },
  { label: 'Auto Active Upon Deposit', value: bool(policy.autoActiveUponDeposit) },
]}]} /></article>
        <article><h4>Next of Kin</h4><DetailSections sections={[{ title: 'Next of Kin', fields: [
  { label: 'Minimum Next of Kin', value: policy.minNextOfKin },
  { label: 'Maximum Next of Kin', value: policy.maxNextOfKin },
]}]} /></article>
      </div>
      {policy.configuration && <article className="policy-membership-configuration"><h4>Additional Policy Configuration</h4><DetailSections sections={[{ title: 'Saved policy settings', fields: [
        { label: 'Allow Minors', value: policy.configuration.allowMinors === true ? 'Yes' : 'No' },
        { label: 'Member Login', value: policy.configuration.memberLoginEnabled === true ? 'Yes' : 'No' },
        { label: 'Mandatory Savings', value: policy.configuration.enableMandatorySavings === true ? 'Yes' : 'No' },
        { label: 'Mandatory Savings Product', value: isRecord(policy.configuration.mandatorySavings) ? String(policy.configuration.mandatorySavings.productName ?? 'N/A') : 'N/A' },
        { label: 'Mandatory Savings Amount', value: isRecord(policy.configuration.mandatorySavings) ? String(policy.configuration.mandatorySavings.amount ?? 'N/A') : 'N/A' },
        { label: 'Mandatory Shares', value: policy.configuration.enableMandatoryShares === true ? 'Yes' : 'No' },
        { label: 'Mandatory Shares Product', value: isRecord(policy.configuration.mandatoryShares) ? String(policy.configuration.mandatoryShares.productName ?? 'N/A') : 'N/A' },
        { label: 'Mandatory Shares Amount', value: isRecord(policy.configuration.mandatoryShares) ? String(policy.configuration.mandatoryShares.amount ?? 'N/A') : 'N/A' },
        { label: 'Allow Deactivate or Exit', value: policy.configuration.allowDeactivateOrExit === true ? 'Yes' : 'No' },
        { label: 'Credit Product Mapping', value: policy.configuration.enableCreditProductMapping === true ? 'Enabled' : 'Disabled' },
      ]}]} />{isRecord(policy.configuration.groupSettings) && <DetailSections sections={[{ title: 'Group Settings', fields: [
        { label: 'Group Type', value: String(policy.configuration.groupSettings.groupType ?? 'N/A') },
        { label: 'Minimum Members', value: String(policy.configuration.groupSettings.minimumNumberOfMembers ?? 'N/A') },
        { label: 'Maximum Members', value: String(policy.configuration.groupSettings.maximumNumberOfMembers ?? 'N/A') },
        { label: 'Minimum Signatories', value: String(policy.configuration.groupSettings.minimumNumberOfSignatories ?? 'N/A') },
        { label: 'Minimum Share Required', value: String(policy.configuration.groupSettings.minimumShareRequired ?? 'N/A') },
        { label: 'Allow Member In Multiple Groups', value: policy.configuration.groupSettings.allowMemberInMultipleGroups === true ? 'Yes' : 'No' },
      ]}]} />}</article>}
      {policy.configuration && Array.isArray(policy.configuration.fees) && <section className="policy-membership-fees"><h4>Membership Policy Fees</h4><div className="policy-table-scroll"><table className="data-grid"><thead><tr><th>Fee Type</th><th>Charges Type</th><th>Amount</th><th>Auto Debit</th><th>Apply To Migrated Members</th></tr></thead><tbody>{policy.configuration.fees.filter(isRecord).length === 0 ? <tr><td className="grid-empty" colSpan={5}>No membership fees configured.</td></tr> : policy.configuration.fees.filter(isRecord).map((fee) => <tr key={`membership-detail-fee-${String(fee.feeType ?? '')}-${String(fee.chargesType ?? '')}-${String(fee.amount ?? '')}`}><td>{String(fee.feeType ?? 'N/A')}</td><td>{String(fee.chargesType ?? 'N/A')}</td><td>{String(fee.amount ?? 'N/A')}</td><td>{fee.autoDebit === true ? 'Yes' : 'No'}</td><td>{fee.applyToMigratedMembers === true ? 'Yes' : 'No'}</td></tr>)}</tbody></table></div></section>}
      <article className="policy-approval-state"><h4>Approval Status Timeline</h4><label>Board Member<select disabled aria-label="Board Member"><option>No approver assigned</option></select></label></article>
      <article className="policy-approval-list"><h4>Membership Policy Approval List</h4><div className="policy-table-scroll"><table className="data-grid"><thead><tr><th>Assigned To User</th><th>Policy Approval Status</th><th>Comment</th><th>Action Date</th><th>Actions</th></tr></thead><tbody><tr><td className="grid-empty" colSpan={5} role="status">Approval assignments are not configured for this policy.</td></tr></tbody></table></div></article>
      <article className="policy-auto-debit"><h4>Auto Debit Rules</h4><div className="policy-table-scroll"><table className="data-grid"><thead><tr><th>Rule</th><th>Product/Charge Name</th><th>Source Product</th><th>Trigger Events</th><th>Requires Consent</th><th>Status</th><th>Actions</th></tr></thead><tbody><tr><td className="grid-empty" colSpan={7} role="status">No auto debit rules saved.</td></tr></tbody></table></div></article>
    </section>
  </>;
}

function useLoad<T>(path: string, reload: number, enabled = true) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled) return;
    void reload;
    const controller = new AbortController();
    setLoading(true); setError('');
    void apiGet<T[]>(path, controller.signal).then((data) => {
      if (!controller.signal.aborted) setRows(data);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(isApiError(failure) ? failure.message : 'Could not load this policy list.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path, reload, enabled]);
  return { rows, loading, error, setError };
}

function uniqueLookupOptions(options: SearchableOption[]): SearchableOption[] {
  const seen = new Set<string>();
  return options.filter((option) => {
    if (!option.value || seen.has(option.value)) return false;
    seen.add(option.value);
    return true;
  });
}

function usePolicyLookupOptions() {
  const [options, setOptions] = useState<PolicyLookupOptions>({});
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void Promise.allSettled([
      apiGetCached<SystemUserView[]>('/api/settings/users', 60_000, controller.signal),
      apiGetCached<string[]>('/api/settings/roles', 60_000, controller.signal),
      apiGetCached<ChargeLookupView[]>('/api/settings/charges', 60_000, controller.signal),
      apiGetCached<LedgerLookupView[]>('/api/accounting/ledgers', 60_000, controller.signal),
    ]).then(([usersResult, rolesResult, chargesResult, ledgersResult]) => {
      if (controller.signal.aborted) return;
      const next: PolicyLookupOptions = {};
      const failed: string[] = [];
      if (usersResult.status === 'fulfilled') {
        next.user = uniqueLookupOptions(usersResult.value.filter((user) => user.isActive).map((user) => ({
          value: user.email,
          label: user.fullName ? `${user.fullName} (${user.email})` : user.email,
        })));
      } else failed.push('users');
      if (rolesResult.status === 'fulfilled') {
        next.role = uniqueLookupOptions(rolesResult.value.filter((role) => typeof role === 'string' && role.length > 0).map((role) => ({ value: role, label: role })));
      } else failed.push('roles');
      if (chargesResult.status === 'fulfilled') {
        next.charge = uniqueLookupOptions(chargesResult.value.filter((charge) => typeof charge?.chargeName === 'string' && charge.chargeName.length > 0).map((charge) => ({ value: charge.chargeName, label: charge.chargeName })));
      } else failed.push('charges');
      if (ledgersResult.status === 'fulfilled') {
        next.ledger = uniqueLookupOptions(ledgersResult.value.filter((ledger) => Boolean(ledger?.code)).map((ledger) => ({
          value: ledger.code,
          label: ledger.name && ledger.code ? `${ledger.name} (${ledger.code})` : ledger.name || ledger.code,
        })));
      } else failed.push('ledgers');
      setOptions(next);
      setError(failed.length > 0 ? `Could not load lookup sources: ${failed.join(', ')}.` : '');
    });
    return () => controller.abort();
  }, []);
  return { options, error };
}

let policyDisplayRowKeySequence = 0;
function nextPolicyDisplayRowKey(prefix: string): string {
  policyDisplayRowKeySequence += 1;
  return `${prefix}-${policyDisplayRowKeySequence}`;
}

function policyValue(content: Record<string, unknown> | null, paths: string[]): string {
  for (const path of paths) {
    let value: unknown = content;
    for (const key of path.split('.')) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) { value = undefined; break; }
      const record = value as Record<string, unknown>;
      value = record[key] ?? record[key[0]?.toUpperCase() + key.slice(1)];
    }
    if (typeof value === 'string' || typeof value === 'number') return String(value);
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  }
  return 'N/A';
}

function policyAmountRange(content: Record<string, unknown> | null): string {
  const minimum = policyValue(content, ['terms.minimumLoanAmount', 'minimumLoanAmount']);
  const maximum = policyValue(content, ['terms.maximumLoanAmount', 'maximumLoanAmount', 'terms.maximumAmount', 'loanAmount']);
  if (minimum === 'N/A' || maximum === 'N/A') return maximum;
  const formatted = (value: string): string => {
    const amount = Number(value);
    return Number.isFinite(amount) ? amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : value;
  };
  return `${formatted(minimum)} to ${formatted(maximum)}`;
}

function PolicyDialog({ policy, onClose, onSaved }: { policy: MembershipPolicy | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(policy?.name ?? '');
  const [description, setDescription] = useState(policy?.description ?? '');
  const [status, setStatus] = useState<PolicyStatus>(policy?.status ?? 'Draft');
  const [memberType, setMemberType] = useState(policy?.memberType ?? 'Individual');
  const [isSavings, setIsSavings] = useState(policy?.isSavings ?? false);
  const [isShares, setIsShares] = useState(policy?.isShares ?? false);
  const [isFees, setIsFees] = useState(policy?.isFees ?? false);
  const [verificationRequired, setVerificationRequired] = useState(policy?.enableMemberVerification ?? false);
  const [verificationType, setVerificationType] = useState(policy?.verificationType ?? '');
  const [selfOnboarding, setSelfOnboarding] = useState(policy?.selfOnboardingPolicy ?? false);
  const [minKin, setMinKin] = useState(String(policy?.minNextOfKin ?? 1));
  const [maxKin, setMaxKin] = useState(String(policy?.maxNextOfKin ?? 4));
  const [dormantDays, setDormantDays] = useState(String(policy?.dormantDays ?? 365));
  const [allowWithdraw, setAllowWithdraw] = useState(policy?.allowWithdraw ?? true);
  const [autoActive, setAutoActive] = useState(policy?.autoActiveUponDeposit ?? true);
  const [configuration, setConfiguration] = useState<JsonRecord>(() => cloneContent(policy?.configuration));
  const [savingsProducts, setSavingsProducts] = useState<SavingsProductView[]>([]);
  const [productLookupError, setProductLookupError] = useState('');
  const mandatorySavings = isRecord(configuration.mandatorySavings) ? configuration.mandatorySavings : {};
  const mandatoryShares = isRecord(configuration.mandatoryShares) ? configuration.mandatoryShares : {};
  const groupSettings = isRecord(configuration.groupSettings) ? configuration.groupSettings : {};
  const feeRows = Array.isArray(configuration.fees) ? configuration.fees.filter(isRecord) : [];
  const groupSettingsRequired = status !== 'Draft';
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void apiGet<SavingsProductView[]>('/api/settings/savings-products', controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setSavingsProducts(rows); })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setProductLookupError(isApiError(failure) ? failure.message : 'Could not load savings and share products.');
      });
    return () => controller.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const body = {
        name: name.trim(), description: description.trim() || null, status, memberType,
        isSavings, isShares, isFees, isMemberActivation: policy?.isMemberActivation ?? verificationRequired, selfOnboardingPolicy: memberType === 'Individual' ? selfOnboarding : false,
        minNextOfKin: Number(minKin), maxNextOfKin: Number(maxKin), dormantDays: Number(dormantDays),
        allowWithdraw, autoActiveUponDeposit: autoActive, enableMemberVerification: verificationRequired, verificationType: verificationRequired ? verificationType.trim() : null, configuration,
      };
      await apiSend(policy ? 'PUT' : 'POST', policy ? `/api/settings/membership-policies/${policy.id}` : '/api/settings/membership-policies', body);
      notify.success({ title: policy ? 'Membership policy updated' : 'Membership policy created', message: `${name.trim()} was saved.` });
      onSaved(); onClose();
    } catch (failure) {
      const message = isApiError(failure) ? failure.message : 'Could not save the membership policy.';
      setError(message);
      notify.error({ title: 'Membership policy could not be saved', message });
    }
    finally { setSaving(false); }
  }

  return (
    <section className="pw-page" aria-labelledby="policy-dialog-title" aria-busy={saving}>
      <header className="pw-header-card">
        <h1 id="policy-dialog-title" className="pw-header-title">
          <Shield size={22} className="pw-header-icon" aria-hidden="true" />
          <span>{policy ? 'Edit Membership Policy' : 'Create Membership Policy'}</span>
        </h1>
        <button type="button" className="pw-back-btn" disabled={saving} onClick={onClose}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </header>

      <form onSubmit={(event) => void save(event)}>
        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Basic Details</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field"><span>Name <span className="required-marker" aria-hidden="true">*</span></span><input required name="membershipPolicyName" maxLength={128} value={name} onChange={(event) => setName(event.target.value)} /></label>
              <FormPopupSelect floatingMenu label="Member Type *" value={memberType} options={[{ value: 'Individual', label: 'Individual' }, { value: 'Group', label: 'Group' }]} onChange={(value) => setMemberType(value as 'Individual' | 'Group')} />
              <FormPopupSelect floatingMenu label="Status *" value={status} options={['Draft', 'Approved', 'Active', 'Inactive'].map((value) => ({ value, label: value }))} onChange={(value) => setStatus(value as PolicyStatus)} />
              <label className="pw-field pw-field-full"><span>Description</span><textarea name="membershipPolicyDescription" maxLength={512} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Membership Rules</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-3">
              <label className="pw-field"><span>Minimum Next of Kin <span className="required-marker" aria-hidden="true">*</span></span><input type="number" name="minimumNextOfKin" min="0" max="20" required value={minKin} onChange={(event) => setMinKin(event.target.value)} /></label>
              <label className="pw-field"><span>Maximum Next of Kin <span className="required-marker" aria-hidden="true">*</span></span><input type="number" name="maximumNextOfKin" min="0" max="20" required value={maxKin} onChange={(event) => setMaxKin(event.target.value)} /></label>
              <label className="pw-field"><span>Dormant Days <span className="required-marker" aria-hidden="true">*</span></span><input type="number" name="dormantDays" min="0" max="36500" required value={dormantDays} onChange={(event) => setDormantDays(event.target.value)} /></label>
              <div className="pw-checkbox-grid">
                <label className="pw-checkbox-item"><input type="checkbox" name="isSavings" checked={isSavings} onChange={(event) => setIsSavings(event.target.checked)} /> Is Savings</label>
                <label className="pw-checkbox-item"><input type="checkbox" name="isShares" checked={isShares} onChange={(event) => setIsShares(event.target.checked)} /> Is Shares</label>
                <label className="pw-checkbox-item"><input type="checkbox" name="isFees" checked={isFees} onChange={(event) => setIsFees(event.target.checked)} /> Is Fees</label>
                {memberType === 'Individual' && <label className="pw-checkbox-item"><input type="checkbox" name="selfOnboarding" checked={selfOnboarding} onChange={(event) => setSelfOnboarding(event.target.checked)} /> Self Onboarding Policy</label>}
                <label className="pw-checkbox-item"><input type="checkbox" name="allowWithdraw" checked={allowWithdraw} onChange={(event) => setAllowWithdraw(event.target.checked)} /> Allow Withdraw</label>
                <label className="pw-checkbox-item"><input type="checkbox" name="autoActiveUponDeposit" checked={autoActive} onChange={(event) => setAutoActive(event.target.checked)} /> Auto Active Upon Deposit</label>
              </div>
            </div>
          </div>
        </section>

        {memberType === 'Group' && (
          <section className="pw-section-card">
            <header className="pw-section-card-header"><h2 className="pw-section-card-title">Group Settings</h2></header>
            <div className="pw-section-card-body">
              <div className="pw-grid-2">
                <FormPopupSelect floatingMenu label={`Group Type${groupSettingsRequired ? ' *' : ''}`} value={String(groupSettings.groupType ?? '')} options={['VSLA', 'Others', 'School', 'Church', 'Employer'].map((value) => ({ value, label: value }))} onChange={(value) => setConfiguration((current) => ({ ...current, groupSettings: { ...(isRecord(current.groupSettings) ? current.groupSettings : {}), groupType: value } }))} />
                <label className="pw-field"><span>Minimum Number of Members {groupSettingsRequired && <span className="required-marker" aria-hidden="true">*</span>}</span><input type="number" min="0" required={groupSettingsRequired} value={String(groupSettings.minimumNumberOfMembers ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, groupSettings: { ...(isRecord(current.groupSettings) ? current.groupSettings : {}), minimumNumberOfMembers: event.target.value === '' ? '' : Number(event.target.value) } }))} /></label>
                <label className="pw-field"><span>Maximum Number of Members {groupSettingsRequired && <span className="required-marker" aria-hidden="true">*</span>}</span><input type="number" min="0" required={groupSettingsRequired} value={String(groupSettings.maximumNumberOfMembers ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, groupSettings: { ...(isRecord(current.groupSettings) ? current.groupSettings : {}), maximumNumberOfMembers: event.target.value === '' ? '' : Number(event.target.value) } }))} /></label>
                <label className="pw-field"><span>Minimum Number of Signatories {groupSettingsRequired && <span className="required-marker" aria-hidden="true">*</span>}</span><input type="number" min="0" required={groupSettingsRequired} value={String(groupSettings.minimumNumberOfSignatories ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, groupSettings: { ...(isRecord(current.groupSettings) ? current.groupSettings : {}), minimumNumberOfSignatories: event.target.value === '' ? '' : Number(event.target.value) } }))} /></label>
                <label className="pw-field"><span>Minimum Share Required {groupSettingsRequired && <span className="required-marker" aria-hidden="true">*</span>}</span><input type="number" min="0" step="0.01" required={groupSettingsRequired} value={String(groupSettings.minimumShareRequired ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, groupSettings: { ...(isRecord(current.groupSettings) ? current.groupSettings : {}), minimumShareRequired: event.target.value === '' ? '' : Number(event.target.value) } }))} /></label>
                <label className="pw-checkbox-field"><input type="checkbox" checked={groupSettings.allowMemberInMultipleGroups === true} onChange={(event) => setConfiguration((current) => ({ ...current, groupSettings: { ...(isRecord(current.groupSettings) ? current.groupSettings : {}), allowMemberInMultipleGroups: event.target.checked } }))} /> <span>Allow Member In Multiple Groups</span></label>
              </div>
            </div>
          </section>
        )}

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Member Access</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-checkbox-grid">
              <label className="pw-checkbox-item"><input type="checkbox" checked={configuration.allowMinors === true} onChange={(event) => setConfiguration((current) => ({ ...current, allowMinors: event.target.checked }))} /> Allow Minors</label>
              <label className="pw-checkbox-item"><input type="checkbox" checked={configuration.memberLoginEnabled === true} onChange={(event) => setConfiguration((current) => ({ ...current, memberLoginEnabled: event.target.checked }))} /> Enable Member Login</label>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Mandatory Savings</h2></header>
          <div className="pw-section-card-body">
            <label className="pw-checkbox-field"><input type="checkbox" checked={configuration.enableMandatorySavings === true} onChange={(event) => setConfiguration((current) => ({ ...current, enableMandatorySavings: event.target.checked }))} /> <span>Enable Mandatory Savings</span></label>
            {configuration.enableMandatorySavings === true && (
              <div className="pw-grid-2">
                {productLookupError && <p className="pw-alert pw-field-full" role="alert">{productLookupError}</p>}
                <div className="policy-field">
                  <span className="client-preview-field-label">Savings Product</span>
                  <SearchableSelect aria-label="Mandatory savings product" options={savingsProducts.map((product) => ({ value: product.id, label: `${product.name} (${product.type})` }))} value={String(mandatorySavings.productId ?? '')} fallbackLabel={String(mandatorySavings.productName ?? '')} filterOnly={savingsProducts.length === 0} emptyMessage="No savings products available" onChange={(value) => { const product = savingsProducts.find((row) => row.id === value); setConfiguration((current) => ({ ...current, mandatorySavings: { ...(isRecord(current.mandatorySavings) ? current.mandatorySavings : {}), productId: value, productName: product?.name ?? '' } })); }} />
                </div>
                <label className="pw-field"><span>Mandatory Savings Amount <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min="0" step="0.01" required value={String(mandatorySavings.amount ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, mandatorySavings: { ...(isRecord(current.mandatorySavings) ? current.mandatorySavings : {}), amount: event.target.value === '' ? '' : Number(event.target.value) } }))} /></label>
              </div>
            )}
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Mandatory Shares</h2></header>
          <div className="pw-section-card-body">
            <label className="pw-checkbox-field"><input type="checkbox" checked={configuration.enableMandatoryShares === true} onChange={(event) => setConfiguration((current) => ({ ...current, enableMandatoryShares: event.target.checked }))} /> <span>Enable Mandatory Shares</span></label>
            {configuration.enableMandatoryShares === true && (
              <div className="pw-grid-2">
                {productLookupError && <p className="pw-alert pw-field-full" role="alert">{productLookupError}</p>}
                <div className="policy-field">
                  <span className="client-preview-field-label">Shares Product</span>
                  <SearchableSelect aria-label="Mandatory shares product" options={savingsProducts.map((product) => ({ value: product.id, label: `${product.name} (${product.type})` }))} value={String(mandatoryShares.productId ?? '')} fallbackLabel={String(mandatoryShares.productName ?? '')} filterOnly={savingsProducts.length === 0} emptyMessage="No savings or share products available" onChange={(value) => { const product = savingsProducts.find((row) => row.id === value); setConfiguration((current) => ({ ...current, mandatoryShares: { ...(isRecord(current.mandatoryShares) ? current.mandatoryShares : {}), productId: value, productName: product?.name ?? '' } })); }} />
                </div>
                <label className="pw-field"><span>Mandatory Shares Amount <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min="0" step="0.01" required value={String(mandatoryShares.amount ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, mandatoryShares: { ...(isRecord(current.mandatoryShares) ? current.mandatoryShares : {}), amount: event.target.value === '' ? '' : Number(event.target.value) } }))} /></label>
              </div>
            )}
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header">
            <h2 className="pw-section-card-title">Membership Policy Fees</h2>
            <button type="button" className="pw-inline-btn" onClick={() => setConfiguration((current) => ({ ...current, fees: [...feeRows, { feeType: '', chargesType: '', amount: '', autoDebit: false, applyToMigratedMembers: false }] }))}>
              <Plus size={14} aria-hidden="true" /> Add Fee
            </button>
          </header>
          <div className="pw-section-card-body">
            <div className="pw-subtable-wrap">
              <table className="pw-subtable">
                <thead><tr><th>Fee Type</th><th>Charges Type</th><th>Amount</th><th>Auto Debit</th><th>Apply To Migrated Members</th><th>Actions</th></tr></thead>
                <tbody>
                  {feeRows.length === 0 ? <tr><td className="pw-muted-note" colSpan={6}>No membership fees configured.</td></tr> : feeRows.map((row, index) => (
                    <tr key={`membership-fee-${String(row.id ?? `${row.feeType ?? ''}-${row.chargesType ?? ''}-${row.amount ?? ''}-${row.autoDebit ?? ''}-${row.applyToMigratedMembers ?? ''}`)}`}>
                      <td><input aria-label={`Fee type row ${index + 1}`} required value={String(row.feeType ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, fees: feeRows.map((item, rowIndex) => rowIndex === index ? { ...item, feeType: event.target.value } : item) }))} /></td>
                      <td><input aria-label={`Charges type row ${index + 1}`} required value={String(row.chargesType ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, fees: feeRows.map((item, rowIndex) => rowIndex === index ? { ...item, chargesType: event.target.value } : item) }))} /></td>
                      <td><input aria-label={`Amount row ${index + 1}`} type="number" min="0" step="0.01" required value={String(row.amount ?? '')} onChange={(event) => setConfiguration((current) => ({ ...current, fees: feeRows.map((item, rowIndex) => rowIndex === index ? { ...item, amount: event.target.value === '' ? '' : Number(event.target.value) } : item) }))} /></td>
                      <td><input aria-label={`Auto debit row ${index + 1}`} type="checkbox" checked={row.autoDebit === true} onChange={(event) => setConfiguration((current) => ({ ...current, fees: feeRows.map((item, rowIndex) => rowIndex === index ? { ...item, autoDebit: event.target.checked } : item) }))} /></td>
                      <td><input aria-label={`Apply to migrated members row ${index + 1}`} type="checkbox" checked={row.applyToMigratedMembers === true} onChange={(event) => setConfiguration((current) => ({ ...current, fees: feeRows.map((item, rowIndex) => rowIndex === index ? { ...item, applyToMigratedMembers: event.target.checked } : item) }))} /></td>
                      <td><button type="button" className="pw-icon-btn" aria-label={`Remove fee row ${index + 1}`} onClick={() => setConfiguration((current) => ({ ...current, fees: feeRows.filter((_, rowIndex) => rowIndex !== index) }))}><X size={15} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Member Activation</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-checkbox-field"><input type="checkbox" checked={verificationRequired} onChange={(event) => setVerificationRequired(event.target.checked)} /> <span>Enable Member Verification Required</span></label>
              {verificationRequired && <FormPopupSelect floatingMenu label="Verification Type *" value={verificationType} options={['Email', 'Phone', 'PhoneEmail', 'KYC', 'Manual'].map((value) => ({ value, label: value }))} onChange={setVerificationType} />}
              <label className="pw-checkbox-field"><input type="checkbox" checked={configuration.allowDeactivateOrExit === true} onChange={(event) => setConfiguration((current) => ({ ...current, allowDeactivateOrExit: event.target.checked }))} /> <span>Allow Deactivate or Exit</span></label>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Mandatory Credit Products</h2></header>
          <div className="pw-section-card-body">
            <label className="pw-checkbox-field"><input type="checkbox" checked={configuration.enableCreditProductMapping === true} onChange={(event) => setConfiguration((current) => ({ ...current, enableCreditProductMapping: event.target.checked }))} /> <span>Enable Credit Product Mapping</span></label>
          </div>
        </section>

        {error && <div className="pw-alert" role="alert"><span>{error}</span></div>}

        <footer className="pw-footer-card">
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>Cancel</ActionButton>
          <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</ActionButton>
        </footer>
      </form>
    </section>
  );
}

function CreditFieldControl({ field, value, onChange, lookupOptions }: { field: PolicyField; value: unknown; onChange: (value: unknown) => void; lookupOptions: PolicyLookupOptions }) {
  const textValue = value === null || value === undefined ? '' : String(value);
  const lookupId = useId();
  const knownOptions: Record<string, string[]> = {
    loanType: ['Business Individual Loans', 'Emergency Loans', 'Housing Microfinance Loans'],
    tenurePeriod: ['Days', 'Weeks', 'Months', 'Quarter', 'Years', 'Fortnights', 'Bimonths'],
    interestRateCalculationMethod: ['Flat', 'ReducingBalanceWithEqualInstallment', 'ReducingBalanceWithUnequalInstallment'],
    periodType: ['Day', 'Week', 'Month', 'Year'],
    repaymentStrategy: ['Charges, Interest and Principal', 'Principal, Charges and Interest', 'Interest, Charges and Principal'],
    advancePaymentStrategy: ['Principal', 'Charges and Principal', 'Charges, Interest and Principal'],
    advancePaymentsAdjustment: ['Adjust Next Installment'],
  };
  const options = knownOptions[field.key];
  if (options) {
    const choices = [...new Set([...options, ...(textValue && !options.includes(textValue) ? [textValue] : [])])];
    return <FormPopupSelect label={field.required ? field.label + ' *' : field.label} value={textValue} options={choices.map((option) => ({ value: option, label: option }))} onChange={onChange} />;
  }
  if (field.lookup) {
    return <div className="policy-field"><label htmlFor={lookupId}>{field.label}</label><SearchableSelect id={lookupId} name={field.key} aria-label={field.label} options={lookupOptions[field.lookup] ?? []} value={textValue} fallbackLabel={textValue} filterOnly={(lookupOptions[field.lookup] ?? []).length === 0} emptyMessage="Unavailable" onChange={onChange} /></div>;
  }
  if (field.kind === 'boolean') {
    const selected = value === true ? 'Yes' : value === false ? 'No' : '';
    return <FormPopupSelect
      label={field.required ? field.label + ' *' : field.label}
      value={selected}
      options={[{ value: '', label: 'Not set' }, { value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]}
      onChange={(next) => onChange(next === '' ? undefined : next === 'Yes')}
    />;
  }
  return <label className="policy-field"><span>{field.label}{field.required && <span className="required-marker" aria-hidden="true"> *</span>}</span><input type={field.kind === 'number' ? 'number' : 'text'} step={field.kind === 'number' ? 'any' : undefined} required={field.required} name={field.key} value={textValue} onChange={(event) => onChange(field.kind === 'number' ? (event.target.value === '' ? undefined : Number(event.target.value)) : event.target.value)} /></label>;
}

function CreditTableEditor({ section, rows, onChange, lookupOptions }: { section: PolicySection; rows: JsonRecord[]; onChange: (rows: JsonRecord[]) => void; lookupOptions: PolicyLookupOptions }) {
  const table = section.table;
  const keySequence = useRef(0);
  const rowKeys = useRef<string[]>([]);
  if (!table) return null;
  function createRowKey() {
    keySequence.current += 1;
    return `policy-editor-row-${keySequence.current}`;
  }
  while (rowKeys.current.length < rows.length) rowKeys.current.push(createRowKey());
  if (rowKeys.current.length > rows.length) rowKeys.current.length = rows.length;
  function updateCell(index: number, key: string, value: unknown) {
    onChange(rows.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
  }
  function removeRow(index: number) {
    rowKeys.current.splice(index, 1);
    onChange(rows.filter((_, rowIndex) => rowIndex !== index));
  }
  function addRow() {
    rowKeys.current.push(createRowKey());
    onChange([...rows, {}]);
  }
  function cellValue(row: JsonRecord, key: string) {
    return typeof row[key] === 'string' || typeof row[key] === 'number' || typeof row[key] === 'boolean' ? String(row[key]) : '';
  }
  function renderCell(row: JsonRecord, column: PolicyColumn, index: number) {
    const current = cellValue(row, column.key);
    const ariaLabel = `${column.label}, row ${index + 1}`;
    if (column.options) {
      return <select className="policy-inline-select" aria-label={ariaLabel} name={section.value + '.' + column.key + '.' + (index + 1)} value={current} onChange={(event) => updateCell(index, column.key, event.target.value)}>
        <option value="">Select {column.label}</option>{column.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>;
    }
    if (column.kind === 'boolean') {
      return <select className="policy-inline-select" aria-label={ariaLabel} name={section.value + '.' + column.key + '.' + (index + 1)} value={current} onChange={(event) => onChange(rows.map((row, rowIndex) => rowIndex === index ? { ...row, [column.key]: event.target.value === '' ? null : event.target.value === 'true' } : row))}>
        <option value="">Not set</option><option value="true">Yes</option><option value="false">No</option>
      </select>;
    }
    if (column.kind === 'number') {
      return <input type="number" min="0" step="any" aria-label={ariaLabel} name={section.value + '.' + column.key + '.' + (index + 1)} value={current} onChange={(event) => updateCell(index, column.key, event.target.value === '' ? '' : Number(event.target.value))} />;
    }
    if (column.lookup) {
      const options = lookupOptions[column.lookup] ?? [];
      return <SearchableSelect
        className="policy-inline-select"
        compact
        name={`${section.value}.${column.key}.${index + 1}`}
        aria-label={ariaLabel}
        options={options}
        value={current}
        fallbackLabel={current}
        filterOnly={options.length === 0}
        emptyMessage="Unavailable"
        onChange={(value) => updateCell(index, column.key, value)}
      />;
    }
    return <input type="text" name={`${section.value}.${column.key}.${index + 1}`} aria-label={ariaLabel} value={current} onChange={(event) => updateCell(index, column.key, event.target.value)} />;
  }
  return <div className="policy-row-editor-wrap">
    <div className="policy-table-scroll"><table className="data-grid policy-row-editor"><thead><tr>{table.columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}<th scope="col">Actions</th></tr></thead><tbody>
      {rows.length === 0 ? <tr><td className="grid-empty" colSpan={table.columns.length + 1} role="status">{section.emptyMessage ?? 'No rows saved.'}</td></tr>
        : rows.map((row, index) => <tr key={rowKeys.current[index]}>{table.columns.map((column) => <td key={column.key}>{renderCell(row, column, index)}</td>)}<td className="policy-row-action"><button type="button" className="policy-row-remove" aria-label={`Remove row ${index + 1}`} onClick={() => removeRow(index)}><X size={15} /></button></td></tr>)}
    </tbody></table></div>
    <ActionButton type="button" icon={<Plus />} className="button-secondary" onClick={addRow}>Add row</ActionButton>
  </div>;
}

function CreditPolicyDialog({ policy, onClose, onSaved }: { policy: CreditPolicy | null; onClose: () => void; onSaved: () => void }) {
  const original = useMemo(() => cloneContent(policy?.content), [policy]);
  const [code, setCode] = useState(policy?.code ?? '');
  const [name, setName] = useState(policy?.name ?? '');
  const [description, setDescription] = useState(policy?.description ?? '');
  const [status, setStatus] = useState<PolicyStatus>(policy?.status ?? 'Draft');
  const [content, setContent] = useState<JsonRecord>(original);
  const [jsonText, setJsonText] = useState(() => JSON.stringify(original, null, 2));
  const [section, setSection] = useState(CREDIT_EDIT_SECTIONS[0].value);
  const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const lookups = usePolicyLookupOptions();
  const activeSection = CREDIT_EDIT_SECTIONS.find((item) => item.value === section) ?? CREDIT_EDIT_SECTIONS[0];

  function applyContent(next: JsonRecord) {
    setContent(next);
    setJsonText(JSON.stringify(next, null, 2));
    setError('');
  }

  function changeField(field: PolicyField, value: unknown) {
    const next = cloneContent(content);
    writeField(next, field, value);
    applyContent(next);
  }

  function changeRows(rows: JsonRecord[]) {
    if (!activeSection.table) return;
    const next = cloneContent(content);
    writeTable(next, activeSection.table, rows);
    applyContent(next);
  }

  function changeJson(value: string) {
    setJsonText(value);
    try {
      const candidate: unknown = JSON.parse(value);
      if (isRecord(candidate)) setContent(candidate);
    } catch {
      // Keep the last valid structured content until the advanced editor is valid.
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); let parsed: JsonRecord;
    try {
      const candidate: unknown = JSON.parse(jsonText);
      if (!isRecord(candidate)) throw new Error();
      parsed = candidate;
    } catch { setError('Enter valid JSON for the policy sections.'); return; }
    if ((status === 'Active' || status === 'Approved') && Object.keys(parsed).length === 0) {
      setError('Add credit policy configuration before approving or activating it.');
      return;
    }
    setSaving(true);
    try {
      await apiSend(policy ? 'PUT' : 'POST', policy ? `/api/settings/credit-product-policies/${policy.id}` : '/api/settings/credit-product-policies', { code: code.trim(), name: name.trim(), description: description.trim() || null, status, content: parsed });
      notify.success({ title: policy ? 'Credit policy updated' : 'Credit policy created', message: `${name.trim()} was saved.` });
      onSaved(); onClose();
    } catch (failure) {
      const message = isApiError(failure) ? failure.message : 'Could not save the credit product policy.';
      setError(message);
      notify.error({ title: 'Credit policy could not be saved', message });
    }
    finally { setSaving(false); }
  }

  return (
    <section className="pw-page" aria-labelledby="credit-policy-dialog-title" aria-busy={saving}>
      <header className="pw-header-card">
        <h1 id="credit-policy-dialog-title" className="pw-header-title">
          <Shield size={22} className="pw-header-icon" aria-hidden="true" />
          <span>{policy ? 'Edit Credit Product Policy' : 'Create Credit Product Policy'}</span>
        </h1>
        <button type="button" className="pw-back-btn" disabled={saving} onClick={onClose}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </header>

      <form onSubmit={(event) => void save(event)}>
        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Basic Details</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field"><span>Code <span className="required-marker" aria-hidden="true">*</span></span><input required name="policyCode" maxLength={64} value={code} onChange={(event) => setCode(event.target.value)} /></label>
              <label className="pw-field"><span>Name <span className="required-marker" aria-hidden="true">*</span></span><input required name="policyName" maxLength={128} value={name} onChange={(event) => setName(event.target.value)} /></label>
              <FormPopupSelect floatingMenu label="Status *" value={status} options={['Draft', 'Approved', 'Active', 'Inactive'].map((value) => ({ value, label: value }))} onChange={(value) => setStatus(value as PolicyStatus)} />
              <label className="pw-field pw-field-full"><span>Description</span><textarea name="policyDescription" maxLength={512} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
              {CREDIT_BASIC_FIELDS.map((field) => <CreditFieldControl key={field.key} field={field} value={readField(content, field)} lookupOptions={lookups.options} onChange={(value) => changeField(field, value)} />)}
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Policy Configuration</h2></header>
          <div className="pw-section-card-body">
            <PageTabs idPrefix="credit-policy-editor" ariaLabel="Credit policy configuration sections" options={CREDIT_EDIT_SECTIONS.map((item) => ({ value: item.value, label: item.label }))} value={section} onChange={setSection} />
            <div id="credit-policy-editor-panel" role="tabpanel" aria-labelledby={`credit-policy-editor-tab-${section}`} className="policy-editor-panel">
              {activeSection.fields.length > 0 && <div className="pw-grid-2">{activeSection.fields.map((field) => <CreditFieldControl key={field.key} field={field} value={readField(content, field)} lookupOptions={lookups.options} onChange={(value) => changeField(field, value)} />)}</div>}
              {activeSection.table && <CreditTableEditor key={activeSection.value} section={activeSection} rows={readTable(content, activeSection.table)} lookupOptions={lookups.options} onChange={changeRows} />}
              {lookups.error && <p className="pw-alert" role="alert">{lookups.error}</p>}
              {activeSection.fields.length === 0 && !activeSection.table && <p className="pw-muted-note">{activeSection.emptyMessage}</p>}
            </div>
            <details className="policy-payload-editor"><summary>Advanced JSON editor</summary><textarea className="policy-json" name="creditPolicyJson" aria-label="Credit policy JSON" spellCheck={false} value={jsonText} onChange={(event) => changeJson(event.target.value)} /></details>
          </div>
        </section>

        {error && <div className="pw-alert" role="alert"><span>{error}</span></div>}

        <footer className="pw-footer-card">
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>Cancel</ActionButton>
          <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</ActionButton>
        </footer>
      </form>
    </section>
  );
}

function readCell(row: JsonRecord, key: string): unknown {
  const match = Object.keys(row).find((candidate) => candidate.toLowerCase() === key.toLowerCase());
  return match ? row[match] : undefined;
}

function CreditPolicyDetail({ policy, onBack, onEdit }: { policy: CreditPolicy; onBack: () => void; onEdit: () => void }) {
  const [section, setSection] = useState(CREDIT_VIEW_SECTIONS[0].value);
  const activeSection = CREDIT_VIEW_SECTIONS.find((item) => item.value === section) ?? CREDIT_VIEW_SECTIONS[0];
  const content = useMemo(() => cloneContent(policy.content), [policy]);
  const hasContent = sectionHasContent(content, activeSection);
  const rows = activeSection.table ? readTable(content, activeSection.table) : [];
  const approvalRows = CREDIT_APPROVAL_SECTION.table ? readTable(content, CREDIT_APPROVAL_SECTION.table) : [];
  const displayRows = rows.map((row) => ({ row, key: nextPolicyDisplayRowKey('credit-view-row') }));
  const displayApprovalRows = approvalRows.map((row) => ({ row, key: nextPolicyDisplayRowKey('credit-approval-row') }));
  const visibleFields = activeSection.fields.filter((field) => hasContent || readField(content, field) !== undefined);
  return <>
    <div className="policy-detail-summary"><div><h2>{policy.name}</h2><p>Credit Product Policy · {policyValue(policy.content, ['basicDetails.loanType', 'loanType', 'settings.loanType'])}</p></div><dl><div><dt>Loan Type</dt><dd>{policyValue(policy.content, ['basicDetails.loanType', 'loanType', 'settings.loanType'])}</dd></div><div><dt>Status</dt><dd>{policy.status}</dd></div><div><dt>Version</dt><dd>Not tracked</dd></div><div><dt>Last Updated</dt><dd>N/A</dd></div></dl><div className="panel-actions"><ActionButton type="button" icon={<Pencil />} className="button-secondary" onClick={onEdit}>Edit</ActionButton><ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={onBack}>Back</ActionButton></div></div>
    <section className="policy-detail-panel"><PageTabs idPrefix="credit-policy-detail" ariaLabel="Credit policy details" options={CREDIT_VIEW_SECTIONS} value={section} onChange={setSection} />
      <div id="credit-policy-detail-panel" role="tabpanel" aria-labelledby={`credit-policy-detail-tab-${section}`}>
        <h3>{activeSection.label}</h3>
        {!hasContent ? <p className="policy-unavailable-note">{activeSection.emptyMessage ?? 'No configuration has been saved for this section.'}</p> : <>
          {visibleFields.length > 0 && <dl className="policy-values">{visibleFields.map((field) => <div key={field.key}><dt>{field.label}</dt><dd>{formatPolicyValue(readField(content, field))}</dd></div>)}</dl>}
          {activeSection.table && <div className="policy-table-scroll"><table className="data-grid"><thead><tr>{activeSection.table.columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead><tbody>
            {rows.length === 0 ? <tr><td className="grid-empty" colSpan={activeSection.table.columns.length} role="status">{activeSection.emptyMessage ?? 'No rows saved.'}</td></tr>
              : displayRows.map(({ row, key }) => <tr key={key}>{activeSection.table?.columns.map((column) => <td key={column.key}>{formatPolicyValue(readCell(row, column.key))}</td>)}</tr>)}
          </tbody></table></div>}
        </>}
      </div>
    </section>
    <article className="policy-approval-list"><h3>Credit Product Policy Approval List</h3><div className="policy-table-scroll"><table className="data-grid"><thead><tr>{CREDIT_APPROVAL_SECTION.table?.columns.map((column) => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead><tbody>
      {approvalRows.length === 0 ? <tr><td className="grid-empty" colSpan={CREDIT_APPROVAL_SECTION.table?.columns.length ?? 5} role="status">{CREDIT_APPROVAL_SECTION.emptyMessage}</td></tr>
        : displayApprovalRows.map(({ row, key }) => <tr key={key}>{CREDIT_APPROVAL_SECTION.table?.columns.map((column) => <td key={column.key}>{formatPolicyValue(readCell(row, column.key))}</td>)}</tr>)}
    </tbody></table></div></article>
  </>;
}

function HolidayCalendar({ holidays, onAdd }: { holidays: Holiday[]; onAdd: () => void }) {
  const [monthDate, setMonthDate] = useState(() => { const today = new Date(); return new Date(today.getFullYear(), today.getMonth(), 1); });
  const year = monthDate.getFullYear(); const month = monthDate.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const dayCount = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + dayCount) / 7) * 7;
  const days = Array.from({ length: cellCount }, (_, index) => new Date(year, month, index - firstWeekday + 1));
  const weeks = Array.from({ length: cellCount / 7 }, (_, index) => days.slice(index * 7, index * 7 + 7));
  const monthLabel = monthDate.toLocaleString(undefined, { month: 'long' });
  const todayKey = dateKeyOf(new Date());
  const holidaysByDate = useMemo(() => {
    const grouped = new Map<string, Holiday[]>();
    for (const holiday of holidays) {
      const datePart = holiday.holidayDate.slice(0, 10);
      const displayDates = holiday.isRecurring
        ? days.filter((date) => dateKeyOf(date).slice(5) === datePart.slice(5)).map(dateKeyOf)
        : [datePart];
      for (const key of displayDates) {
        const entries = grouped.get(key) ?? [];
        entries.push(holiday);
        grouped.set(key, entries);
      }
    }
    return grouped;
  }, [holidays, days]);
  const changeMonth = (delta: number) => setMonthDate(new Date(year, month + delta, 1));
  const selectMonth = (value: string) => setMonthDate(new Date(year, Number(value), 1));
  const selectYear = (value: string) => setMonthDate(new Date(Number(value), month, 1));
  const years = Array.from({ length: 11 }, (_, index) => year - 5 + index);
  return <section className="holiday-calendar-layout" aria-label="Holiday calendar">
    <article className="holiday-calendar-card">
      <header className="holiday-calendar-toolbar"><div><h2>{monthLabel} {year}</h2><p>Institution holidays by date</p></div><div className="holiday-calendar-controls"><button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={18} /></button><select name="calendarMonth" aria-label="Calendar month" value={month} onChange={(event) => selectMonth(event.target.value)}>{Array.from({ length: 12 }, (_, index) => { const monthName = new Date(2000, index, 1).toLocaleString(undefined, { month: 'long' }); return <option key={monthName} value={index}>{monthName}</option>; })}</select><select name="calendarYear" aria-label="Calendar year" value={year} onChange={(event) => selectYear(event.target.value)}>{years.map((option) => <option key={option} value={option}>{option}</option>)}</select><button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={18} /></button><ActionButton type="button" icon={<Plus />} className="button-primary" onClick={onAdd}>Add Holiday</ActionButton></div></header>
      <table className="holiday-calendar-grid" aria-label={`${monthLabel} ${year} holiday dates`}>
        <colgroup>{WEEKDAYS.map((weekday) => <col key={weekday} />)}</colgroup>
        <thead><tr>{WEEKDAYS.map((weekday) => <th key={weekday} scope="col" className="holiday-weekday">{weekday}</th>)}</tr></thead>
        <tbody>{weeks.map((week) => <tr key={week[0] ? dateKeyOf(week[0]) : 'holiday-week'}>{week.map((date) => {
          const dateKey = dateKeyOf(date);
          const matches = holidaysByDate.get(dateKey) ?? [];
          const classes = ['holiday-day'];
          if (date.getMonth() !== month) classes.push('is-outside-month');
          if (dateKey === todayKey) classes.push('is-today');
          return <td key={dateKey} className={classes.join(' ')} aria-label={`${dateKey}${matches.length ? `, ${matches.map((holiday) => holiday.name).join(', ')}` : ''}`}><span className="holiday-day-number">{date.getDate()}</span>{matches.map((holiday) => <span key={holiday.id} className="holiday-day-event" title={holiday.name}>{holiday.name}</span>)}</td>;
        })}</tr>)}</tbody>
      </table>
    </article>
    <aside className="holiday-working-days"><h3>Working Days</h3><p>Current calendar defaults</p><div className="working-day-list">{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day, index) => <div key={day}><span>{day}</span><span className={index < 5 ? 'working-day-open' : 'working-day-closed'}>{index < 5 ? 'Open' : 'Closed'}</span></div>)}</div><p className="policy-unavailable-note">Working-day defaults are read-only.</p></aside>
  </section>;
}

function HolidayDialog({ branches, onClose, onSaved }: { branches: Branch[]; onClose: () => void; onSaved: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nextRowKey = useRef(1);
  const [rows, setRows] = useState([{ key: 'holiday-1', name: '', holidayDate: '', branchId: '', isRecurring: false }]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { dialogRef.current?.showModal(); return () => dialogRef.current?.close(); }, []);

  function updateRow(index: number, patch: Partial<(typeof rows)[number]>) {
    setRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row));
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await apiSend('POST', '/api/settings/holidays/batch', {
        holidays: rows.map(({ name, holidayDate, branchId, isRecurring }) => ({
          name: name.trim(), holidayDate, branchId: branchId || null, isRecurring,
        })),
      });
      notify.success({ title: 'Holidays saved', message: `${rows.length} holiday record${rows.length === 1 ? '' : 's'} were saved.` });
      onSaved(); onClose();
    } catch (failure) {
      const message = isApiError(failure) ? failure.message : 'Could not save these holidays.';
      setError(message);
      notify.error({ title: 'Holidays could not be saved', message });
    } finally {
      setSaving(false);
    }
  }
  return <dialog ref={dialogRef} className="client-preview-dialog client-form-dialog policy-wizard-dialog" aria-labelledby="holiday-dialog-title" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <div className="client-preview-header"><h2 id="holiday-dialog-title">Add Holiday</h2><button type="button" className="client-preview-close" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
    <form onSubmit={(event) => void save(event)} className="client-preview-body policy-dialog-form policy-wizard-form">
      {rows.map((row, index) => <section className="policy-form-section holiday-entry" key={row.key}>
        <div className="holiday-entry-heading"><h3>Holiday Details {rows.length > 1 ? index + 1 : ''}</h3>{rows.length > 1 && <button type="button" className="policy-row-remove" aria-label={'Remove holiday ' + (index + 1)} onClick={() => setRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}><X size={15} /></button>}</div>
        <div className="policy-form-grid">
          <label><span>Name <span className="required-marker" aria-hidden="true">*</span></span><input required name={'holidayName' + index} maxLength={128} value={row.name} onChange={(event) => updateRow(index, { name: event.target.value })} /></label>
          <div className="policy-form-label"><span>Date <span className="required-marker" aria-hidden="true">*</span></span><DatePicker required value={row.holidayDate} onChange={(holidayDate) => updateRow(index, { holidayDate })} ariaLabel={'Holiday date ' + (index + 1)} /></div>
          <div className="policy-form-label"><span>Branch</span><SearchableSelect name={'holidayBranch' + index} aria-label={'Branch ' + (index + 1)} value={row.branchId} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} onChange={(branchId) => updateRow(index, { branchId })} placeholder="All branches" /></div>
          <label className="policy-unavailable-toggle"><input type="checkbox" name={'recurringHoliday' + index} checked={row.isRecurring} onChange={(event) => updateRow(index, { isRecurring: event.target.checked })} />Recurring holiday</label>
        </div>
      </section>)}
      <ActionButton type="button" icon={<Plus />} className="button-secondary" disabled={rows.length >= 20} onClick={() => {
        nextRowKey.current += 1;
        setRows((current) => [...current, { key: 'holiday-' + nextRowKey.current, name: '', holidayDate: '', branchId: '', isRecurring: false }]);
      }}>Add another holiday</ActionButton>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="client-preview-actions"><ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>Cancel</ActionButton><ActionButton type="submit" icon={<Save />} className="button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</ActionButton></div>
    </form>
  </dialog>;
}

export default function PoliciesPage() {
  const [tab, setTab] = useState<Tab>('membership');
  const [visitedTabs, setVisitedTabs] = useState<Set<Tab>>(() => new Set(['membership']));
  const [reload, setReload] = useState(0); const [search, setSearch] = useState(''); const [status, setStatus] = useState('');
  const [importingReferenceDrafts, setImportingReferenceDrafts] = useState(false);
  const [referenceImportMessage, setReferenceImportMessage] = useState('');
  const [editingMembership, setEditingMembership] = useState<MembershipPolicy | null | undefined>(undefined);
  const [viewingMembership, setViewingMembership] = useState<MembershipPolicy | null>(null);
  const [editingCredit, setEditingCredit] = useState<CreditPolicy | null | undefined>(undefined);
  const [viewingCredit, setViewingCredit] = useState<CreditPolicy | null>(null);
  const [showHolidayDialog, setShowHolidayDialog] = useState(false); const [branches, setBranches] = useState<Branch[]>([]);
  const [branchError, setBranchError] = useState('');
  const membership = useLoad<MembershipPolicy>('/api/settings/membership-policies', reload, visitedTabs.has('membership'));
  const credit = useLoad<CreditPolicy>('/api/settings/credit-product-policies', reload, visitedTabs.has('credit'));
  const holidays = useLoad<Holiday>('/api/settings/holidays', reload, visitedTabs.has('holidays'));
  useEffect(() => {
    if (tab !== 'holidays' || branches.length) return;
    const controller = new AbortController();
    void apiGetCached<Branch[]>('/api/settings/branches', 60_000, controller.signal).then((items) => { if (!controller.signal.aborted) setBranches(items); })
      .catch((failure: unknown) => { if (!controller.signal.aborted) setBranchError(isApiError(failure) ? failure.message : 'Could not load branches.'); });
    return () => controller.abort();
  }, [tab, branches.length]);
  const current = tab === 'membership' ? membership : tab === 'credit' ? credit : holidays;
  const sortedHolidayRows = useMemo(() => [...holidays.rows].sort((left, right) => left.holidayDate.localeCompare(right.holidayDate) || left.name.localeCompare(right.name)), [holidays.rows]);
  const sourceRows = tab === 'membership' ? membership.rows : tab === 'credit' ? credit.rows : sortedHolidayRows;
  const filtered = useMemo(() => sourceRows.filter((row) => {
    const value = row as MembershipPolicy & CreditPolicy & Holiday;
    const needle = search.trim().toLowerCase();
    return (!status || value.status === status) && (!needle || `${value.name} ${value.code ?? ''} ${value.description ?? ''}`.toLowerCase().includes(needle));
  }), [search, sourceRows, status]);
  const { visibleRows, pagination, page, pageSize, setPage } = usePagedRows(filtered, tab === 'membership' ? 'Membership policies' : tab === 'credit' ? 'Credit product policies' : 'Holidays', 'policies', { showBoundaryControls: true });
  const onSaved = () => { setReload((value) => value + 1); };
  async function importReferenceDrafts() {
    setImportingReferenceDrafts(true);
    setReferenceImportMessage('');
    try {
      const result = await apiSend<PolicyDraftImportSummary>('POST', '/api/settings/policies/reference-drafts/import', {});
      const created = result.created.length;
      const enriched = result.enriched.length;
      const unchanged = result.alreadyConfigured.length;
      setReferenceImportMessage('Reference policy drafts: ' + created + ' added, ' + enriched + ' completed, ' + unchanged + ' already present.');
      notify.success({ title: 'Policy drafts imported', message: `${created} added, ${enriched} completed, ${unchanged} already present.` });
      onSaved();
    } catch (failure) {
      const message = isApiError(failure) ? failure.message : 'Could not import the reference policy drafts.';
      setReferenceImportMessage(message);
      notify.error({ title: 'Policy drafts could not be imported', message });
    } finally {
      setImportingReferenceDrafts(false);
    }
  }
  const columnCount = tab === 'membership' ? 10 : tab === 'credit' ? 8 : 5;
  const emptyTitle = tab === 'credit' ? 'credit product policies' : tab === 'holidays' ? 'holidays' : 'membership policies';

  if (editingMembership !== undefined) {
    return <PolicyDialog policy={editingMembership} onClose={() => setEditingMembership(undefined)} onSaved={onSaved} />;
  }

  if (editingCredit !== undefined) {
    return <CreditPolicyDialog policy={editingCredit} onClose={() => setEditingCredit(undefined)} onSaved={onSaved} />;
  }

  if (viewingMembership) return <>
    <div className="shell-heading loans-page-heading"><div className="ui-page-title-row"><span className="loans-title-icon" aria-hidden="true"><Shield size={20} /></span><h1>Membership Policy</h1></div></div>
    <MembershipPolicyDetail policy={viewingMembership} onBack={() => setViewingMembership(null)} onEdit={() => { setEditingMembership(viewingMembership); setViewingMembership(null); }} />
  </>;

  if (viewingCredit) return <>
    <div className="shell-heading loans-page-heading"><div className="ui-page-title-row"><span className="loans-title-icon" aria-hidden="true"><Shield size={20} /></span><h1>Credit Product Policy</h1></div></div>
    <CreditPolicyDetail policy={viewingCredit} onBack={() => setViewingCredit(null)} onEdit={() => { setEditingCredit(viewingCredit); setViewingCredit(null); }} />
  </>;

  const importDraftButton = import.meta.env.DEV ? <ActionButton type="button" icon={<Download />} className="button-secondary" disabled={importingReferenceDrafts} title="Adds missing verified reference policies as Drafts and only fills blank fields on existing Drafts." onClick={() => void importReferenceDrafts()}>{importingReferenceDrafts ? 'Importing…' : 'Import Reference Drafts'}</ActionButton> : null;
  const actions = tab === 'membership' ? <>{importDraftButton}<ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setEditingMembership(null)}>Add New</ActionButton></>
    : tab === 'credit' ? <>{importDraftButton}<ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setEditingCredit(null)}>Add New</ActionButton></>
      : <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowHolidayDialog(true)}>Add Holiday</ActionButton>;

  return <>
    <div className="shell-heading loans-page-heading"><div className="ui-page-title-row"><span className="loans-title-icon" aria-hidden="true"><Shield size={20} /></span><h1>Policies</h1></div><div className="panel-actions">{actions}</div></div>
    <section className="shell-panel clients-panel" aria-label="Policies">
      <PageTabs idPrefix="policies" ariaLabel="Policy sections" options={TABS} value={tab} onChange={(value) => { const nextTab = value as Tab; setVisitedTabs((prev) => (prev.has(nextTab) ? prev : new Set(prev).add(nextTab))); setTab(nextTab); setSearch(''); setStatus(''); setPage(1); }} />
      {referenceImportMessage && <p className="policy-import-feedback" role="status">{referenceImportMessage}</p>}
      <div className="clients-filters accounts-list-filters accounts-compact-filters">
        <label className="clients-filter-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name={`search-${tab}-policies`} aria-label={`Search ${tab} policies`} placeholder={`Search ${TABS.find((item) => item.value === tab)?.label}`} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></span></label>
        {tab !== 'holidays' && <FormPopupSelect label="Status" value={status} options={[{ value: '', label: 'All statuses' }, ...['Draft', 'Approved', 'Active', 'Inactive'].map((value) => ({ value, label: value }))]} onChange={(value) => { setStatus(value); setPage(1); }} />}
        <div className="accounts-filter-actions">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setStatus(''); }}>Clear filters</ActionButton>
        </div>
      </div>
      {tab === 'holidays' && <HolidayCalendar holidays={holidays.rows} onAdd={() => setShowHolidayDialog(true)} />}
      <div className="grid-wrap clients-table-scroll">
        <table className="data-grid"><thead><tr><th scope="col" className="clients-serial-heading">S/N</th>
          {tab === 'membership' ? <><th scope="col">Name</th><th scope="col">Member Type</th><th scope="col">Is Savings</th><th scope="col">Is Shares</th><th scope="col">Is Fees</th><th scope="col">Member Activation</th><th scope="col">Self Onboarding</th><th scope="col">Status</th><th scope="col">Actions</th></> : null}
          {tab === 'credit' ? <><th scope="col">Name</th><th scope="col">Loan Type</th><th scope="col">Interest Rate</th><th scope="col">Loan Amount</th><th scope="col">Tenure</th><th scope="col">Status</th><th scope="col">Actions</th></> : null}
          {tab === 'holidays' ? <><th scope="col">Name</th><th scope="col">Date</th><th scope="col">Recurring</th><th scope="col">Branch</th></> : null}
        </tr></thead><tbody>
            {current.loading ? <tr><td className="grid-empty" colSpan={columnCount}><LoadingState label="Loading policies…" /></td></tr>
              : current.error ? <tr><td className="grid-empty" colSpan={columnCount}><ErrorState message={current.error} onRetry={onSaved} /></td></tr>
                : visibleRows.length === 0 ? <tr><td className="grid-empty" colSpan={columnCount} role="status">{sourceRows.length === 0 ? `No ${emptyTitle} found.` : `No matching ${emptyTitle} found.`}</td></tr>
                  : visibleRows.map((row, index) => {
              const serial = (page - 1) * pageSize + index + 1;
              if (tab === 'membership') { const item = row as MembershipPolicy; return <tr key={item.id}><td className="clients-serial">{serial}</td><td>{item.name}</td><td>{item.memberType}</td><td>{item.isSavings ? 'Yes' : 'No'}</td><td>{item.isShares ? 'Yes' : 'No'}</td><td>{item.isFees ? 'Yes' : 'No'}</td><td>{item.isMemberActivation ? 'Yes' : 'No'}</td><td>{item.selfOnboardingPolicy ? 'Yes' : 'No'}</td><td>{item.status}</td><td><RowActionsMenu ariaLabel={`Actions for ${item.name}`} orientation="vertical" items={[{ ariaLabel: `View ${item.name}`, label: 'View', onSelect: () => setViewingMembership(item) }, { ariaLabel: `Edit ${item.name}`, label: 'Edit', onSelect: () => setEditingMembership(item) }]} /></td></tr>; }
              if (tab === 'credit') { const item = row as CreditPolicy; return <tr key={item.id}><td className="clients-serial">{serial}</td><td>{item.name}</td><td>{policyValue(item.content, ['basicDetails.loanType', 'loanType', 'settings.loanType'])}</td><td>{policyValue(item.content, ['interestRate', 'interest.interestRate', 'interest.rate'])}</td><td>{policyAmountRange(item.content)}</td><td>{policyValue(item.content, ['tenurePeriod', 'terms.tenurePeriod', 'maximumTenure', 'terms.maximumTenure', 'terms.tenure'])}</td><td>{item.status}</td><td><RowActionsMenu ariaLabel={`Actions for ${item.name}`} orientation="vertical" items={[{ ariaLabel: `View ${item.name}`, label: 'View', onSelect: () => setViewingCredit(item) }, { ariaLabel: `Edit ${item.name}`, label: 'Edit', onSelect: () => setEditingCredit(item) }]} /></td></tr>; }
              const item = row as Holiday; const holidayKey = item.holidayDate.slice(0, 10); return <tr key={item.id}><td className="clients-serial">{serial}</td><td>{item.name}</td><td><time dateTime={holidayKey} title={holidayKey}>{formatHolidayDate(item.holidayDate)}</time></td><td>{item.isRecurring ? 'Yes' : 'No'}</td><td>{branches.find((branch) => branch.id === item.branchId)?.name ?? (item.branchId ? 'Branch' : 'All branches')}</td></tr>;
            })}
          </tbody></table>
      </div>
      {pagination}
    </section>
    {showHolidayDialog && <HolidayDialog branches={branches} onClose={() => setShowHolidayDialog(false)} onSaved={onSaved} />}
    {branchError && <p role="status" className="sr-only">{branchError}</p>}
  </>;
}
