import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, ArrowLeftRight, Coins, PackagePlus, Plus, RefreshCw, Undo2 } from 'lucide-react';
import { apiGet, apiGetCached, apiSend, isApiError } from '../api/client';
import { getPostingOptions, newIdempotencyKey, type PostingOptions } from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { PageHeader } from '../ui/PageHeader';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { SearchableSelect } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import SharesDepositDialog from './SharesDepositDialog';
import '../settings/branches.css';
import './account-forms.css';

type ShareTab = 'accounts' | 'products' | 'dividends';

type ShareAccountRow = {
  id: string;
  branchId: string | null;
  shareProductId: string | null;
  clientId: string;
  accountNumber: string;
  units: number;
  totalPaidMinorUnits: number;
  status: string;
  createdAt: string;
};

type ShareProductRow = {
  id: string;
  name: string;
  description: string | null;
  parValueMinorUnits: number;
  minimumUnits: number;
  maximumUnits: number;
  lockInDays: number;
  shareCapitalLedgerId: string;
  dividendPayableLedgerId: string | null;
  retainedEarningsLedgerId: string | null;
  isActive: boolean;
};

type ShareDividendRow = {
  id: string;
  shareProductId: string;
  financialYearLabel: string;
  cutoffDate: string;
  ratePercent: number;
  totalPayoutMinorUnits: number;
  status: string;
  createdAt: string;
};

type ShareDividendPayoutRow = {
  id: string;
  declarationId: string;
  shareAccountId: string;
  clientId: string;
  eligibleUnits: number;
  amountMinorUnits: number;
  status: string;
  paidAt: string | null;
};

type ClientOption = { id: string; fullName: string; referenceNo: string };
type BranchOption = { id: string; name: string };
type SavingsAccountOption = { id: string; accountNumber: string; clientId: string; status: string };

const TABS = [
  { value: 'accounts', label: 'Share accounts', icon: Award },
  { value: 'products', label: 'Share products', icon: PackagePlus },
  { value: 'dividends', label: 'Dividends', icon: Coins },
] as const;

function formatTzs(minorUnits: number): string {
  return `TZS ${(minorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function parseMajorToMinor(text: string): number {
  const numeric = Number(text.trim());
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.round(numeric * 100);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function ShareAccountsPage() {
  const { can } = useAuth();
  const canCreate = can('shares.create');
  const canEdit = can('shares.edit');

  const [tab, setTab] = useState<ShareTab>('accounts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [showDepositDialog, setShowDepositDialog] = useState(false);

  const [accounts, setAccounts] = useState<ShareAccountRow[]>([]);
  const [products, setProducts] = useState<ShareProductRow[]>([]);
  const [dividends, setDividends] = useState<ShareDividendRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [savings, setSavings] = useState<SavingsAccountOption[]>([]);
  const [postingOptions, setPostingOptions] = useState<PostingOptions | null>(null);

  const [selectedDeclarationId, setSelectedDeclarationId] = useState<string>('');
  const [payouts, setPayouts] = useState<ShareDividendPayoutRow[]>([]);
  const [loadingPayouts, setLoadingPayouts] = useState(false);
  const [viewingAccount, setViewingAccount] = useState<ShareAccountRow | null>(null);
  const [viewingProduct, setViewingProduct] = useState<ShareProductRow | null>(null);
  const [viewingDeclaration, setViewingDeclaration] = useState<ShareDividendRow | null>(null);
  const [viewingPayout, setViewingPayout] = useState<ShareDividendPayoutRow | null>(null);

  // Open account form
  const [openClientId, setOpenClientId] = useState('');
  const [openAccountNumber, setOpenAccountNumber] = useState('');
  const [openProductId, setOpenProductId] = useState('');
  const [openBranchId, setOpenBranchId] = useState('');
  const [openingAccount, setOpeningAccount] = useState(false);

  // Redemption form
  const [redeemAccountId, setRedeemAccountId] = useState('');
  const [redeemUnitsText, setRedeemUnitsText] = useState('');
  const [redeemFunding, setRedeemFunding] = useState<'CASH' | 'SAVINGS'>('CASH');
  const [redeemCashLedgerId, setRedeemCashLedgerId] = useState('');
  const [redeemSavingsId, setRedeemSavingsId] = useState('');
  const [redeemValueDate, setRedeemValueDate] = useState(todayIso);
  const [redeemNarration, setRedeemNarration] = useState('');
  const [submittingRedeem, setSubmittingRedeem] = useState(false);

  // Transfer form
  const [transferSourceId, setTransferSourceId] = useState('');
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferUnitsText, setTransferUnitsText] = useState('');
  const [transferReference, setTransferReference] = useState('');
  const [submittingTransfer, setSubmittingTransfer] = useState(false);

  // Create product form
  const [productName, setProductName] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productParValueText, setProductParValueText] = useState('');
  const [productMinUnitsText, setProductMinUnitsText] = useState('1');
  const [productMaxUnitsText, setProductMaxUnitsText] = useState('1000');
  const [productLockInDaysText, setProductLockInDaysText] = useState('0');
  const [productCapitalLedgerId, setProductCapitalLedgerId] = useState('');
  const [productDividendLedgerId, setProductDividendLedgerId] = useState('');
  const [productRetainedLedgerId, setProductRetainedLedgerId] = useState('');
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Declare dividend form
  const [dividendProductId, setDividendProductId] = useState('');
  const [dividendYear, setDividendYear] = useState(String(new Date().getUTCFullYear()));
  const [dividendCutoffDate, setDividendCutoffDate] = useState(todayIso);
  const [dividendRateText, setDividendRateText] = useState('');
  const [dividendValueDate, setDividendValueDate] = useState(todayIso);
  const [dividendReason, setDividendReason] = useState('');
  const [declaringDividend, setDeclaringDividend] = useState(false);

  // Payout settlement
  const [payoutCashLedgerId, setPayoutCashLedgerId] = useState('');
  const [payingOutId, setPayingOutId] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const dividendsLoadedRef = useRef(false);
  const branchesLoadedRef = useRef(false);
  const savingsLoadedRef = useRef(false);
  const postingOptionsLoadedRef = useRef(false);

  const loadDividends = useCallback(async (force = false) => {
    if (!force && dividendsLoadedRef.current) return;
    try {
      const dividendRows = await apiGet<ShareDividendRow[]>('/api/share-dividends');
      setDividends(Array.isArray(dividendRows) ? dividendRows : []);
      dividendsLoadedRef.current = true;
    } catch {
      dividendsLoadedRef.current = false;
    }
  }, []);

  const loadAll = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const [accountRows, productRows, clientRows] = await Promise.all([
        apiGet<ShareAccountRow[]>('/api/share-accounts', controller.signal),
        apiGet<ShareProductRow[]>('/api/share-products', controller.signal),
        apiGetCached<ClientOption[] | { items?: ClientOption[] }>('/api/clients', 60_000, controller.signal).catch(() => []),
      ]);
      if (controller.signal.aborted) return;
      setAccounts(Array.isArray(accountRows) ? accountRows : []);
      setProducts(Array.isArray(productRows) ? productRows : []);
      setClients(Array.isArray(clientRows) ? clientRows : (clientRows?.items ?? []));
      if (dividendsLoadedRef.current || tab === 'dividends') {
        void loadDividends(true);
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) {
        setForbidden(true);
      } else {
        setError(isApiError(cause) ? cause.message : 'Could not load share capital records.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [tab, loadDividends]);

  useEffect(() => {
    if (tab === 'dividends') void loadDividends();
  }, [tab, loadDividends]);

  useEffect(() => {
    if (canCreate && tab === 'accounts' && !branchesLoadedRef.current) {
      branchesLoadedRef.current = true;
      apiGetCached<BranchOption[]>('/api/settings/branches', 60_000)
        .then((rows) => setBranches(Array.isArray(rows) ? rows : []))
        .catch(() => { branchesLoadedRef.current = false; });
    }
  }, [canCreate, tab]);

  useEffect(() => {
    if (canEdit && redeemFunding === 'SAVINGS' && !savingsLoadedRef.current) {
      savingsLoadedRef.current = true;
      apiGetCached<SavingsAccountOption[]>('/api/access/savings-accounts', 60_000)
        .then((rows) => setSavings(Array.isArray(rows) ? rows : []))
        .catch(() => { savingsLoadedRef.current = false; });
    }
  }, [canEdit, redeemFunding]);

  useEffect(() => {
    const needsPostingOptions = tab === 'products' || tab === 'dividends' || (canEdit && tab === 'accounts');
    if (needsPostingOptions && !postingOptionsLoadedRef.current) {
      postingOptionsLoadedRef.current = true;
      getPostingOptions()
        .then((options) => setPostingOptions(options))
        .catch(() => { postingOptionsLoadedRef.current = false; });
    }
  }, [tab, canEdit]);

  useEffect(() => {
    void loadAll();
    return () => controllerRef.current?.abort();
  }, [loadAll]);

  const loadPayouts = useCallback(async (declarationId: string) => {
    if (!declarationId) {
      setPayouts([]);
      return;
    }
    setLoadingPayouts(true);
    try {
      const rows = await apiGet<ShareDividendPayoutRow[]>(`/api/share-dividends/${encodeURIComponent(declarationId)}/payouts`);
      setPayouts(Array.isArray(rows) ? rows : []);
    } catch (cause) {
      notify.error({
        title: 'Payouts unavailable',
        message: isApiError(cause) ? cause.message : 'Could not load dividend payouts.',
      });
    } finally {
      setLoadingPayouts(false);
    }
  }, []);

  const clientNameById = useMemo(() => new Map(clients.map((c) => [c.id, c.fullName])), [clients]);
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const ledgerOptions = useMemo(
    () => (postingOptions?.ledgers ?? []).map((ledger) => ({
      value: ledger.id,
      label: ledger.code ? `${ledger.code} - ${ledger.name}` : ledger.name,
    })),
    [postingOptions],
  );

  const assetLedgerOptions = useMemo(
    () => (postingOptions?.ledgers ?? [])
      .filter((ledger) => ledger.groupType === 'Assets' || ledger.groupType === 'Asset')
      .map((ledger) => ({
        value: ledger.id,
        label: ledger.code ? `${ledger.code} - ${ledger.name}` : ledger.name,
      })),
    [postingOptions],
  );

  const activeAccountOptions = useMemo(
    () => accounts
      .filter((account) => account.status.toUpperCase() === 'ACTIVE')
      .map((account) => ({
        value: account.id,
        label: `${account.accountNumber} - ${clientNameById.get(account.clientId) ?? account.clientId} (${account.units} units)`,
      })),
    [accounts, clientNameById],
  );

  const redeemSelectedAccount = redeemAccountId ? accountById.get(redeemAccountId) ?? null : null;
  const redeemProduct = redeemSelectedAccount?.shareProductId ? productById.get(redeemSelectedAccount.shareProductId) ?? null : null;
  const redeemUnits = Number.isInteger(Number(redeemUnitsText)) && Number(redeemUnitsText) > 0 ? Number(redeemUnitsText) : 0;
  const redeemAmountMinorUnits = redeemProduct && redeemUnits > 0 ? redeemUnits * redeemProduct.parValueMinorUnits : 0;

  const redeemSavingsOptions = useMemo(
    () => savings
      .filter((s) => redeemSelectedAccount && s.clientId === redeemSelectedAccount.clientId && s.status.toLowerCase() === 'active')
      .map((s) => ({ value: s.id, label: s.accountNumber })),
    [savings, redeemSelectedAccount],
  );

  async function handleOpenAccount() {
    if (!openClientId) {
      notify.error({ title: 'Validation error', message: 'Select a member before opening a share account.' });
      return;
    }
    const trimmedNumber = openAccountNumber.trim();
    if (trimmedNumber && !/^\d+$/.test(trimmedNumber)) {
      notify.error({ title: 'Validation error', message: 'Share account number must contain numbers only (for example 9532040001).' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Open share account?',
      message: trimmedNumber
        ? `Create share account ${trimmedNumber} for this member.`
        : 'Create a new share account with the next numeric account number (953204xxxx).',
    });
    if (!confirmed) return;

    setOpeningAccount(true);
    try {
      const created = await apiSend<{ accountNumber?: string }>('POST', '/api/share-accounts', {
        clientId: openClientId,
        accountNumber: trimmedNumber,
        shareProductId: openProductId || null,
        branchId: openBranchId || null,
      });
      notify.success({ title: 'Share account opened', message: `Account ${created?.accountNumber ?? trimmedNumber} is now active.` });
      setOpenAccountNumber('');
      setOpenClientId('');
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Open failed', message: isApiError(cause) ? cause.message : 'Could not open share account.' });
    } finally {
      setOpeningAccount(false);
    }
  }

  async function handleRedeemShares() {
    if (!redeemSelectedAccount || !redeemProduct) {
      notify.error({ title: 'Validation error', message: 'Select an active share account linked to a product.' });
      return;
    }
    if (redeemUnits <= 0) {
      notify.error({ title: 'Validation error', message: 'Enter a positive whole number of share units.' });
      return;
    }
    if (redeemFunding === 'CASH' && !redeemCashLedgerId) {
      notify.error({ title: 'Validation error', message: 'Select the cash or bank ledger paying this redemption.' });
      return;
    }
    if (redeemFunding === 'SAVINGS' && !redeemSavingsId) {
      notify.error({ title: 'Validation error', message: 'Select the member savings account to receive funds.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Submit share redemption?',
      message: `Redeem ${redeemUnits} unit(s) for ${formatTzs(redeemAmountMinorUnits)}. Approval by a separate checker is required.`,
      destructive: true,
    });
    if (!confirmed) return;

    setSubmittingRedeem(true);
    try {
      await apiSend('POST', `/api/share-accounts/${encodeURIComponent(redeemSelectedAccount.id)}/redeem`, {
        units: redeemUnits,
        amountMinorUnits: redeemAmountMinorUnits,
        cashLedgerId: redeemFunding === 'CASH' ? redeemCashLedgerId : null,
        savingsAccountId: redeemFunding === 'SAVINGS' ? redeemSavingsId : null,
        valueDate: redeemValueDate,
        idempotencyKey: newIdempotencyKey('share-redeem'),
        narration: redeemNarration.trim() || undefined,
      });
      notify.success({ title: 'Redemption submitted', message: 'Share redemption submitted for independent checker approval.' });
      setRedeemUnitsText('');
      setRedeemNarration('');
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Redemption failed', message: isApiError(cause) ? cause.message : 'Could not submit redemption.' });
    } finally {
      setSubmittingRedeem(false);
    }
  }

  async function handleTransferShares() {
    const units = Number(transferUnitsText.trim());
    if (!transferSourceId || !transferTargetId || transferSourceId === transferTargetId) {
      notify.error({ title: 'Validation error', message: 'Select distinct source and destination share accounts.' });
      return;
    }
    if (!Number.isInteger(units) || units <= 0) {
      notify.error({ title: 'Validation error', message: 'Enter a positive whole number of share units.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Transfer share units?',
      message: `Transfer ${units} unit(s) between the selected share accounts.`,
    });
    if (!confirmed) return;

    setSubmittingTransfer(true);
    try {
      await apiSend('POST', `/api/share-accounts/${encodeURIComponent(transferSourceId)}/transfer`, {
        targetShareAccountId: transferTargetId,
        units,
        reference: transferReference.trim() || undefined,
      });
      notify.success({ title: 'Transfer submitted', message: `Submitted transfer of ${units} unit(s) for checker approval.` });
      setTransferUnitsText('');
      setTransferReference('');
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Transfer failed', message: isApiError(cause) ? cause.message : 'Could not transfer share units.' });
    } finally {
      setSubmittingTransfer(false);
    }
  }

  async function handleCreateProduct() {
    const parValueMinorUnits = parseMajorToMinor(productParValueText);
    const minimumUnits = Number(productMinUnitsText);
    const maximumUnits = Number(productMaxUnitsText);
    const lockInDays = Number(productLockInDaysText);

    if (!productName.trim() || parValueMinorUnits <= 0 || !productCapitalLedgerId) {
      notify.error({ title: 'Validation error', message: 'Product name, par value, and share capital ledger are required.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Create share product?',
      message: `Create "${productName.trim()}" at ${formatTzs(parValueMinorUnits)} par value.`,
    });
    if (!confirmed) return;

    setCreatingProduct(true);
    try {
      await apiSend('POST', '/api/share-products', {
        name: productName.trim(),
        description: productDescription.trim() || null,
        parValueMinorUnits,
        minimumUnits: Number.isFinite(minimumUnits) ? minimumUnits : 0,
        maximumUnits: Number.isFinite(maximumUnits) ? maximumUnits : 0,
        lockInDays: Number.isFinite(lockInDays) ? lockInDays : 0,
        shareCapitalLedgerId: productCapitalLedgerId,
        dividendPayableLedgerId: productDividendLedgerId || null,
        retainedEarningsLedgerId: productRetainedLedgerId || null,
        isActive: true,
      });
      notify.success({ title: 'Share product created', message: `"${productName.trim()}" is now available.` });
      setProductName('');
      setProductDescription('');
      setProductParValueText('');
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Create failed', message: isApiError(cause) ? cause.message : 'Could not create share product.' });
    } finally {
      setCreatingProduct(false);
    }
  }

  async function handleDeclareDividend() {
    const ratePercent = Number(dividendRateText.trim());
    if (!dividendProductId || !dividendYear.trim() || !Number.isFinite(ratePercent) || ratePercent <= 0) {
      notify.error({ title: 'Validation error', message: 'Select a share product, financial year label, and positive dividend rate.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Declare dividend?',
      message: `Declare a ${ratePercent}% dividend for ${dividendYear.trim()} pending independent approval.`,
    });
    if (!confirmed) return;

    setDeclaringDividend(true);
    try {
      await apiSend('POST', '/api/share-dividends', {
        shareProductId: dividendProductId,
        financialYearLabel: dividendYear.trim(),
        cutoffDate: dividendCutoffDate,
        ratePercent,
        valueDate: dividendValueDate,
        idempotencyKey: newIdempotencyKey('share-dividend'),
        reason: dividendReason.trim() || undefined,
      });
      notify.success({ title: 'Dividend declared', message: 'Dividend declaration submitted for checker approval.' });
      setDividendRateText('');
      setDividendReason('');
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Declaration failed', message: isApiError(cause) ? cause.message : 'Could not declare dividend.' });
    } finally {
      setDeclaringDividend(false);
    }
  }

  async function handlePayDividend(payout: ShareDividendPayoutRow) {
    if (!payoutCashLedgerId) {
      notify.error({ title: 'Validation error', message: 'Select a settlement cash or bank ledger before paying out dividends.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Pay member dividend?',
      message: `Submit payout of ${formatTzs(payout.amountMinorUnits)} for independent approval.`,
    });
    if (!confirmed) return;

    setPayingOutId(payout.id);
    try {
      await apiSend(
        'POST',
        `/api/share-dividends/${encodeURIComponent(payout.declarationId)}/payouts/${encodeURIComponent(payout.id)}/pay`,
        {
          cashLedgerId: payoutCashLedgerId,
          valueDate: todayIso(),
          idempotencyKey: newIdempotencyKey('dividend-payout'),
        },
      );
      notify.success({ title: 'Payout submitted', message: 'Dividend payout submitted for approval.' });
      await loadPayouts(payout.declarationId);
    } catch (cause) {
      notify.error({ title: 'Payout failed', message: isApiError(cause) ? cause.message : 'Could not submit dividend payout.' });
    } finally {
      setPayingOutId(null);
    }
  }

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={() => { void loadAll(); }} />;

  return (
    <div className="page account-form-page">
      <PageHeader
        title="Shares"
        actions={(
          <div style={{ display: 'flex', gap: 8 }}>
            <ActionButton type="button" icon={<RefreshCw size={14} />} className="button-secondary" onClick={() => { void loadAll(); }}>
              Refresh
            </ActionButton>
            {canEdit && (
              <ActionButton type="button" icon={<Plus size={14} />} className="button-primary" onClick={() => setShowDepositDialog(true)}>
                Buy shares
              </ActionButton>
            )}
          </div>
        )}
      />

      <PageTabs ariaLabel="Share capital sections" options={TABS} value={tab} onChange={setTab} idPrefix="shares-page" />

      {tab === 'accounts' && (
        <div id="shares-page-panel" role="tabpanel">
          <div className="card account-form-card-wide">
            <h3>Share register</h3>
            {accounts.length === 0 ? (
              <EmptyState title="No share accounts found." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Share accounts">
                <table>
                  <caption className="visually-hidden">Share accounts</caption>
                  <thead>
                    <tr>
                      <th>Account number</th>
                      <th>Member</th>
                      <th>Product</th>
                      <th>Units</th>
                      <th>Total paid</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((account) => {
                      const product = account.shareProductId ? productById.get(account.shareProductId) : undefined;
                      return (
                        <tr key={account.id} {...clickableRowProps(() => setViewingAccount(account))}>
                          <td>{account.accountNumber}</td>
                          <td>{clientNameById.get(account.clientId) ?? account.clientId}</td>
                          <td>{product?.name ?? 'Unlinked'}</td>
                          <td>{account.units}</td>
                          <td>{formatTzs(account.totalPaidMinorUnits)}</td>
                          <td>{account.status}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            )}
          </div>

          {canCreate && (
            <div className="card account-form-card">
              <h3>Open share account</h3>
              <div className="account-form-grid">
                <div className="account-form-field">
                  <label htmlFor="open-share-client">Member</label>
                  <SearchableSelect
                    id="open-share-client"
                    aria-label="Member"
                    value={openClientId}
                    options={clients.map((c) => ({ value: c.id, label: `${c.fullName} (${c.referenceNo})` }))}
                    onChange={setOpenClientId}
                    placeholder="Select member"
                  />
                </div>
                <label className="account-form-field">
                  Account number (optional)
                  <input inputMode="numeric" placeholder="Auto-assigned (e.g. 9532040001)" value={openAccountNumber} onChange={(e) => setOpenAccountNumber(e.target.value)} disabled={openingAccount} />
                </label>
                <div className="account-form-field">
                  <label htmlFor="open-share-product">Share product</label>
                  <PopupSelect
                    ariaLabel="Share product"
                    value={openProductId}
                    options={[{ value: '', label: 'Select product' }, ...products.filter((p) => p.isActive).map((p) => ({ value: p.id, label: p.name }))]}
                    onChange={setOpenProductId}
                    disabled={openingAccount}
                    floatingMenu
                  />
                </div>
                <div className="account-form-field">
                  <label htmlFor="open-share-branch">Branch</label>
                  <PopupSelect
                    ariaLabel="Branch"
                    value={openBranchId}
                    options={[{ value: '', label: 'Default branch' }, ...branches.map((b) => ({ value: b.id, label: b.name }))]}
                    onChange={setOpenBranchId}
                    disabled={openingAccount}
                    floatingMenu
                  />
                </div>
                <div className="account-form-actions account-form-field-full">
                  <ActionButton type="button" icon={<Plus size={14} />} className="button-primary" disabled={openingAccount} onClick={() => { void handleOpenAccount(); }}>
                    {openingAccount ? 'Opening…' : 'Open account'}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}

          {canEdit && (
            <>
              <div className="card account-form-card">
                <h3>Redeem shares</h3>
                <div className="account-form-grid">
                  <div className="account-form-field account-form-field-full">
                    <label htmlFor="redeem-share-account">Share account</label>
                    <SearchableSelect
                      id="redeem-share-account"
                      aria-label="Share account to redeem"
                      value={redeemAccountId}
                      options={activeAccountOptions}
                      onChange={setRedeemAccountId}
                      placeholder="Select share account"
                    />
                  </div>
                  <label className="account-form-field">
                    Units to redeem
                    <input type="number" min="1" step="1" value={redeemUnitsText} onChange={(e) => setRedeemUnitsText(e.target.value)} disabled={submittingRedeem} />
                  </label>
                  <div className="account-form-field">
                    <label htmlFor="redeem-settlement">Settlement destination</label>
                    <PopupSelect
                      ariaLabel="Settlement destination"
                      value={redeemFunding}
                      options={[
                        { value: 'CASH', label: 'Cash or Bank ledger' },
                        { value: 'SAVINGS', label: 'Member savings account' },
                      ]}
                      onChange={(value) => setRedeemFunding(value === 'SAVINGS' ? 'SAVINGS' : 'CASH')}
                      floatingMenu
                    />
                  </div>
                  {redeemFunding === 'CASH' ? (
                    <div className="account-form-field">
                      <label htmlFor="redeem-cash-ledger">Cash or bank ledger</label>
                      <PopupSelect
                        ariaLabel="Redemption cash ledger"
                        value={redeemCashLedgerId}
                        options={[{ value: '', label: 'Select ledger' }, ...assetLedgerOptions]}
                        onChange={setRedeemCashLedgerId}
                        floatingMenu
                      />
                    </div>
                  ) : (
                    <div className="account-form-field">
                      <label htmlFor="redeem-savings-account">Savings account</label>
                      <PopupSelect
                        ariaLabel="Redemption savings account"
                        value={redeemSavingsId}
                        options={[{ value: '', label: 'Select savings account' }, ...redeemSavingsOptions]}
                        onChange={setRedeemSavingsId}
                        floatingMenu
                      />
                    </div>
                  )}
                  <label className="account-form-field" htmlFor="redeem-value-date">
                    Value date
                    <DatePicker id="redeem-value-date" value={redeemValueDate} onChange={setRedeemValueDate} />
                  </label>
                  <label className="account-form-field account-form-field-full">
                    Narration
                    <input value={redeemNarration} onChange={(e) => setRedeemNarration(e.target.value)} disabled={submittingRedeem} />
                  </label>
                  <p className="account-form-note account-form-field-full">
                    Redemption value: <strong>{formatTzs(redeemAmountMinorUnits)}</strong>
                  </p>
                  <div className="account-form-actions account-form-field-full">
                    <ActionButton type="button" icon={<Undo2 size={14} />} className="button-secondary" disabled={submittingRedeem} onClick={() => { void handleRedeemShares(); }}>
                      {submittingRedeem ? 'Submitting…' : 'Submit redemption'}
                    </ActionButton>
                  </div>
                </div>
              </div>

              <div className="card account-form-card">
                <h3>Transfer shares</h3>
                <div className="account-form-grid">
                  <div className="account-form-field">
                    <label htmlFor="transfer-source">From account</label>
                    <SearchableSelect
                      id="transfer-source"
                      aria-label="Source share account"
                      value={transferSourceId}
                      options={activeAccountOptions}
                      onChange={setTransferSourceId}
                      placeholder="Select source account"
                    />
                  </div>
                  <div className="account-form-field">
                    <label htmlFor="transfer-target">To account</label>
                    <SearchableSelect
                      id="transfer-target"
                      aria-label="Destination share account"
                      value={transferTargetId}
                      options={activeAccountOptions}
                      onChange={setTransferTargetId}
                      placeholder="Select destination account"
                    />
                  </div>
                  <label className="account-form-field">
                    Units
                    <input type="number" min="1" step="1" value={transferUnitsText} onChange={(e) => setTransferUnitsText(e.target.value)} disabled={submittingTransfer} />
                  </label>
                  <label className="account-form-field">
                    Reference
                    <input value={transferReference} onChange={(e) => setTransferReference(e.target.value)} disabled={submittingTransfer} />
                  </label>
                  <div className="account-form-actions account-form-field-full">
                    <ActionButton type="button" icon={<ArrowLeftRight size={14} />} className="button-secondary" disabled={submittingTransfer} onClick={() => { void handleTransferShares(); }}>
                      {submittingTransfer ? 'Transferring…' : 'Transfer units'}
                    </ActionButton>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'products' && (
        <div id="shares-page-panel" role="tabpanel">
          <div className="card account-form-card-wide">
            <h3>Share products</h3>
            {products.length === 0 ? (
              <EmptyState title="No share products configured." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Share products">
                <table>
                  <caption className="visually-hidden">Share products</caption>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Par value</th>
                      <th>Min units</th>
                      <th>Max units</th>
                      <th>Lock-in (days)</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product.id} {...clickableRowProps(() => setViewingProduct(product))}>
                        <td>{product.name}</td>
                        <td>{formatTzs(product.parValueMinorUnits)}</td>
                        <td>{product.minimumUnits}</td>
                        <td>{product.maximumUnits}</td>
                        <td>{product.lockInDays}</td>
                        <td>{product.isActive ? 'Active' : 'Inactive'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>

          {canCreate && (
            <div className="card account-form-card">
              <h3>Create share product</h3>
              <div className="account-form-grid">
                <label className="account-form-field">
                  Product name
                  <input value={productName} onChange={(e) => setProductName(e.target.value)} disabled={creatingProduct} />
                </label>
                <label className="account-form-field">
                  Par value (TZS)
                  <input type="number" min="1" step="0.01" value={productParValueText} onChange={(e) => setProductParValueText(e.target.value)} disabled={creatingProduct} />
                </label>
                <label className="account-form-field">
                  Minimum units
                  <input type="number" min="0" step="1" value={productMinUnitsText} onChange={(e) => setProductMinUnitsText(e.target.value)} disabled={creatingProduct} />
                </label>
                <label className="account-form-field">
                  Maximum units
                  <input type="number" min="0" step="1" value={productMaxUnitsText} onChange={(e) => setProductMaxUnitsText(e.target.value)} disabled={creatingProduct} />
                </label>
                <label className="account-form-field">
                  Lock-in days
                  <input type="number" min="0" step="1" value={productLockInDaysText} onChange={(e) => setProductLockInDaysText(e.target.value)} disabled={creatingProduct} />
                </label>
                <label className="account-form-field">
                  Description
                  <input value={productDescription} onChange={(e) => setProductDescription(e.target.value)} disabled={creatingProduct} />
                </label>
                <div className="account-form-field">
                  <label htmlFor="product-capital-ledger">Share capital ledger</label>
                  <PopupSelect
                    ariaLabel="Share capital ledger"
                    value={productCapitalLedgerId}
                    options={[{ value: '', label: 'Select ledger' }, ...ledgerOptions]}
                    onChange={setProductCapitalLedgerId}
                    floatingMenu
                  />
                </div>
                <div className="account-form-field">
                  <label htmlFor="product-dividend-ledger">Dividend payable ledger</label>
                  <PopupSelect
                    ariaLabel="Dividend payable ledger"
                    value={productDividendLedgerId}
                    options={[{ value: '', label: 'Optional ledger' }, ...ledgerOptions]}
                    onChange={setProductDividendLedgerId}
                    floatingMenu
                  />
                </div>
                <div className="account-form-field account-form-field-full">
                  <label htmlFor="product-retained-ledger">Retained earnings ledger</label>
                  <PopupSelect
                    ariaLabel="Retained earnings ledger"
                    value={productRetainedLedgerId}
                    options={[{ value: '', label: 'Optional ledger' }, ...ledgerOptions]}
                    onChange={setProductRetainedLedgerId}
                    floatingMenu
                  />
                </div>
                <div className="account-form-actions account-form-field-full">
                  <ActionButton type="button" icon={<PackagePlus size={14} />} className="button-primary" disabled={creatingProduct} onClick={() => { void handleCreateProduct(); }}>
                    {creatingProduct ? 'Creating…' : 'Create product'}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'dividends' && (
        <div id="shares-page-panel" role="tabpanel">
          {canEdit && (
            <div className="card account-form-card">
              <h3>Declare dividend</h3>
              <div className="account-form-grid">
                <div className="account-form-field">
                  <label htmlFor="dividend-product">Share product</label>
                  <PopupSelect
                    ariaLabel="Dividend share product"
                    value={dividendProductId}
                    options={[{ value: '', label: 'Select product' }, ...products.filter((p) => p.isActive).map((p) => ({ value: p.id, label: p.name }))]}
                    onChange={setDividendProductId}
                    floatingMenu
                  />
                </div>
                <label className="account-form-field">
                  Financial year
                  <input value={dividendYear} onChange={(e) => setDividendYear(e.target.value)} disabled={declaringDividend} />
                </label>
                <label className="account-form-field">
                  Rate (%)
                  <input type="number" min="0.01" step="0.01" value={dividendRateText} onChange={(e) => setDividendRateText(e.target.value)} disabled={declaringDividend} />
                </label>
                <label className="account-form-field" htmlFor="dividend-cutoff">
                  Cutoff date
                  <DatePicker id="dividend-cutoff" value={dividendCutoffDate} onChange={setDividendCutoffDate} />
                </label>
                <label className="account-form-field" htmlFor="dividend-value-date">
                  Value date
                  <DatePicker id="dividend-value-date" value={dividendValueDate} onChange={setDividendValueDate} />
                </label>
                <label className="account-form-field">
                  Reason
                  <input value={dividendReason} onChange={(e) => setDividendReason(e.target.value)} disabled={declaringDividend} />
                </label>
                <div className="account-form-actions account-form-field-full">
                  <ActionButton type="button" icon={<Coins size={14} />} className="button-primary" disabled={declaringDividend} onClick={() => { void handleDeclareDividend(); }}>
                    {declaringDividend ? 'Declaring…' : 'Declare dividend'}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}

          <div className="card account-form-card-wide">
            <h3>Dividend declarations</h3>
            {dividends.length === 0 ? (
              <EmptyState title="No dividend declarations recorded." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Dividend declarations">
                <table>
                  <caption className="visually-hidden">Dividend declarations</caption>
                  <thead>
                    <tr>
                      <th>Year</th>
                      <th>Product</th>
                      <th>Cutoff date</th>
                      <th>Rate</th>
                      <th>Total payout</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dividends.map((declaration) => (
                      <tr key={declaration.id} {...clickableRowProps(() => setViewingDeclaration(declaration))}>
                        <td>{declaration.financialYearLabel}</td>
                        <td>{productById.get(declaration.shareProductId)?.name ?? declaration.shareProductId}</td>
                        <td>{declaration.cutoffDate}</td>
                        <td>{declaration.ratePercent}%</td>
                        <td>{formatTzs(declaration.totalPayoutMinorUnits)}</td>
                        <td>{declaration.status}</td>
                        <td>
                          <ActionButton
                            type="button"
                            icon={<Coins size={14} />}
                            className="button-secondary"
                            onClick={() => {
                              setSelectedDeclarationId(declaration.id);
                              void loadPayouts(declaration.id);
                            }}
                          >
                            View payouts
                          </ActionButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>

          {selectedDeclarationId && (
            <div className="card account-form-card-wide">
              <h3>Member payouts</h3>
              {canEdit && (
                <div className="account-form-grid" style={{ marginBottom: 12 }}>
                  <div className="account-form-field">
                    <label htmlFor="payout-ledger">Settlement cash or bank ledger</label>
                    <PopupSelect
                      ariaLabel="Dividend payout settlement ledger"
                      value={payoutCashLedgerId}
                      options={[{ value: '', label: 'Select ledger' }, ...assetLedgerOptions]}
                      onChange={setPayoutCashLedgerId}
                      floatingMenu
                    />
                  </div>
                </div>
              )}
              {loadingPayouts ? (
                <LoadingState />
              ) : payouts.length === 0 ? (
                <EmptyState title="No payouts generated for this declaration." />
              ) : (
                <section className="account-form-table-wrap" aria-label="Dividend payouts">
                  <table>
                    <caption className="visually-hidden">Dividend payouts</caption>
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Eligible units</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payouts.map((payout) => (
                        <tr key={payout.id} {...clickableRowProps(() => setViewingPayout(payout))}>
                          <td>{clientNameById.get(payout.clientId) ?? payout.clientId}</td>
                          <td>{payout.eligibleUnits}</td>
                          <td>{formatTzs(payout.amountMinorUnits)}</td>
                          <td>{payout.status}</td>
                          <td>
                            {canEdit && payout.status.toUpperCase() === 'PENDING' && (
                              <ActionButton
                                type="button"
                                icon={<Coins size={14} />}
                                className="button-primary"
                                disabled={payingOutId === payout.id}
                                onClick={() => { void handlePayDividend(payout); }}
                              >
                                {payingOutId === payout.id ? 'Paying…' : 'Pay'}
                              </ActionButton>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {showDepositDialog && (
        <SharesDepositDialog
          onClose={() => {
            setShowDepositDialog(false);
            void loadAll();
          }}
        />
      )}

      <RecordDetailModal
        open={viewingAccount !== null}
        title={viewingAccount ? `Share account ${viewingAccount.accountNumber}` : 'Share account details'}
        onClose={() => setViewingAccount(null)}
        sections={viewingAccount ? [{
          title: 'Account summary',
          fields: [
            { label: 'Account number', value: viewingAccount.accountNumber },
            { label: 'Member', value: clientNameById.get(viewingAccount.clientId) ?? viewingAccount.clientId },
            { label: 'Product', value: (viewingAccount.shareProductId ? productById.get(viewingAccount.shareProductId)?.name : null) ?? 'Unlinked' },
            { label: 'Units held', value: String(viewingAccount.units) },
            { label: 'Total paid', value: formatTzs(viewingAccount.totalPaidMinorUnits) },
            { label: 'Status', value: viewingAccount.status },
          ],
        }] : []}
      />
      <RecordDetailModal
        open={viewingProduct !== null}
        title={viewingProduct ? viewingProduct.name : 'Share product details'}
        onClose={() => setViewingProduct(null)}
        sections={viewingProduct ? [{
          title: 'Product details',
          fields: [
            { label: 'Name', value: viewingProduct.name },
            { label: 'Par value', value: formatTzs(viewingProduct.parValueMinorUnits) },
            { label: 'Units range', value: `${viewingProduct.minimumUnits} – ${viewingProduct.maximumUnits}` },
            { label: 'Lock-in (days)', value: String(viewingProduct.lockInDays) },
            { label: 'Status', value: viewingProduct.isActive ? 'Active' : 'Inactive' },
            ...(viewingProduct.description ? [{ label: 'Description', value: viewingProduct.description, wide: true }] : []),
          ],
        }] : []}
      />
      <RecordDetailModal
        open={viewingDeclaration !== null}
        title="Dividend declaration details"
        onClose={() => setViewingDeclaration(null)}
        sections={viewingDeclaration ? [{
          title: 'Declaration summary',
          fields: [
            { label: 'Financial year', value: viewingDeclaration.financialYearLabel },
            { label: 'Cutoff date', value: viewingDeclaration.cutoffDate },
            { label: 'Dividend rate', value: `${viewingDeclaration.ratePercent}%` },
            { label: 'Total payout', value: formatTzs(viewingDeclaration.totalPayoutMinorUnits) },
            { label: 'Status', value: viewingDeclaration.status },
          ],
        }] : []}
      />
      <RecordDetailModal
        open={viewingPayout !== null}
        title="Dividend payout details"
        onClose={() => setViewingPayout(null)}
        sections={viewingPayout ? [{
          title: 'Payout summary',
          fields: [
            { label: 'Member', value: clientNameById.get(viewingPayout.clientId) ?? viewingPayout.clientId },
            { label: 'Eligible units', value: String(viewingPayout.eligibleUnits) },
            { label: 'Amount', value: formatTzs(viewingPayout.amountMinorUnits) },
            { label: 'Status', value: viewingPayout.status },
            { label: 'Paid at', value: viewingPayout.paidAt ? new Date(viewingPayout.paidAt).toLocaleString() : '—' },
          ],
        }] : []}
      />
    </div>
  );
}
