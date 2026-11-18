import { useCallback, useEffect, useRef, useState } from 'react';
import { isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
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
    return <EmptyState title="No organisation settings." description="No organisation settings are configured for this institution." />;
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

      <h3 style={{ marginTop: 'var(--space-4)' }}>Online collections</h3>
      <p className="branch-section-note">
        Preferred savings product for online payments:{' '}
        {onlineCollection?.preferredSavingProductName || 'Not configured (default routing: loan first, then savings)'}
      </p>
      <p className="branch-section-note">
        Online payments whose reference is not an account number (for example a National ID) are credited to the member's account in this savings product. If the member has no account in it, the payment goes to Need Attention.
      </p>
    </div>
  );
}

type AppearanceState = {
  preset: string;
  darkMode: boolean;
  primaryColor: string;
  uiScale: number;
};

const appearanceKey = 'aimscams-enterprise:appearance';
const defaultAppearance: AppearanceState = {
  preset: 'Wakandi',
  darkMode: false,
  primaryColor: 'Teal',
  uiScale: 2,
};

function loadAppearance(): AppearanceState {
  try {
    const stored = window.localStorage.getItem(appearanceKey);
    if (stored) return { ...defaultAppearance, ...JSON.parse(stored) };
  } catch {
    // Keep defaults when browser storage is blocked or holds stale data.
  }
  return defaultAppearance;
}

function AppearanceTab() {
  const { show } = useToast();
  const [appearance, setAppearance] = useState<AppearanceState>(loadAppearance);

  const colors = ['Teal', 'Blue', 'Purple', 'Red', 'Orange', 'Yellow', 'Green', 'Pink', 'Indigo', 'Emerald'];

  function resetDefaults() {
    setAppearance(defaultAppearance);
  }

  function save() {
    try {
      window.localStorage.setItem(appearanceKey, JSON.stringify(appearance));
      show('Appearance saved for this browser.', 'success');
    } catch {
      show('Appearance could not be saved in this browser.', 'error');
    }
  }

  return (
    <div className="branch-section-body">
      <p className="ui-data-source">Local browser preference</p>
      <section className="shell-panel branch-section" style={{ marginBottom: 'var(--space-3)' }}>
        <header className="shell-panel-header"><h2>Appearance style</h2></header>
        <div className="branch-section-body">
          <p className="branch-section-note">Choose a preset that matches your organization.</p>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {['Wakandi', 'Modern', 'Classic'].map((preset) => (
              <label key={preset} className="branch-check">
                <input
                  type="radio"
                  name="appearance-style"
                  checked={appearance.preset === preset}
                  onChange={() => setAppearance((current) => ({ ...current, preset }))}
                />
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
            <input
              type="checkbox"
              checked={appearance.darkMode}
              onChange={(event) => setAppearance((current) => ({ ...current, darkMode: event.target.checked }))}
            />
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
                  className={appearance.primaryColor === color ? 'button-primary' : 'button-secondary'}
                  onClick={() => setAppearance((current) => ({ ...current, primaryColor: color }))}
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
                value={appearance.uiScale}
                onChange={(event) => setAppearance((current) => ({ ...current, uiScale: Number(event.target.value) }))}
              />
              <span className="branch-field-hint">Comfortable</span>
              <span className="branch-field-hint">{appearance.uiScale - 2} · {appearance.uiScale} / 20</span>
            </div>
          </div>
        </div>
      </section>

      <div className="branch-form-footer">
        <div className="branch-form-footer-start">
          <button type="button" className="button-secondary" onClick={resetDefaults}>Reset to defaults</button>
        </div>
        <div className="branch-form-footer-end">
          <button type="button" className="button-primary" onClick={save}>Save settings</button>
        </div>
      </div>
    </div>
  );
}