import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';

type GroupOption = { id: string; name: string; code: string; groupType: string };
type Props = { mode: 'group' | 'ledger'; groups: GroupOption[]; onClose: () => void; onCreated: () => void };

export default function CoaDialog({ mode, groups, onClose, onCreated }: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [groupType, setGroupType] = useState('');
  const [parentGroupId, setParentGroupId] = useState('');
  const [ledgerGroupId, setLedgerGroupId] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const title = mode === 'group' ? 'Add group' : 'Add ledger';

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
        await apiSend('POST', '/api/accounting/ledgers', {
          name, code, groupId: ledgerGroupId, description: description || null,
        });
      }
      onCreated();
    } catch (failure) {
      setError(isApiError(failure) ? failure.message : 'Could not save this account.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={title}
      open
      onClose={onClose}
      className="coa-editor"
      footer={(
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>Cancel</ActionButton>
          <ActionButton type="submit" form="coa-editor-form" icon={<Plus />} className="button-primary" disabled={saving || !name.trim() || (mode === 'ledger' && (!code.trim() || !ledgerGroupId)) || (mode === 'group' && !groupType)}>
            {saving ? 'Saving…' : mode === 'group' ? 'Create group' : 'Create ledger'}
          </ActionButton>
        </>
      )}
    >
      <form id="coa-editor-form" className="coa-form" onSubmit={(event) => void submit(event)}>
        {error && <p className="coa-form-error" role="alert">{error}</p>}
        <fieldset>
          <legend>{mode === 'group' ? 'Group details' : 'Ledger details'}</legend>
          <label>Name *<input className="input" value={name} maxLength={128} onChange={(event) => setName(event.target.value)} required /></label>
          <label>Code{mode === 'ledger' ? ' *' : ''}<input className="input" value={code} maxLength={32} onChange={(event) => setCode(event.target.value)} required={mode === 'ledger'} /></label>
          {mode === 'group' ? (
            <>
              <PopupSelect ariaLabel="Group type" label="Group type *" value={groupType} options={[{ value: '', label: 'Select type' }, ...[
                { value: 'Asset', label: 'Asset' }, { value: 'Liability', label: 'Liability' }, { value: 'Equity', label: 'Equity' }, { value: 'Income', label: 'Income' }, { value: 'Expense', label: 'Expense' },
              ]]} onChange={setGroupType} floatingMenu />
              <PopupSelect ariaLabel="Parent group" label="Parent group" value={parentGroupId} options={[{ value: '', label: 'No parent group' }, ...groups.map((group) => ({ value: group.id, label: `${group.code ? `${group.code} · ` : ''}${group.name}` }))]} onChange={setParentGroupId} floatingMenu />
              <label>Sort order<input className="input" type="number" min="0" max="100000" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} /></label>
            </>
          ) : (
            <>
              <PopupSelect ariaLabel="Parent group" label="Group *" value={ledgerGroupId} options={[{ value: '', label: 'Select group' }, ...groups.map((group) => ({ value: group.id, label: `${group.code ? `${group.code} · ` : ''}${group.name}` }))]} onChange={setLedgerGroupId} floatingMenu />
              <label className="coa-field-full">Description<textarea className="input" value={description} maxLength={512} onChange={(event) => setDescription(event.target.value)} /></label>
            </>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}
