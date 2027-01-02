import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { Copy, Pencil, Save, ShieldCheck, Wrench, X } from 'lucide-react';
import { DetailSections } from '../ui/DetailSections';
import { PageTabs } from '../ui/PageTabs';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { ActionButton } from '../ui/ActionButton';
import { notify } from '../ui/notify';
import { getOrganisationSettings, getOnlineCollectionSettings, setOrganisationSettings, stageLabel, kycLabel, type OrganisationSettings, type OnlineCollectionSettings, type UpdateOrganisationSettingsInput } from './account';
import './branches.css';

type Tab = 'info' | 'appearance';

type SsoStatusSummary = {
  enabled: boolean;
  providerLabel: string;
  allowedDomains: string[];
  allowLocalPasswordFallback: boolean;
  requireLocalOtp: boolean;
};

export default function AccountSettingsPage() {
  const [tab, setTab] = useState<Tab>('info');
  const [organisation, setOrganisation] = useState<OrganisationSettings | null>(null);
  const [onlineCollection, setOnlineCollection] = useState<OnlineCollectionSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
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

  const handleSave = useCallback(async (input: UpdateOrganisationSettingsInput) => {
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await setOrganisationSettings(input);
      setOrganisation(updated);
      notify.success({ title: 'Organisation settings saved', message: 'The settings were updated successfully.' });
    } catch (failure) {
      const message = isApiError(failure) ? failure.message : 'Could not save organisation settings.';
      setSaveError(message);
      notify.error({ title: 'Settings could not be saved', message });
    } finally {
      setSaving(false);
    }
  }, []);

  return (
    <>
      <PageHeader title="General" icon={<Wrench size={20} />} trail={[{ label: 'Settings' }, { label: 'General' }]} />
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
          <InfoTab organisation={organisation} onlineCollection={onlineCollection} onSave={handleSave} saving={saving} saveError={saveError} />
        ) : (
          <AppearanceTab />
        )}
        </div>
      </section>
    </>
  );
}

function InfoTab({ organisation, onlineCollection, onSave, saving, saveError }: { organisation: OrganisationSettings | null; onlineCollection: OnlineCollectionSettings | null; onSave: (input: UpdateOrganisationSettingsInput) => void; saving: boolean; saveError: string | null }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<UpdateOrganisationSettingsInput>({
    name: organisation?.name || '',
    description: organisation?.description || '',
    address: organisation?.address || '',
    registrationNumber: organisation?.registrationNumber || '',
    licenceNumber: organisation?.licenceNumber || '',
    taxNumber: organisation?.taxNumber || '',
    moduleTypeName: organisation?.moduleTypeName || '',
    mode: organisation?.mode || '',
    stage: organisation?.stage ?? 1,
    kycStatus: organisation?.kycStatus ?? 0,
    wakandiId: organisation?.wakandiId || '',
  });

  const kycStatusText = organisation ? kycLabel(organisation.kycStatus) : 'Not available';
  const kycStatusNode = organisation ? (
    <span className={`settings-status-pill ${organisation.kycStatus === 1 ? 'is-active' : 'is-pending'}`}>
      {kycStatusText}
    </span>
  ) : 'Not available';

  const rows: { label: string; value: ReactNode; tooltip?: string }[] = [
    { label: 'Credit union name', value: organisation?.name || 'Not available' },
    { label: 'Description', value: organisation?.description || 'Not available' },
    { label: 'Address', value: organisation?.address || 'Not available' },
    { label: 'Registration number', value: organisation?.registrationNumber || 'Not available' },
    { label: 'License number', value: organisation?.licenceNumber || 'Not available' },
    { label: 'Tax number', value: organisation?.taxNumber || 'Not available' },
    { label: 'Module type', value: organisation?.moduleTypeName || 'Not available' },
    { label: 'Mode', value: organisation?.mode || 'Not available' },
    { label: 'Stage', value: organisation ? stageLabel(organisation.stage) : 'Not available' },
    { label: 'KYC status', value: kycStatusNode, tooltip: kycStatusText },
    { label: 'Institution ID', value: organisation?.wakandiId || 'Not available' },
  ];

  const handleSave = () => {
    void onSave({
      name: form.name || null,
      description: form.description || null,
      address: form.address || null,
      registrationNumber: form.registrationNumber || null,
      licenceNumber: form.licenceNumber || null,
      taxNumber: form.taxNumber || null,
      moduleTypeName: form.moduleTypeName || null,
      mode: form.mode || null,
      stage: form.stage ?? null,
      kycStatus: form.kycStatus ?? null,
      wakandiId: form.wakandiId || null,
    });
  };

  return (
    <div className="settings-general-body">
      {!organisation && !editing && <p role="status">Organisation settings are not yet configured. Click Edit to add them.</p>}
      {editing ? (
        <div className="settings-general-edit">
          <div className="branch-grid branch-grid--two">
            <label className="branch-field"><span>Name</span><input className="input" value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></label>
            <label className="branch-field"><span>Description</span><input className="input" value={form.description || ''} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></label>
            <label className="branch-field"><span>Address</span><input className="input" value={form.address || ''} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></label>
            <label className="branch-field"><span>Registration number</span><input className="input" value={form.registrationNumber || ''} onChange={e => setForm(f => ({ ...f, registrationNumber: e.target.value }))} /></label>
            <label className="branch-field"><span>License number</span><input className="input" value={form.licenceNumber || ''} onChange={e => setForm(f => ({ ...f, licenceNumber: e.target.value }))} /></label>
            <label className="branch-field"><span>Tax number</span><input className="input" value={form.taxNumber || ''} onChange={e => setForm(f => ({ ...f, taxNumber: e.target.value }))} /></label>
            <label className="branch-field"><span>Module type</span><input className="input" value={form.moduleTypeName || ''} onChange={e => setForm(f => ({ ...f, moduleTypeName: e.target.value }))} /></label>
            <label className="branch-field"><span>Mode</span><input className="input" value={form.mode || ''} onChange={e => setForm(f => ({ ...f, mode: e.target.value }))} /></label>
            <label className="branch-field"><span>Stage</span><select className="input" value={form.stage ?? 1} onChange={e => setForm(f => ({ ...f, stage: Number(e.target.value) }))}><option value={1}>Test</option><option value={2}>Live</option></select></label>
            <label className="branch-field"><span>KYC status</span><select className="input" value={form.kycStatus ?? 0} onChange={e => setForm(f => ({ ...f, kycStatus: Number(e.target.value) }))}><option value={0}>Unverified</option><option value={1}>Verified</option></select></label>
            <label className="branch-field"><span>Institution ID</span><input className="input" value={form.wakandiId || ''} onChange={e => setForm(f => ({ ...f, wakandiId: e.target.value }))} /></label>
          </div>
          {saveError && <p className="settings-general-error" role="alert">{saveError}</p>}
          <div className="settings-general-actions">
            <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => setEditing(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled={saving} onClick={handleSave}>{saving ? 'Saving...' : 'Save'}</ActionButton>
          </div>
        </div>
      ) : (
        <>
          <DetailSections sections={[{
            title: 'Organisation settings',
            fields: rows,
          }]} />
          <div className="settings-general-actions">
            <ActionButton type="button" icon={<Pencil />} className="button-primary" onClick={() => setEditing(true)}>{organisation ? 'Edit' : 'Add settings'}</ActionButton>
          </div>
        </>
      )}

      {organisation && <section className="settings-general-collections" aria-labelledby="online-collections-heading">
        <h2 id="online-collections-heading">Online collections</h2>
        <DetailSections sections={[{
          title: 'Online collections',
          fields: [
            { label: 'Preferred savings product', value: onlineCollection?.preferredSavingProductName || 'Not configured' },
            { label: 'Default routing', value: 'Loan first, then savings' },
            { label: 'Unmatched payment reference', value: 'Need Attention' },
          ],
        }]} />
        <p>Payments with a non-account reference use the preferred product; if no matching account exists, they go to Need Attention.</p>
      </section>}

      <SsoStatusSection />
    </div>
  );
}

function SsoStatusSection() {
  const [sso, setSso] = useState<SsoStatusSummary | null>(null);
  const callbackUrl = `${window.location.origin}/api/auth/sso/callback`;

  useEffect(() => {
    let active = true;
    fetch('/api/auth/sso/config', { method: 'GET', credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || typeof data !== 'object') return;
        const body = data as Record<string, unknown>;
        setSso({
          enabled: body.enabled === true,
          providerLabel: typeof body.providerLabel === 'string' && body.providerLabel.trim()
            ? body.providerLabel.trim()
            : 'Single Sign-On',
          allowedDomains: Array.isArray(body.allowedDomains)
            ? body.allowedDomains.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            : [],
          allowLocalPasswordFallback: body.allowLocalPasswordFallback !== false,
          requireLocalOtp: body.requireLocalOtp === true,
        });
      })
      .catch(() => {
        if (active) setSso(null);
      });
    return () => { active = false; };
  }, []);

  async function handleCopyCallback() {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      notify.success({ title: 'Callback URL copied', message: callbackUrl });
    } catch {
      notify.error({ title: 'Copy failed', message: 'Select and copy the callback URL manually.' });
    }
  }

  return (
    <section className="settings-general-collections settings-sso-card" aria-labelledby="sso-status-heading">
      <div className="settings-sso-header">
        <h2 id="sso-status-heading">
          <ShieldCheck size={17} aria-hidden="true" />
          <span>Single Sign-On (OIDC)</span>
        </h2>
        <span className={`settings-status-pill ${sso?.enabled ? 'is-active' : 'is-pending'}`}>
          {sso?.enabled ? 'Active' : 'Not enabled'}
        </span>
      </div>
      <DetailSections sections={[{
        title: 'Identity provider configuration',
        fields: [
          { label: 'Status', value: sso?.enabled ? 'Active (Authorization Code + PKCE)' : 'Not enabled — Password + Email OTP active' },
          { label: 'Provider label', value: sso?.providerLabel ?? 'Single Sign-On' },
          { label: 'Allowed email domains', value: sso?.allowedDomains.length ? sso.allowedDomains.map((d) => `@${d}`).join(', ') : 'All pre-invited staff domains' },
          { label: 'MFA policy', value: sso?.requireLocalOtp ? 'AIMSCAMS Email OTP step-up' : 'Identity Provider MFA' },
          { label: 'Local password fallback', value: sso?.allowLocalPasswordFallback === false ? 'Disabled' : 'Enabled (break-glass)' },
        ],
      }]} />
      <div className="settings-sso-callback-row">
        <code>{callbackUrl}</code>
        <ActionButton type="button" icon={<Copy />} className="button-secondary" onClick={() => void handleCopyCallback()}>
          Copy callback URL
        </ActionButton>
      </div>
      <p>Register this redirect URI in Microsoft Entra ID Free, Google Cloud Identity Free, Authentik, or Keycloak, then enable <code>Authentication__Oidc__*</code> environment variables on the server.</p>
    </section>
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
