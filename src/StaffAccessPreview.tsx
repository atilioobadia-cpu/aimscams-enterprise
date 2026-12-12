import './staff-access.css';
import { Link } from './routing/router';

export default function StaffAccessPreview() {
  return (
    <div className="access-page">
      <main className="access-main">
        <div className="access-shell">
          <div className="access-banner">
            <Link className="access-brand" to="/">AIMSCAMS</Link>
            <h1 id="access-title">Staff access</h1>
          </div>
          <section className="access-card" aria-labelledby="access-title">
            <p className="access-recovery">Use the staff access page to sign in or recover a password.</p>
            <Link className="button-primary" to="/access">Open staff access</Link>
          </section>
        </div>
      </main>
    </div>
  );
}
