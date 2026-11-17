import { useCallback, useEffect, useRef, useState } from 'react';
import { isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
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
        getOrganisationSettings(controller.signal),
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
      <section className="shell-panel" aria-label="General settings">
        <div className="branch-stepper" role="tablist" aria-label="General settings tabs">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'info'}
            className={tab === 'info' ? 'is-current' : undefined}
            onClick={() => setTab('info')}
          >
            Info
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'appearance'}
            className={tab === 'appearance' ? 'is-current' : undefined}
            onClick={() => setTab('appearance')}
          >
            Appearance
          </button>
        </div>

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
      </section>
    </>
  );
}

function InfoTab({ organisation, onlineCollection }: { organisation: OrganisationSettings | null; onlineCollection: OnlineCollectionSettings | null }) {
  if (!organisation) {
    return <EmptyState title="No organisation settings." description="Organisation settings are not available for this institution." />;
  }

  const rows: [string, string][] = [
    ['Credit union name', organisation.name],
    ['Description', organisation.description || 'N/A'],
    ['Address', organisation.address || 'N/A'],
    ['Registration number', organisation.registrationNumber || 'N/A'],
    ['License number', organisation.licenceNumber || 'N/A'],
    ['Tax number', organisation.taxNumber || 'N/A'],
    ['Module type', organisation.moduleTypeName || 'N/A'],
    ['Mode', organisation.mode || 'N/A'],
    ['Stage', stageLabel(organisation.stage)],
    ['KYC status', kycLabel(organisation.kycStatus)],
    ['Wakandi id', organisation.wakandiId || 'N/A'],
    ['Transaction PIN', organisation.mpin || 'N/A'],
  ];

  return (
    <div className="branch-section-body">
      <dl className="branch-grid branch-grid--two">
        {rows.map(([label, value]) => (
          <div key={label} className="branch-field">
            <span>{label}</span>
            <p className="branch-field-hint" style={{ color: 'var(--color-text)', fontSize: 'var(--font-size-base)' }}>{value}</p>
          </div>
        ))}
      </dl>

      <div className="branch-form-footer" style={{ marginTop: 'var(--space-3)' }}>
        <div className="branch-form-footer-start">
          <button type="button" className="button-secondary" disabled title="Not available in Enterprise yet.">
            Update PIN
          </button>
        </div>
      </div>

      <h3 style={{ marginTop: 'var(--space-4)' }}>Online collections</h3>
      <p className="branch-section-note">
        Preferred savings product for online payments:{' '}
        {onlineCollection?.preferredSavingProductName || 'Not configured (default routing: loan first, then savings)'}
      </p>
      <p className="branch-section-note">
        Online payments whose reference is not an account number (for example a National ID) are credited to the member's account in this savings product. If the member has no account in it, the payment goes to Need Attention.
      </p>
      <button type="button" className="button-secondary" disabled title="Not available in Enterprise yet.">
        Edit
      </button>
    </div>
  );
}

function AppearanceTab() {
  const [darkMode, setDarkMode] = useState(false);
  const [primaryColor, setPrimaryColor] = useState('Teal');
  const [uiScale, setUiScale] = useState(2);

  const colors = ['Teal', 'Blue', 'Purple', 'Red', 'Orange', 'Yellow', 'Green', 'Pink', 'Indigo', 'Emerald'];

  function resetDefaults() {
    setDarkMode(false);
    setPrimaryColor('Teal');
    setUiScale(2);
  }

  return (
    <div className="branch-section-body">
      <section className="shell-panel branch-section" style={{ marginBottom: 'var(--space-3)' }}>
        <header className="shell-panel-header"><h2>Appearance style</h2></header>
        <div className="branch-section-body">
          <p className="branch-section-note">Choose a preset that matches your organization.</p>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {['Wakandi', 'Modern', 'Classic'].map((preset) => (
              <label key={preset} className="branch-check">
                <input type="radio" name="appearance-style" defaultChecked={preset === 'Wakandi'} />
                <span><strong>{preset}</strong></span>
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="shell-panel branch-section" style={{ marginBottom: 'var(--space-3)' }}>
        <header className="shell-panel-header"><h2>Appearance</h2></header>
        <div className="branch-section-body">
          <p className="branch-section-note">Dark mode, accent color, and interface density.</p>
          <label className="branch-check" style={{ marginBottom: 'var(--space-3)' }}>
            <input type="checkbox" checked={darkMode} onChange={(event) => setDarkMode(event.target.checked)} />
            <span>
              <strong>Dark mode</strong>
              <small>Reduces brightness for low-light environments</small>
            </span>
          </label>

          <div className="branch-field" style={{ marginBottom: 'var(--space-3)' }}>
            <span>Primary color</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
              {colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={primaryColor === color ? 'button-primary' : 'button-secondary'}
                  onClick={() => setPrimaryColor(color)}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>

          <div className="branch-field">
            <span>UI scale</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
              <span className="branch-field-hint">Compact</span>
              <input
                type="range"
                min={2}
                max={20}
                value={uiScale}
                onChange={(event) => setUiScale(Number(event.target.value))}
              />
              <span className="branch-field-hint">Comfortable</span>
              <span className="branch-field-hint">{uiScale - 2} · {uiScale} / 20</span>
            </div>
          </div>
        </div>
      </section>

      <div className="branch-form-footer">
        <div className="branch-form-footer-start">
          <button type="button" className="button-secondary" onClick={resetDefaults}>Reset to defaults</button>
        </div>
        <div className="branch-form-footer-end">
          <button type="button" className="button-primary" onClick={() => { /* client-side only */ }}>Save settings</button>
        </div>
      </div>
    </div>
  );
}