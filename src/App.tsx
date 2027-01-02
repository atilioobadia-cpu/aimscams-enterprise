import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import ShellLayout from './ShellLayout';
import { matchRoute, navPathFor } from './routing/routes';
import { RouterProvider, Link, useLocation, useRouter } from './routing/router';
import { AuthProvider, useAuth } from './session/AuthProvider';
import { PageHeader } from './ui/PageHeader';
import { ForbiddenState } from './ui/States';
import { OperationProgressFallback } from './ui/OperationProgressLayer';
import { StartupLanding } from './ui/StartupLanding';
import { clearSyntheticWorkspaceCache } from './ui/ResourceWorkspace';
import { NotifyProvider } from './ui/notify';
import { CookieConsent } from './ui/CookieConsent';

const ClientsPreview = lazy(() => import('./ClientsPreview'));
const ClientPreviewDialog = lazy(() => import('./ClientPreviewDialog'));
const GroupPreviewDialog = lazy(() => import('./GroupPreviewDialog'));
const DashboardPreview = lazy(() => import('./DashboardPreview'));
const AccountSettingsPage = lazy(() => import('./settings/AccountSettingsPage'));
const RegulatoryProfilePage = lazy(() => import('./settings/RegulatoryProfilePage'));
const UserManagementPage = lazy(() => import('./settings/UserManagementPage'));
const AccountingSettingsPage = lazy(() => import('./settings/AccountingSettingsPage'));
const AccrualSettingsPage = lazy(() => import('./settings/AccrualSettingsPage'));
const SchedulerAdminPage = lazy(() => import('./settings/SchedulerAdminPage'));
const MonitoringPage = lazy(() => import('./settings/MonitoringPage'));
const PenaltySettingsPage = lazy(() => import('./settings/PenaltySettingsPage'));
const BackupHistoryPage = lazy(() => import('./settings/BackupHistoryPage'));
const BranchListPage = lazy(() => import('./settings/BranchListPage'));
const BranchWizardPage = lazy(() => import('./settings/BranchWizardPage'));
const ProductsPage = lazy(() => import('./settings/ProductsPage'));
const RoleManagementPage = lazy(() => import('./settings/RoleManagementPage'));
const SavingsPage = lazy(() => import('./accounts/SavingsPage'));
const SavingsTransactionPage = lazy(() => import('./accounts/SavingsTransactionPage'));
const ShareAccountsPage = lazy(() => import('./accounts/ShareAccountsPage'));
const TermDepositsPage = lazy(() => import('./accounts/TermDepositsPage'));
const CollectionSheetPage = lazy(() => import('./accounts/CollectionSheetPage'));
const MobileMoneyOutboxPage = lazy(() => import('./accounts/MobileMoneyOutboxPage'));
const CrbExportReportPage = lazy(() => import('./accounts/CrbExportReportPage'));
const MemberExitPage = lazy(() => import('./accounts/MemberExitPage'));
const EarlySettlementPage = lazy(() => import('./accounts/EarlySettlementPage'));
const WriteOffRecoveryPage = lazy(() => import('./accounts/WriteOffRecoveryPage'));
const GuarantorCollateralPage = lazy(() => import('./accounts/GuarantorCollateralPage'));
const GroupMembershipPage = lazy(() => import('./accounts/GroupMembershipPage'));
const ArrearsClassificationPage = lazy(() => import('./accounts/ArrearsClassificationPage'));
const OverpaymentManagementPage = lazy(() => import('./accounts/OverpaymentManagementPage'));
const RestructuringManagementPage = lazy(() => import('./accounts/RestructuringManagementPage'));
const CollectionsWorkbenchPage = lazy(() => import('./accounts/CollectionsWorkbenchPage'));
const LoansPage = lazy(() => import('./accounts/LoansPage'));
const LoanDetailPage = lazy(() => import('./accounts/LoanDetailPage'));
const LoanProductFormPage = lazy(() => import('./settings/LoanProductFormPage'));
const SavingsProductFormPage = lazy(() => import('./settings/SavingsProductFormPage'));
const LoanEditPage = lazy(() => import('./accounts/LoanEditPage'));
const LoanApplicationsPage = lazy(() => import('./accounts/LoanApplicationsPage'));
const EntriesPage = lazy(() => import('./accounts/EntriesPage'));
const FixedAssetsPage = lazy(() => import('./accounts/FixedAssetsPage'));
const TellerPage = lazy(() => import('./accounts/TellerPage'));
const OnlineTransactionsPage = lazy(() => import('./accounts/OnlineTransactionsPage'));
const OnlineReconciliationPage = lazy(() => import('./accounts/OnlineReconciliationPage'));
const AllTransactionsPage = lazy(() => import('./accounts/AllTransactionsPage'));
const ChartOfAccountsPage = lazy(() => import('./accounts/ChartOfAccountsPage'));
const LedgerEntriesPage = lazy(() => import('./accounts/LedgerEntriesPage'));
const AssetTypesPage = lazy(() => import('./accounts/AssetTypesPage'));
const RequestsPage = lazy(() => import('./accounts/RequestsPage'));
const PoliciesPage = lazy(() => import('./accounts/PoliciesPage'));
const ServicesPage = lazy(() => import('./accounts/ServicesPage'));
const AutoDebitPage = lazy(() => import('./accounts/AutoDebitPage'));
const BusinessAccountPage = lazy(() => import('./accounts/BusinessAccountPage'));
const MemberImportPage = lazy(() => import('./accounts/MemberImportPage'));
const AccountImportPage = lazy(() => import('./accounts/AccountImportPage'));
const TransactionImportPage = lazy(() => import('./accounts/TransactionImportPage'));
const MessagesPage = lazy(() => import('./accounts/MessagesPage'));
const CampaignsPage = lazy(() => import('./accounts/CampaignsPage'));
const ActiveCampaignsPage = lazy(() => import('./accounts/ActiveCampaignsPage'));
const AccruedInstallmentsReportPage = lazy(() => import('./accounts/AccruedInstallmentsReportPage'));
const AccruedInterestReportPage = lazy(() => import('./accounts/AccruedInterestReportPage'));
const ActiveLoanReportPage = lazy(() => import('./accounts/ActiveLoanReportPage'));
const AllLoanReportPage = lazy(() => import('./accounts/AllLoanReportPage'));
const DeferredInterestReportPage = lazy(() => import('./accounts/DeferredInterestReportPage'));
const ExpectedLoanRepaymentsReportPage = lazy(() => import('./accounts/ExpectedLoanRepaymentsReportPage'));
const ExpectedPaymentByDateReportPage = lazy(() => import('./accounts/ExpectedPaymentByDateReportPage'));
const ExpectedRepaymentReportPage = lazy(() => import('./accounts/ExpectedRepaymentReportPage'));
const FeeStatusReportPage = lazy(() => import('./accounts/FeeStatusReportPage'));
const GuarantorsReportPage = lazy(() => import('./accounts/GuarantorsReportPage'));
const InterBranchReconciliationPage = lazy(() => import('./accounts/InterBranchReconciliationPage'));
const TellerReconciliationPage = lazy(() => import('./accounts/TellerReconciliationPage'));
const MemberChurnReportPage = lazy(() => import('./accounts/MemberChurnReportPage'));
const IssuedLoansAndArrearsReportPage = lazy(() => import('./accounts/IssuedLoansAndArrearsReportPage'));
const LoanAgingReportPage = lazy(() => import('./accounts/LoanAgingReportPage'));
const LoanArrearsReportPage = lazy(() => import('./accounts/LoanArrearsReportPage'));
const LoanDisbursementReportPage = lazy(() => import('./accounts/LoanDisbursementReportPage'));
const LoanInsuranceReportPage = lazy(() => import('./accounts/LoanInsuranceReportPage'));
const LoanOfficerIncomeReportPage = lazy(() => import('./accounts/LoanOfficerIncomeReportPage'));
const LoanOutstandingReportPage = lazy(() => import('./accounts/LoanOutstandingReportPage'));
const LoanRepaymentReportPage = lazy(() => import('./accounts/LoanRepaymentReportPage'));
const LoanRepaymentScheduleReportPage = lazy(() => import('./accounts/LoanRepaymentScheduleReportPage'));
const PaidOffLoansReportPage = lazy(() => import('./accounts/PaidOffLoansReportPage'));
const PendingLoanApplicationsReportPage = lazy(() => import('./accounts/PendingLoanApplicationsReportPage'));
const PortfolioRiskReportPage = lazy(() => import('./accounts/PortfolioRiskReportPage'));
const RiskClassificationOfAssetsReportPage = lazy(() => import('./accounts/RiskClassificationOfAssetsReportPage'));
const SummarizedPortfolioAtRiskReportPage = lazy(() => import('./accounts/SummarizedPortfolioAtRiskReportPage'));
const TransactionReportPage = lazy(() => import('./accounts/TransactionReportPage'));
const WrittenOffLoanReportPage = lazy(() => import('./accounts/WrittenOffLoanReportPage'));
const SavingBeyondPolicyLimitsReportPage = lazy(() => import('./accounts/SavingBeyondPolicyLimitsReportPage'));
const SavingReportPage = lazy(() => import('./accounts/SavingReportPage'));
const SavingSnapshotReportPage = lazy(() => import('./accounts/SavingSnapshotReportPage'));
const DailyTransactionReportPage = lazy(() => import('./accounts/DailyTransactionReportPage'));
const ExpenseReportPage = lazy(() => import('./accounts/ExpenseReportPage'));
const FeesIncomeReportPage = lazy(() => import('./accounts/FeesIncomeReportPage'));
const ReversedTransactionReportPage = lazy(() => import('./accounts/ReversedTransactionReportPage'));
const ClientListReportPage = lazy(() => import('./accounts/ClientListReportPage'));
const MemberVerificationReportPage = lazy(() => import('./accounts/MemberVerificationReportPage'));
const AccountStatementReportPage = lazy(() => import('./accounts/AccountStatementReportPage'));
const MemberStatementReportPage = lazy(() => import('./accounts/MemberStatementReportPage'));
const MSP01ReportPage = lazy(() => import('./accounts/MSP01ReportPage'));
const MSP02ReportPage = lazy(() => import('./accounts/MSP02ReportPage'));
const MSP03MFIReportPage = lazy(() => import('./accounts/MSP03MFIReportPage'));
const MSP03Type1ReportPage = lazy(() => import('./accounts/MSP03Type1ReportPage'));
const MSP03Type2ReportPage = lazy(() => import('./accounts/MSP03Type2ReportPage'));
const MSP04MFIReportPage = lazy(() => import('./accounts/MSP04MFIReportPage'));
const MSP04ReportPage = lazy(() => import('./accounts/MSP04ReportPage'));
const MSP05MFIReportPage = lazy(() => import('./accounts/MSP05MFIReportPage'));
const MSP05ReportPage = lazy(() => import('./accounts/MSP05ReportPage'));
const MSP06ReportPage = lazy(() => import('./accounts/MSP06ReportPage'));
const MSP07ReportPage = lazy(() => import('./accounts/MSP07ReportPage'));
const MSP08ReportPage = lazy(() => import('./accounts/MSP08ReportPage'));
const MSP09MFIReportPage = lazy(() => import('./accounts/MSP09MFIReportPage'));
const MSP09ReportPage = lazy(() => import('./accounts/MSP09ReportPage'));
const MSP10ReportPage = lazy(() => import('./accounts/MSP10ReportPage'));
const MSP10MFIReportPage = lazy(() => import('./accounts/MSP10MFIReportPage'));
const MSP11ReportPage = lazy(() => import('./accounts/MSP11ReportPage'));
const LoanReportsHub = lazy(() => import('./accounts/LoanReportsHub'));
const SavingsReportsHub = lazy(() => import('./accounts/SavingsReportsHub'));
const TransactionReportsHub = lazy(() => import('./accounts/TransactionReportsHub'));
const ClientReportsHub = lazy(() => import('./accounts/ClientReportsHub'));
const MspReportsHub = lazy(() => import('./accounts/MspReportsHub'));
const StatementReportsHub = lazy(() => import('./accounts/StatementReportsHub'));
const ReportsHubPage = lazy(() => import('./accounts/ReportsHubPage'));
const TrialBalanceReportPage = lazy(() => import('./accounts/TrialBalanceReportPage'));
const ComprehensiveTrialBalancePage = lazy(() => import('./accounts/ComprehensiveTrialBalancePage'));
const IncomeStatementPage = lazy(() => import('./accounts/IncomeStatementPage'));
const LedgerStatementReportPage = lazy(() => import('./accounts/LedgerStatementReportPage'));
const FinancialPositionPage = lazy(() => import('./accounts/FinancialPositionPage'));
const MonthlyTrialBalancePage = lazy(() => import('./accounts/MonthlyTrialBalancePage'));
const NotesOfAccountPage = lazy(() => import('./accounts/NotesOfAccountPage'));
const GroupLedgerStatementPage = lazy(() => import('./accounts/GroupLedgerStatementPage'));
const CashFlowStatementPage = lazy(() => import('./accounts/CashFlowStatementPage'));
const AssetsReportPage = lazy(() => import('./accounts/AssetsReportPage'));
const CashBookPage = lazy(() => import('./accounts/CashBookPage'));
const JournalBookPage = lazy(() => import('./accounts/JournalBookPage'));
const OwnersEquityPage = lazy(() => import('./accounts/OwnersEquityPage'));
const GeneralLedgerBookPage = lazy(() => import('./accounts/GeneralLedgerBookPage'));
const ReconciliationReportPage = lazy(() => import('./accounts/ReconciliationReportPage'));
const CorporateTaxStatementPage = lazy(() => import('./accounts/CorporateTaxStatementPage'));
const StaffAccess = lazy(() => import('./StaffAccess'));
const UiV2DashboardPage = lazy(() => import('./ui-v2/UiV2DashboardPage'));
const UiV2ComponentsPage = lazy(() => import('./ui-v2/UiV2ComponentsPage'));
const UiV2DiagnosticsPage = lazy(() => import('./ui-v2/UiV2DiagnosticsPage'));
const PrivacyPolicyPage = lazy(() => import('./accounts/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('./accounts/TermsOfServicePage'));
const RefundPolicyPage = lazy(() => import('./accounts/RefundPolicyPage'));


/**
 * Every registered system page is rendered. Pages without an API-backed
 * workflow present an explicit empty or unavailable state; acceptance is tracked
 * separately in `docs/replication/PAGE_BY_PAGE_TRACKER.md`.
 */
const pages: Record<string, (params: Readonly<Record<string, string>>) => ReactNode> = {
  '/dashboard': () => <DashboardPreview />,
  '/privacy-policy': () => <PrivacyPolicyPage />,
  '/terms-of-service': () => <TermsOfServicePage />,
  '/refund-policy': () => <RefundPolicyPage />,
  '/clients/create': () => <ClientPreviewDialog />,
  '/clients/create-group': () => <GroupPreviewDialog />,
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
  '/account/loan-application/create': () => <LoanApplicationsPage createMode />,
  '/account/loan-application/edit/:id': (params) => <LoanApplicationsPage editId={params.id} />,
  '/account/loan-application': () => <LoanApplicationsPage />,
  '/account/saving': () => <SavingsPage />,
  '/account/shares': () => <ShareAccountsPage />,
  '/account/term-deposits': () => <TermDepositsPage />,
  '/account/saving/transactions': () => <SavingsTransactionPage />,
  '/account/member-exit': () => <MemberExitPage />,
  '/account/early-settlement': () => <EarlySettlementPage />,
  '/account/write-off': () => <WriteOffRecoveryPage />,
  '/account/guarantors': () => <GuarantorCollateralPage />,
  '/account/groups': () => <GroupMembershipPage />,
  '/account/arrears': () => <ArrearsClassificationPage />,
  '/account/overpayments': () => <OverpaymentManagementPage />,
  '/account/restructuring': () => <RestructuringManagementPage />,
  '/account/collections': () => <CollectionsWorkbenchPage />,

  '/transaction/teller-transaction': () => <TellerPage />,
  '/transaction/collection-sheet': () => <CollectionSheetPage />,
  '/transaction/mobile-money': () => <MobileMoneyOutboxPage />,
  '/transaction/online-transaction': () => <OnlineTransactionsPage />,
  '/transaction/online-payment-reconciliation': () => <OnlineReconciliationPage />,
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
  '/accounting/reports/GroupLedgerStatement': () => <GroupLedgerStatementPage />,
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
  '/accounting/reports/InterBranchReconciliation': () => <InterBranchReconciliationPage />,
  '/accounting/reports/TellerReconciliation': () => <TellerReconciliationPage />,
  '/reports/loan/MemberChurn': () => <MemberChurnReportPage />,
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
  '/reports/loan/CrbExport': () => <CrbExportReportPage />,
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

function AppState({ title, message, action }: {
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="ui-app-state">
      <div className="ui-state" role="status" aria-live="polite">
        <strong>{title}</strong>
        <p>{message}</p>
        {action}
      </div>
    </div>
  );
}

class PageLoadErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <AppState
          title="Page unavailable"
          message="This page could not be loaded."
          action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}
        />
      );
    }
    return this.props.children;
  }
}

function Redirect({ to }: { to: string }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return <OperationProgressFallback />;
}

function resolveSafeReturnUrl(search: string): string {
  const candidate = new URLSearchParams(search).get('returnUrl')?.trim() ?? '';
  if (
    !candidate ||
    candidate.length > 512 ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('\\') ||
    candidate.includes('://') ||
    candidate === '/access' ||
    candidate.startsWith('/access?')
  ) {
    return '/dashboard';
  }
  return candidate;
}

function AccessRoute({ acceptingInvitation = false }: { acceptingInvitation?: boolean }) {
  const { status, refresh } = useAuth();

  if (acceptingInvitation) {
    return <StaffAccess initialStep="invite" />;
  }
  if (status === 'loading') {
    return <OperationProgressFallback />;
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
    return <Redirect to={resolveSafeReturnUrl(window.location.search)} />;
  }
  return <StaffAccess initialStep="login" />;
}

function StartupRoute() {
  const { status } = useAuth();
  const [minimumScreenTimeElapsed, setMinimumScreenTimeElapsed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinimumScreenTimeElapsed(true), 900);
    return () => window.clearTimeout(timer);
  }, []);

  if (status !== 'loading' && minimumScreenTimeElapsed) {
    return <Redirect to="/access" />;
  }
  return <StartupLanding />;
}

function RequireSession({ children }: { children: ReactNode }) {
  const { status, refresh } = useAuth();

  if (status === 'loading') {
    return <OperationProgressFallback />;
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

  return (
    <ShellLayout currentPath={navPathFor(pathname)}>
      <PageLoadErrorBoundary key={pathname}>
        <Suspense fallback={<OperationProgressFallback />}>
          {content}
        </Suspense>
      </PageLoadErrorBoundary>
    </ShellLayout>
  );
}

const PUBLIC_LEGAL_PATHS = new Set(['/privacy-policy', '/terms-of-service', '/refund-policy']);

function PublicLegalRoute({ pathname }: { pathname: string }) {
  const { status, user } = useAuth();
  const page = pathname === '/privacy-policy'
    ? <PrivacyPolicyPage />
    : pathname === '/terms-of-service'
      ? <TermsOfServicePage />
      : <RefundPolicyPage />;

  if (status === 'authenticated') {
    return (
      <ShellLayout currentPath={navPathFor(pathname)}>
        <PageLoadErrorBoundary key={pathname}>
          <Suspense fallback={<OperationProgressFallback />}>
            {page}
          </Suspense>
        </PageLoadErrorBoundary>
      </ShellLayout>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc', color: '#0f172a' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 24px', background: '#087bb5', color: '#ffffff' }}>
        <strong style={{ fontSize: 15 }}>{user?.organisationName || 'AIMSCAMS Enterprise'}</strong>
        <Link to="/access" style={{ color: '#ffffff', textDecoration: 'underline', fontSize: 13 }}>Back to sign in</Link>
      </header>
      <main style={{ flex: 1, padding: '24px 16px' }}>
        <PageLoadErrorBoundary key={pathname}>
          <Suspense fallback={<OperationProgressFallback />}>
            {page}
          </Suspense>
        </PageLoadErrorBoundary>
      </main>
      <footer style={{ padding: '10px 16px', fontSize: 12, color: '#475569', borderTop: '1px solid #e2e8f0', textAlign: 'center', background: '#ffffff' }}>
        <span>© {new Date().getFullYear()} AIMSCAMS Enterprise. </span>
        <Link to="/privacy-policy" style={{ color: 'inherit', textDecoration: 'underline', margin: '0 6px' }}>Privacy Policy</Link>
        <span>|</span>
        <Link to="/terms-of-service" style={{ color: 'inherit', textDecoration: 'underline', margin: '0 6px' }}>Terms of Service</Link>
        <span>|</span>
        <Link to="/refund-policy" style={{ color: 'inherit', textDecoration: 'underline', margin: '0 6px' }}>Refund Policy</Link>
      </footer>
    </div>
  );
}

function AppRoutes() {
  const { pathname } = useLocation();
  if (PUBLIC_LEGAL_PATHS.has(pathname)) {
    return <PublicLegalRoute pathname={pathname} />;
  }
  if (import.meta.env.DEV && pathname.startsWith('/dev/ui-v2/')) {
    return (
      <Suspense fallback={<OperationProgressFallback />}>
        <AuthProvider>
          <NotifyProvider>
            {pathname === '/dev/ui-v2/dashboard' ? <UiV2DashboardPage /> :
           pathname === '/dev/ui-v2/components' ? <UiV2ComponentsPage /> :
             pathname === '/dev/ui-v2/diagnostics' ? <UiV2DiagnosticsPage /> :
             <Redirect to="/dev/ui-v2/dashboard" />}
          </NotifyProvider>
        </AuthProvider>
      </Suspense>
    );
  }

  if (pathname === '/') {
    return <StartupRoute />;
  }

  if (pathname === '/access' || pathname === '/accept-invitation') {
    return (
      <PageLoadErrorBoundary key={pathname}>
        <Suspense fallback={<OperationProgressFallback />}>
          <AccessRoute acceptingInvitation={pathname === '/accept-invitation'} />
        </Suspense>
      </PageLoadErrorBoundary>
    );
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
        <AppRoutes />
        <CookieConsent />
      </AuthProvider>
    </RouterProvider>
  );
}









