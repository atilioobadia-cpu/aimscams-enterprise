import './staff-access.css';

export default function StaffAccessPreview() {
  return (
    <div className="access-page">
      <main className="access-main">
        <div className="access-shell">
          <div className="access-banner">
            <a className="access-brand" href="/">AIMSCAMS</a>
            <h1 id="access-title">Login</h1>
          </div>
          <section className="access-card" aria-labelledby="access-title">
            <form>
              <div className="access-field">
                <label className="visually-hidden" htmlFor="username">Email</label>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>
                <input id="username" name="username" type="email" placeholder="Email" autoComplete="username" disabled />
              </div>
              <div className="access-field">
                <label className="visually-hidden" htmlFor="password">Password</label>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="15" cy="8" r="5" /><path d="m11 12-8 8v2h3l2-2v-2h2l2-2" /></svg>
                <input id="password" name="password" type="password" placeholder="Password" autoComplete="current-password" disabled />
              </div>
              <p className="access-recovery">Forgot password</p>
              <button type="submit" disabled>Login</button>
            </form>
          </section>
          <div className="access-notice" role="status">
            <strong>Sign in is not available yet.</strong>
            <p>This is a preview. Authentication and multi-factor verification are still being built.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
