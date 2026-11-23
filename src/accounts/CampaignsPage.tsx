import { ArrowRight, Megaphone } from 'lucide-react';
import '../accounts/loan-applications.css';

export default function CampaignsPage() {
  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Campaigns</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Campaigns">
        <div className="shell-panel-header">
          <h2 id="campaigns-title">Campaigns</h2>
        </div>
        <div className="campaigns-page-content">
          <div>
            <h2>Recommended campaigns</h2>
            <p>Campaigns made available to your cooperative will appear here, ready for review and launch.</p>
          </div>
          <div className="campaigns-empty-state">
            <span className="campaigns-empty-icon"><Megaphone size={22} aria-hidden="true" /></span>
            <h3>No campaigns available</h3>
            <p>There are no published campaigns for your cooperative yet. Check again later.</p>
            <a href="/active-campaigns" className="campaigns-empty-link">View active campaigns <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </>
  );
}
