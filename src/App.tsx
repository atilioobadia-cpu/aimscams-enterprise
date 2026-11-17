import { useEffect, type ReactNode } from 'react';
import ClientsPreview from './ClientsPreview';
import DashboardPreview from './DashboardPreview';
import AccountSettingsPage from './settings/AccountSettingsPage';
import UserManagementPage from './settings/UserManagementPage';
import AccountingSettingsPage from './settings/AccountingSettingsPage';
import BranchListPage from './settings/BranchListPage';
import BranchWizardPage from './settings/BranchWizardPage';
import ShellLayout from './ShellLayout';
import StaffAccess from './StaffAccess';
import { matchRoute, navPathFor } from './routing/routes';
import { RouterProvider, useLocation, useRouter } from './routing/router';
import { AuthProvider, useAuth } from './session/AuthProvider';
import { PageHeader } from './ui/PageHeader';
import { ForbiddenState } from './ui/States';
import { ToastProvider } from './ui/Toast';

/**
 * Ready pages only. A route is added here once its acceptance gate passes, so
 * the shell can never serve a placeholder page for a planned route.
 */
const pages: Record<string, (params: Readonly<Record<string, string>>) => ReactNode> = {
  '/dashboard': () => <DashboardPreview />,
  '/clients': () => <ClientsPreview />,
  '/settings/account': () => <AccountSettingsPage />,
  '/settings/accounting-settings': () => <AccountingSettingsPage />,
  '/settings/administrator': () => <UserManagementPage />,
  '/settings/branch': () => <BranchListPage />,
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
        title="Session unavailable"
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
        title="Service unavailable"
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
      <PageHeader title="Page not available" description="This page is not part of the current build." />
      <section className="shell-panel">
        <div className="ui-state">
          <strong>Nothing to show here</strong>
          <p>No page is implemented for {pathname}. Use the navigation to open a connected page.</p>
        </div>
      </section>
    </>
  );
}

function ShellRoute({ pathname }: { pathname: string }) {
  const { can } = useAuth();
  const match = matchRoute(pathname);
  const route = match?.route;
  const ready = route?.status === 'ready';
  const permitted = !route?.permission || can(route.permission);
  const render = route ? pages[route.path] : undefined;

  let content: ReactNode;
  if (!match || !ready || !render) {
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
