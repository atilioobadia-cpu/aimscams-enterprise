import { useEffect, type ReactNode } from 'react';
import ClientsPreview from './ClientsPreview';
import DashboardPreview from './DashboardPreview';
import AccountSettingsPage from './settings/AccountSettingsPage';
import UserManagementPage from './settings/UserManagementPage';
import AccountingSettingsPage from './settings/AccountingSettingsPage';
import BranchListPage from './settings/BranchListPage';
import BranchWizardPage from './settings/BranchWizardPage';
import ProductsPage from './settings/ProductsPage';
import RoleManagementPage from './settings/RoleManagementPage';
import ShellLayout from './ShellLayout';
import SavingsPage from './accounts/SavingsPage';
import LoansPage from './accounts/LoansPage';
import LoanDetailPage from './accounts/LoanDetailPage';
import LoanProductFormPage from './settings/LoanProductFormPage';
import SavingsProductFormPage from './settings/SavingsProductFormPage';
import LoanEditPage from './accounts/LoanEditPage';
import LoanApplicationsPage from './accounts/LoanApplicationsPage';
import LoanApplicationEditPage from './accounts/LoanApplicationEditPage';
import EntriesPage from './accounts/EntriesPage';
import FixedAssetsPage from './accounts/FixedAssetsPage';
import TellerPage from './accounts/TellerPage';
import OnlineTransactionsPage from './accounts/OnlineTransactionsPage';
import AllTransactionsPage from './accounts/AllTransactionsPage';
import ChartOfAccountsPage from './accounts/ChartOfAccountsPage';
import LedgerEntriesPage from './accounts/LedgerEntriesPage';
import AssetTypesPage from './accounts/AssetTypesPage';
import RequestsPage from './accounts/RequestsPage';
import MessagesPage from './accounts/MessagesPage';
import CampaignsPage from './accounts/CampaignsPage';
import ActiveCampaignsPage from './accounts/ActiveCampaignsPage';
import LoanReportsHub from './accounts/LoanReportsHub';
import SavingsReportsHub from './accounts/SavingsReportsHub';
import TransactionReportsHub from './accounts/TransactionReportsHub';
import ClientReportsHub from './accounts/ClientReportsHub';
import MspReportsHub from './accounts/MspReportsHub';
import StatementReportsHub from './accounts/StatementReportsHub';
import ReportsHubPage from './accounts/ReportsHubPage';
import TrialBalanceReportPage from './accounts/TrialBalanceReportPage';
import ComprehensiveTrialBalancePage from './accounts/ComprehensiveTrialBalancePage';
import IncomeStatementPage from './accounts/IncomeStatementPage';
import LedgerStatementReportPage from './accounts/LedgerStatementReportPage';
import FinancialPositionPage from './accounts/FinancialPositionPage';
import MonthlyTrialBalancePage from './accounts/MonthlyTrialBalancePage';
import NotesOfAccountPage from './accounts/NotesOfAccountPage';
import CashFlowStatementPage from './accounts/CashFlowStatementPage';
import AssetsReportPage from './accounts/AssetsReportPage';
import CashBookPage from './accounts/CashBookPage';
import JournalBookPage from './accounts/JournalBookPage';
import OwnersEquityPage from './accounts/OwnersEquityPage';
import GeneralLedgerBookPage from './accounts/GeneralLedgerBookPage';
import ReconciliationReportPage from './accounts/ReconciliationReportPage';
import CorporateTaxStatementPage from './accounts/CorporateTaxStatementPage';
import StaffAccess from './StaffAccess';
import {
  AccountImportWorkspace,
  AutoDebitWorkspace,
  BusinessAccountWorkspace,
  MemberImportWorkspace,
  PoliciesWorkspace,
  ServicesWorkspace,
  TransactionImportWorkspace,
} from './ui/systemWorkspaces';
import { matchRoute, navPathFor } from './routing/routes';
import { RouterProvider, useLocation, useRouter } from './routing/router';
import { AuthProvider, useAuth } from './session/AuthProvider';
import { PageHeader } from './ui/PageHeader';
import { ForbiddenState } from './ui/States';
import { ToastProvider } from './ui/Toast';

/**
 * Every registered system page is rendered. Routes backed by synthetic data
 * label that data on the page; the acceptance gate is tracked separately in
 * `docs/replication/PAGE_BY_PAGE_TRACKER.md`.
 */
const pages: Record<string, (params: Readonly<Record<string, string>>) => ReactNode> = {
  '/dashboard': () => <DashboardPreview />,
  '/clients': () => <ClientsPreview />,
  '/settings/account': () => <AccountSettingsPage />,
  '/settings/accounting-settings': () => <AccountingSettingsPage />,
  '/settings/administrator': () => <UserManagementPage />,
  '/settings/branch': () => <BranchListPage />,
  '/account/loan/edit/:id': (params) => <LoanEditPage loanId={params.id} />,
  '/account/loan/:id': (params) => <LoanDetailPage loanId={params.id} />,
  '/account/loan': () => <LoansPage />,
  '/account/loan-application/edit/:id': (params) => <LoanApplicationEditPage applicationId={params.id} />,
  '/account/loan-application': () => <LoanApplicationsPage />,
  '/account/saving': () => <SavingsPage />,

  '/transaction/teller-transaction': () => <TellerPage />,
  '/transaction/online-transaction': () => <OnlineTransactionsPage />,
  '/transaction/all-transaction': () => <AllTransactionsPage />,

  '/accounting/chart-of-accounts': () => <ChartOfAccountsPage />,
  '/accounting/entries': () => <EntriesPage />,
  '/accounting/ledger-entries': () => <LedgerEntriesPage />,
  '/accounting/assets': () => <AssetTypesPage />,
  '/accounting/fixed-asset': () => <FixedAssetsPage />,
  '/accounting/reports': () => <ReportsHubPage />,
  '/accounting/reports/TrialBalanceReport': () => <TrialBalanceReportPage />,
  '/accounting/reports/ComprehensiveTrialBalance': () => <ComprehensiveTrialBalancePage />,
  '/accounting/reports/IncomeStatement': () => <IncomeStatementPage />,
  '/accounting/reports/LedgerStatement': () => <LedgerStatementReportPage />,
  '/accounting/reports/FinancialPosition': () => <FinancialPositionPage />,
  '/accounting/reports/MonthlyTrialBalance': () => <MonthlyTrialBalancePage />,
  '/accounting/reports/NotesOfAccount': () => <NotesOfAccountPage />,
  '/accounting/reports/CashFlowStatement': () => <CashFlowStatementPage />,
  '/accounting/reports/Assets': () => <AssetsReportPage />,
  '/accounting/reports/CashBook': () => <CashBookPage />,
  '/accounting/reports/JournalBook': () => <JournalBookPage />,
  '/accounting/reports/OwnersEquity': () => <OwnersEquityPage />,
  '/accounting/reports/GeneralLedgerBook': () => <GeneralLedgerBookPage />,
  '/accounting/reports/Reconciliation': () => <ReconciliationReportPage />,
  '/accounting/reports/CorporateTaxStatement': () => <CorporateTaxStatementPage />,
  '/requests': () => <RequestsPage />,
  '/messages': () => <MessagesPage />,
  '/campaigns': () => <CampaignsPage />,
  '/active-campaigns': () => <ActiveCampaignsPage />,

  '/reports/loan': () => <LoanReportsHub />,
  '/reports/saving': () => <SavingsReportsHub />,
  '/reports/transaction': () => <TransactionReportsHub />,
  '/reports/client': () => <ClientReportsHub />,
  '/reports/msp': () => <MspReportsHub />,
  '/reports/statement': () => <StatementReportsHub />,

  '/import/member': () => <MemberImportWorkspace />,
  '/import/account': () => <AccountImportWorkspace />,
  '/import/transaction': () => <TransactionImportWorkspace />,
  '/core/wba/business-account': () => <BusinessAccountWorkspace />,

  '/settings/products/loan/new': () => <LoanProductFormPage />,
  '/settings/products/loan/:id/edit': (params) => <LoanProductFormPage productId={params.id} />,
  '/settings/products/savings/new': () => <SavingsProductFormPage />,
  '/settings/products/savings/:id/edit': (params) => <SavingsProductFormPage productId={params.id} />,
  '/settings/products': () => <ProductsPage />,
  '/settings/policies': () => <PoliciesWorkspace />,
  '/settings/auto-debit': () => <AutoDebitWorkspace />,
  '/settings/service-provider': () => <ServicesWorkspace />,
  '/settings/role': () => <RoleManagementPage />,
  '/settings/branch/add': () => <BranchWizardPage />,
  '/settings/branch/edit/:id': (params) => <BranchWizardPage branchId={params.id} />,
};

function AppState({ title, message, busy, action }: {
  title: string;
  message: string;
  busy?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="ui-app-state">
      <div className="ui-state" role="status" aria-live="polite">
        {busy && <span className="ui-spinner" aria-hidden="true" />}
        <strong>{title}</strong>
        <p>{message}</p>
        {action}
      </div>
    </div>
  );
}

function Redirect({ to }: { to: string }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return <AppState busy title="Redirecting" message="Opening the requested page…" />;
}

function AccessRoute() {
  const { status, refresh } = useAuth();

  if (status === 'loading') {
    return <AppState busy title="Checking session" message="One moment…" />;
  }
  if (status === 'unavailable') {
    return (
      <AppState
        title="Session check failed"
        message="The service did not respond. Check the connection and try again."
        action={<button type="button" className="button-secondary" onClick={() => void refresh()}>Try again</button>}
      />
    );
  }
  if (status === 'authenticated') {
    return <Redirect to="/dashboard" />;
  }
  return <StaffAccess />;
}

function RequireSession({ children }: { children: ReactNode }) {
  const { status, refresh } = useAuth();

  if (status === 'loading') {
    return <AppState busy title="Checking session" message="One moment…" />;
  }
  if (status === 'unavailable') {
    return (
      <AppState
        title="Session check failed"
        message="The session could not be verified. Check the connection and try again."
        action={<button type="button" className="button-secondary" onClick={() => void refresh()}>Try again</button>}
      />
    );
  }
  if (status === 'anonymous') {
    return <Redirect to="/access" />;
  }
  return <>{children}</>;
}

function NotFound({ pathname }: { pathname: string }) {
  return (
    <>
      <PageHeader title="Page not found" description="No page is registered for this address." />
      <section className="shell-panel">
        <div className="ui-state">
          <strong>Nothing to show here</strong>
          <p>No page is registered for {pathname}. Use the navigation to open a system page.</p>
        </div>
      </section>
    </>
  );
}

function ShellRoute({ pathname }: { pathname: string }) {
  const { can } = useAuth();
  const match = matchRoute(pathname);
  const route = match?.route;
  const renderable = route?.status === 'ready' || route?.status === 'interactive';
  const permitted = !route?.permission || can(route.permission);
  const render = route ? pages[route.path] : undefined;

  let content: ReactNode;
  if (!match || !renderable || !render) {
    content = <NotFound pathname={pathname} />;
  } else if (!permitted) {
    content = <ForbiddenState message="Your role does not grant access to this page. Ask an administrator if you need it." />;
  } else {
    content = render(match.params);
  }

  return <ShellLayout currentPath={navPathFor(pathname)}>{content}</ShellLayout>;
}

function AppRoutes() {
  const { pathname } = useLocation();

  if (pathname === '/' || pathname === '/access') {
    return <AccessRoute />;
  }

  return (
    <RequireSession>
      <ShellRoute pathname={pathname} />
    </RequireSession>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
