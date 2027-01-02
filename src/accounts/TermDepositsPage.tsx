import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck, Lock, PackagePlus, Plus, RefreshCw, Scissors } from 'lucide-react';
import { apiGet, apiGetCached, apiSend, isApiError } from '../api/client';
import { getPostingOptions, type PostingOptions } from '../api/transactions';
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
import '../settings/branches.css';
import './account-forms.css';

type TermDepositTab = 'accounts' | 'products' | 'operations';

type TermDepositProductRow = {
  id: string;
  name: string;
  depositType: string;
  description: string | null;
  minPrincipalMinorUnits: number;
  maxPrincipalMinorUnits: number;
  minTenureDays: number;
  maxTenureDays: number;
  annualInterestRatePercent: number;
  withholdingTaxRatePercent: number;
  prematurePenaltyRatePercent: number;
  compoundingFrequency: string;
  isActive: boolean;
};

type TermDepositAccountRow = {
  id: string;
  branchId: string;
  productId: string;
  clientId: string;
  depositType: string;
  accountNumber: string;
  linkedSavingsAccountId: string | null;
  principalMinorUnits: number;
  targetInstallmentMinorUnits: number;
  tenureDays: number;
  annualInterestRatePercent: number;
  withholdingTaxRatePercent: number;
  prematurePenaltyRatePercent: number;
  startDate: string;
  maturityDate: string;
  accruedInterestMinorUnits: number;
  totalTaxWithheldMinorUnits: number;
  penaltyChargedMinorUnits: number;
  lastAccrualDate: string | null;
  maturityAction: string;
  status: string;
};

type ClientOption = { id: string; fullName: string; referenceNo: string };
type SavingsAccountOption = { id: string; accountNumber: string; clientId: string; status: string };

const TABS = [
  { value: 'accounts', label: 'Accounts', icon: Lock },
  { value: 'products', label: 'Products', icon: PackagePlus },
  { value: 'operations', label: 'Operations', icon: CalendarCheck },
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

export default function TermDepositsPage() {
  const { can } = useAuth();
  const canCreateProduct = can('settings.product.edit');
  const canEditAccounts = can('savings.edit');
  const canAccrue = can('accounting.entries.create');

  const [tab, setTab] = useState<TermDepositTab>('accounts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [accounts, setAccounts] = useState<TermDepositAccountRow[]>([]);
  const [products, setProducts] = useState<TermDepositProductRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [savings, setSavings] = useState<SavingsAccountOption[]>([]);
  const [postingOptions, setPostingOptions] = useState<PostingOptions | null>(null);

  // Open account form
  const [openProductId, setOpenProductId] = useState('');
  const [openClientId, setOpenClientId] = useState('');
  const [openAccountNumber, setOpenAccountNumber] = useState('');
  const [openPrincipalText, setOpenPrincipalText] = useState('');
  const [openTenureText, setOpenTenureText] = useState('90');
  const [openStartDate, setOpenStartDate] = useState(todayIso);
  const [openFundingMode, setOpenFundingMode] = useState<'CASH' | 'SAVINGS'>('CASH');
  const [openCashLedgerId, setOpenCashLedgerId] = useState('');
  const [openSavingsId, setOpenSavingsId] = useState('');
  const [openMaturityAction, setOpenMaturityAction] = useState<'PAYOUT_SAVINGS' | 'ROLLOVER'>('PAYOUT_SAVINGS');
  const [openInstallmentCount, setOpenInstallmentCount] = useState('3');
  const [openingAccount, setOpeningAccount] = useState(false);
  const [viewingAccount, setViewingAccount] = useState<TermDepositAccountRow | null>(null);
  const [viewingProduct, setViewingProduct] = useState<TermDepositProductRow | null>(null);

  // Create product form
  const [prodName, setProdName] = useState('');
  const [prodType, setProdType] = useState<'FIXED' | 'RECURRING'>('FIXED');
  const [prodMinPrincipalText, setProdMinPrincipalText] = useState('100000');
  const [prodMaxPrincipalText, setProdMaxPrincipalText] = useState('50000000');
  const [prodMinTenureText, setProdMinTenureText] = useState('30');
  const [prodMaxTenureText, setProdMaxTenureText] = useState('365');
  const [prodRateText, setProdRateText] = useState('10');
  const [prodWhtText, setProdWhtText] = useState('10');
  const [prodPenaltyText, setProdPenaltyText] = useState('20');
  const [prodLiabilityLedgerId, setProdLiabilityLedgerId] = useState('');
  const [prodExpenseLedgerId, setProdExpenseLedgerId] = useState('');
  const [prodPayableLedgerId, setProdPayableLedgerId] = useState('');
  const [prodWhtLedgerId, setProdWhtLedgerId] = useState('');
  const [prodPenaltyLedgerId, setProdPenaltyLedgerId] = useState('');
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Operations form
  const [opAccountId, setOpAccountId] = useState('');
  const [opAsOfDate, setOpAsOfDate] = useState(todayIso);
  const [opCashLedgerId, setOpCashLedgerId] = useState('');
  const [opSavingsId, setOpSavingsId] = useState('');
  const [opInstallmentNo, setOpInstallmentNo] = useState('2');
  const [opInstallmentAmountText, setOpInstallmentAmountText] = useState('');
  const [opReason, setOpReason] = useState('');
  const [runningOp, setRunningOp] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);
  const savingsLoadedRef = useRef(false);
  const postingOptionsLoadedRef = useRef(false);

  const loadAll = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const [accountRows, productRows, clientRows] = await Promise.all([
        apiGet<TermDepositAccountRow[]>('/api/term-deposit-accounts', controller.signal),
        apiGet<TermDepositProductRow[]>('/api/term-deposit-products', controller.signal),
        apiGetCached<ClientOption[] | { items?: ClientOption[] }>('/api/clients', 60_000, controller.signal).catch(() => []),
      ]);
      if (controller.signal.aborted) return;
      setAccounts(Array.isArray(accountRows) ? accountRows : []);
      setProducts(Array.isArray(productRows) ? productRows : []);
      setClients(Array.isArray(clientRows) ? clientRows : (clientRows?.items ?? []));
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Could not load term deposit records.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if ((openFundingMode === 'SAVINGS' || tab === 'operations') && !savingsLoadedRef.current) {
      savingsLoadedRef.current = true;
      apiGetCached<SavingsAccountOption[]>('/api/access/savings-accounts', 60_000)
        .then((rows) => setSavings(Array.isArray(rows) ? rows : []))
        .catch(() => { savingsLoadedRef.current = false; });
    }
  }, [openFundingMode, tab]);

  useEffect(() => {
    const needsPostingOptions = canEditAccounts || canCreateProduct || tab === 'products' || tab === 'operations';
    if (needsPostingOptions && !postingOptionsLoadedRef.current) {
      postingOptionsLoadedRef.current = true;
      getPostingOptions()
        .then((options) => setPostingOptions(options))
        .catch(() => { postingOptionsLoadedRef.current = false; });
    }
  }, [canEditAccounts, canCreateProduct, tab]);

  useEffect(() => {
    void loadAll();
    return () => controllerRef.current?.abort();
  }, [loadAll]);

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c.fullName])), [clients]);
  const selectedOpenProduct = openProductId ? productById.get(openProductId) ?? null : null;
  const activeAccounts = useMemo(() => accounts.filter((a) => a.status === 'ACTIVE'), [accounts]);
  const selectedOpAccount = useMemo(() => accounts.find((a) => a.id === opAccountId) ?? null, [accounts, opAccountId]);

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

  const clientSavingsOptions = useMemo(
    () => savings
      .filter((s) => openClientId && s.clientId === openClientId && s.status.toLowerCase() === 'active')
      .map((s) => ({ value: s.id, label: s.accountNumber })),
    [savings, openClientId],
  );

  const opSavingsOptions = useMemo(
    () => savings
      .filter((s) => selectedOpAccount && s.clientId === selectedOpAccount.clientId && s.status.toLowerCase() === 'active')
      .map((s) => ({ value: s.id, label: s.accountNumber })),
    [savings, selectedOpAccount],
  );

  async function handleOpenAccount() {
    const principalMinorUnits = parseMajorToMinor(openPrincipalText);
    const tenureDays = Number(openTenureText.trim());
    const trimmedNumber = openAccountNumber.trim();
    if (!openProductId || !openClientId || principalMinorUnits <= 0 || !Number.isInteger(tenureDays) || tenureDays <= 0) {
      notify.error({ title: 'Validation error', message: 'Product, member, principal, and tenure days are required.' });
      return;
    }
    if (trimmedNumber && !/^\d+$/.test(trimmedNumber)) {
      notify.error({ title: 'Validation error', message: 'Account number must contain numbers only (for example 9532050001).' });
      return;
    }
    if (openFundingMode === 'CASH' && !openCashLedgerId) {
      notify.error({ title: 'Validation error', message: 'Select the funding cash or bank ledger.' });
      return;
    }
    if (openFundingMode === 'SAVINGS' && !openSavingsId) {
      notify.error({ title: 'Validation error', message: 'Select the funding savings account.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Open term deposit?',
      message: trimmedNumber
        ? `Open ${trimmedNumber} for ${formatTzs(principalMinorUnits)} (${tenureDays} days).`
        : `Open a new term deposit (${formatTzs(principalMinorUnits)}, ${tenureDays} days) with the next numeric account number (953205xxxx).`,
    });
    if (!confirmed) return;

    setOpeningAccount(true);
    try {
      const created = await apiSend<{ accountNumber?: string }>('POST', '/api/term-deposit-accounts', {
        productId: openProductId,
        clientId: openClientId,
        accountNumber: trimmedNumber,
        principalMinorUnits,
        tenureDays,
        startDate: openStartDate,
        cashLedgerId: openFundingMode === 'CASH' ? openCashLedgerId : null,
        fundingSavingsAccountId: openFundingMode === 'SAVINGS' ? openSavingsId : null,
        linkedSavingsAccountId: openFundingMode === 'SAVINGS' ? openSavingsId : null,
        maturityAction: openMaturityAction,
        recurringInstallmentCount: selectedOpenProduct?.depositType === 'RECURRING' ? Number(openInstallmentCount) || 3 : 0,
      });
      notify.success({ title: 'Term deposit opened', message: `Account ${created?.accountNumber ?? trimmedNumber} is active.` });
      setOpenAccountNumber('');
      setOpenPrincipalText('');
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Open failed', message: isApiError(cause) ? cause.message : 'Could not open term deposit.' });
    } finally {
      setOpeningAccount(false);
    }
  }

  async function handleCreateProduct() {
    if (!prodName.trim() || !prodLiabilityLedgerId || !prodExpenseLedgerId || !prodPayableLedgerId) {
      notify.error({ title: 'Validation error', message: 'Product name and liability/expense/payable ledgers are required.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Create term deposit product?',
      message: `Create "${prodName.trim()}" (${prodType}).`,
    });
    if (!confirmed) return;

    setCreatingProduct(true);
    try {
      await apiSend('POST', '/api/term-deposit-products', {
        name: prodName.trim(),
        depositType: prodType,
        description: null,
        minPrincipalMinorUnits: parseMajorToMinor(prodMinPrincipalText),
        maxPrincipalMinorUnits: parseMajorToMinor(prodMaxPrincipalText),
        minTenureDays: Number(prodMinTenureText) || 30,
        maxTenureDays: Number(prodMaxTenureText) || 365,
        annualInterestRatePercent: Number(prodRateText) || 0,
        withholdingTaxRatePercent: Number(prodWhtText) || 0,
        prematurePenaltyRatePercent: Number(prodPenaltyText) || 0,
        depositLiabilityLedgerId: prodLiabilityLedgerId,
        interestExpenseLedgerId: prodExpenseLedgerId,
        interestPayableLedgerId: prodPayableLedgerId,
        withholdingTaxLedgerId: prodWhtLedgerId || null,
        penaltyIncomeLedgerId: prodPenaltyLedgerId || null,
      });
      notify.success({ title: 'Product created', message: `"${prodName.trim()}" is now available.` });
      setProdName('');
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Create failed', message: isApiError(cause) ? cause.message : 'Could not create product.' });
    } finally {
      setCreatingProduct(false);
    }
  }

  async function runOperation(kind: 'accrue' | 'mature' | 'close-premature' | 'installment') {
    if (!selectedOpAccount) {
      notify.error({ title: 'Account required', message: 'Select an active term deposit account first.' });
      return;
    }
    const label = kind === 'accrue'
      ? `Accrue interest through ${opAsOfDate}`
      : kind === 'mature'
        ? `Mature ${selectedOpAccount.accountNumber}`
        : kind === 'close-premature'
          ? `Close ${selectedOpAccount.accountNumber} prematurely`
          : `Pay installment ${opInstallmentNo}`;
    const confirmed = await notify.confirm({
      title: `${label}?`,
      message: `Confirm action on ${selectedOpAccount.accountNumber}.`,
      destructive: kind === 'close-premature',
    });
    if (!confirmed) return;

    setRunningOp(true);
    try {
      if (kind === 'accrue') {
        await apiSend('POST', `/api/term-deposit-accounts/${encodeURIComponent(selectedOpAccount.id)}/accrue?asOfDate=${encodeURIComponent(opAsOfDate)}`, {});
      } else if (kind === 'installment') {
        const amountMinorUnits = parseMajorToMinor(opInstallmentAmountText);
        if (amountMinorUnits <= 0) {
          notify.error({ title: 'Amount required', message: 'Enter a positive installment amount.' });
          setRunningOp(false);
          return;
        }
        await apiSend('POST', `/api/term-deposit-accounts/${encodeURIComponent(selectedOpAccount.id)}/installments/pay`, {
          installmentNo: Number(opInstallmentNo) || 2,
          amountMinorUnits,
          cashLedgerId: opCashLedgerId || null,
          fundingSavingsAccountId: opSavingsId || null,
          valueDate: opAsOfDate,
        });
      } else {
        await apiSend('POST', `/api/term-deposit-accounts/${encodeURIComponent(selectedOpAccount.id)}/${kind}`, {
          asOfDate: opAsOfDate,
          payoutCashLedgerId: opCashLedgerId || null,
          payoutSavingsAccountId: opSavingsId || null,
          reason: opReason.trim() || undefined,
        });
      }
      notify.success({ title: 'Operation completed', message: `${label} succeeded.` });
      await loadAll();
    } catch (cause) {
      notify.error({ title: 'Operation failed', message: isApiError(cause) ? cause.message : 'Operation could not be completed.' });
    } finally {
      setRunningOp(false);
    }
  }

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={() => { void loadAll(); }} />;

  return (
    <div className="page account-form-page">
      <PageHeader
        title="Term deposits"
        actions={(
          <ActionButton type="button" icon={<RefreshCw size={14} />} className="button-secondary" onClick={() => { void loadAll(); }}>
            Refresh
          </ActionButton>
        )}
      />

      <PageTabs ariaLabel="Term deposit sections" options={TABS} value={tab} onChange={setTab} idPrefix="term-deposits" />

      {tab === 'accounts' && (
        <div id="term-deposits-panel" role="tabpanel">
          <div className="card account-form-card-wide">
            <h3>Term deposit accounts</h3>
            {accounts.length === 0 ? (
              <EmptyState title="No term deposit accounts found." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Term deposit accounts">
                <table>
                  <thead>
                    <tr>
                      <th>Account</th>
                      <th>Member</th>
                      <th>Type</th>
                      <th>Principal</th>
                      <th>Accrued interest</th>
                      <th>Rate</th>
                      <th>Maturity</th>
                      <th>Action</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((acct) => (
                      <tr key={acct.id} {...clickableRowProps(() => setViewingAccount(acct))}>
                        <td>{acct.accountNumber}</td>
                        <td>{clientById.get(acct.clientId) ?? acct.clientId}</td>
                        <td>{acct.depositType}</td>
                        <td>{formatTzs(acct.principalMinorUnits)}</td>
                        <td>{formatTzs(acct.accruedInterestMinorUnits)}</td>
                        <td>{acct.annualInterestRatePercent}%</td>
                        <td>{acct.maturityDate}</td>
                        <td>{acct.maturityAction}</td>
                        <td>{acct.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>

          {canEditAccounts && (
            <div className="card account-form-card">
              <h3>Open term deposit</h3>
              <div className="account-form-grid">
                <div className="account-form-field">
                  <label htmlFor="td-product">Product</label>
                  <PopupSelect
                    ariaLabel="Term deposit product"
                    value={openProductId}
                    options={[{ value: '', label: 'Select product' }, ...products.filter((p) => p.isActive).map((p) => ({ value: p.id, label: `${p.name} (${p.depositType})` }))]}
                    onChange={setOpenProductId}
                    floatingMenu
                  />
                </div>
                <div className="account-form-field">
                  <label htmlFor="td-client">Member</label>
                  <SearchableSelect
                    id="td-client"
                    aria-label="Member"
                    value={openClientId}
                    options={clients.map((c) => ({ value: c.id, label: `${c.fullName} (${c.referenceNo})` }))}
                    onChange={setOpenClientId}
                    placeholder="Select member"
                  />
                </div>
                <label className="account-form-field">
                  Account number (optional)
                  <input inputMode="numeric" placeholder="Auto-assigned (e.g. 9532050001)" value={openAccountNumber} onChange={(e) => setOpenAccountNumber(e.target.value)} disabled={openingAccount} />
                </label>
                <label className="account-form-field">
                  Principal (TZS)
                  <input type="number" min="1" step="0.01" value={openPrincipalText} onChange={(e) => setOpenPrincipalText(e.target.value)} disabled={openingAccount} />
                </label>
                <label className="account-form-field">
                  Tenure (days)
                  <input type="number" min="1" step="1" value={openTenureText} onChange={(e) => setOpenTenureText(e.target.value)} disabled={openingAccount} />
                </label>
                <label className="account-form-field" htmlFor="td-start-date">
                  Start date
                  <DatePicker id="td-start-date" value={openStartDate} onChange={setOpenStartDate} />
                </label>
                <div className="account-form-field">
                  <label htmlFor="td-funding-mode">Funding source</label>
                  <PopupSelect
                    ariaLabel="Funding source"
                    value={openFundingMode}
                    options={[
                      { value: 'CASH', label: 'Cash or Bank ledger' },
                      { value: 'SAVINGS', label: 'Member savings account' },
                    ]}
                    onChange={(v) => setOpenFundingMode(v === 'SAVINGS' ? 'SAVINGS' : 'CASH')}
                    floatingMenu
                  />
                </div>
                {openFundingMode === 'CASH' ? (
                  <div className="account-form-field">
                    <label htmlFor="td-cash-ledger">Cash or bank ledger</label>
                    <PopupSelect
                      ariaLabel="Cash or bank ledger"
                      value={openCashLedgerId}
                      options={[{ value: '', label: 'Select ledger' }, ...assetLedgerOptions]}
                      onChange={setOpenCashLedgerId}
                      floatingMenu
                    />
                  </div>
                ) : (
                  <div className="account-form-field">
                    <label htmlFor="td-savings-account">Funding savings account</label>
                    <PopupSelect
                      ariaLabel="Funding savings account"
                      value={openSavingsId}
                      options={[{ value: '', label: 'Select savings account' }, ...clientSavingsOptions]}
                      onChange={setOpenSavingsId}
                      floatingMenu
                    />
                  </div>
                )}
                <div className="account-form-field">
                  <label htmlFor="td-maturity-action">Maturity action</label>
                  <PopupSelect
                    ariaLabel="Maturity action"
                    value={openMaturityAction}
                    options={[
                      { value: 'PAYOUT_SAVINGS', label: 'Payout to savings / cash' },
                      { value: 'ROLLOVER', label: 'Rollover principal + net interest' },
                    ]}
                    onChange={(v) => setOpenMaturityAction(v === 'ROLLOVER' ? 'ROLLOVER' : 'PAYOUT_SAVINGS')}
                    floatingMenu
                  />
                </div>
                {selectedOpenProduct?.depositType === 'RECURRING' && (
                  <label className="account-form-field">
                    Installment count
                    <input type="number" min="1" step="1" value={openInstallmentCount} onChange={(e) => setOpenInstallmentCount(e.target.value)} />
                  </label>
                )}
                <div className="account-form-actions account-form-field-full">
                  <ActionButton type="button" icon={<Plus size={14} />} className="button-primary" disabled={openingAccount} onClick={() => { void handleOpenAccount(); }}>
                    {openingAccount ? 'Opening…' : 'Open term deposit'}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'products' && (
        <div id="term-deposits-panel" role="tabpanel">
          <div className="card account-form-card-wide">
            <h3>Term deposit products</h3>
            {products.length === 0 ? (
              <EmptyState title="No term deposit products configured." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Term deposit products">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Tenure range</th>
                      <th>Annual rate</th>
                      <th>WHT</th>
                      <th>Premature penalty</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product.id} {...clickableRowProps(() => setViewingProduct(product))}>
                        <td>{product.name}</td>
                        <td>{product.depositType}</td>
                        <td>{product.minTenureDays} - {product.maxTenureDays} days</td>
                        <td>{product.annualInterestRatePercent}%</td>
                        <td>{product.withholdingTaxRatePercent}%</td>
                        <td>{product.prematurePenaltyRatePercent}%</td>
                        <td>{product.isActive ? 'Active' : 'Inactive'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>

          {canCreateProduct && (
            <div className="card account-form-card">
              <h3>Create term deposit product</h3>
              <div className="account-form-grid">
                <label className="account-form-field">
                  Product name
                  <input value={prodName} onChange={(e) => setProdName(e.target.value)} disabled={creatingProduct} />
                </label>
                <div className="account-form-field">
                  <label htmlFor="td-prod-type">Deposit type</label>
                  <PopupSelect
                    ariaLabel="Deposit type"
                    value={prodType}
                    options={[
                      { value: 'FIXED', label: 'Fixed Deposit (FD)' },
                      { value: 'RECURRING', label: 'Recurring Deposit (RD)' },
                    ]}
                    onChange={(v) => setProdType(v === 'RECURRING' ? 'RECURRING' : 'FIXED')}
                    floatingMenu
                  />
                </div>
                <label className="account-form-field">
                  Min principal (TZS)
                  <input type="number" min="0" value={prodMinPrincipalText} onChange={(e) => setProdMinPrincipalText(e.target.value)} />
                </label>
                <label className="account-form-field">
                  Max principal (TZS)
                  <input type="number" min="0" value={prodMaxPrincipalText} onChange={(e) => setProdMaxPrincipalText(e.target.value)} />
                </label>
                <label className="account-form-field">
                  Min tenure (days)
                  <input type="number" min="1" value={prodMinTenureText} onChange={(e) => setProdMinTenureText(e.target.value)} />
                </label>
                <label className="account-form-field">
                  Max tenure (days)
                  <input type="number" min="1" value={prodMaxTenureText} onChange={(e) => setProdMaxTenureText(e.target.value)} />
                </label>
                <label className="account-form-field">
                  Annual interest rate (%)
                  <input type="number" min="0" step="0.01" value={prodRateText} onChange={(e) => setProdRateText(e.target.value)} />
                </label>
                <label className="account-form-field">
                  WHT rate (%)
                  <input type="number" min="0" step="0.01" value={prodWhtText} onChange={(e) => setProdWhtText(e.target.value)} />
                </label>
                <label className="account-form-field">
                  Premature penalty (%)
                  <input type="number" min="0" step="0.01" value={prodPenaltyText} onChange={(e) => setProdPenaltyText(e.target.value)} />
                </label>
                <div className="account-form-field">
                  <label htmlFor="td-liab-ledger">Deposit liability ledger</label>
                  <PopupSelect ariaLabel="Deposit liability ledger" value={prodLiabilityLedgerId} options={[{ value: '', label: 'Select ledger' }, ...ledgerOptions]} onChange={setProdLiabilityLedgerId} floatingMenu />
                </div>
                <div className="account-form-field">
                  <label htmlFor="td-exp-ledger">Interest expense ledger</label>
                  <PopupSelect ariaLabel="Interest expense ledger" value={prodExpenseLedgerId} options={[{ value: '', label: 'Select ledger' }, ...ledgerOptions]} onChange={setProdExpenseLedgerId} floatingMenu />
                </div>
                <div className="account-form-field">
                  <label htmlFor="td-pay-ledger">Interest payable ledger</label>
                  <PopupSelect ariaLabel="Interest payable ledger" value={prodPayableLedgerId} options={[{ value: '', label: 'Select ledger' }, ...ledgerOptions]} onChange={setProdPayableLedgerId} floatingMenu />
                </div>
                <div className="account-form-field">
                  <label htmlFor="td-wht-ledger">WHT payable ledger</label>
                  <PopupSelect ariaLabel="WHT payable ledger" value={prodWhtLedgerId} options={[{ value: '', label: 'Optional ledger' }, ...ledgerOptions]} onChange={setProdWhtLedgerId} floatingMenu />
                </div>
                <div className="account-form-field">
                  <label htmlFor="td-pen-ledger">Penalty income ledger</label>
                  <PopupSelect ariaLabel="Penalty income ledger" value={prodPenaltyLedgerId} options={[{ value: '', label: 'Optional ledger' }, ...ledgerOptions]} onChange={setProdPenaltyLedgerId} floatingMenu />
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

      {tab === 'operations' && (
        <div id="term-deposits-panel" role="tabpanel">
          <div className="card account-form-card">
            <h3>Term deposit servicing</h3>
            {activeAccounts.length === 0 ? (
              <EmptyState title="No active term deposits available." />
            ) : (
              <div className="account-form-grid">
                <div className="account-form-field account-form-field-full">
                  <label htmlFor="op-account">Active account</label>
                  <SearchableSelect
                    id="op-account"
                    aria-label="Active term deposit account"
                    value={opAccountId}
                    options={activeAccounts.map((a) => ({ value: a.id, label: `${a.accountNumber} (${a.depositType}, ${formatTzs(a.principalMinorUnits)})` }))}
                    onChange={setOpAccountId}
                    placeholder="Select active account"
                  />
                </div>
                <label className="account-form-field" htmlFor="op-as-of">
                  As-of date
                  <DatePicker id="op-as-of" value={opAsOfDate} onChange={setOpAsOfDate} />
                </label>
                <div className="account-form-field">
                  <label htmlFor="op-cash-ledger">Settlement cash ledger</label>
                  <PopupSelect ariaLabel="Settlement cash ledger" value={opCashLedgerId} options={[{ value: '', label: 'Optional ledger' }, ...assetLedgerOptions]} onChange={setOpCashLedgerId} floatingMenu />
                </div>
                <div className="account-form-field">
                  <label htmlFor="op-savings">Savings account</label>
                  <PopupSelect ariaLabel="Payout or funding savings account" value={opSavingsId} options={[{ value: '', label: 'Optional savings' }, ...opSavingsOptions]} onChange={setOpSavingsId} floatingMenu />
                </div>
                <label className="account-form-field">
                  Reason / notes
                  <input value={opReason} onChange={(e) => setOpReason(e.target.value)} />
                </label>
                {selectedOpAccount?.depositType === 'RECURRING' && (
                  <>
                    <label className="account-form-field">
                      Installment number
                      <input type="number" min="1" value={opInstallmentNo} onChange={(e) => setOpInstallmentNo(e.target.value)} />
                    </label>
                    <label className="account-form-field">
                      Installment amount (TZS)
                      <input type="number" min="1" step="0.01" value={opInstallmentAmountText} onChange={(e) => setOpInstallmentAmountText(e.target.value)} />
                    </label>
                  </>
                )}
                <div className="account-form-actions account-form-field-full" style={{ gap: 8, flexWrap: 'wrap' }}>
                  {canAccrue && (
                    <ActionButton type="button" icon={<CalendarCheck size={14} />} className="button-secondary" disabled={runningOp || !selectedOpAccount} onClick={() => { void runOperation('accrue'); }}>
                      Accrue interest
                    </ActionButton>
                  )}
                  {canEditAccounts && selectedOpAccount?.depositType === 'RECURRING' && (
                    <ActionButton type="button" icon={<Plus size={14} />} className="button-secondary" disabled={runningOp} onClick={() => { void runOperation('installment'); }}>
                      Pay installment
                    </ActionButton>
                  )}
                  {canEditAccounts && (
                    <>
                      <ActionButton type="button" icon={<Lock size={14} />} className="button-primary" disabled={runningOp || !selectedOpAccount} onClick={() => { void runOperation('mature'); }}>
                        Mature account
                      </ActionButton>
                      <ActionButton type="button" icon={<Scissors size={14} />} className="button-secondary" disabled={runningOp || !selectedOpAccount} onClick={() => { void runOperation('close-premature'); }}>
                        Close prematurely
                      </ActionButton>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      <RecordDetailModal
        open={viewingAccount !== null}
        title={viewingAccount ? `Term deposit ${viewingAccount.accountNumber}` : 'Term deposit details'}
        onClose={() => setViewingAccount(null)}
        sections={viewingAccount ? [{
          title: 'Account summary',
          fields: [
            { label: 'Account number', value: viewingAccount.accountNumber },
            { label: 'Member', value: clientById.get(viewingAccount.clientId) ?? viewingAccount.clientId },
            { label: 'Deposit type', value: viewingAccount.depositType },
            { label: 'Principal', value: formatTzs(viewingAccount.principalMinorUnits) },
            { label: 'Accrued interest', value: formatTzs(viewingAccount.accruedInterestMinorUnits) },
            { label: 'Annual rate', value: `${viewingAccount.annualInterestRatePercent}%` },
            { label: 'Maturity date', value: viewingAccount.maturityDate },
            { label: 'Maturity action', value: viewingAccount.maturityAction },
            { label: 'Status', value: viewingAccount.status },
          ],
        }] : []}
      />
      <RecordDetailModal
        open={viewingProduct !== null}
        title={viewingProduct ? viewingProduct.name : 'Term deposit product'}
        onClose={() => setViewingProduct(null)}
        sections={viewingProduct ? [{
          title: 'Product details',
          fields: [
            { label: 'Product name', value: viewingProduct.name },
            { label: 'Deposit type', value: viewingProduct.depositType },
            { label: 'Annual interest rate', value: `${viewingProduct.annualInterestRatePercent}%` },
            { label: 'Principal range', value: `${formatTzs(viewingProduct.minPrincipalMinorUnits)} – ${formatTzs(viewingProduct.maxPrincipalMinorUnits)}` },
            { label: 'Tenure range (days)', value: `${viewingProduct.minTenureDays} – ${viewingProduct.maxTenureDays}` },
            { label: 'Status', value: viewingProduct.isActive ? 'Active' : 'Inactive' },
          ],
        }] : []}
      />
    </div>
  );
}
