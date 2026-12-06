import { useCallback, useEffect, useRef, useState } from 'react';
import { isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { PageTabs } from '../ui/PageTabs';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { getOrganisationSettings, getOnlineCollectionSettings, stageLabel, kycLabel, type OrganisationSettings, type OnlineCollectionSettings } from './account';
import './branches.css';

type Tab = 'info' | 'appearance';

export default function AccountSettingsPage() {
  const [tab, setTab] = useState<Tab>('info');
  const [organisation, setOrganisation] = useState<OrganisationSettings | null>(null);
  const [onlineCollection, setOnlineCollection] = useState<OnlineCollectionSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);
    setForbidden(false);

    try {
      const [org, collection] = await Promise.all([
        getOrganisationSettings(controller.signal).catch((failure: unknown) => {
          if (isApiError(failure) && failure.status === 404) return null;
          throw failure;
        }),
        getOnlineCollectionSettings(controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setOrganisation(org);
      setOnlineCollection(collection);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (isApiError(failure) && failure.status === 403) {
        setForbidden(true);
      } else {
        setError(isApiError(failure) ? failure.message : 'Could not load organisation settings.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return (
    <>
      <PageHeader title="General" trail={[{ label: 'Settings' }, { label: 'General' }]} />
      <section className="shell-panel settings-general-panel" aria-label="General settings">
        <PageTabs idPrefix="general-settings" ariaLabel="General settings sections" options={[{ value: 'info', label: 'Info' }, { value: 'appearance', label: 'Appearance' }]} value={tab} onChange={setTab} />

        <div id="general-settings-panel" aria-labelledby={`general-settings-tab-${tab}`} role="tabpanel">
        {forbidden ? (
          <ForbiddenState message="Your role cannot view general settings. Ask an administrator for the organisation view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading organisation settings…" />
        ) : tab === 'info' ? (
          <InfoTab organisation={organisation} onlineCollection={onlineCollection} />
        ) : (
          <AppearanceTab />
        )}
        </div>
      </section>
    </>
  );
}

function InfoTab({ organisation, onlineCollection }: { organisation: OrganisationSettings | null; onlineCollection: OnlineCollectionSettings | null }) {
  const rows: [string, string][] = [
    ['Credit union name', organisation?.name || 'Not available'],
    ['Description', organisation?.description || 'Not available'],
    ['Address', organisation?.address || 'Not available'],
    ['Registration number', organisation?.registrationNumber || 'Not available'],
    ['License number', organisation?.licenceNumber || 'Not available'],
    ['Tax number', organisation?.taxNumber || 'Not available'],
    ['Module type', organisation?.moduleTypeName || 'Not available'],
    ['Mode', organisation?.mode || 'Not available'],
    ['Stage', organisation ? stageLabel(organisation.stage) : 'Not available'],
    ['KYC status', organisation ? kycLabel(organisation.kycStatus) : 'Not available'],
    ['Wakandi id', organisation?.wakandiId || 'Not available'],
    ['Transaction PIN', organisation?.mpin || 'Not available'],
  ];

  return (
    <div className="settings-general-body">
      {!organisation && <p role="status">Organisation settings are unavailable. These fields are read-only and cannot be configured here yet.</p>}
      <dl className="settings-general-info-grid">
        {rows.map(([label, value]) => (
          <div key={label} className="settings-general-info-item">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {organisation && <section className="settings-general-collections" aria-labelledby="online-collections-heading">
        <h2 id="online-collections-heading">Online collections</h2>
        <dl className="settings-general-collection-grid">
          <div className="settings-general-info-item">
            <dt>Preferred savings product</dt>
            <dd>{onlineCollection?.preferredSavingProductName || 'Not configured'}</dd>
          </div>
          <div className="settings-general-info-item">
            <dt>Default routing</dt>
            <dd>Loan first, then savings</dd>
          </div>
          <div className="settings-general-info-item">
            <dt>Unmatched payment reference</dt>
            <dd>Need Attention</dd>
          </div>
        </dl>
        <p>Payments with a non-account reference use the preferred product; if no matching account exists, they go to Need Attention.</p>
      </section>}
    </div>
  );
}

function AppearanceTab() {
  return (
    <section className="branch-section-body settings-appearance" aria-labelledby="appearance-heading">
      <h2 id="appearance-heading">Current appearance</h2>
      <p className="branch-section-note">AIMSCAMS uses one shared palette and layout across all modules so the system stays consistent. Appearance changes are managed centrally.</p>
      <div className="settings-palette-preview">
        <div><i className="settings-palette-swatch settings-palette-primary" aria-hidden="true" /><span><strong>Primary blue</strong><small>Actions and active states</small></span></div>
        <div><i className="settings-palette-swatch settings-palette-surface" aria-hidden="true" /><span><strong>Charcoal surfaces</strong><small>Panels and navigation</small></span></div>
        <div><i className="settings-palette-swatch settings-palette-text" aria-hidden="true" /><span><strong>High contrast text</strong><small>Content and labels</small></span></div>
      </div>
    </section>
  );
}
