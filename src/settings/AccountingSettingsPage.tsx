import { useCallback, useEffect, useRef, useState } from 'react';
import { Calculator, Lock, Plus, RotateCcw, Save, Search, TableColumnsSplit, Trash2, Unlock, X } from 'lucide-react';
import { isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { PageHeader } from '../ui/PageHeader';
import { DialogShell } from '../ui/DialogShell';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { ActionButton } from '../ui/ActionButton';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { SearchableSelect, type SearchableOption } from '../ui/SearchableSelect';
import { DatePicker } from '../ui/DatePicker';
import { PageTabs } from '../ui/PageTabs';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import {
  listCoaLedgers,
  listFinancialYears,
  listAccountingCategories,
  listCashBankAccounts,
  listNumberSequences,
  listTaxRates,
  getAccountingSettings,
  updateCashBankAccount,
  updateInterBranchLedger,
  updateGeneralSettings,
  createTaxRate,
  createFinancialYear,
  setFinancialYearLock,
  activateFinancialYear,
  previewCloseFinancialYear,
  closeFinancialYear,
  reopenFinancialYear,
  type CoaLedger,
  type FinancialYear,
  type FinancialYearClosePreview,
  type AccountingCategory,
  type CashBankAccount,
  type NumberSequenceSummary,
  type TaxRate,
  type AccountingSettings,
} from './accounting-settings';
import './branches.css';
import './AccountingSettings.css';
import './accounting-settings.css';
type Tab = 'interBranch' | 'financialYear' | 'general' | 'categories' | 'cashBank' | 'taxRates';
type AccountingColumn = { key: string; label: string };
type TaxComponentDraft = { key: string; name: string; code: string; rate: string; ledgerCode: string };

function newTaxComponentDraft(): TaxComponentDraft {
  return { key: crypto.randomUUID(), name: '', code: '', rate: '', ledgerCode: '' };
}

const FINANCIAL_YEAR_COLUMNS: AccountingColumn[] = [
  { key: 'label', label: 'Label' }, { key: 'prefix', label: 'Prefix' },
  { key: 'start', label: 'Financial year start' }, { key: 'end', label: 'Financial year end' },
  { key: 'status', label: 'Status' }, { key: 'locked', label: 'Period lock' },
  { key: 'closed', label: 'Closed' }, { key: 'actions', label: 'Actions' },
];

function formatMinorAmount(currency: string, minorUnits: number): string {
  const value = (minorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency} ${value}`;
}
const CATEGORY_COLUMNS: AccountingColumn[] = [
  { key: 'name', label: 'Name' }, { key: 'parent', label: 'Parent category' }, { key: 'code', label: 'Code' },
];
const CASH_BANK_COLUMNS: AccountingColumn[] = [
  { key: 'number', label: 'Account number' }, { key: 'name', label: 'Account name' },
  { key: 'type', label: 'Type' }, { key: 'ledger', label: 'General ledger code' }, { key: 'actions', label: 'Actions' },
];
const TAX_RATE_COLUMNS: AccountingColumn[] = [
  { key: 'name', label: 'Name' }, { key: 'code', label: 'Code' },
  { key: 'description', label: 'Description' }, { key: 'active', label: 'Active' },
];

const TABS: { id: Tab; label: string }[] = [
  { id: 'interBranch', label: 'Inter branch setting' },
  { id: 'financialYear', label: 'Financial year' },
  { id: 'general', label: 'General settings' },
  { id: 'categories', label: 'Manage categories' },
  { id: 'cashBank', label: 'Cash/bank accounts' },
  { id: 'taxRates', label: 'Tax rates' },
];

export default function AccountingSettingsPage() {
  const { can } = useAuth();
  const canEditAccounting = can('settings.accounting.edit');
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [tab, setTab] = useState<Tab>('interBranch');
  const [ledgers, setLedgers] = useState<CoaLedger[]>([]);
  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([]);
  const [categories, setCategories] = useState<AccountingCategory[]>([]);
  const [cashBankAccounts, setCashBankAccounts] = useState<CashBankAccount[]>([]);
  const [numberSequences, setNumberSequences] = useState<NumberSequenceSummary[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [accountingSettings, setAccountingSettings] = useState<AccountingSettings | null>(null);
  const [editingAccount, setEditingAccount] = useState<CashBankAccount | null>(null);
  const [editAccountNumber, setEditAccountNumber] = useState('');
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('');
  const [editLedgerCode, setEditLedgerCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [showTaxRateDialog, setShowTaxRateDialog] = useState(false);
  const [showFinancialYearDialog, setShowFinancialYearDialog] = useState(false);
  const [yearLabel, setYearLabel] = useState('');
  const [yearPrefix, setYearPrefix] = useState('');
  const [yearStart, setYearStart] = useState('');
  const [yearEnd, setYearEnd] = useState('');
  const [yearIsActive, setYearIsActive] = useState(false);
  const [busyYearId, setBusyYearId] = useState<string | null>(null);
  const [closingYear, setClosingYear] = useState<FinancialYear | null>(null);
  const [closePreview, setClosePreview] = useState<FinancialYearClosePreview | null>(null);
  const [closePreviewLoading, setClosePreviewLoading] = useState(false);
  const [closePreviewError, setClosePreviewError] = useState<string | null>(null);
  const [selectedRetainedEarningsId, setSelectedRetainedEarningsId] = useState('');
  const [reopeningYear, setReopeningYear] = useState<FinancialYear | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const closePreviewAbortRef = useRef<AbortController | null>(null);
  const [taxRateName, setTaxRateName] = useState('');
  const [taxRateCode, setTaxRateCode] = useState('');
  const [taxRateDescription, setTaxRateDescription] = useState('');
  const [taxRateActive, setTaxRateActive] = useState(true);
  const [taxComponents, setTaxComponents] = useState<TaxComponentDraft[]>([newTaxComponentDraft()]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const loadedTabsRef = useRef<Set<Tab>>(new Set());
  const ledgersLoadedRef = useRef(false);

  const ensureLedgersLoaded = useCallback(async () => {
    if (ledgersLoadedRef.current) return;
    try {
      const l = await listCoaLedgers('');
      setLedgers(l);
      ledgersLoadedRef.current = true;
    } catch {
      // Leave unloaded so next attempt can retry.
    }
  }, []);

  const loadTab = useCallback(async (targetTab: Tab, force = false) => {
    if (!force && loadedTabsRef.current.has(targetTab)) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);
    setForbidden(false);

    try {
      if (targetTab === 'interBranch') {
        const [l, as] = await Promise.all([
          listCoaLedgers('', controller.signal),
          getAccountingSettings(controller.signal).catch((failure: unknown) => {
            if (isApiError(failure) && failure.status === 404) return null;
            throw failure;
          }),
        ]);
        if (controller.signal.aborted) return;
        setLedgers(l);
        ledgersLoadedRef.current = true;
        setAccountingSettings(as);
      } else if (targetTab === 'financialYear') {
        const f = await listFinancialYears(controller.signal);
        if (controller.signal.aborted) return;
        setFinancialYears(f);
      } else if (targetTab === 'general') {
        const [as, ns] = await Promise.all([
          getAccountingSettings(controller.signal).catch((failure: unknown) => {
            if (isApiError(failure) && failure.status === 404) return null;
            throw failure;
          }),
          listNumberSequences(controller.signal).catch((failure: unknown) => {
            if (isApiError(failure) && (failure.status === 404 || failure.status === 403)) return [] as NumberSequenceSummary[];
            throw failure;
          }),
        ]);
        if (controller.signal.aborted) return;
        setAccountingSettings(as);
        setNumberSequences(ns);
      } else if (targetTab === 'categories') {
        const c = await listAccountingCategories(controller.signal);
        if (controller.signal.aborted) return;
        setCategories(c);
      } else if (targetTab === 'cashBank') {
        const cb = await listCashBankAccounts(controller.signal);
        if (controller.signal.aborted) return;
        setCashBankAccounts(cb);
      } else if (targetTab === 'taxRates') {
        const tr = await listTaxRates(controller.signal);
        if (controller.signal.aborted) return;
        setTaxRates(tr);
      }
      loadedTabsRef.current.add(targetTab);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (isApiError(failure) && failure.status === 403) {
        setForbidden(true);
      } else {
        setError(isApiError(failure) ? failure.message : 'Could not load accounting settings.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTab(tab);
  }, [tab, loadTab]);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      closePreviewAbortRef.current?.abort();
    };
  }, []);

  const loadClosePreview = useCallback(async (year: FinancialYear) => {
    closePreviewAbortRef.current?.abort();
    const controller = new AbortController();
    closePreviewAbortRef.current = controller;
    setClosePreviewLoading(true);
    setClosePreviewError(null);
    setClosePreview(null);
    setSelectedRetainedEarningsId('');
    try {
      const preview = await previewCloseFinancialYear(year.id, controller.signal);
      if (controller.signal.aborted) return;
      setClosePreview(preview);
      const preferred = preview.equityLedgers.find((ledger) => /retained/i.test(ledger.name))
        ?? (preview.equityLedgers.length === 1 ? preview.equityLedgers[0] : undefined);
      setSelectedRetainedEarningsId(preferred?.id ?? '');
    } catch (failure) {
      if (controller.signal.aborted) return;
      setClosePreviewError(isApiError(failure) ? failure.message : 'Could not load year-end closing preview.');
    } finally {
      if (!controller.signal.aborted) setClosePreviewLoading(false);
    }
  }, []);

  async function handleActivateFinancialYear(year: FinancialYear) {
    setBusyYearId(year.id);
    try {
      await activateFinancialYear(year.id);
      show(`Financial year ${year.label} is now active.`, 'success');
      await loadTab('financialYear', true);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not activate the financial year.', 'error');
    } finally {
      setBusyYearId(null);
    }
  }

  async function toggleFinancialYearLock(year: FinancialYear) {
    const nextLocked = !year.accountLocked;
    setBusyYearId(year.id);
    try {
      await setFinancialYearLock(year.id, nextLocked);
      show(`Financial year ${year.label} ${nextLocked ? 'locked' : 'unlocked'}.`, 'success');
      await loadTab('financialYear', true);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : `Could not ${nextLocked ? 'lock' : 'unlock'} the financial year.`, 'error');
    } finally {
      setBusyYearId(null);
    }
  }

  function openCloseYearDialog(year: FinancialYear) {
    setClosingYear(year);
    void loadClosePreview(year);
  }

  function closeCloseYearDialog() {
    if (saving) return;
    closePreviewAbortRef.current?.abort();
    setClosingYear(null);
    setClosePreview(null);
    setClosePreviewError(null);
    setSelectedRetainedEarningsId('');
  }

  async function confirmCloseYear() {
    if (!closingYear || !selectedRetainedEarningsId) return;
    setSaving(true);
    try {
      const result = await closeFinancialYear(closingYear.id, selectedRetainedEarningsId);
      const detail = result.closingJournalNumber
        ? ` Posted closing journal ${result.closingJournalNumber}.`
        : ' No P&L balances required a closing journal.';
      show(`Financial year ${closingYear.label} closed.${detail}`, 'success');
      closePreviewAbortRef.current?.abort();
      setClosingYear(null);
      setClosePreview(null);
      setClosePreviewError(null);
      setSelectedRetainedEarningsId('');
      await loadTab('financialYear', true);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not close the financial year.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function openReopenYearDialog(year: FinancialYear) {
    setReopeningYear(year);
    setReopenReason('');
  }

  function closeReopenYearDialog() {
    if (saving) return;
    setReopeningYear(null);
    setReopenReason('');
  }

  async function confirmReopenYear() {
    if (!reopeningYear) return;
    const trimmed = reopenReason.trim();
    if (trimmed.length < 3) {
      show('Enter a reopen reason of at least 3 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      await reopenFinancialYear(reopeningYear.id, trimmed);
      show(`Financial year ${reopeningYear.label} reopened and unlocked.`, 'success');
      setReopeningYear(null);
      setReopenReason('');
      await loadTab('financialYear', true);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not reopen the financial year.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function saveAccount() {
    if (!editingAccount) return;
    const trimmedNumber = editAccountNumber.trim();
    if (trimmedNumber && !/^\d+$/.test(trimmedNumber)) {
      show('Account number must contain numbers only (for example 9532010001).', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateCashBankAccount(editingAccount.id, {
        name: editName,
        type: editType,
        accountCode: editLedgerCode,
        accountNumber: trimmedNumber || undefined,
      });
      setEditingAccount(null);
      await loadTab('cashBank', true);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not update the account.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function saveFinancialYear() {
    setSaving(true);
    try {
      await createFinancialYear({
        label: yearLabel.trim(),
        prefix: yearPrefix.trim() || null,
        fyStart: yearStart,
        fyEnd: yearEnd,
        isActive: yearIsActive,
      });
      show('Financial year created.', 'success');
      setShowFinancialYearDialog(false);
      setYearLabel('');
      setYearPrefix('');
      setYearStart('');
      setYearEnd('');
      setYearIsActive(false);
      await loadTab('financialYear', true);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not create the financial year.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function saveTaxRate() {
    const components = taxComponents.map((component) => ({
      name: component.name.trim(),
      code: component.code.trim(),
      rate: Number(component.rate),
      ledgerCode: component.ledgerCode,
    }));
    if (components.some((component) => !component.name || !component.code || !component.ledgerCode ||
        !Number.isFinite(component.rate) || component.rate < 0 || component.rate > 100)) {
      show('Complete each tax component with a valid rate and active COA ledger.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createTaxRate({
        name: taxRateName.trim(),
        code: taxRateCode.trim(),
        description: taxRateDescription.trim() || null,
        isActive: taxRateActive,
        components,
      });
      setShowTaxRateDialog(false);
      setTaxRateName('');
      setTaxRateCode('');
      setTaxRateDescription('');
      setTaxRateActive(true);
      setTaxComponents([newTaxComponentDraft()]);
      await loadTab('taxRates', true);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not add the tax rate.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const taxLedgerCounts = new Map<string, number>();
  ledgers.filter((ledger) => ledger.isActive).forEach((ledger) => {
    taxLedgerCounts.set(ledger.code, (taxLedgerCounts.get(ledger.code) ?? 0) + 1);
  });
  const taxLedgerOptions = ledgers
    .filter((ledger) => ledger.isActive && taxLedgerCounts.get(ledger.code) === 1)
    .map((ledger) => ({ value: ledger.code, label: `${ledger.code} · ${ledger.name}` }));

  async function saveInterBranchLedger(ledgerId: string | null) {
    setSaving(true);
    try {
      const updated = await updateInterBranchLedger(ledgerId);
      setAccountingSettings(updated);
      show('Inter-branch ledger saved.', 'success');
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not save the inter-branch ledger.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Accounting" icon={<Calculator size={20} />} trail={[{ label: 'Settings' }, { label: 'Accounting' }]} actions={tab === 'financialYear' ? <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowFinancialYearDialog(true)}>Add financial year</ActionButton> : undefined} />
      <section className="shell-panel" aria-label="Accounting settings">
        <PageTabs idPrefix="accounting-settings" ariaLabel="Accounting settings sections" options={TABS.map((t) => ({ value: t.id, label: t.label }))} value={tab} onChange={setTab} />

        <div id="accounting-settings-panel" aria-labelledby={`accounting-settings-tab-${tab}`} role="tabpanel">
        {forbidden ? (
          <ForbiddenState message="Your role cannot view accounting settings. Ask an administrator for the accounting view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadTab(tab, true)} />
        ) : loading ? (
          <LoadingState label="Loading accounting settings…" />
        ) : tab === 'interBranch' ? (
          <InterBranchTab ledgers={ledgers} savedLedgerId={accountingSettings?.interBranchLedgerId ?? null} configured={accountingSettings !== null} saving={saving} onSave={saveInterBranchLedger} onConfigure={() => setTab('general')} />
        ) : tab === 'general' ? (
          <GeneralSettingsTab settings={accountingSettings} sequences={numberSequences} onSaved={() => void loadTab('general', true)} />
        ) : tab === 'financialYear' ? (
          <FinancialYearTab
            years={financialYears}
            canEdit={canEditAccounting}
            busyId={busyYearId}
            onActivate={(year) => void handleActivateFinancialYear(year)}
            onToggleLock={(year) => void toggleFinancialYearLock(year)}
            onOpenClose={openCloseYearDialog}
            onOpenReopen={openReopenYearDialog}
          />
        ) : tab === 'categories' ? (
          <CategoriesTab categories={categories} />
        ) : tab === 'cashBank' ? (
          <CashBankTab accounts={cashBankAccounts} onEdit={(acct) => {
            void ensureLedgersLoaded();
            setEditingAccount(acct);
            setEditAccountNumber(acct.accountNumber);
            setEditName(acct.name);
            setEditType(acct.type);
            setEditLedgerCode(acct.accountCode);
          }} />
        ) : tab === 'taxRates' ? (
          <TaxRatesTab taxRates={taxRates} onAdd={() => { void ensureLedgersLoaded(); setShowTaxRateDialog(true); }} />
        ) : (
          <EmptyState
            title="Choose a section."
            description="Select a tab above to view its settings."
          />
        )}
        </div>
      </section>

      <DialogShell
        title="Create financial year"
        className="accounting-editor"
        open={showFinancialYearDialog}
        onClose={() => { if (!saving) setShowFinancialYearDialog(false); }}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => setShowFinancialYearDialog(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled={saving || !yearLabel.trim() || !yearStart || !yearEnd || yearStart > yearEnd} onClick={() => void saveFinancialYear()}>{saving ? 'Saving…' : 'Create fiscal year'}</ActionButton>
          </>
        )}
      >
        <div className="branch-section-body">
          <label className="branch-field"><span className="required-label-text">Label <span className="required-marker" aria-hidden="true">*</span></span><input className="input" name="financialYearLabel" maxLength={64} value={yearLabel} onChange={(event) => setYearLabel(event.target.value)} /></label>
          <label className="branch-field"><span>Prefix</span><input className="input" name="financialYearPrefix" maxLength={32} value={yearPrefix} onChange={(event) => setYearPrefix(event.target.value)} /></label>
          <div className="branch-field"><span>Start date <span className="required-marker" aria-hidden="true">*</span></span><DatePicker value={yearStart} onChange={setYearStart} ariaLabel="Financial year start date" /></div>
          <div className="branch-field"><span>End date <span className="required-marker" aria-hidden="true">*</span></span><DatePicker value={yearEnd} onChange={setYearEnd} ariaLabel="Financial year end date" /></div>
          <label className="branch-check"><input type="checkbox" name="financialYearActive" checked={yearIsActive} onChange={(event) => setYearIsActive(event.target.checked)} /><span><strong>Set as active</strong></span></label>
        </div>
      </DialogShell>

      <DialogShell
        title={closingYear ? `Close financial year — ${closingYear.label}` : 'Close financial year'}
        className="accounting-editor"
        open={closingYear !== null}
        onClose={closeCloseYearDialog}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={closeCloseYearDialog}>Cancel</ActionButton>
            <ActionButton
              type="button"
              icon={<Lock />}
              className="button-primary"
              disabled={saving || closePreviewLoading || !closePreview || !selectedRetainedEarningsId}
              onClick={() => void confirmCloseYear()}
            >
              {saving ? 'Closing…' : 'Confirm close year'}
            </ActionButton>
          </>
        )}
      >
        <div className="branch-section-body" style={{ display: 'grid', gap: 'var(--space-3)' }}>
          {closePreviewLoading ? (
            <LoadingState label="Calculating year-end P&L closing preview…" />
          ) : closePreviewError ? (
            <ErrorState message={closePreviewError} onRetry={() => closingYear && void loadClosePreview(closingYear)} />
          ) : closePreview ? (
            <>
              <p className="branch-section-note">
                Closing <strong>{closePreview.label}</strong> ({closePreview.fyStart} to {closePreview.fyEnd}) locks the fiscal period and transfers net income/expense from <strong>{closePreview.postedJournalCount}</strong> posted journal(s) into the selected Retained Earnings ledger.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 'var(--space-2)' }}>
                <div style={{ padding: 'var(--space-2)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-sm)' }}>
                  <div className="branch-section-note">Total income</div>
                  <strong>{formatMinorAmount(closePreview.currency, closePreview.totalIncomeMinorUnits)}</strong>
                </div>
                <div style={{ padding: 'var(--space-2)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-sm)' }}>
                  <div className="branch-section-note">Total expense</div>
                  <strong>{formatMinorAmount(closePreview.currency, closePreview.totalExpenseMinorUnits)}</strong>
                </div>
                <div style={{ padding: 'var(--space-2)', borderWidth: 1, borderStyle: 'solid', borderColor: 'var(--color-border)', borderRadius: 'var(--radius-sm)' }}>
                  <div className="branch-section-note">{closePreview.netSurplusMinorUnits >= 0 ? 'Net surplus' : 'Net deficit'}</div>
                  <strong>{formatMinorAmount(closePreview.currency, closePreview.netSurplusMinorUnits)}</strong>
                </div>
              </div>
              {closePreview.lines.length === 0 ? (
                <p className="branch-field-hint" role="status">No posted income or expense balances in this fiscal period. Closing will lock the period with no closing journal required.</p>
              ) : (
                <div className="branch-table-wrap">
                  <table className="branch-table">
                    <caption className="visually-hidden">Year-end closing P&amp;L lines</caption>
                    <thead>
                      <tr>
                        <th scope="col">Code</th>
                        <th scope="col">Ledger</th>
                        <th scope="col">Class</th>
                        <th scope="col">Closing debit</th>
                        <th scope="col">Closing credit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {closePreview.lines.map((line) => (
                        <tr key={line.ledgerId}>
                          <th scope="row">{line.ledgerCode}</th>
                          <td>{line.ledgerName}</td>
                          <td>{line.accountClass}</td>
                          <td>{line.closingDebitMinorUnits > 0 ? formatMinorAmount(closePreview.currency, line.closingDebitMinorUnits) : '—'}</td>
                          <td>{line.closingCreditMinorUnits > 0 ? formatMinorAmount(closePreview.currency, line.closingCreditMinorUnits) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="branch-field">
                <span>Retained earnings (Equity) ledger <span className="required-marker" aria-hidden="true">*</span></span>
                <SearchableSelect
                  options={closePreview.equityLedgers.map((ledger) => ({ value: ledger.id, label: `${ledger.code} · ${ledger.name}` }))}
                  value={selectedRetainedEarningsId}
                  onChange={setSelectedRetainedEarningsId}
                  aria-label="Retained earnings Equity ledger"
                  placeholder="Select Equity ledger"
                  emptyMessage="No active Equity ledgers are available"
                />
              </div>
            </>
          ) : null}
        </div>
      </DialogShell>

      <DialogShell
        title={reopeningYear ? `Reopen financial year — ${reopeningYear.label}` : 'Reopen financial year'}
        className="accounting-editor"
        open={reopeningYear !== null}
        onClose={closeReopenYearDialog}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={closeReopenYearDialog}>Cancel</ActionButton>
            <ActionButton
              type="button"
              icon={<Unlock />}
              className="button-primary"
              disabled={saving || reopenReason.trim().length < 3}
              onClick={() => void confirmReopenYear()}
            >
              {saving ? 'Reopening…' : 'Reopen financial year'}
            </ActionButton>
          </>
        )}
      >
        <div className="branch-section-body" style={{ display: 'grid', gap: 'var(--space-2)' }}>
          <p className="branch-section-note">
            Reopening reverses any posted year-end closing journal entry for <strong>{reopeningYear?.label}</strong> and unlocks transactions in that fiscal period. An audit record will be written.
          </p>
          <label className="branch-field">
            <span className="required-label-text">Reopen reason <span className="required-marker" aria-hidden="true">*</span></span>
            <textarea
              className="input"
              name="financialYearReopenReason"
              maxLength={300}
              rows={3}
              value={reopenReason}
              onChange={(event) => setReopenReason(event.target.value)}
              placeholder="Explain why this closed fiscal year is being reopened"
            />
          </label>
        </div>
      </DialogShell>

      <DialogShell
        title="Update account"
        className="accounting-editor"
        open={editingAccount !== null}
        onClose={() => setEditingAccount(null)}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setEditingAccount(null)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled={saving} onClick={() => void saveAccount()}>{saving ? 'Saving…' : 'Save'}</ActionButton>
          </>
        )}
      >
        <div className="branch-section-body">
          <div className="branch-field">
            <span>Account number (numbers only)</span>
            <input className="input" inputMode="numeric" placeholder="e.g. 9532010001" name="cashBankAccountNumber" value={editAccountNumber} onChange={(e) => setEditAccountNumber(e.target.value)} />
          </div>
          <div className="branch-field">
            <span>Name <span className="required-marker" aria-hidden="true">*</span></span>
            <input className="input" name="cashBankAccountName" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div className="branch-field">
            <span>Type <span className="required-marker" aria-hidden="true">*</span></span>
            <SearchableSelect
              options={[{ value: 'Cash', label: 'Cash' }, { value: 'Bank', label: 'Bank' }]}
              value={editType}
              onChange={setEditType}
              placeholder="Select or type to search"
            />
          </div>
          <div className="branch-field">
            <span>General ledger code <span className="required-marker" aria-hidden="true">*</span></span>
            <SearchableSelect
              options={ledgers.map((l) => ({ value: l.code, label: `${l.code} ${l.name}` }))}
              value={editLedgerCode}
              onChange={setEditLedgerCode}
              placeholder="Select or type to search"
            />
          </div>
        </div>
      </DialogShell>

      <DialogShell
        title="Add tax rate"
        className="accounting-editor"
        open={showTaxRateDialog}
        onClose={() => setShowTaxRateDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowTaxRateDialog(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled={saving || !taxRateName.trim() || !taxRateCode.trim() || taxComponents.length === 0 || taxComponents.some((component) => !component.name.trim() || !component.code.trim() || !component.ledgerCode || component.rate.trim() === '')} onClick={() => void saveTaxRate()}>{saving ? 'Saving…' : 'Save'}</ActionButton>
          </>
        )}
      >
        <div className="branch-section-body">
          <div className="branch-field">
            <span>Name <span className="required-marker" aria-hidden="true">*</span></span>
            <input className="input" name="taxRateName" value={taxRateName} onChange={(e) => setTaxRateName(e.target.value)} />
          </div>
          <div className="branch-field">
            <span>Code <span className="required-marker" aria-hidden="true">*</span></span>
            <input className="input" name="taxRateCode" value={taxRateCode} onChange={(e) => setTaxRateCode(e.target.value)} />
          </div>
          <div className="branch-field">
            <span>Description</span>
            <input className="input" name="taxRateDescription" value={taxRateDescription} onChange={(e) => setTaxRateDescription(e.target.value)} />
          </div>
          <section className="tax-component-editor" aria-labelledby="tax-components-heading">
            <div className="tax-component-editor-heading">
              <h3 id="tax-components-heading">Tax components</h3>
              <ActionButton type="button" icon={<Plus />} className="button-secondary" onClick={() => setTaxComponents((current) => [...current, newTaxComponentDraft()])}>Add component</ActionButton>
            </div>
            {taxComponents.map((component, index) => (
              <div className="tax-component-row" key={component.key}>
                <label className="branch-field">
                  <span>Component name <span className="required-marker" aria-hidden="true">*</span></span>
                  <input className="input" name={`tax-component-name-${component.key}`} value={component.name} onChange={(event) => setTaxComponents((current) => current.map((item) => item.key === component.key ? { ...item, name: event.target.value } : item))} />
                </label>
                <label className="branch-field">
                  <span>Component code <span className="required-marker" aria-hidden="true">*</span></span>
                  <input className="input" name={`tax-component-code-${component.key}`} value={component.code} onChange={(event) => setTaxComponents((current) => current.map((item) => item.key === component.key ? { ...item, code: event.target.value } : item))} />
                </label>
                <label className="branch-field">
                  <span>Rate (%) <span className="required-marker" aria-hidden="true">*</span></span>
                  <input className="input" name={`tax-component-rate-${component.key}`} type="number" min="0" max="100" step="0.01" value={component.rate} onChange={(event) => setTaxComponents((current) => current.map((item) => item.key === component.key ? { ...item, rate: event.target.value } : item))} />
                </label>
                <div className="branch-field">
                  <span>COA ledger <span className="required-marker" aria-hidden="true">*</span></span>
                  <SearchableSelect
                    options={taxLedgerOptions}
                    value={component.ledgerCode}
                    onChange={(ledgerCode) => setTaxComponents((current) => current.map((item) => item.key === component.key ? { ...item, ledgerCode } : item))}
                    aria-label={`COA ledger for tax component ${index + 1}`}
                    placeholder="Select or type to search"
                    emptyMessage="No active unique ledger codes are available"
                  />
                </div>
                <ActionButton type="button" icon={<Trash2 />} className="button-secondary tax-component-remove" aria-label={`Remove tax component ${index + 1}`} disabled={taxComponents.length === 1} onClick={() => setTaxComponents((current) => current.filter((item) => item.key !== component.key))}>Remove</ActionButton>
              </div>
            ))}
            {taxLedgerOptions.length === 0 && <p className="branch-field-hint" role="status">No active, uniquely coded COA ledgers are available for tax mapping.</p>}
          </section>
          <label className="branch-check">
            <input type="checkbox" name="taxRateActive" checked={taxRateActive} onChange={(e) => setTaxRateActive(e.target.checked)} />
            <span><strong>Active</strong></span>
          </label>
        </div>
      </DialogShell>
    </>
  );
}

function GeneralSettingsTab({ settings, sequences, onSaved }: { settings: AccountingSettings | null; sequences: NumberSequenceSummary[]; onSaved: () => void }) {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewingSequence, setViewingSequence] = useState<NumberSequenceSummary | null>(null);
  const [form, setForm] = useState({
    name: settings?.name ?? '',
    address: settings?.address ?? '',
    email: settings?.email ?? '',
    currencySymbol: settings?.currencySymbol ?? '',
    currencyFormat: settings?.currencyFormat ?? '',
    decimalPlaces: settings?.decimalPlaces ?? '',
    dateFormat: settings?.dateFormat ?? '',
    timezone: settings?.timezone ?? '',
    taxPercentage: settings?.taxPercentage ?? '',
    taxAmount: settings?.taxAmount ?? '',
    countryId: settings?.countryId ?? '',
  });

  useEffect(() => {
    setForm({
      name: settings?.name ?? '',
      address: settings?.address ?? '',
      email: settings?.email ?? '',
      currencySymbol: settings?.currencySymbol ?? '',
      currencyFormat: settings?.currencyFormat ?? '',
      decimalPlaces: settings?.decimalPlaces ?? '',
      dateFormat: settings?.dateFormat ?? '',
      timezone: settings?.timezone ?? '',
      taxPercentage: settings?.taxPercentage ?? '',
      taxAmount: settings?.taxAmount ?? '',
      countryId: settings?.countryId ?? '',
    });
  }, [settings]);

  async function save() {
    const decimalPlaces = Number(form.decimalPlaces);
    const taxPercentage = Number(form.taxPercentage);
    const taxAmount = Number(form.taxAmount);
    const countryId = Number(form.countryId);
    if (!form.name.trim() || !form.currencySymbol.trim() || !form.currencyFormat.trim() ||
        form.decimalPlaces === '' || !Number.isInteger(decimalPlaces) || decimalPlaces < 0 ||
        !form.dateFormat.trim() || !form.timezone.trim() ||
        form.taxPercentage === '' || !Number.isFinite(taxPercentage) || taxPercentage < 0 || taxPercentage > 100 ||
        form.taxAmount === '' || !Number.isFinite(taxAmount) || taxAmount < 0 ||
        form.countryId === '' || !Number.isInteger(countryId) || countryId <= 0) {
      show('Complete each required field with the institution-approved value before saving.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateGeneralSettings({
        name: form.name,
        address: form.address || null,
        email: form.email || null,
        currencySymbol: form.currencySymbol || null,
        currencyFormat: form.currencyFormat || null,
        decimalPlaces,
        dateFormat: form.dateFormat || null,
        timezone: form.timezone || null,
        taxPercentage,
        taxAmount,
        countryId,
      });
      show('Accounting settings saved.', 'success');
      setEditing(false);
      onSaved();
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not save accounting settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const canSave = Boolean(form.name.trim() && form.currencySymbol.trim() && form.currencyFormat.trim() &&
    form.decimalPlaces !== '' && form.dateFormat.trim() && form.timezone.trim() &&
    form.taxPercentage !== '' && form.taxAmount !== '' && form.countryId !== '');

  return (
    <div className="branch-section-body">
      {!settings && <p role="status">No accounting settings are saved for this institution. Enter values from the approved configuration to create the record.</p>}
      <div style={{ marginBottom: 'var(--space-3)' }}>
        <ActionButton type="button" icon={<Save />} className="button-primary" onClick={() => setEditing(true)}>{settings ? 'Edit settings' : 'Configure settings'}</ActionButton>
      </div>
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">General accounting settings</caption>
          <thead>
            <tr>
              <th scope="col">Decimal places</th>
              <th scope="col">Country</th>
              <th scope="col">Tax percentage (%)</th>
              <th scope="col">Tax amount threshold</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">{settings?.decimalPlaces ?? 'Not available'}</th>
              <td>{settings?.countryId ?? 'Not available'}</td>
              <td>{settings?.taxPercentage ?? 'Not available'}</td>
              <td>{settings?.taxAmount ?? 'Not available'}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 'var(--space-3)' }}>
        <p className="branch-section-note"><strong>Currency symbol:</strong> {settings?.currencySymbol || 'Not available'}</p>
        <p className="branch-section-note"><strong>Currency format:</strong> {settings?.currencyFormat || 'Not available'}</p>
        <p className="branch-section-note"><strong>Date format:</strong> {settings?.dateFormat || 'Not available'}</p>
        <p className="branch-section-note"><strong>Timezone:</strong> {settings?.timezone || 'Not available'}</p>
        <p className="branch-section-note"><strong>Name:</strong> {settings?.name || 'Not available'}</p>
        <p className="branch-section-note"><strong>Address:</strong> {settings?.address || 'Not available'}</p>
        <p className="branch-section-note"><strong>Email:</strong> {settings?.email || 'Not available'}</p>
      </div>
      {sequences.length > 0 && (
        <section style={{ marginTop: 'var(--space-4)' }} aria-labelledby="systemwide-numbering-heading">
          <h3 id="systemwide-numbering-heading" style={{ marginBottom: 'var(--space-2)' }}>Systemwide doctype numbering</h3>
          <p className="branch-section-note" style={{ marginBottom: 'var(--space-2)' }}>
            All account numbers and document IDs share the institution prefix <strong>9532</strong> followed by the 2-digit doctype code and sequential digits.
          </p>
          <div className="branch-table-wrap">
            <table className="branch-table">
              <caption className="visually-hidden">Systemwide doctype numbering</caption>
              <thead>
                <tr>
                  <th scope="col">Doctype code</th>
                  <th scope="col">Doctype</th>
                  <th scope="col">Prefix</th>
                  <th scope="col">Existing records</th>
                  <th scope="col">Next number</th>
                </tr>
              </thead>
              <tbody>
                {sequences.map((seq) => (
                  <tr key={seq.key} {...clickableRowProps(() => setViewingSequence(seq))}>
                    <td>{seq.doctypeCode}</td>
                    <th scope="row">{seq.label}</th>
                    <td>{seq.prefix}</td>
                    <td>{seq.existingCount}</td>
                    <td>{seq.nextNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <RecordDetailModal
        open={viewingSequence !== null}
        title={viewingSequence ? `${viewingSequence.label} sequence` : 'Number sequence details'}
        onClose={() => setViewingSequence(null)}
        sections={viewingSequence ? [{
          title: 'Sequence details',
          fields: [
            { label: 'Doctype code', value: viewingSequence.doctypeCode },
            { label: 'Doctype', value: viewingSequence.label },
            { label: 'Prefix', value: viewingSequence.prefix },
            { label: 'Existing records', value: String(viewingSequence.existingCount) },
            { label: 'Next number', value: viewingSequence.nextNumber },
          ],
        }] : []}
      />

      <DialogShell title={settings ? 'Edit general accounting settings' : 'Configure general accounting settings'} open={editing} onClose={() => setEditing(false)} className="accounting-editor" footer={
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setEditing(false)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={saving || !canSave} onClick={() => void save()}>{saving ? 'Saving…' : 'Save'}</ActionButton>
        </>
      }>
        <div className="branch-section-body" style={{ display: 'grid', gap: 'var(--space-2)' }}>
          <label className="branch-field"><span>Name *</span><input className="input" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></label>
          <label className="branch-field"><span>Address</span><textarea className="input" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></label>
          <label className="branch-field"><span>Email</span><input className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></label>
          <label className="branch-field"><span>Currency symbol *</span><input className="input" required value={form.currencySymbol} onChange={(e) => setForm((f) => ({ ...f, currencySymbol: e.target.value }))} /></label>
          <label className="branch-field"><span>Currency format *</span><input className="input" required value={form.currencyFormat} onChange={(e) => setForm((f) => ({ ...f, currencyFormat: e.target.value }))} /></label>
          <label className="branch-field"><span>Decimal places</span><input className="input" type="number" required value={form.decimalPlaces} onChange={(e) => setForm((f) => ({ ...f, decimalPlaces: e.target.value === '' ? '' : Number(e.target.value) }))} /></label>
          <label className="branch-field"><span>Date format *</span><input className="input" required value={form.dateFormat} onChange={(e) => setForm((f) => ({ ...f, dateFormat: e.target.value }))} /></label>
          <label className="branch-field"><span>Timezone *</span><input className="input" required value={form.timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))} /></label>
          <label className="branch-field"><span>Tax percentage</span><input className="input" type="number" min="0" max="100" step="any" required value={form.taxPercentage} onChange={(e) => setForm((f) => ({ ...f, taxPercentage: e.target.value === '' ? '' : Number(e.target.value) }))} /></label>
          <label className="branch-field"><span>Tax amount threshold</span><input className="input" type="number" min="0" step="any" required value={form.taxAmount} onChange={(e) => setForm((f) => ({ ...f, taxAmount: e.target.value === '' ? '' : Number(e.target.value) }))} /></label>
          <label className="branch-field"><span>Country ID</span><input className="input" type="number" min="1" required value={form.countryId} onChange={(e) => setForm((f) => ({ ...f, countryId: e.target.value === '' ? '' : Number(e.target.value) }))} /></label>
        </div>
      </DialogShell>
    </div>
  );
}

function InterBranchTab({ ledgers, savedLedgerId, configured, saving, onSave, onConfigure }: { ledgers: CoaLedger[]; savedLedgerId: string | null; configured: boolean; saving: boolean; onSave: (ledgerId: string | null) => void; onConfigure: () => void }) {
  const [selected, setSelected] = useState(savedLedgerId ?? '');
  useEffect(() => setSelected(savedLedgerId ?? ''), [savedLedgerId]);
  const options: SearchableOption[] = ledgers.map((ledger) => ({
    value: ledger.id,
    label: `${ledger.code} ${ledger.name}`,
  }));
  const isChanged = selected !== (savedLedgerId ?? '');

  return (
    <div className="branch-section-body">
      <p className="ui-data-source">Institution accounting setting</p>
      {!configured && <>
        <p className="branch-section-note" role="status">Accounting settings are not saved for this institution. Configure the general settings with approved values to enable ledger selection.</p>
        <ActionButton type="button" icon={<Save />} className="button-primary" onClick={onConfigure}>Configure general settings</ActionButton>
      </>}
      <p className="branch-section-note">
        Select the ledger code used to post inter-branch transactions.
      </p>
      <div className="branch-field" style={{ maxWidth: 360 }}>
        <span>Inter-branch ledger code</span>
        <SearchableSelect
          options={options}
          value={selected}
          onChange={setSelected}
          placeholder="Select or type to search"
          aria-label="Inter-branch ledger code"
          name="interBranchLedgerCode"
          disabled={!configured}
        />
      </div>
      <div className="branch-form-footer" style={{ marginTop: 'var(--space-3)' }}>
        <div className="branch-form-footer-start">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSelected('')} disabled={!configured || !selected || saving}>Reset</ActionButton>
        </div>
        <div className="branch-form-footer-end">
          <ActionButton type="button" icon={<Save />} className="button-primary" onClick={() => onSave(selected || null)} disabled={!configured || !isChanged || saving}>{saving ? 'Saving…' : 'Save'}</ActionButton>
        </div>
      </div>
    </div>
  );
}

function FinancialYearTab({
  years,
  canEdit,
  busyId,
  onActivate,
  onToggleLock,
  onOpenClose,
  onOpenReopen,
}: {
  years: FinancialYear[];
  canEdit: boolean;
  busyId: string | null;
  onActivate: (year: FinancialYear) => void;
  onToggleLock: (year: FinancialYear) => void;
  onOpenClose: (year: FinancialYear) => void;
  onOpenReopen: (year: FinancialYear) => void;
}) {
  const [search, setSearch] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(FINANCIAL_YEAR_COLUMNS.map((column) => column.key)));
  const [viewingYear, setViewingYear] = useState<FinancialYear | null>(null);
  const filtered = years.filter((year) => [
    year.label,
    year.prefix,
    year.fyStart,
    year.fyEnd,
    year.isActive ? 'active' : 'inactive',
    year.accountLocked ? 'locked' : 'open',
    year.isClosed ? 'closed' : 'open',
  ].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filtered, 'Financial years', 'years');
  if (filtered.length === 0) {
    return <div className="branch-section-body"><AccountingListTools label="financial years" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={FINANCIAL_YEAR_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="financial-years-columns" /><EmptyState title={years.length ? 'No matching financial years.' : 'No financial years.'} description={years.length ? 'Try another search term or clear the filter.' : 'No financial years are configured for this institution.'} /></div>;
  }
  return (
    <div className="branch-section-body">
      <AccountingListTools label="financial years" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={FINANCIAL_YEAR_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="financial-years-columns" />
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Financial years</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              {FINANCIAL_YEAR_COLUMNS.map((column) => visibleColumns.has(column.key) && <th key={column.key} scope="col">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((year, index) => {
              const items: RowAction[] = year.isClosed
                ? [{
                    ariaLabel: `Reopen financial year ${year.label}`,
                    label: 'Reopen year',
                    onSelect: () => onOpenReopen(year),
                  }]
                : [
                    ...(!year.isActive ? [{
                      ariaLabel: `Activate financial year ${year.label}`,
                      label: 'Activate year',
                      onSelect: () => onActivate(year),
                    }] : []),
                    {
                      ariaLabel: `${year.accountLocked ? 'Unlock' : 'Lock'} financial year ${year.label}`,
                      label: year.accountLocked ? 'Unlock period' : 'Lock period',
                      onSelect: () => onToggleLock(year),
                    },
                    {
                      ariaLabel: `Close financial year ${year.label}`,
                      label: 'Close year',
                      onSelect: () => onOpenClose(year),
                    },
                  ];
              return (
                <tr key={year.id} {...clickableRowProps(() => setViewingYear(year))}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  {visibleColumns.has('label') && <th scope="row">{year.label}</th>}
                  {visibleColumns.has('prefix') && <td>{year.prefix || 'N/A'}</td>}
                  {visibleColumns.has('start') && <td>{year.fyStart}</td>}
                  {visibleColumns.has('end') && <td>{year.fyEnd}</td>}
                  {visibleColumns.has('status') && <td>{year.isActive ? 'Active' : 'Inactive'}</td>}
                  {visibleColumns.has('locked') && <td>{year.accountLocked ? 'Locked' : 'Open'}</td>}
                  {visibleColumns.has('closed') && <td>{year.isClosed ? 'Closed' : 'Open'}</td>}
                  {visibleColumns.has('actions') && (
                    <td>
                      {canEdit ? (
                        busyId === year.id ? (
                          <span className="branch-section-note">Updating…</span>
                        ) : (
                          <span className="resource-row-actions">
                            <RowActionsMenu
                              ariaLabel={`Actions for financial year ${year.label}`}
                              items={items}
                            />
                          </span>
                        )
                      ) : (
                        <span className="branch-section-note">Read only</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
            {visibleRows.length === 0 && <tr><td colSpan={FINANCIAL_YEAR_COLUMNS.filter((column) => visibleColumns.has(column.key)).length + 1} className="accounting-empty-cell">No financial years match this search.</td></tr>}
          </tbody>
        </table>
      </div>
      {pagination}
      <RecordDetailModal
        open={viewingYear !== null}
        title={viewingYear ? `Financial year ${viewingYear.label}` : 'Financial year details'}
        onClose={() => setViewingYear(null)}
        sections={viewingYear ? [{
          title: 'Period details',
          fields: [
            { label: 'Label', value: viewingYear.label },
            { label: 'Prefix', value: viewingYear.prefix || 'N/A' },
            { label: 'Start date', value: viewingYear.fyStart },
            { label: 'End date', value: viewingYear.fyEnd },
            { label: 'Status', value: viewingYear.isActive ? 'Active' : 'Inactive' },
            { label: 'Lock state', value: viewingYear.accountLocked ? 'Locked' : 'Open' },
            { label: 'Close state', value: viewingYear.isClosed ? 'Closed' : 'Open' },
          ],
        }] : []}
      />
    </div>
  );
}

function CategoriesTab({ categories }: { categories: AccountingCategory[] }) {
  const [search, setSearch] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(CATEGORY_COLUMNS.map((column) => column.key)));
  const [viewingCategory, setViewingCategory] = useState<AccountingCategory | null>(null);
  const filtered = categories.filter((category) => [category.name, category.parentCategoryName ?? '', category.code ?? ''].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filtered, 'Accounting categories', 'categories');
  if (filtered.length === 0) {
    return <div className="branch-section-body"><AccountingListTools label="accounting categories" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={CATEGORY_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="accounting-categories-columns" /><EmptyState title={categories.length ? 'No matching categories.' : 'No categories.'} description={categories.length ? 'Try another search term or clear the filter.' : 'No accounting categories are configured for this institution.'} /></div>;
  }
  return (
    <div className="branch-section-body">
      <AccountingListTools label="accounting categories" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={CATEGORY_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="accounting-categories-columns" />
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Accounting categories</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              {CATEGORY_COLUMNS.map((column) => visibleColumns.has(column.key) && <th key={column.key} scope="col">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((cat, index) => (
              <tr key={cat.id} {...clickableRowProps(() => setViewingCategory(cat))}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                {visibleColumns.has('name') && <th scope="row">{cat.name}</th>}
                {visibleColumns.has('parent') && <td>{cat.parentCategoryName || 'N/A'}</td>}
                {visibleColumns.has('code') && <td>{cat.code || 'N/A'}</td>}
              </tr>
            ))}
            {visibleRows.length === 0 && <tr><td colSpan={CATEGORY_COLUMNS.filter((column) => visibleColumns.has(column.key)).length + 1} className="accounting-empty-cell">No categories match this search.</td></tr>}
          </tbody>
        </table>
      </div>
      {pagination}
      <RecordDetailModal
        open={viewingCategory !== null}
        title={viewingCategory ? viewingCategory.name : 'Category details'}
        onClose={() => setViewingCategory(null)}
        sections={viewingCategory ? [{
          title: 'Category details',
          fields: [
            { label: 'Name', value: viewingCategory.name },
            { label: 'Parent category', value: viewingCategory.parentCategoryName || 'N/A' },
            { label: 'Code', value: viewingCategory.code || 'N/A' },
          ],
        }] : []}
      />
    </div>
  );
}

function CashBankTab({ accounts, onEdit }: { accounts: CashBankAccount[]; onEdit: (acct: CashBankAccount) => void }) {
  const [search, setSearch] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(CASH_BANK_COLUMNS.map((column) => column.key)));
  const [viewingAccount, setViewingAccount] = useState<CashBankAccount | null>(null);
  const filtered = accounts.filter((account) => [account.accountNumber, account.name, account.type, account.accountCode].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filtered, 'Cash and bank accounts', 'accounts');
  if (filtered.length === 0) {
    return <div className="branch-section-body"><AccountingListTools label="cash and bank accounts" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={CASH_BANK_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="cash-bank-columns" /><EmptyState title={accounts.length ? 'No matching accounts.' : 'No cash/bank accounts.'} description={accounts.length ? 'Try another search term or clear the filter.' : 'No cash or bank accounts are configured for this institution.'} /></div>;
  }
  return (
    <div className="branch-section-body">
      <AccountingListTools label="cash and bank accounts" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={CASH_BANK_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="cash-bank-columns" />
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Cash and bank accounts</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              {CASH_BANK_COLUMNS.map((column) => visibleColumns.has(column.key) && <th key={column.key} scope="col">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((acct, index) => (
              <tr key={acct.id} {...clickableRowProps(() => setViewingAccount(acct))}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                {visibleColumns.has('number') && <th scope="row">{acct.accountNumber}</th>}
                {visibleColumns.has('name') && <td>{acct.name}</td>}
                {visibleColumns.has('type') && <td>{acct.type}</td>}
                {visibleColumns.has('ledger') && <td>{acct.accountCode}</td>}
                {visibleColumns.has('actions') && <td>
                  <span className="resource-row-actions">
                    <RowActionsMenu
                      ariaLabel={`Actions for cash or bank account ${acct.accountNumber}`}
                      items={[{
                        ariaLabel: `Edit cash or bank account ${acct.accountNumber}`,
                        label: 'Edit',
                        onSelect: () => onEdit(acct),
                      }]}
                    />
                  </span>
                </td>}
              </tr>
            ))}
            {visibleRows.length === 0 && <tr><td colSpan={CASH_BANK_COLUMNS.filter((column) => visibleColumns.has(column.key)).length + 1} className="accounting-empty-cell">No accounts match this search.</td></tr>}
          </tbody>
        </table>
      </div>
      {pagination}
      <RecordDetailModal
        open={viewingAccount !== null}
        title={viewingAccount ? viewingAccount.name : 'Cash / bank account'}
        onClose={() => setViewingAccount(null)}
        sections={viewingAccount ? [{
          title: 'Account details',
          fields: [
            { label: 'Account number', value: viewingAccount.accountNumber },
            { label: 'Account name', value: viewingAccount.name },
            { label: 'Type', value: viewingAccount.type },
            { label: 'General ledger code', value: viewingAccount.accountCode },
          ],
        }] : []}
        actions={viewingAccount ? (
          <ActionButton
            type="button"
            icon={<Save />}
            className="button-primary"
            onClick={() => {
              const target = viewingAccount;
              setViewingAccount(null);
              onEdit(target);
            }}
          >
            Edit account
          </ActionButton>
        ) : undefined}
      />
    </div>
  );
}

function TaxRatesTab({ taxRates, onAdd }: { taxRates: TaxRate[]; onAdd: () => void }) {
  const [search, setSearch] = useState('');
  const [showColumns, setShowColumns] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(TAX_RATE_COLUMNS.map((column) => column.key)));
  const [viewingRate, setViewingRate] = useState<TaxRate | null>(null);
  const filtered = taxRates.filter((rate) => [rate.name, rate.code, rate.description ?? '', rate.isActive ? 'active' : 'inactive', ...rate.components.flatMap((component) => [component.name, component.code, component.ledgerCode])].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filtered, 'Tax rates', 'tax rates');
  if (filtered.length === 0) {
    return (
      <div className="branch-section-body">
        <div className="accounting-list-heading accounting-tax-rates-heading">
          <AccountingListTools label="tax rates" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={TAX_RATE_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="tax-rates-columns" />
          <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={onAdd}>Add tax rate</ActionButton>
        </div>
        <EmptyState title={taxRates.length ? 'No matching tax rates.' : 'No tax rates.'} description={taxRates.length ? 'Try another search term or clear the filter.' : 'No tax rates are configured for this institution.'} />
      </div>
    );
  }
  return (
    <div className="branch-section-body">
      <div className="accounting-list-heading accounting-tax-rates-heading">
        <AccountingListTools label="tax rates" search={search} onSearch={setSearch} showColumns={showColumns} onToggleColumns={() => setShowColumns((open) => !open)} columns={TAX_RATE_COLUMNS} visibleColumns={visibleColumns} onVisibleColumns={setVisibleColumns} id="tax-rates-columns" />
        <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={onAdd}>Add tax rate</ActionButton>
      </div>
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Tax rates</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              {TAX_RATE_COLUMNS.map((column) => visibleColumns.has(column.key) && <th key={column.key} scope="col">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((tr, index) => (
              <tr key={tr.id} {...clickableRowProps(() => setViewingRate(tr))}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                {visibleColumns.has('name') && <th scope="row">{tr.name}</th>}
                {visibleColumns.has('code') && <td>{tr.code}</td>}
                {visibleColumns.has('description') && <td>{tr.description || 'N/A'}</td>}
                {visibleColumns.has('active') && <td>{tr.isActive ? 'Yes' : 'No'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {taxRates.map((tr) => (
        tr.components.length > 0 && (
          <div key={`${tr.id}-components`} style={{ marginTop: 'var(--space-3)' }}>
            <h4 style={{ marginBottom: 'var(--space-2)' }}>{tr.name} - Tax Components</h4>
            <div className="branch-table-wrap">
              <table className="branch-table">
                <caption className="visually-hidden">Tax components for {tr.name}</caption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Code</th>
                    <th scope="col">Rate (%)</th>
                    <th scope="col">Ledger code</th>
                  </tr>
                </thead>
                <tbody>
                  {tr.components.map((comp) => (
                    <tr key={comp.id}>
                      <th scope="row">{comp.name}</th>
                      <td>{comp.code}</td>
                      <td>{comp.rate}</td>
                      <td>{comp.ledgerCode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ))}
      {pagination}
      <RecordDetailModal
        open={viewingRate !== null}
        title={viewingRate ? viewingRate.name : 'Tax rate details'}
        onClose={() => setViewingRate(null)}
        sections={viewingRate ? [{
          title: 'Tax rate summary',
          fields: [
            { label: 'Name', value: viewingRate.name },
            { label: 'Code', value: viewingRate.code },
            { label: 'Active', value: viewingRate.isActive ? 'Yes' : 'No' },
            { label: 'Description', value: viewingRate.description || 'N/A', wide: true },
          ],
        }] : []}
        extraContent={viewingRate && viewingRate.components.length > 0 ? (
          <div className="record-detail-subtable-wrap">
            <table className="record-detail-subtable">
              <thead>
                <tr>
                  <th>Component</th>
                  <th>Code</th>
                  <th className="is-num">Rate (%)</th>
                  <th>Ledger code</th>
                </tr>
              </thead>
              <tbody>
                {viewingRate.components.map((comp) => (
                  <tr key={comp.id}>
                    <td>{comp.name}</td>
                    <td>{comp.code}</td>
                    <td className="is-num">{comp.rate}</td>
                    <td>{comp.ledgerCode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : undefined}
      />
    </div>
  );
}

function AccountingListTools({
  label, search, onSearch, showColumns, onToggleColumns, columns, visibleColumns, onVisibleColumns, id,
}: {
  label: string;
  search: string;
  onSearch: (value: string) => void;
  showColumns: boolean;
  onToggleColumns: () => void;
  columns: AccountingColumn[];
  visibleColumns: Set<string>;
  onVisibleColumns: (update: (current: Set<string>) => Set<string>) => void;
  id: string;
}) {
  return (
    <div className="accounting-list-tools-wrap">
      <div className="clients-filters accounts-list-filters accounting-list-tools accounts-compact-filters">
        <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name={`search-${id}`} aria-label={`Search ${label}`} value={search} placeholder={`Search ${label}`} onChange={(event) => onSearch(event.target.value)} /></span></label>
        <div className="accounts-filter-actions">
          <button type="button" className="button-secondary" onClick={() => onSearch('')} disabled={!search}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={onToggleColumns} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumns} aria-controls={id}><TableColumnsSplit size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <ColumnVisibilityMenu open={showColumns} id={id}>
        {columns.map((column) => <label key={column.key} className="clients-column-option"><input type="checkbox" name={`${id}-column-${column.key}`} checked={visibleColumns.has(column.key)} onChange={() => onVisibleColumns((current) => { const next = new Set(current); if (next.has(column.key)) next.delete(column.key); else next.add(column.key); return next; })} />{column.label}</label>)}
      </ColumnVisibilityMenu>
    </div>
  );
}
