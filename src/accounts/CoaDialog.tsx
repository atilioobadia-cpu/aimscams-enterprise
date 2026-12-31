import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Save, X } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DialogShell } from '../ui/DialogShell';
import { PopupSelect } from '../ui/PopupSelect';
import { SearchableSelect } from '../ui/SearchableSelect';
import { DatePicker } from '../ui/DatePicker';
import { notify } from '../ui/notify';

type GroupOption = { id: string; name: string; code: string; groupType: string };
type Ledger = { id: string; name: string; code: string; groupId: string; description: string | null; openingBalanceMinorUnits?: number | null; openingBalanceDc?: string; openingDate?: string | null; bankCashAccountId?: string | null; reconciliation?: boolean; categoryId?: string | null; maturityDate?: string | null; notes?: string | null };
type OptionRecord = { id: string; name: string; code?: string | null; accountNumber?: string; type?: string };
type Props = { mode: 'group' | 'ledger'; groups: GroupOption[]; ledger?: Ledger; onClose: () => void; onCreated: () => void };

export default function CoaDialog({ mode, groups, ledger, onClose, onCreated }: Props) {
  const editing = Boolean(ledger);
  const [name, setName] = useState(ledger?.name ?? '');
  const [code, setCode] = useState(ledger?.code ?? '');
  const [groupType, setGroupType] = useState('');
  const [parentGroupId, setParentGroupId] = useState('');
  const [ledgerGroupId, setLedgerGroupId] = useState(ledger?.groupId ?? '');
  const [description, setDescription] = useState(ledger?.description ?? '');
  const [openingBalance, setOpeningBalance] = useState(ledger?.openingBalanceMinorUnits == null ? '' : (ledger.openingBalanceMinorUnits / 100).toFixed(2));
  const [openingBalanceDc, setOpeningBalanceDc] = useState(ledger?.openingBalanceDc ?? 'Debit');
  const [openingDate, setOpeningDate] = useState(ledger?.openingDate?.slice(0, 10) ?? '');
  const [bankCashAccountId, setBankCashAccountId] = useState(ledger?.bankCashAccountId ?? '');
  const [reconciliation, setReconciliation] = useState(ledger?.reconciliation ?? false);
  const [categoryId, setCategoryId] = useState(ledger?.categoryId ?? '');
  const [maturityDate, setMaturityDate] = useState(ledger?.maturityDate?.slice(0, 10) ?? '');
  const [notes, setNotes] = useState(ledger?.notes ?? '');
  const [bankAccounts, setBankAccounts] = useState<OptionRecord[]>([]);
  const [categories, setCategories] = useState<OptionRecord[]>([]);
  const [sortOrder, setSortOrder] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const title = mode === 'group' ? 'Add group' : editing ? 'Edit ledger' : 'Add ledger';

  useEffect(() => {
    if (mode !== 'ledger') return;
    const controller = new AbortController();
    void Promise.all([
      apiGet<OptionRecord[]>('/api/accounting/cash-bank-accounts', controller.signal),
      apiGet<OptionRecord[]>('/api/accounting/categories', controller.signal),
    ]).then(([accounts, categoryRows]) => {
      if (!controller.signal.aborted) { setBankAccounts(accounts); setCategories(categoryRows); }
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(isApiError(failure) ? failure.message : 'Could not load ledger options.');
    });
    return () => controller.abort();
  }, [mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (mode === 'group') {
        await apiSend('POST', '/api/accounting/groups', {
          name, code, groupType, parentGroupId: parentGroupId || null, sortOrder: Number(sortOrder),
        });
      } else {
        const amount = openingBalance.trim() ? Number(openingBalance) : null;
        if (amount !== null && (!Number.isFinite(amount) || amount < 0 || Math.round(amount * 100) > Number.MAX_SAFE_INTEGER)) {
          setError('Enter a valid non-negative opening balance.');
          return;
        }
        await apiSend(editing ? 'PUT' : 'POST', editing ? `/api/accounting/ledgers/${ledger?.id}` : '/api/accounting/ledgers', {
          name, code, groupId: ledgerGroupId, description: description || null,
          openingBalanceMinorUnits: amount === null ? null : Math.round(amount * 100),
          openingBalanceDc, openingDate: openingDate || null, bankCashAccountId: bankCashAccountId || null,
          reconciliation, categoryId: categoryId || null, maturityDate: maturityDate || null, notes: notes || null,
        });
      }
      notify.success({
        title: mode === 'group' ? 'Account group saved' : editing ? 'Ledger updated' : 'Ledger created',
        message: `${name.trim()} was saved successfully.`,
      });
      onCreated();
    } catch (failure) {
      const message = isApiError(failure) ? failure.message : 'Could not save this account.';
      setError(message);
      notify.error({ title: 'Account could not be saved', message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogShell
      title={title}
      open
      onClose={onClose}
      className="coa-editor"
      footer={(
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>Cancel</ActionButton>
          <ActionButton type="submit" form="coa-editor-form" icon={editing ? <Save /> : <Plus />} className="button-primary" disabled={saving || !name.trim() || (mode === 'ledger' && (!code.trim() || !ledgerGroupId)) || (mode === 'group' && !groupType)}>
            {saving ? 'Saving…' : editing ? 'Save changes' : mode === 'group' ? 'Create group' : 'Create ledger'}
          </ActionButton>
        </>
      )}
    >
      <form id="coa-editor-form" className="coa-form" onSubmit={(event) => void submit(event)}>
        {error && <p className="coa-form-error" role="alert">{error}</p>}
        <fieldset>
          <legend>{mode === 'group' ? 'Group details' : 'Ledger Details'}</legend>
          <label><span className="required-label-text">Name <span className="required-marker" aria-hidden="true">*</span></span><input className="input" value={name} maxLength={128} onChange={(event) => setName(event.target.value)} required /></label>
          <label><span className={mode === 'ledger' ? 'required-label-text' : undefined}>Code{mode === 'ledger' && <span className="required-marker" aria-hidden="true"> *</span>}</span><input className="input" value={code} maxLength={32} onChange={(event) => setCode(event.target.value)} required={mode === 'ledger'} /></label>
          {mode === 'group' ? (
            <>
              <PopupSelect ariaLabel="Group type" label="Group type *" value={groupType} options={[{ value: '', label: 'Select type' }, ...[
                { value: 'Asset', label: 'Asset' }, { value: 'Liability', label: 'Liability' }, { value: 'Equity', label: 'Equity' }, { value: 'Income', label: 'Income' }, { value: 'Expense', label: 'Expense' },
              ]]} onChange={setGroupType} floatingMenu />
              <span className="coa-field"><span>Parent group</span><SearchableSelect name="parentGroupId" aria-label="Parent group" value={parentGroupId} options={groups.map((group) => ({ value: group.id, label: `${group.code ? `${group.code} · ` : ''}${group.name}` }))} onChange={setParentGroupId} placeholder="No parent group" /></span>
              <label><span>Sort order</span><input className="input" type="number" min="0" max="100000" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} /></label>
            </>
          ) : (
            <>
              <span className="coa-field"><span className="required-label-text">Parent group <span className="required-marker" aria-hidden="true">*</span></span><SearchableSelect name="ledgerGroupId" aria-label="Parent group" value={ledgerGroupId} options={groups.map((group) => ({ value: group.id, label: `${group.code ? `${group.code} · ` : ''}${group.name}` }))} onChange={setLedgerGroupId} /></span>
              <label><span>Opening Balance (TZS)</span><input className="input" type="number" min="0" step="0.01" value={openingBalance} onChange={(event) => setOpeningBalance(event.target.value)} /></label>
              <PopupSelect ariaLabel="Opening Balance DC" label="Opening Balance DC" value={openingBalanceDc} options={[{ value: 'Debit', label: 'Debit' }, { value: 'Credit', label: 'Credit' }]} onChange={setOpeningBalanceDc} floatingMenu />
              <span className="coa-field"><span>Opening Date</span><DatePicker name="openingDate" value={openingDate} onChange={setOpeningDate} ariaLabel="Opening Date" /></span>
              <span className="coa-field"><span>Bank or cash account</span><SearchableSelect name="bankCashAccountId" aria-label="Bank or cash account" value={bankCashAccountId} options={bankAccounts.map((account) => ({ value: account.id, label: `${account.accountNumber ? `${account.accountNumber} · ` : ''}${account.name}` }))} onChange={setBankCashAccountId} /></span>
              <label className="coa-check"><input type="checkbox" checked={reconciliation} onChange={(event) => setReconciliation(event.target.checked)} />Reconciliation</label>
              <span className="coa-field"><span>Category</span><SearchableSelect name="categoryId" aria-label="Category" value={categoryId} options={categories.map((category) => ({ value: category.id, label: `${category.code ? `${category.code} · ` : ''}${category.name}` }))} onChange={setCategoryId} /></span>
              <span className="coa-field"><span>Maturity Date</span><DatePicker name="maturityDate" value={maturityDate} onChange={setMaturityDate} ariaLabel="Maturity Date" /></span>
              <label className="coa-field-full"><span>Notes</span><textarea className="input" value={notes} maxLength={2048} onChange={(event) => setNotes(event.target.value)} /></label>
              <label className="coa-field-full"><span>Description</span><textarea className="input" value={description} maxLength={512} onChange={(event) => setDescription(event.target.value)} /></label>
            </>
          )}
        </fieldset>
      </form>
    </DialogShell>
  );
}
