import { useState } from 'react';
import { ArrowLeft, ArrowRight, Megaphone, RotateCcw, Search } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import '../accounts/loan-applications.css';
import './active-campaigns-page.css';

export default function ActiveCampaignsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <Megaphone className="loans-title-icon" size={22} aria-hidden="true" />
            Active Campaigns
          </h1>
        </div>
        <div className="accounts-heading-actions">
          <a href="/campaigns" className="campaigns-heading-link">
            <ArrowLeft size={15} aria-hidden="true" />
            Recommended Campaigns
          </a>
        </div>
      </div>
      <section className="shell-panel" aria-label="Active campaigns">
        <div className="campaigns-page-content">
          <div className="campaigns-intro">
            <h2>Running campaigns</h2>
            <p>Review launched campaigns and monitor progress when the campaign service is connected.</p>
          </div>
          <div className="clients-filters accounts-list-filters active-campaign-filters accounts-compact-filters">
            <label className="clients-search accounts-search">
              <span className="accounts-filter-label">Search</span>
              <span className="clients-search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  name="search-campaigns"
                  aria-label="Search campaigns"
                  value={search}
                  placeholder="Search campaigns"
                  onChange={(event) => setSearch(event.target.value)}
                />
              </span>
            </label>
            <PopupSelect
              ariaLabel="Campaign status"
              label="Status"
              value={statusFilter}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'Scheduled', label: 'Scheduled' },
                { value: 'Active', label: 'Active' },
                { value: 'Paused', label: 'Paused' },
                { value: 'Cancelled', label: 'Cancelled' },
                { value: 'Completed', label: 'Completed' },
              ]}
              onChange={setStatusFilter}
              floatingMenu
            />
            <div className="accounts-filter-actions">
              <ActionButton
                type="button"
                icon={<RotateCcw />}
                className="button-secondary"
                onClick={() => { setSearch(''); setStatusFilter(''); }}
              >
                Clear filters
              </ActionButton>
            </div>
          </div>
          <div className="campaigns-empty-state">
            <span className="campaigns-empty-icon"><Megaphone size={22} aria-hidden="true" /></span>
            <h3>Campaign service is not connected</h3>
            <p>Active campaign records and progress will appear here when the campaign service is available.</p>
            <a href="/campaigns" className="campaigns-empty-link">Browse recommended campaigns <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </>
  );
}
