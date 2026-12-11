import { useCallback, useEffect, useState } from 'react';
import { Edit, Plus, Save, X } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';
import { ErrorState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import ReportPage from '../accounts/ReportPage';
import './LoanProvisioningWorkspace.css';

type ProvisionCriterion = {
  id?: string;
  category: string;
  daysFrom: number;
  daysTo: number | null;
  rateBasisPoints: number;
  liabilityLedgerId: string;
  expenseLedgerId: string;
  incomeLedgerId: string;
};
type ProvisionRule = {
  id: string;
  code: string;
  name: string;
  status: string;
  description: string | null;
  measurementBasis: string | null;
  criteria: ProvisionCriterion[];
};
type LedgerOption = { id: string; code: string; name: string; groupType: string };
type RuleDraft = Omit<ProvisionRule, 'id'>;

const emptyCriterion = (): ProvisionCriterion => ({
  category: '', daysFrom: 0, daysTo: null, rateBasisPoints: 0,
  liabilityLedgerId: '', expenseLedgerId: '', incomeLedgerId: '',
});
const emptyDraft = (): RuleDraft => ({
  code: '', name: '', status: 'ACTIVE', description: '', measurementBasis: '', criteria: [emptyCriterion()],
});
const columns = [
  'Account number', 'Member name', 'Product', 'Schedule', 'Regulatory applicability',
  'Regulatory days past due', 'Classification', 'Minimum provision rate (%)',
  'Non-accrual threshold reached', 'Interest suspense status',
  'Scheduled principal outstanding (minor units)', 'Provision amount status',
  'Posted provision balance (minor units)',
  'More than one year delinquent', 'Write-off action status', 'Recovery action status',
];
const columnFields = {
  'Account number': 'accountNumber', 'Member name': 'memberName', Product: 'productName',
  Schedule: 'scheduleStatus', 'Regulatory applicability': 'regulatoryApplicability',
  'Regulatory days past due': 'regulatoryDaysPastDue', Classification: 'regulatoryClassification',
  'Minimum provision rate (%)': 'minimumProvisionPercent',
  'Non-accrual threshold reached': 'nonAccrualThresholdReached',
  'Interest suspense status': 'interestSuspenseActionStatus',
  'Scheduled principal outstanding (minor units)': 'scheduledPrincipalOutstandingMinorUnits',
  'Provision amount status': 'provisionAmountStatus', 'More than one year delinquent': 'writeOffAgeConditionReached',
  'Posted provision balance (minor units)': 'provisionAmountMinorUnits',
  'Write-off action status': 'writeOffActionStatus', 'Recovery action status': 'recoveryActionStatus',
};

export function LoanProvisioningWorkspace() {
  const { can } = useAuth();
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const canEdit = can('settings.product.edit');
  const [rules, setRules] = useState<ProvisionRule[]>([]);
  const [ledgers, setLedgers] = useState<LedgerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ProvisionRule | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<RuleDraft>(emptyDraft());
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [ruleRows, ledgerRows] = await Promise.all([
        apiGet<ProvisionRule[]>('/api/settings/loan-provisioning-rules', signal),
        apiGet<LedgerOption[]>('/api/settings/loan-provisioning-ledgers', signal),
      ]);
      setRules(ruleRows);
      setLedgers(ledgerRows);
    } catch (failure) {
      if (signal?.aborted) return;
      setError(isApiError(failure) ? failure.message : 'Could not load provisioning configuration.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setDraft(emptyDraft());
    setModalOpen(true);
  }

  function openEdit(rule: ProvisionRule) {
    setEditing(rule);
    setModalOpen(true);
    setDraft({
      code: rule.code, name: rule.name, status: rule.status,
      description: rule.description ?? '', measurementBasis: rule.measurementBasis ?? '',
      criteria: rule.criteria.length ? rule.criteria.map(item => ({ ...item })) : [emptyCriterion()],
    });
  }

  function updateCriterion(index: number, patch: Partial<ProvisionCriterion>) {
    setDraft(current => ({
      ...current,
      criteria: current.criteria.map((criterion, row) => row === index ? { ...criterion, ...patch } : criterion),
    }));
  }

  async function saveRule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const body = {
        ...draft,
        code: draft.code.trim().toUpperCase(),
        criteria: draft.criteria.map(({ id: _id, ...criterion }) => criterion),
      };
      if (editing) await apiSend<ProvisionRule>('PUT', `/api/settings/loan-provisioning-rules/${editing.id}`, body);
      else await apiSend<ProvisionRule>('POST', '/api/settings/loan-provisioning-rules', body);
      show(editing ? 'Provisioning rule updated.' : 'Provisioning rule saved.', 'success');
      setEditing(null);
      setModalOpen(false);
      await load();
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Provisioning rule could not be saved.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const ledgerOptions = (groupType: string) => [
    { value: '', label: `Select ${groupType.toLowerCase()} ledger` },
    ...ledgers.filter(item => item.groupType === groupType).map(item => ({ value: item.id, label: `${item.code} · ${item.name}` })),
  ];

  return <>
    <section className="shell-panel provisioning-rules-panel" aria-label="Institution provisioning rules">
      <div className="provisioning-rules-heading">
        <div>
          <h2>Institution provisioning rules</h2>
          <p>Use the approved rule values and existing active COA ledgers. Rules are applied from saved loan products.</p>
        </div>
        {canEdit && <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={openCreate}>Add rule</ActionButton>}
      </div>
      {loading ? <LoadingState label="Loading provisioning rules…" />
        : error ? <ErrorState message={error} onRetry={() => void load()} />
          : <div className="provisioning-table-scroll"><table className="provisioning-rules-table">
            <thead><tr><th>Code</th><th>Rule</th><th>Status</th><th>Measurement basis</th><th>Categories</th>{canEdit && <th>Actions</th>}</tr></thead>
            <tbody>{rules.length === 0
              ? <tr><td colSpan={canEdit ? 6 : 5} className="provisioning-empty">No provisioning rules are configured.</td></tr>
              : rules.map(rule => <tr key={rule.id}>
                <td>{rule.code}</td><td>{rule.name}</td><td>{rule.status}</td>
                <td>{rule.measurementBasis || 'Not configured'}</td>
                <td>{rule.criteria.length}</td>
                {canEdit && <td><ActionButton type="button" icon={<Edit />} className="button-secondary" onClick={() => openEdit(rule)}>Edit</ActionButton></td>}
              </tr>)}</tbody>
          </table></div>}
    </section>

    <ReportPage title="Loan Provisioning" dataEndpoint="/api/settings/loan-provisioning" asOfDateParam="asOfDate"
      filters={['As of date', 'Classification']} columns={columns} columnFields={columnFields}
      filterFields={{ Classification: 'regulatoryClassification' }} />

    <Modal title={editing ? 'Edit provisioning rule' : 'Add provisioning rule'} open={modalOpen}
      onClose={() => { if (!saving) { setEditing(null); setModalOpen(false); } }} className="provisioning-rule-modal"
      footer={<><ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => { setEditing(null); setModalOpen(false); }}>Cancel</ActionButton><ActionButton type="submit" form="provisioning-rule-form" icon={<Save />} className="button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save rule'}</ActionButton></>}>
      <form id="provisioning-rule-form" className="provisioning-rule-form" onSubmit={saveRule}>
        <label><span>Rule code *</span><input required maxLength={64} value={draft.code} disabled={Boolean(editing)} onChange={event => setDraft(value => ({ ...value, code: event.target.value }))} /></label>
        <label><span>Name *</span><input required maxLength={128} value={draft.name} onChange={event => setDraft(value => ({ ...value, name: event.target.value }))} /></label>
        <div className="provisioning-form-field"><span>Status *</span><PopupSelect ariaLabel="Provisioning rule status" value={draft.status} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} onChange={status => setDraft(value => ({ ...value, status }))} floatingMenu /></div>
        <div className="provisioning-form-field"><span>Measurement basis *</span><PopupSelect ariaLabel="Provisioning measurement basis" value={draft.measurementBasis ?? ''} options={[
          { value: '', label: 'Select the approved measurement basis' },
          { value: 'SCHEDULED_PRINCIPAL_OUTSTANDING', label: 'Scheduled principal outstanding' },
        ]} onChange={measurementBasis => setDraft(value => ({ ...value, measurementBasis }))} floatingMenu /></div>
        <p className="provisioning-basis-note">The calculation is enabled only after a supported basis is explicitly saved. Other basis methods are rejected until their calculation is implemented.</p>
        <label className="provisioning-description"><span>Description</span><textarea maxLength={512} value={draft.description ?? ''} onChange={event => setDraft(value => ({ ...value, description: event.target.value }))} /></label>
        <div className="provisioning-criteria-heading"><h3>Classification bands and ledger mappings</h3><ActionButton type="button" icon={<Plus />} className="button-secondary" onClick={() => setDraft(value => ({ ...value, criteria: [...value.criteria, emptyCriterion()] }))}>Add category</ActionButton></div>
        {draft.criteria.map((criterion, index) => <fieldset className="provisioning-criterion" key={criterion.id ?? index}>
          <legend>Category {index + 1}</legend>
          <label><span>Category *</span><input required maxLength={64} value={criterion.category} onChange={event => updateCriterion(index, { category: event.target.value })} /></label>
          <label><span>Days from *</span><input required type="number" min="0" step="1" value={criterion.daysFrom} onChange={event => updateCriterion(index, { daysFrom: Number(event.target.value) })} /></label>
          <label><span>Days to</span><input type="number" min={criterion.daysFrom} step="1" value={criterion.daysTo ?? ''} onChange={event => updateCriterion(index, { daysTo: event.target.value === '' ? null : Number(event.target.value) })} /></label>
          <label><span>Provision rate (%) *</span><input required type="number" min="0" max="100" step="0.01" value={(criterion.rateBasisPoints / 100).toFixed(2)} onChange={event => updateCriterion(index, { rateBasisPoints: Math.round(Number(event.target.value) * 100) })} /></label>
          <div className="provisioning-form-field"><span>Liability ledger *</span><PopupSelect ariaLabel={`Category ${index + 1} liability ledger`} value={criterion.liabilityLedgerId} options={ledgerOptions('Liability')} onChange={liabilityLedgerId => updateCriterion(index, { liabilityLedgerId })} floatingMenu /></div>
          <div className="provisioning-form-field"><span>Expense ledger *</span><PopupSelect ariaLabel={`Category ${index + 1} expense ledger`} value={criterion.expenseLedgerId} options={ledgerOptions('Expense')} onChange={expenseLedgerId => updateCriterion(index, { expenseLedgerId })} floatingMenu /></div>
          <div className="provisioning-form-field"><span>Recovery income ledger *</span><PopupSelect ariaLabel={`Category ${index + 1} recovery income ledger`} value={criterion.incomeLedgerId} options={ledgerOptions('Income')} onChange={incomeLedgerId => updateCriterion(index, { incomeLedgerId })} floatingMenu /></div>
          {draft.criteria.length > 1 && <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setDraft(value => ({ ...value, criteria: value.criteria.filter((_, row) => row !== index) }))}>Remove category</ActionButton>}
        </fieldset>)}
      </form>
    </Modal>
  </>;
}
