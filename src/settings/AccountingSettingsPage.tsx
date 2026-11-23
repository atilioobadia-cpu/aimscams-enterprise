import { useCallback, useEffect, useRef, useState } from 'react';
import { isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { Modal } from '../ui/Modal';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { SearchableSelect, type SearchableOption } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import { listCoaLedgers, listFinancialYears, listAccountingCategories, listCashBankAccounts, listTaxRates, getAccountingSettings, updateCashBankAccount, createTaxRate, type CoaLedger, type FinancialYear, type AccountingCategory, type CashBankAccount, type TaxRate, type AccountingSettings } from './accounting-settings';
import './branches.css';

type Tab = 'interBranch' | 'financialYear' | 'general' | 'categories' | 'cashBank' | 'taxRates';

const TABS: { id: Tab; label: string }[] = [
  { id: 'interBranch', label: 'Inter branch setting' },
  { id: 'financialYear', label: 'Financial year' },
  { id: 'general', label: 'General settings' },
  { id: 'categories', label: 'Manage categories' },
  { id: 'cashBank', label: 'Cash/bank accounts' },
  { id: 'taxRates', label: 'Tax rates' },
];

export default function AccountingSettingsPage() {
  const { show } = useToast();
  const [tab, setTab] = useState<Tab>('interBranch');
  const [ledgers, setLedgers] = useState<CoaLedger[]>([]);
  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([]);
  const [categories, setCategories] = useState<AccountingCategory[]>([]);
  const [cashBankAccounts, setCashBankAccounts] = useState<CashBankAccount[]>([]);
  const [taxRates, setTaxRates] = useState<TaxRate[]>([]);
  const [accountingSettings, setAccountingSettings] = useState<AccountingSettings | null>(null);
  const [editingAccount, setEditingAccount] = useState<CashBankAccount | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('');
  const [editLedgerCode, setEditLedgerCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [showTaxRateDialog, setShowTaxRateDialog] = useState(false);
  const [taxRateName, setTaxRateName] = useState('');
  const [taxRateCode, setTaxRateCode] = useState('');
  const [taxRateDescription, setTaxRateDescription] = useState('');
  const [taxRateActive, setTaxRateActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);
    setForbidden(false);

    try {
      const [l, f, c, cb, tr, as] = await Promise.all([
        listCoaLedgers('', controller.signal),
        listFinancialYears(controller.signal),
        listAccountingCategories(controller.signal),
        listCashBankAccounts(controller.signal),
        listTaxRates(controller.signal),
        getAccountingSettings(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setLedgers(l);
      setFinancialYears(f);
      setCategories(c);
      setCashBankAccounts(cb);
      setTaxRates(tr);
      setAccountingSettings(as);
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
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  async function saveAccount() {
    if (!editingAccount) return;
    setSaving(true);
    try {
      await updateCashBankAccount(editingAccount.id, {
        name: editName,
        type: editType,
        accountCode: editLedgerCode,
      });
      setEditingAccount(null);
      await load();
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not update the account.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function saveTaxRate() {
    setSaving(true);
    try {
      await createTaxRate({
        name: taxRateName,
        code: taxRateCode,
        description: taxRateDescription || null,
        isActive: taxRateActive,
        components: [],
      });
      setShowTaxRateDialog(false);
      setTaxRateName('');
      setTaxRateCode('');
      setTaxRateDescription('');
      setTaxRateActive(true);
      await load();
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not add the tax rate.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Accounting" trail={[{ label: 'Settings' }, { label: 'Accounting' }]} />
      <section className="shell-panel" aria-label="Accounting settings">
        <div className="branch-stepper" role="tablist" aria-label="Accounting settings tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? 'is-current' : undefined}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {forbidden ? (
          <ForbiddenState message="Your role cannot view accounting settings. Ask an administrator for the accounting view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading accounting settings…" />
        ) : tab === 'interBranch' ? (
          <InterBranchTab ledgers={ledgers} />
        ) : tab === 'general' ? (
          <GeneralSettingsTab settings={accountingSettings} />
        ) : tab === 'financialYear' ? (
          <FinancialYearTab years={financialYears} />
        ) : tab === 'categories' ? (
          <CategoriesTab categories={categories} />
        ) : tab === 'cashBank' ? (
          <CashBankTab accounts={cashBankAccounts} onEdit={(acct) => {
            setEditingAccount(acct);
            setEditName(acct.name);
            setEditType(acct.type);
            setEditLedgerCode(acct.accountCode);
          }} />
        ) : tab === 'taxRates' ? (
          <TaxRatesTab taxRates={taxRates} onAdd={() => setShowTaxRateDialog(true)} />
        ) : (
          <EmptyState
            title="Choose a section."
            description="Select a tab above to view its settings."
          />
        )}
      </section>

      <Modal
        title="Update account"
        open={editingAccount !== null}
        onClose={() => setEditingAccount(null)}
        footer={(
          <>
            <button type="button" className="button-secondary" onClick={() => setEditingAccount(null)}>Cancel</button>
            <button type="button" className="button-primary" disabled={saving} onClick={() => void saveAccount()}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </>
        )}
      >
        <div className="branch-section-body">
          <div className="branch-field">
            <span>Name *</span>
            <input className="input" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div className="branch-field" style={{ marginTop: 'var(--space-3)' }}>
            <span>Type *</span>
            <SearchableSelect
              options={[{ value: 'Cash', label: 'Cash' }, { value: 'Bank', label: 'Bank' }]}
              value={editType}
              onChange={setEditType}
              placeholder="Select or type to search"
            />
          </div>
          <div className="branch-field" style={{ marginTop: 'var(--space-3)' }}>
            <span>General ledger code *</span>
            <SearchableSelect
              options={ledgers.map((l) => ({ value: l.code, label: `${l.code} ${l.name}` }))}
              value={editLedgerCode}
              onChange={setEditLedgerCode}
              placeholder="Select or type to search"
            />
          </div>
        </div>
      </Modal>

      <Modal
        title="Add tax rate"
        open={showTaxRateDialog}
        onClose={() => setShowTaxRateDialog(false)}
        footer={(
          <>
            <button type="button" className="button-secondary" onClick={() => setShowTaxRateDialog(false)}>Cancel</button>
            <button type="button" className="button-primary" disabled={saving || !taxRateName || !taxRateCode} onClick={() => void saveTaxRate()}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </>
        )}
      >
        <div className="branch-section-body">
          <div className="branch-field">
            <span>Name *</span>
            <input className="input" value={taxRateName} onChange={(e) => setTaxRateName(e.target.value)} />
          </div>
          <div className="branch-field" style={{ marginTop: 'var(--space-3)' }}>
            <span>Code *</span>
            <input className="input" value={taxRateCode} onChange={(e) => setTaxRateCode(e.target.value)} />
          </div>
          <div className="branch-field" style={{ marginTop: 'var(--space-3)' }}>
            <span>Description</span>
            <input className="input" value={taxRateDescription} onChange={(e) => setTaxRateDescription(e.target.value)} />
          </div>
          <label className="branch-check" style={{ marginTop: 'var(--space-3)' }}>
            <input type="checkbox" checked={taxRateActive} onChange={(e) => setTaxRateActive(e.target.checked)} />
            <span><strong>Active</strong></span>
          </label>
          <p className="branch-section-note" style={{ marginTop: 'var(--space-3)' }}>
            Tax components can be added after creating the tax rate.
          </p>
        </div>
      </Modal>
    </>
  );
}

function GeneralSettingsTab({ settings }: { settings: AccountingSettings | null }) {
  if (!settings) {
    return <EmptyState title="No accounting settings." description="No accounting settings are configured for this institution." />;
  }
  return (
    <div className="branch-section-body">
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
              <th scope="row">{settings.decimalPlaces}</th>
              <td>{settings.countryId ?? 'N/A'}</td>
              <td>{settings.taxPercentage}</td>
              <td>{settings.taxAmount}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 'var(--space-3)' }}>
        <p className="branch-section-note"><strong>Currency symbol:</strong> {settings.currencySymbol || 'N/A'}</p>
        <p className="branch-section-note"><strong>Currency format:</strong> {settings.currencyFormat || 'N/A'}</p>
        <p className="branch-section-note"><strong>Date format:</strong> {settings.dateFormat || 'N/A'}</p>
        <p className="branch-section-note"><strong>Timezone:</strong> {settings.timezone || 'N/A'}</p>
      </div>
    </div>
  );
}

const interBranchLedgerKey = 'aimscams-enterprise:inter-branch-ledger';

function savedInterBranchLedger() {
  try {
    return window.localStorage.getItem(interBranchLedgerKey) ?? '';
  } catch {
    return '';
  }
}

function InterBranchTab({ ledgers }: { ledgers: CoaLedger[] }) {
  const { show } = useToast();
  const [selected, setSelected] = useState(savedInterBranchLedger);
  const options: SearchableOption[] = ledgers.map((ledger) => ({
    value: ledger.code,
    label: `${ledger.code} ${ledger.name}`,
  }));

  function reset() {
    setSelected('');
    try {
      window.localStorage.removeItem(interBranchLedgerKey);
    } catch {
      // The in-memory value still resets when browser storage is blocked.
    }
  }

  function save() {
    try {
      window.localStorage.setItem(interBranchLedgerKey, selected);
      show('Inter-branch ledger saved for this browser.', 'success');
    } catch {
      show('Inter-branch ledger could not be saved in this browser.', 'error');
    }
  }

  return (
    <div className="branch-section-body">
      <p className="ui-data-source">Local browser preference</p>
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
        />
      </div>
      <div className="branch-form-footer" style={{ marginTop: 'var(--space-3)' }}>
        <div className="branch-form-footer-start">
          <button type="button" className="button-secondary" onClick={reset}>Reset</button>
        </div>
        <div className="branch-form-footer-end">
          <button type="button" className="button-primary" onClick={save} disabled={!selected}>Save</button>
        </div>
      </div>
    </div>
  );
}

function FinancialYearTab({ years }: { years: FinancialYear[] }) {
  const { page, pageSize, visibleRows, pagination } = usePagedRows(years, 'Financial years', 'years');
  if (years.length === 0) {
    return <EmptyState title="No financial years." description="No financial years are configured for this institution." />;
  }
  return (
    <div className="branch-section-body">
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Financial years</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              <th scope="col">Label</th>
              <th scope="col">Prefix</th>
              <th scope="col">Financial year start</th>
              <th scope="col">Financial year end</th>
              <th scope="col">Status</th>
              <th scope="col">Closed</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((year, index) => (
              <tr key={year.id}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                <th scope="row">{year.label}</th>
                <td>{year.prefix || 'N/A'}</td>
                <td>{year.fyStart}</td>
                <td>{year.fyEnd}</td>
                <td>{year.isActive ? 'Active' : 'Inactive'}</td>
                <td>{year.isClosed ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination}
    </div>
  );
}

function CategoriesTab({ categories }: { categories: AccountingCategory[] }) {
  const { page, pageSize, visibleRows, pagination } = usePagedRows(categories, 'Accounting categories', 'categories');
  if (categories.length === 0) {
    return <EmptyState title="No categories." description="No accounting categories are configured for this institution." />;
  }
  return (
    <div className="branch-section-body">
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Accounting categories</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              <th scope="col">Name</th>
              <th scope="col">Parent category</th>
              <th scope="col">Code</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((cat, index) => (
              <tr key={cat.id}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                <th scope="row">{cat.name}</th>
                <td>{cat.parentCategoryName || 'N/A'}</td>
                <td>{cat.code || 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination}
    </div>
  );
}

function CashBankTab({ accounts, onEdit }: { accounts: CashBankAccount[]; onEdit: (acct: CashBankAccount) => void }) {
  const { page, pageSize, visibleRows, pagination } = usePagedRows(accounts, 'Cash and bank accounts', 'accounts');
  if (accounts.length === 0) {
    return <EmptyState title="No cash/bank accounts." description="No cash or bank accounts are configured for this institution." />;
  }
  return (
    <div className="branch-section-body">
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Cash and bank accounts</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              <th scope="col">Account number</th>
              <th scope="col">Account name</th>
              <th scope="col">Type</th>
              <th scope="col">General ledger code</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((acct, index) => (
              <tr key={acct.id}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                <th scope="row">{acct.accountNumber}</th>
                <td>{acct.name}</td>
                <td>{acct.type}</td>
                <td>{acct.accountCode}</td>
                <td>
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination}
    </div>
  );
}

function TaxRatesTab({ taxRates, onAdd }: { taxRates: TaxRate[]; onAdd: () => void }) {
  const { page, pageSize, visibleRows, pagination } = usePagedRows(taxRates, 'Tax rates', 'tax rates');
  if (taxRates.length === 0) {
    return (
      <>
        <EmptyState title="No tax rates." description="No tax rates are configured for this institution." />
        <div style={{ marginTop: 'var(--space-3)' }}>
          <button type="button" className="button-primary" onClick={onAdd}>Add tax rate</button>
        </div>
      </>
    );
  }
  return (
    <div className="branch-section-body">
      <div className="branch-table-wrap">
        <table className="branch-table">
          <caption className="visually-hidden">Tax rates</caption>
          <thead>
            <tr>
              <th scope="col" className="ui-serial-number">S/N</th>
              <th scope="col">Name</th>
              <th scope="col">Code</th>
              <th scope="col">Description</th>
              <th scope="col">Active</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((tr, index) => (
              <tr key={tr.id}>
                <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                <th scope="row">{tr.name}</th>
                <td>{tr.code}</td>
                <td>{tr.description || 'N/A'}</td>
                <td>{tr.isActive ? 'Yes' : 'No'}</td>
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
    </div>
  );
}