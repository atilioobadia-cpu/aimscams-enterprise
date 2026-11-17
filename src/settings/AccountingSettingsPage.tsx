import { useCallback, useEffect, useRef, useState } from 'react';
import { isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { listCoaLedgers, listFinancialYears, listAccountingCategories, listCashBankAccounts, type CoaLedger, type FinancialYear, type AccountingCategory, type CashBankAccount } from './accounting-settings';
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
  const [tab, setTab] = useState<Tab>('interBranch');
  const [ledgers, setLedgers] = useState<CoaLedger[]>([]);
  const [financialYears, setFinancialYears] = useState<FinancialYear[]>([]);
  const [categories, setCategories] = useState<AccountingCategory[]>([]);
  const [cashBankAccounts, setCashBankAccounts] = useState<CashBankAccount[]>([]);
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
      const [l, f, c, cb] = await Promise.all([
        listCoaLedgers('', controller.signal),
        listFinancialYears(controller.signal),
        listAccountingCategories(controller.signal),
        listCashBankAccounts(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setLedgers(l);
      setFinancialYears(f);
      setCategories(c);
      setCashBankAccounts(cb);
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
        ) : tab === 'financialYear' ? (
          <FinancialYearTab years={financialYears} />
        ) : tab === 'categories' ? (
          <CategoriesTab categories={categories} />
        ) : tab === 'cashBank' ? (
          <CashBankTab accounts={cashBankAccounts} />
        ) : (
          <EmptyState
            title={`${TABS.find((t) => t.id === tab)?.label} is not available yet.`}
            description="This section depends on accounting features that are still being built in Enterprise."
          />
        )}
      </section>
    </>
  );
}

function InterBranchTab({ ledgers }: { ledgers: CoaLedger[] }) {
  const [selected, setSelected] = useState('');
  return (
    <div className="branch-section-body">
      <p className="branch-section-note">
        Select the ledger code used to post inter-branch transactions.
      </p>
      <label className="branch-field" style={{ maxWidth: 360 }}>
        <span>Inter-branch ledger code</span>
        <select className="input" value={selected} onChange={(event) => setSelected(event.target.value)}>
          <option value="">Select option</option>
          {ledgers.map((ledger) => (
            <option key={ledger.id} value={ledger.code}>
              {ledger.code} {ledger.name}
            </option>
          ))}
        </select>
      </label>
      <div className="branch-form-footer" style={{ marginTop: 'var(--space-3)' }}>
        <div className="branch-form-footer-start">
          <button type="button" className="button-secondary" onClick={() => setSelected('')}>Reset</button>
        </div>
        <div className="branch-form-footer-end">
          <button type="button" className="button-primary" disabled>Save</button>
        </div>
      </div>
    </div>
  );
}

function FinancialYearTab({ years }: { years: FinancialYear[] }) {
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
              <th scope="col">Label</th>
              <th scope="col">Prefix</th>
              <th scope="col">Financial year start</th>
              <th scope="col">Financial year end</th>
              <th scope="col">Status</th>
              <th scope="col">Closed</th>
            </tr>
          </thead>
          <tbody>
            {years.map((year) => (
              <tr key={year.id}>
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
    </div>
  );
}

function CategoriesTab({ categories }: { categories: AccountingCategory[] }) {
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
              <th scope="col">Name</th>
              <th scope="col">Parent category</th>
              <th scope="col">Code</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.id}>
                <th scope="row">{cat.name}</th>
                <td>{cat.parentCategoryName || 'N/A'}</td>
                <td>{cat.code || 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="branch-row-count" role="status">
        {categories.length} {categories.length === 1 ? 'category' : 'categories'}
      </p>
    </div>
  );
}

function CashBankTab({ accounts }: { accounts: CashBankAccount[] }) {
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
              <th scope="col">Account number</th>
              <th scope="col">Account name</th>
              <th scope="col">Type</th>
              <th scope="col">General ledger code</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((acct) => (
              <tr key={acct.id}>
                <th scope="row">{acct.accountNumber}</th>
                <td>{acct.name}</td>
                <td>{acct.type}</td>
                <td>{acct.accountCode}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="branch-row-count" role="status">
        {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
      </p>
    </div>
  );
}