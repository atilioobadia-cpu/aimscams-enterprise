import { useEffect, type ReactNode } from 'react';
import ClientsPreview from './ClientsPreview';
import DashboardPreview from './DashboardPreview';
import AccountSettingsPage from './settings/AccountSettingsPage';
import RegulatoryProfilePage from './settings/RegulatoryProfilePage';
import UserManagementPage from './settings/UserManagementPage';
import AccountingSettingsPage from './settings/AccountingSettingsPage';
import AccrualSettingsPage from './settings/AccrualSettingsPage';
import SchedulerAdminPage from './settings/SchedulerAdminPage';
import MonitoringPage from './settings/MonitoringPage';
import PenaltySettingsPage from './settings/PenaltySettingsPage';
import BackupHistoryPage from './settings/BackupHistoryPage';
import BranchListPage from './settings/BranchListPage';
import BranchWizardPage from './settings/BranchWizardPage';
import ProductsPage from './settings/ProductsPage';
import RoleManagementPage from './settings/RoleManagementPage';
import ShellLayout from './ShellLayout';
import SavingsPage from './accounts/SavingsPage';
import SavingsTransactionPage from './accounts/SavingsTransactionPage';
import MemberExitPage from './accounts/MemberExitPage';
import EarlySettlementPage from './accounts/EarlySettlementPage';
import WriteOffRecoveryPage from './accounts/WriteOffRecoveryPage';
import GuarantorCollateralPage from './accounts/GuarantorCollateralPage';
import GroupMembershipPage from './accounts/GroupMembershipPage';
import ArrearsClassificationPage from './accounts/ArrearsClassificationPage';
import OverpaymentManagementPage from './accounts/OverpaymentManagementPage';
import RestructuringManagementPage from './accounts/RestructuringManagementPage';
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
import PoliciesPage from './accounts/PoliciesPage';
import ServicesPage from './accounts/ServicesPage';
import AutoDebitPage from './accounts/AutoDebitPage';
import BusinessAccountPage from './accounts/BusinessAccountPage';
import MemberImportPage from './accounts/MemberImportPage';
import AccountImportPage from './accounts/AccountImportPage';
import TransactionImportPage from './accounts/TransactionImportPage';
import MessagesPage from './accounts/MessagesPage';
import CampaignsPage from './accounts/CampaignsPage';
import ActiveCampaignsPage from './accounts/ActiveCampaignsPage';
import AccruedInstallmentsReportPage from './accounts/AccruedInstallmentsReportPage';
import AccruedInterestReportPage from './accounts/AccruedInterestReportPage';
import ActiveLoanReportPage from './accounts/ActiveLoanReportPage';
import AllLoanReportPage from './accounts/AllLoanReportPage';
import DeferredInterestReportPage from './accounts/DeferredInterestReportPage';
import ExpectedLoanRepaymentsReportPage from './accounts/ExpectedLoanRepaymentsReportPage';
import ExpectedPaymentByDateReportPage from './accounts/ExpectedPaymentByDateReportPage';
import ExpectedRepaymentReportPage from './accounts/ExpectedRepaymentReportPage';
import FeeStatusReportPage from './accounts/FeeStatusReportPage';
import GuarantorsReportPage from './accounts/GuarantorsReportPage';
import IssuedLoansAndArrearsReportPage from './accounts/IssuedLoansAndArrearsReportPage';
import LoanAgingReportPage from './accounts/LoanAgingReportPage';
import LoanArrearsReportPage from './accounts/LoanArrearsReportPage';
import LoanDisbursementReportPage from './accounts/LoanDisbursementReportPage';
import LoanInsuranceReportPage from './accounts/LoanInsuranceReportPage';
import LoanOfficerIncomeReportPage from './accounts/LoanOfficerIncomeReportPage';
import LoanOutstandingReportPage from './accounts/LoanOutstandingReportPage';
import LoanRepaymentReportPage from './accounts/LoanRepaymentReportPage';
import LoanRepaymentScheduleReportPage from './accounts/LoanRepaymentScheduleReportPage';
import PaidOffLoansReportPage from './accounts/PaidOffLoansReportPage';
import PendingLoanApplicationsReportPage from './accounts/PendingLoanApplicationsReportPage';
import PortfolioRiskReportPage from './accounts/PortfolioRiskReportPage';
import RiskClassificationOfAssetsReportPage from './accounts/RiskClassificationOfAssetsReportPage';
import SummarizedPortfolioAtRiskReportPage from './accounts/SummarizedPortfolioAtRiskReportPage';
import TransactionReportPage from './accounts/TransactionReportPage';
import WrittenOffLoanReportPage from './accounts/WrittenOffLoanReportPage';
import SavingBeyondPolicyLimitsReportPage from './accounts/SavingBeyondPolicyLimitsReportPage';
import SavingReportPage from './accounts/SavingReportPage';
import SavingSnapshotReportPage from './accounts/SavingSnapshotReportPage';
import DailyTransactionReportPage from './accounts/DailyTransactionReportPage';
import ExpenseReportPage from './accounts/ExpenseReportPage';
import FeesIncomeReportPage from './accounts/FeesIncomeReportPage';
import ReversedTransactionReportPage from './accounts/ReversedTransactionReportPage';
import ClientListReportPage from './accounts/ClientListReportPage';
import MemberVerificationReportPage from './accounts/MemberVerificationReportPage';
import AccountStatementReportPage from './accounts/AccountStatementReportPage';
import MemberStatementReportPage from './accounts/MemberStatementReportPage';
import MSP01ReportPage from './accounts/MSP01ReportPage';
import MSP02ReportPage from './accounts/MSP02ReportPage';
import MSP03MFIReportPage from './accounts/MSP03MFIReportPage';
import MSP03Type1ReportPage from './accounts/MSP03Type1ReportPage';
import MSP03Type2ReportPage from './accounts/MSP03Type2ReportPage';
import MSP04MFIReportPage from './accounts/MSP04MFIReportPage';
import MSP04ReportPage from './accounts/MSP04ReportPage';
import MSP05MFIReportPage from './accounts/MSP05MFIReportPage';
import MSP05ReportPage from './accounts/MSP05ReportPage';
import MSP06ReportPage from './accounts/MSP06ReportPage';
import MSP07ReportPage from './accounts/MSP07ReportPage';
import MSP08ReportPage from './accounts/MSP08ReportPage';
import MSP09MFIReportPage from './accounts/MSP09MFIReportPage';
import MSP09ReportPage from './accounts/MSP09ReportPage';
import MSP10ReportPage from './accounts/MSP10ReportPage';
import MSP10MFIReportPage from './accounts/MSP10MFIReportPage';
import MSP11ReportPage from './accounts/MSP11ReportPage';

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

import { matchRoute, navPathFor } from './routing/routes';
import { RouterProvider, useLocation, useRouter } from './routing/router';
import { AuthProvider, useAuth } from './session/AuthProvider';
import { PageHeader } from './ui/PageHeader';
import { ForbiddenState } from './ui/States';
import { ToastProvider } from './ui/Toast';
import { clearSyntheticWorkspaceCache } from './ui/ResourceWorkspace';

/**
 * Every registered system page is rendered. Pages without an API-backed
 * workflow present an explicit empty or unavailable state; acceptance is tracked
 * separately in `docs/replication/PAGE_BY_PAGE_TRACKER.md`.
 */
const pages: Record<string, (params: Readonly<Record<string, string>>) => ReactNode> = {
  '/dashboard': () => <DashboardPreview />,
  '/clients': () => <ClientsPreview />,
  '/settings/account': () => <AccountSettingsPage />,
  '/settings/regulatory-profile': () => <RegulatoryProfilePage />,
  '/settings/accounting-settings': () => <AccountingSettingsPage />,
'/settings/accrual': () => <AccrualSettingsPage />,
'/settings/scheduler': () => <SchedulerAdminPage />,
'/settings/monitoring': () => <MonitoringPage />,
'/settings/penalty': () => <PenaltySettingsPage />,
'/settings/backup-history': () => <BackupHistoryPage />,
  '/settings/administrator': () => <UserManagementPage />,
  '/settings/branch': () => <BranchListPage />,
  '/account/loan/edit/:id': (params) => <LoanEditPage loanId={params.id} />,
  '/account/loan/:id': (params) => <LoanDetailPage loanId={params.id} />,
  '/account/loan': () => <LoansPage />,
  '/account/loan-application/edit/:id': (params) => <LoanApplicationEditPage applicationId={params.id} />,
  '/account/loan-application': () => <LoanApplicationsPage />,
  '/account/saving': () => <SavingsPage />,
  '/account/saving/transactions': () => <SavingsTransactionPage />,
  '/account/member-exit': () => <MemberExitPage />,
  '/account/early-settlement': () => <EarlySettlementPage />,
  '/account/write-off': () => <WriteOffRecoveryPage />,
  '/account/guarantors': () => <GuarantorCollateralPage />,
  '/account/groups': () => <GroupMembershipPage />,
  '/account/arrears': () => <ArrearsClassificationPage />,
  '/account/overpayments': () => <OverpaymentManagementPage />,
  '/account/restructuring': () => <RestructuringManagementPage />,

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
  '/reports/loan/AccruedInstallments': () => <AccruedInstallmentsReportPage />,
  '/reports/loan/AccruedInterest': () => <AccruedInterestReportPage />,
  '/reports/loan/ActiveLoan': () => <ActiveLoanReportPage />,
  '/reports/loan/AllLoan': () => <AllLoanReportPage />,
  '/reports/loan/DeferredInterest': () => <DeferredInterestReportPage />,
  '/reports/loan/ExpectedLoanRepayments': () => <ExpectedLoanRepaymentsReportPage />,
  '/reports/loan/ExpectedPaymentByDate': () => <ExpectedPaymentByDateReportPage />,
  '/reports/loan/ExpectedRepayment': () => <ExpectedRepaymentReportPage />,
  '/reports/loan/FeeStatus': () => <FeeStatusReportPage />,
  '/reports/loan/Guarantors': () => <GuarantorsReportPage />,
  '/reports/loan/IssuedLoansAndArrears': () => <IssuedLoansAndArrearsReportPage />,
  '/reports/loan/LoanAging': () => <LoanAgingReportPage />,
  '/reports/loan/LoanArrears': () => <LoanArrearsReportPage />,
  '/reports/loan/LoanDisbursement': () => <LoanDisbursementReportPage />,
  '/reports/loan/LoanInsurance': () => <LoanInsuranceReportPage />,
  '/reports/loan/LoanOfficerIncome': () => <LoanOfficerIncomeReportPage />,
  '/reports/loan/LoanOutstanding': () => <LoanOutstandingReportPage />,
  '/reports/loan/LoanRepayment': () => <LoanRepaymentReportPage />,
  '/reports/loan/LoanRepaymentSchedule': () => <LoanRepaymentScheduleReportPage />,
  '/reports/loan/PaidOffLoans': () => <PaidOffLoansReportPage />,
  '/reports/loan/PendingLoanApplications': () => <PendingLoanApplicationsReportPage />,
  '/reports/loan/PortfolioRisk': () => <PortfolioRiskReportPage />,
  '/reports/loan/RiskClassificationOfAssets': () => <RiskClassificationOfAssetsReportPage />,
  '/reports/loan/SummarizedPortfolioAtRisk': () => <SummarizedPortfolioAtRiskReportPage />,
  '/reports/loan/Transaction': () => <TransactionReportPage />,
  '/reports/loan/WrittenOffLoan': () => <WrittenOffLoanReportPage />,
  '/reports/saving/SavingBeyondPolicyLimits': () => <SavingBeyondPolicyLimitsReportPage />,
  '/reports/saving/Saving': () => <SavingReportPage />,
  '/reports/saving/SavingSnapshot': () => <SavingSnapshotReportPage />,
  '/reports/transaction/DailyTransaction': () => <DailyTransactionReportPage />,
  '/reports/transaction/Expense': () => <ExpenseReportPage />,
  '/reports/transaction/FeesIncome': () => <FeesIncomeReportPage />,
  '/reports/transaction/ReversedTransaction': () => <ReversedTransactionReportPage />,
  '/reports/client/ClientList': () => <ClientListReportPage />,
  '/reports/client/MemberVerification': () => <MemberVerificationReportPage />,
  '/reports/statement/AccountStatement': () => <AccountStatementReportPage />,
  '/reports/statement/MemberStatement': () => <MemberStatementReportPage />,
  '/reports/msp/MSP01': () => <MSP01ReportPage />,
  '/reports/msp/MSP02': () => <MSP02ReportPage />,
  '/reports/msp/MSP03MFI': () => <MSP03MFIReportPage />,
  '/reports/msp/MSP03Type1': () => <MSP03Type1ReportPage />,
  '/reports/msp/MSP03Type2': () => <MSP03Type2ReportPage />,
  '/reports/msp/MSP04MFI': () => <MSP04MFIReportPage />,
  '/reports/msp/MSP04': () => <MSP04ReportPage />,
  '/reports/msp/MSP05MFI': () => <MSP05MFIReportPage />,
  '/reports/msp/MSP05': () => <MSP05ReportPage />,
  '/reports/msp/MSP06': () => <MSP06ReportPage />,
  '/reports/msp/MSP07': () => <MSP07ReportPage />,
  '/reports/msp/MSP08': () => <MSP08ReportPage />,
  '/reports/msp/MSP09MFI': () => <MSP09MFIReportPage />,
  '/reports/msp/MSP09': () => <MSP09ReportPage />,
  '/reports/msp/MSP10': () => <MSP10ReportPage />,
  '/reports/msp/MSP10MFI': () => <MSP10MFIReportPage />,
  '/reports/msp/MSP11': () => <MSP11ReportPage />,



  '/import/member': () => <MemberImportPage />,
  '/import/account': () => <AccountImportPage />,
  '/import/transaction': () => <TransactionImportPage />,
  '/core/wba/business-account': () => <BusinessAccountPage />,

  '/settings/products/loan/new': () => <LoanProductFormPage />,
  '/settings/products/loan/:id/edit': (params) => <LoanProductFormPage productId={params.id} />,
  '/settings/products/savings/new': () => <SavingsProductFormPage />,
  '/settings/products/savings/:id/edit': (params) => <SavingsProductFormPage productId={params.id} />,
  '/settings/products': () => <ProductsPage />,
  '/settings/policies': () => <PoliciesPage />,
  '/settings/auto-debit': () => <AutoDebitPage />,
  '/settings/service-provider': () => <ServicesPage />,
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
  useEffect(() => { clearSyntheticWorkspaceCache(); }, []);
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



