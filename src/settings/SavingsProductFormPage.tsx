import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, PiggyBank, Plus, Save, Trash2, X } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { ActionButton } from '../ui/ActionButton';
import { useRouter } from '../routing/router';
import { ErrorState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import { PopupSelect, type PopupSelectOption } from '../ui/PopupSelect';
import { listCoaLedgers, type CoaLedger } from './accounting-settings';
import { ProductSelectField } from './ProductSelectField';
import './ProductSettings.css';

type SavingsProductFormPageProps = { productId?: string };

type ChargeDraft = {
  key: string;
  transactionType: string;
  chargeName: string;
  occurance: string;
  chargeFeeType: string;
  componentType: string;
  value: string;
};

const SAVINGS_TYPES = ['Savings', 'Current', 'Deposits', 'Fixed Deposits', 'Recurring Deposits'];
const PERMISSION_OPTIONS = ['Group.Member.Edit', 'Group.Member.View', 'Accountant', 'Admin', 'Auditor', 'Client', 'Teller'];
const TRANSACTION_TYPES = ['Contribution', 'PayOut'];
const CHARGE_NAMES: Record<string, string[]> = {
  Contribution: ['LOAN MANAGEMENT FEE', 'INSURANCE', 'LOAN RESTRUCTURING FEE', 'LOAN PENALTY'],
  PayOut: ['LOAN PENALTY'],
};
const OCCURANCE_OPTIONS = [
  { value: 'FirstTransaction', label: 'First Transaction' },
  { value: 'EveryTransaction', label: 'Every Transaction' },
];
const FEE_TYPE_OPTIONS = ['Fixed', 'Percentage'];
const COMPONENT_TYPE_OPTIONS = ['Expression', 'Fixed'];

function textOptions(values: readonly string[], placeholder: string): PopupSelectOption[] {
  return [{ value: '', label: placeholder }, ...values.map((value) => ({ value, label: value }))];
}

function includeCurrent(current: string, options: PopupSelectOption[]): PopupSelectOption[] {
  return current && !options.some((option) => option.value === current)
    ? [{ value: current, label: current }, ...options]
    : options;
}

function toChargeDraft(charge: Partial<ChargeDraft> | undefined, index: number): ChargeDraft {
  const transactionType = charge?.transactionType || 'Contribution';
  return {
    key: charge?.key || `charge-${index}-${Math.random().toString(36).slice(2)}`,
    transactionType,
    chargeName: charge?.chargeName || CHARGE_NAMES[transactionType]?.[0] || '',
    occurance: charge?.occurance || 'FirstTransaction',
    chargeFeeType: charge?.chargeFeeType || 'Fixed',
    componentType: charge?.componentType || 'Fixed',
    value: charge?.value ?? '0',
  };
}

export default function SavingsProductFormPage({ productId }: SavingsProductFormPageProps) {
  const { navigate } = useRouter();
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const editing = Boolean(productId);
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [type, setType] = useState('Savings');
  const [description, setDescription] = useState('');
  const [minimumBalance, setMinimumBalance] = useState('0');
  const [minimumTransactionAmount, setMinimumTransactionAmount] = useState('0');
  const [maximumTransactionAmount, setMaximumTransactionAmount] = useState('0');
  const [permission, setPermission] = useState('');
  const [allowedAsGuarantor, setAllowedAsGuarantor] = useState(true);
  const [allowedAsCollateral, setAllowedAsCollateral] = useState(true);
  const [primaryAccount, setPrimaryAccount] = useState(false);
  const [allowedMultipleAccounts, setAllowedMultipleAccounts] = useState(false);
  const [allowInterestPayout, setAllowInterestPayout] = useState(false);
  const [accountName, setAccountName] = useState('');
  const [generalLedgerCode, setGeneralLedgerCode] = useState('');
  const [interestPayoutAccountName, setInterestPayoutAccountName] = useState('');
  const [interestPayoutGeneralLedgerCode, setInterestPayoutGeneralLedgerCode] = useState('');
  const [addChargesOnTransfer, setAddChargesOnTransfer] = useState(false);
  const [charges, setCharges] = useState<ChargeDraft[]>([]);
  const [ledgers, setLedgers] = useState<CoaLedger[]>([]);
  const [ledgersLoading, setLedgersLoading] = useState(true);
  const [ledgersError, setLedgersError] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!productId) {
      setLoading(false);
      return;
    }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setLoadError(null);
    fetch(`/api/settings/savings-products/${productId}`, { credentials: 'include', signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Failed to load.');
        return response.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        setName(data.name || '');
        setType(data.type || 'Savings');
        setDescription(data.description || '');
        setMinimumBalance(String(data.minimumBalance ?? 0));
        setMinimumTransactionAmount(String(data.minimumTransactionAmount ?? 0));
        setMaximumTransactionAmount(String(data.maximumTransactionAmount ?? 0));
        setPermission(data.permission || '');
        setAllowedAsGuarantor(data.allowedAsGuarantor ?? true);
        setAllowedAsCollateral(data.allowedAsCollateral ?? true);
        setPrimaryAccount(data.primaryAccount ?? false);
        setAllowedMultipleAccounts(data.allowedMultipleAccounts ?? false);
        setAllowInterestPayout(data.allowInterestPayout ?? false);
        setAccountName(data.accountName || '');
        setGeneralLedgerCode(data.generalLedgerCode || '');
        setInterestPayoutAccountName(data.interestPayoutAccountName || '');
        setInterestPayoutGeneralLedgerCode(data.interestPayoutGeneralLedgerCode || '');
        setAddChargesOnTransfer(data.addChargesOnTransfer ?? false);
        const loadedCharges = Array.isArray(data.charges) ? data.charges : [];
        setCharges(loadedCharges.map((charge: Partial<ChargeDraft>, index: number) => toChargeDraft(charge, index)));
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Failed to load.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controllerRef.current?.abort();
  }, [productId]);

  useEffect(() => {
    const controller = new AbortController();
    setLedgersLoading(true);
    listCoaLedgers('', controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setLedgers(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLedgersError('Ledger options could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLedgersLoading(false);
      });
    return () => controller.abort();
  }, []);

  const ledgerNames = [...new Set(ledgers.map((ledger) => ledger.name))].sort();
  const accountNameOptions = [
    { value: '', label: ledgersLoading ? 'Loading ledgers…' : ledgerNames.length ? 'Select an account name' : 'No ledgers available' },
    ...includeCurrent(accountName, textOptions(ledgerNames, 'Select an account name').slice(1)),
  ];
  const interestPayoutOptions = [
    { value: '', label: ledgersLoading ? 'Loading ledgers…' : ledgerNames.length ? 'Select an account name' : 'No ledgers available' },
    ...includeCurrent(interestPayoutAccountName, textOptions(ledgerNames, 'Select an account name').slice(1)),
  ];
  const canSave = Boolean(name.trim() && type && accountName.trim() && generalLedgerCode.trim()) && !saving;

  function selectAccountName(value: string) {
    setAccountName(value);
    setGeneralLedgerCode(ledgers.find((ledger) => ledger.name === value)?.code ?? '');
  }

  function selectInterestPayoutAccountName(value: string) {
    setInterestPayoutAccountName(value);
    setInterestPayoutGeneralLedgerCode(ledgers.find((ledger) => ledger.name === value)?.code ?? '');
  }

  function addCharge() {
    setCharges((current) => [...current, toChargeDraft(undefined, current.length)]);
  }

  function removeCharge(key: string) {
    setCharges((current) => current.filter((charge) => charge.key !== key));
  }

  function updateCharge(index: number, patch: Partial<ChargeDraft>) {
    setCharges((current) => current.map((charge, chargeIndex) => {
      if (chargeIndex !== index) return charge;
      const next = { ...charge, ...patch };
      if (patch.transactionType && patch.transactionType !== charge.transactionType) {
        next.chargeName = CHARGE_NAMES[patch.transactionType]?.[0] ?? '';
      }
      return next;
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        type,
        description: description.trim() || null,
        minimumBalance: Number(minimumBalance || 0),
        minimumTransactionAmount: Number(minimumTransactionAmount || 0),
        maximumTransactionAmount: Number(maximumTransactionAmount || 0),
        permission: permission || null,
        allowedAsGuarantor,
        allowedAsCollateral,
        primaryAccount,
        allowedMultipleAccounts,
        allowInterestPayout,
        accountName: accountName.trim(),
        generalLedgerCode: generalLedgerCode.trim(),
        interestPayoutAccountName: interestPayoutAccountName.trim() || null,
        interestPayoutGeneralLedgerCode: interestPayoutGeneralLedgerCode.trim() || null,
        addChargesOnTransfer,
        charges: charges
          .filter((charge) => charge.chargeName)
          .map((charge) => ({
            transactionType: charge.transactionType,
            chargeName: charge.chargeName,
            occurance: charge.occurance,
            chargeFeeType: charge.chargeFeeType,
            componentType: charge.componentType,
            value: charge.value,
          })),
      };
      const url = productId ? `/api/settings/savings-products/${productId}` : '/api/settings/savings-products';
      const response = await fetch(url, {
        method: productId ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || 'Failed to save.');
      }
      show(editing ? 'Savings product updated.' : 'Savings product created.', 'success');
      window.history.back();
    } catch (error) {
      show(error instanceof Error ? error.message : 'Failed to save.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading…" />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
    <section className="pw-page" aria-labelledby="savings-product-title" aria-busy={saving}>
      <header className="pw-header-card">
        <h1 id="savings-product-title" className="pw-header-title">
          <PiggyBank size={22} className="pw-header-icon" aria-hidden="true" />
          <span>{editing ? 'Edit Savings Product' : 'Create Savings Product'}</span>
        </h1>
        <button type="button" className="pw-back-btn" disabled={saving} onClick={() => navigate('/settings/products')}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </header>

      <form id="savings-product-form" onSubmit={handleSubmit}>
        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Details</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field"><span className="required-label-text">Name <span className="required-marker" aria-hidden="true">*</span></span><input value={name} onChange={(event) => setName(event.target.value)} required /></label>
              <ProductSelectField label="Type *" value={type} options={SAVINGS_TYPES} onChange={setType} />
              <label className="pw-field pw-field-full"><span>Description</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Terms</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <label className="pw-field"><span>Minimum Balance</span><input type="number" value={minimumBalance} onChange={(event) => setMinimumBalance(event.target.value)} /></label>
              <label className="pw-field"><span>Minimum Transaction Amount</span><input type="number" value={minimumTransactionAmount} onChange={(event) => setMinimumTransactionAmount(event.target.value)} /></label>
              <label className="pw-field"><span>Maximum Transaction Amount</span><input type="number" value={maximumTransactionAmount} onChange={(event) => setMaximumTransactionAmount(event.target.value)} /></label>
              <div className="product-form-field">
                <PopupSelect label="Permission" ariaLabel="Permission" value={permission} options={textOptions(PERMISSION_OPTIONS, 'Select a permission')} onChange={setPermission} floatingMenu />
              </div>
              <div className="pw-checkbox-grid">
                <label className="pw-checkbox-item"><input type="checkbox" checked={allowedAsGuarantor} onChange={(event) => setAllowedAsGuarantor(event.target.checked)} /> Allowed As Guarantor</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={allowedAsCollateral} onChange={(event) => setAllowedAsCollateral(event.target.checked)} /> Allowed As Collateral</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={primaryAccount} onChange={(event) => setPrimaryAccount(event.target.checked)} /> Primary Account</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={allowedMultipleAccounts} onChange={(event) => setAllowedMultipleAccounts(event.target.checked)} /> Allowed Multiple Accounts</label>
                <label className="pw-checkbox-item"><input type="checkbox" checked={allowInterestPayout} onChange={(event) => setAllowInterestPayout(event.target.checked)} /> Allow Interest Payout</label>
              </div>
            </div>
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header">
            <h2 className="pw-section-card-title">Saving Product Charges</h2>
            <button type="button" className="pw-inline-btn" onClick={addCharge}>
              <Plus size={14} aria-hidden="true" /> Add charge
            </button>
          </header>
          <div className="pw-section-card-body">
            <label className="pw-checkbox-field"><input type="checkbox" checked={addChargesOnTransfer} onChange={(event) => setAddChargesOnTransfer(event.target.checked)} /> <span>Add Charges On Transfer</span></label>
            {charges.length === 0 ? (
              <p className="pw-muted-note">No product charges added yet.</p>
            ) : (
              charges.map((charge, index) => {
                const chargeNameOptions = textOptions(CHARGE_NAMES[charge.transactionType] ?? [], 'Select a charge name');
                if (charge.chargeName && !chargeNameOptions.some((option) => option.value === charge.chargeName)) {
                  chargeNameOptions.push({ value: charge.chargeName, label: charge.chargeName });
                }
                const valueLabel = charge.chargeFeeType === 'Percentage' ? 'Value (%)' : 'Value';
                return (
                  <div className="pw-charge-card" key={charge.key}>
                    <div className="product-form-field">
                      <PopupSelect label="Transaction Type" ariaLabel={`Transaction type ${index + 1}`} value={charge.transactionType} options={textOptions(TRANSACTION_TYPES, 'Select a transaction type')} onChange={(value) => updateCharge(index, { transactionType: value })} floatingMenu />
                    </div>
                    <div className="product-form-field">
                      <PopupSelect label="Charge Name" ariaLabel={`Charge name ${index + 1}`} value={charge.chargeName} options={chargeNameOptions} onChange={(value) => updateCharge(index, { chargeName: value })} floatingMenu />
                    </div>
                    <div className="product-form-field">
                      <PopupSelect label="Occurance" ariaLabel={`Occurance ${index + 1}`} value={charge.occurance} options={[{ value: '', label: 'Select an occurance' }, ...OCCURANCE_OPTIONS]} onChange={(value) => updateCharge(index, { occurance: value })} floatingMenu />
                    </div>
                    <div className="product-form-field">
                      <PopupSelect label="Charge Fee Type" ariaLabel={`Charge fee type ${index + 1}`} value={charge.chargeFeeType} options={textOptions(FEE_TYPE_OPTIONS, 'Select a fee type')} onChange={(value) => updateCharge(index, { chargeFeeType: value })} floatingMenu />
                    </div>
                    <div className="product-form-field">
                      <PopupSelect label="Component Type" ariaLabel={`Component type ${index + 1}`} value={charge.componentType} options={textOptions(COMPONENT_TYPE_OPTIONS, 'Select a component type')} onChange={(value) => updateCharge(index, { componentType: value })} floatingMenu />
                    </div>
                    <label className="pw-field">
                      <span>{valueLabel}</span>
                      <input aria-label={`${valueLabel} ${index + 1}`} value={charge.value} onChange={(event) => updateCharge(index, { value: event.target.value })} />
                    </label>
                    <div className="pw-charge-card-actions" style={{ gridColumn: '1 / -1' }}>
                      <button type="button" className="pw-icon-btn" aria-label={`Remove charge ${index + 1}`} title={`Remove charge ${index + 1}`} onClick={() => removeCharge(charge.key)}>
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
            {ledgersError && <p className="pw-alert" role="alert">{ledgersError}</p>}
          </div>
        </section>

        <section className="pw-section-card">
          <header className="pw-section-card-header"><h2 className="pw-section-card-title">Accounting</h2></header>
          <div className="pw-section-card-body">
            <div className="pw-grid-2">
              <div className="product-form-field">
                <PopupSelect label="Account Name *" ariaLabel="Account name" value={accountName} options={accountNameOptions} onChange={selectAccountName} disabled={ledgersLoading} floatingMenu />
              </div>
              <label className="pw-field"><span className="required-label-text">General Ledger Code <span className="required-marker" aria-hidden="true">*</span></span><input value={generalLedgerCode} onChange={(event) => setGeneralLedgerCode(event.target.value)} required /></label>
              <div className="product-form-field">
                <PopupSelect label="Interest Payout Account Name" ariaLabel="Interest Payout Account Name" value={interestPayoutAccountName} options={interestPayoutOptions} onChange={selectInterestPayoutAccountName} disabled={ledgersLoading} floatingMenu />
              </div>
              <label className="pw-field"><span>Interest Payout General Ledger Code</span><input value={interestPayoutGeneralLedgerCode} onChange={(event) => setInterestPayoutGeneralLedgerCode(event.target.value)} /></label>
            </div>
          </div>
        </section>

        <footer className="pw-footer-card">
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => navigate('/settings/products')}>Cancel</ActionButton>
          <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={!canSave}>
            {saving ? <><span className="ui-spinner ui-spinner--inline" aria-hidden="true" /> Saving…</> : 'Save'}
          </ActionButton>
        </footer>
      </form>
    </section>
  );
}
