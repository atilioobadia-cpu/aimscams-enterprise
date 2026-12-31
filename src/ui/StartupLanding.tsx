import logo from '../assets/mfsl_logo_systm.png';
import './startup-landing.css';

export function StartupLanding() {
  return (
    <main className="startup-landing" role="status" aria-live="polite" aria-busy="true">
      <section className="startup-landing-content" aria-label="AIMSCAMS Admin loading">
        <img className="startup-landing-logo" src={logo} alt="Mafanikio" />
        <span className="startup-landing-spinner" aria-hidden="true" />
        <h1>AIMSCAMS Admin</h1>
        <p>Loading application…</p>
      </section>
    </main>
  );
}
