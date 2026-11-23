import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';

type Props = { mode: 'group' | 'ledger'; onClose: () => void };

const groupOptions = [
  { value: 'Assets', label: 'Assets' },
  { value: 'Liabilities and Owners Equity', label: 'Liabilities and Owners Equity' },
  { value: 'Capital Account', label: 'Capital Account' },
  { value: 'Incomes', label: 'Incomes' },
  { value: 'Expenses', label: 'Expenses' },
];

export default function CoaDialog({ mode, onClose }: Props) {
  const [groupType, setGroupType] = useState('');
  const [ledgerGroup, setLedgerGroup] = useState('');
  const title = mode === 'group' ? 'Add group' : 'Add ledger';

  return (
    <Modal
      title={title}
      open
      onClose={onClose}
      footer={(
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Plus />} className="button-primary" disabled title="Saving is unavailable until the chart of accounts API is connected">Create unavailable</ActionButton>
        </>
      )}
    >
      {mode === 'group' ? (
        <fieldset className="loan-application-fields">
          <legend>Group details</legend>
          <label>Name *<input type="text" required /></label>
          <label>Code<input type="text" /></label>
          <PopupSelect ariaLabel="Group type" label="Group type *" value={groupType} options={[{ value: '', label: 'Select type' }, ...[
            { value: 'Asset', label: 'Asset' }, { value: 'Liability', label: 'Liability' }, { value: 'Equity', label: 'Equity' }, { value: 'Income', label: 'Income' }, { value: 'Expense', label: 'Expense' },
          ]]} onChange={setGroupType} floatingMenu />
          <label>Parent group<input type="text" /></label>
          <label>Sort order<input type="number" defaultValue="0" /></label>
        </fieldset>
      ) : (
        <fieldset className="loan-application-fields">
          <legend>Ledger details</legend>
          <label>Name *<input type="text" required /></label>
          <label>Code *<input type="text" required /></label>
          <PopupSelect ariaLabel="Parent group" label="Group *" value={ledgerGroup} options={[{ value: '', label: 'Select group' }, ...groupOptions]} onChange={setLedgerGroup} floatingMenu />
          <label>Description<input type="text" /></label>
        </fieldset>
      )}
    </Modal>
  );
}
