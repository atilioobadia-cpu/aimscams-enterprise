import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Send, X } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { getPostingOptions, newIdempotencyKey, type PostingOptions } from '../api/transactions';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { PopupSelect } from '../ui/PopupSelect';
import { SearchableSelect } from '../ui/SearchableSelect';
import { notify } from '../ui/notify';
import '../client-preview-dialog.css';

type Props = { onClose: () => void };

type ShareAccountRow = {
  id: string;
  accountNumber: string;
  clientId: string;
  shareProductId?: string | null;
  units: number;
  totalPaidMinorUnits: number;
  status: string;
};

type ShareProductRow = {
  id: string;
  name: string;
  parValueMinorUnits: number;
  minimumUnits: number;
  maximumUnits: number;
  isActive: boolean;
};

type SavingsAccountRow = {
  id: string;
  accountNumber: string;
  accountName?: string | null;
  clientId: string;
  status: string;
};

const sections = ['Account & client information', 'Transaction details'];

function formatTzs(minorUnits: number): string {
  return `TZS ${(minorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function SharesDepositDialog({ onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [keyboardFocus, setKeyboardFocus] = useState(true);
  const [stepError, setStepError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [shareAccounts, setShareAccounts] = useState<ShareAccountRow[]>([]);
  const [shareProducts, setShareProducts] = useState<ShareProductRow[]>([]);
  const [savingsAccounts, setSavingsAccounts] = useState<SavingsAccountRow[]>([]);
  const [postingOptions, setPostingOptions] = useState<PostingOptions | null>(null);

  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [unitsText, setUnitsText] = useState('');
  const [fundingMode, setFundingMode] = useState<'CASH' | 'SAVINGS'>('CASH');
  const [cashLedgerId, setCashLedgerId] = useState('');
  const [savingsAccountId, setSavingsAccountId] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayIso);
  const [narration, setNarration] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    Promise.all([
      apiGet<ShareAccountRow[]>('/api/share-accounts', controller.signal),
      apiGet<ShareProductRow[]>('/api/share-products', controller.signal),
      apiGet<SavingsAccountRow[]>('/api/access/savings-accounts', controller.signal).catch(() => []),
      getPostingOptions(controller.signal),
    ])
      .then(([accounts, products, savings, options]) => {
        if (controller.signal.aborted) return;
        setShareAccounts(Array.isArray(accounts) ? accounts : []);
        setShareProducts(Array.isArray(products) ? products : []);
        setSavingsAccounts(Array.isArray(savings) ? savings : []);
        setPostingOptions(options);
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setLoadError(isApiError(cause) ? cause.message : 'Could not load share accounts and posting ledgers.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const selectedAccount = useMemo(
    () => shareAccounts.find((account) => account.id === selectedAccountId) ?? null,
    [shareAccounts, selectedAccountId],
  );
  const selectedProduct = useMemo(
    () => shareProducts.find((product) => product.id === selectedAccount?.shareProductId) ?? null,
    [shareProducts, selectedAccount],
  );
  const parsedUnits = useMemo(() => {
    const n = Number(unitsText.trim());
    return Number.isInteger(n) && n > 0 ? n : 0;
  }, [unitsText]);
  const computedAmountMinorUnits = selectedProduct && parsedUnits > 0
    ? parsedUnits * selectedProduct.parValueMinorUnits
    : 0;

  const accountOptions = useMemo(
    () => shareAccounts
      .filter((account) => account.status.toUpperCase() === 'ACTIVE')
      .map((account) => {
        const product = shareProducts.find((p) => p.id === account.shareProductId);
        return {
          value: account.id,
          label: `${account.accountNumber}${product ? ` · ${product.name}` : ' · Unlinked product'} (${account.units} units)`,
        };
      }),
    [shareAccounts, shareProducts],
  );

  const cashLedgerOptions = useMemo(
    () => (postingOptions?.ledgers ?? [])
      .filter((ledger) => ledger.groupType === 'Assets' || ledger.groupType === 'Asset')
      .map((ledger) => ({ value: ledger.id, label: ledger.code ? `${ledger.code} · ${ledger.name}` : ledger.name })),
    [postingOptions],
  );

  const memberSavingsOptions = useMemo(
    () => savingsAccounts
      .filter((account) => selectedAccount && account.clientId === selectedAccount.clientId && account.status.toLowerCase() === 'active')
      .map((account) => ({
        value: account.id,
        label: `${account.accountNumber}${account.accountName ? ` · ${account.accountName}` : ''}`,
      })),
    [savingsAccounts, selectedAccount],
  );

  function closePreview() {
    dialogRef.current?.close();
    onClose();
  }

  function advanceStep() {
    if (!selectedAccountId) {
      setStepError('Select an active share account before continuing.');
      return;
    }
    if (!selectedProduct) {
      setStepError('Link this share account to an active share product before purchasing shares.');
      return;
    }
    setStepError('');
    setStep(1);
  }

  async function submitPurchase() {
    if (!selectedAccount || !selectedProduct) {
      setStepError('Select a valid share account linked to an active share product.');
      return;
    }
    if (parsedUnits <= 0) {
      setStepError('Enter a positive whole number of share units.');
      return;
    }
    if (fundingMode === 'CASH' && !cashLedgerId) {
      setStepError('Select the cash or bank ledger receiving the share payment.');
      return;
    }
    if (fundingMode === 'SAVINGS' && !savingsAccountId) {
      setStepError('Select the member savings account funding this share purchase.');
      return;
    }
    if (!transactionDate) {
      setStepError('Select a valid value date.');
      return;
    }

    setSaving(true);
    setStepError('');
    try {
      await apiSend('POST', `/api/share-accounts/${encodeURIComponent(selectedAccount.id)}/purchase`, {
        units: parsedUnits,
        amountMinorUnits: computedAmountMinorUnits,
        cashLedgerId: fundingMode === 'CASH' ? cashLedgerId : null,
        savingsAccountId: fundingMode === 'SAVINGS' ? savingsAccountId : null,
        sourceReference: referenceNo.trim() || undefined,
        valueDate: transactionDate,
        idempotencyKey: newIdempotencyKey('share-purchase'),
        narration: narration.trim() || undefined,
      });
      notify.success({
        title: 'Share purchase submitted',
        message: 'Share purchase submitted for independent checker approval.',
      });
      closePreview();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Share purchase could not be submitted.';
      setStepError(message);
      notify.error({ title: 'Share purchase failed', message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialogRef} className={`client-preview-dialog client-form-dialog${keyboardFocus ? ' keyboard-focus' : ''}`} aria-labelledby="shares-deposit-title"
      onPointerDownCapture={() => setKeyboardFocus(false)}
      onKeyDownCapture={(event) => { if (event.key === 'Tab') setKeyboardFocus(true); }}
      onCancel={(event) => { event.preventDefault(); if (!saving) closePreview(); }}>
      <div className="client-preview-header">
        <h2 id="shares-deposit-title">Shares deposit</h2>
        <button type="button" className="client-preview-close" onClick={closePreview} disabled={saving} aria-label="Close" title="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        <p role="status" className="client-preview-progress">Section {step + 1} of {sections.length}: {sections[step]}</p>
        {loadError && <p className="form-error" role="alert">{loadError}</p>}
        <fieldset className="client-preview-fields" hidden={step !== 0}>
          <legend>Account & client information</legend>
          <div className="client-preview-field">
            <span className="required-label-text">Share account <span className="required-marker" aria-hidden="true">*</span></span>
            <SearchableSelect
              aria-label="Share account"
              value={selectedAccountId}
              options={accountOptions}
              onChange={(value) => {
                setSelectedAccountId(value);
                setSavingsAccountId('');
              }}
              placeholder={loading ? 'Loading share accounts…' : 'Search active share account'}
              disabled={loading || saving}
              emptyMessage="No active share accounts available"
            />
          </div>
          {selectedAccount && (
            <p className="client-preview-note" role="status">
              Current holding: {selectedAccount.units} units ({formatTzs(selectedAccount.totalPaidMinorUnits)})
              {selectedProduct ? ` · Par value: ${formatTzs(selectedProduct.parValueMinorUnits)} per unit.` : ' · No active share product linked.'}
            </p>
          )}
        </fieldset>
        <fieldset className="client-preview-fields" hidden={step !== 1}>
          <legend>Transaction details</legend>
          <label>
            <span className="required-label-text">Share units <span className="required-marker" aria-hidden="true">*</span></span>
            <input type="number" min="1" step="1" value={unitsText} onChange={(e) => setUnitsText(e.target.value)} disabled={saving} required />
          </label>
          <p className="client-preview-note" role="status">
            Total purchase amount: <strong>{formatTzs(computedAmountMinorUnits)}</strong>
          </p>
          <div className="client-preview-field">
            <span className="required-label-text">Funding source <span className="required-marker" aria-hidden="true">*</span></span>
            <PopupSelect
              ariaLabel="Funding source"
              value={fundingMode}
              options={[
                { value: 'CASH', label: 'Cash or Bank ledger' },
                { value: 'SAVINGS', label: 'Member savings account' },
              ]}
              onChange={(value) => setFundingMode(value === 'SAVINGS' ? 'SAVINGS' : 'CASH')}
              disabled={saving}
              floatingMenu
            />
          </div>
          {fundingMode === 'CASH' ? (
            <div className="client-preview-field">
              <span className="required-label-text">Cash or bank ledger <span className="required-marker" aria-hidden="true">*</span></span>
              <PopupSelect
                ariaLabel="Cash or bank ledger"
                value={cashLedgerId}
                options={[{ value: '', label: 'Select ledger' }, ...cashLedgerOptions]}
                onChange={setCashLedgerId}
                disabled={saving}
                floatingMenu
              />
            </div>
          ) : (
            <div className="client-preview-field">
              <span className="required-label-text">Member savings account <span className="required-marker" aria-hidden="true">*</span></span>
              <PopupSelect
                ariaLabel="Member savings account"
                value={savingsAccountId}
                options={[{ value: '', label: 'Select savings account' }, ...memberSavingsOptions]}
                onChange={setSavingsAccountId}
                disabled={saving}
                floatingMenu
              />
            </div>
          )}
          <label>Reference number<input type="text" value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} disabled={saving} /></label>
          <label htmlFor="shares-transaction-date">Transaction date<DatePicker id="shares-transaction-date" value={transactionDate} onChange={setTransactionDate} disabled={saving} /></label>
          <label>Narration<input type="text" value={narration} onChange={(e) => setNarration(e.target.value)} disabled={saving} /></label>
        </fieldset>
        <div className="client-preview-actions">
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={closePreview}>Cancel</ActionButton>
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" disabled={step === 0 || saving} onClick={() => setStep(step - 1)}>Back</ActionButton>
          {step === 0 ? (
            <ActionButton type="button" icon={<ArrowRight />} iconPosition="end" className="button-primary" disabled={loading || !selectedAccountId} onClick={advanceStep}>Next</ActionButton>
          ) : (
            <ActionButton type="button" icon={<Send />} className="button-primary" disabled={saving || parsedUnits <= 0} onClick={() => { void submitPurchase(); }}>
              {saving ? 'Submitting…' : 'Submit for Approval'}
            </ActionButton>
          )}
        </div>
      </div>
      {stepError && <div className="step-validation-backdrop" role="alertdialog" aria-modal="true" aria-label="Validation error"><div className="step-validation-dialog"><span className="step-validation-icon" aria-hidden="true">!</span><p>{stepError}</p><button type="button" className="button-primary" onClick={() => setStepError('')}>Close</button></div></div>}
    </dialog>
  );
}
