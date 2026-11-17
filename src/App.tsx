import StaffAccess from './StaffAccess';
import ClientsPreview from './ClientsPreview';
import DashboardPreview from './DashboardPreview';


export default function App() {
  if (window.location.pathname === '/dashboard') {
    return <DashboardPreview />;
  }
  if (window.location.pathname === '/clients') {
    return <ClientsPreview />;
  }

  return <StaffAccess />;
}
