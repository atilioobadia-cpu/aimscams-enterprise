import { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { ActionButton } from '../ui/ActionButton';
import { Modal } from '../ui/Modal';
import { useRouter } from '../routing/router';
import { ErrorState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import { SearchableSelect } from '../ui/SearchableSelect';
import { ProductSelectField } from './ProductSelectField';
import './ProductSettings.css';

type SavingsProductFormPageProps = { productId?: string };

const SAVINGS_TYPES = ['Savings', 'Current', 'Deposits', 'Fixed Deposits', 'Recurring Deposits'];
const PERMISSION_OPTIONS = ['Group.Member.Edit', 'Group.Member.View', 'Accountant', 'Admin', 'Auditor', 'Client', 'Teller'];

export default function SavingsProductFormPage({ productId }: SavingsProductFormPageProps) {
  const { navigate } = useRouter();
  const { show } = useToast();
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

  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!productId) { setLoading(false); return; }
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setLoadError(null);
    fetch(`/api/settings/savings-products/${productId}`, { credentials: 'include', signal: controller.signal })
      .then((r) => { if (!r.ok) throw new Error('Failed to load.'); return r.json(); })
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
      })
      .catch((err) => { if (!controller.signal.aborted) setLoadError(err instanceof Error ? err.message : 'Failed to load.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controllerRef.current?.abort();
  }, [productId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        name, type, description: description || null,
        minimumBalance: Number(minimumBalance),
        minimumTransactionAmount: Number(minimumTransactionAmount),
        maximumTransactionAmount: Number(maximumTransactionAmount),
        permission: permission || null,
        allowedAsGuarantor, allowedAsCollateral, primaryAccount,
        allowedMultipleAccounts, allowInterestPayout,
      };
      const url = productId ? `/api/settings/savings-products/${productId}` : '/api/settings/savings-products';
      const method = productId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method, credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to save.');
      }
      show(editing ? 'Savings product updated.' : 'Savings product created.', 'success');
      window.history.back();
    } catch (err) {
      show(err instanceof Error ? err.message : 'Failed to save.', 'error');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading…" />;
  if (loadError) return <ErrorState message={loadError} />;

  return (
      <Modal
        title={editing ? 'Edit savings product' : 'Create savings product'}
        open
        onClose={() => navigate('/settings/products')}
        className="product-wizard"
        footer={<><ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => navigate('/settings/products')}>Cancel</ActionButton><ActionButton type="submit" form="savings-product-form" icon={<Save />} className="button-primary" disabled={saving}>{saving ? <><span className="ui-spinner" aria-hidden="true" /> Saving…</> : 'Save'}</ActionButton></>}
      >
        <form id="savings-product-form" className="product-form" onSubmit={handleSubmit}>
          <fieldset>
            <legend>Details</legend>
            <label><span className="required-label-text">Name <span className="required-marker" aria-hidden="true">*</span></span><input value={name} onChange={(e) => setName(e.target.value)} required /></label>
            <ProductSelectField label="Type *" value={type} options={SAVINGS_TYPES} onChange={setType} />
            <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          </fieldset>
          <fieldset>
            <legend>Terms</legend>
            <label>Minimum Balance<input type="number" value={minimumBalance} onChange={(e) => setMinimumBalance(e.target.value)} /></label>
            <label>Minimum Transaction Amount<input type="number" value={minimumTransactionAmount} onChange={(e) => setMinimumTransactionAmount(e.target.value)} /></label>
            <label>Maximum Transaction Amount<input type="number" value={maximumTransactionAmount} onChange={(e) => setMaximumTransactionAmount(e.target.value)} /></label>
            <div className="product-form-field">
              <label htmlFor="permission">Permission</label>
              <SearchableSelect id="permission" options={PERMISSION_OPTIONS.map((p) => ({ value: p, label: p }))} value={permission} onChange={setPermission} aria-label="Permission" />
            </div>
            <label><input type="checkbox" checked={allowedAsGuarantor} onChange={(e) => setAllowedAsGuarantor(e.target.checked)} /> Allowed As Guarantor</label>
            <label><input type="checkbox" checked={allowedAsCollateral} onChange={(e) => setAllowedAsCollateral(e.target.checked)} /> Allowed As Collateral</label>
            <label><input type="checkbox" checked={primaryAccount} onChange={(e) => setPrimaryAccount(e.target.checked)} /> Primary Account</label>
            <label><input type="checkbox" checked={allowedMultipleAccounts} onChange={(e) => setAllowedMultipleAccounts(e.target.checked)} /> Allowed Multiple Accounts</label>
            <label><input type="checkbox" checked={allowInterestPayout} onChange={(e) => setAllowInterestPayout(e.target.checked)} /> Allow Interest Payout</label>
          </fieldset>
        </form>
      </Modal>
  );
}
