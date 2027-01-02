import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, LayoutGrid, Pencil, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DialogShell } from '../ui/DialogShell';
import { PageHeader } from '../ui/PageHeader';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type ServiceProviderRow = {
  id: string;
  name: string;
  providerCode: string;
  category: string;
  mode: string;
  baseUrl: string | null;
  businessShortCode: string | null;
  senderId: string | null;
  callbackUrl: string | null;
  hasApiKey: boolean;
  hasWebhookSecret: boolean;
  isEnabled: boolean;
  isDefault: boolean;
  lastTestedAt: string | null;
  lastTestStatus: string | null;
  lastTestMessage: string | null;
};

type TestResult = {
  id: string;
  status: string;
  message: string;
  testedAt: string;
};

const CATEGORY_FILTERS = [
  { value: 'ALL', label: 'All categories' },
  { value: 'MOBILE_MONEY', label: 'Mobile money' },
  { value: 'SMS', label: 'SMS gateway' },
  { value: 'EMAIL', label: 'Email / SMTP' },
  { value: 'WEBHOOK', label: 'Webhook' },
];

const CATEGORY_OPTIONS = CATEGORY_FILTERS.filter((o) => o.value !== 'ALL');

const PROVIDER_CODE_OPTIONS = [
  { value: 'MPESA_TZ', label: 'Vodacom M-Pesa Tanzania' },
  { value: 'TIGOPESA_TZ', label: 'Tigo Pesa / Mixx by Yas' },
  { value: 'AIRTELMONEY_TZ', label: 'Airtel Money Tanzania' },
  { value: 'SMS_AFRICASTALKING', label: "Africa's Talking SMS" },
  { value: 'SMS_BEEM', label: 'Beem Africa SMS' },
  { value: 'SMS_NEXTSMS', label: 'NextSMS Tanzania' },
  { value: 'SMTP_RELAY', label: 'SMTP Email Relay' },
  { value: 'WEBHOOK_GENERIC', label: 'Generic HTTPS Webhook' },
];

const MODE_OPTIONS = [
  { value: 'SANDBOX', label: 'Sandbox' },
  { value: 'LIVE', label: 'Live' },
];

function badgeStyle(kind: string) {
  const k = kind.toUpperCase();
  if (k === 'PASS' || k === 'ENABLED' || k === 'LIVE') {
    return { background: '#ecfdf3', color: '#027a48', borderColor: '#abefc6' };
  }
  if (k === 'FAIL' || k === 'DISABLED') {
    return { background: '#fef2f2', color: '#b42318', borderColor: '#fecdca' };
  }
  return { background: '#f0f6fc', color: '#075985', borderColor: '#bae6fd' };
}

export default function ServicesPage() {
  const { can } = useAuth();
  const canEdit = can('settings.service.edit') || can('settings.organisation.edit');
  const canDelete = can('settings.service.delete') || can('settings.organisation.edit');

  const [rows, setRows] = useState<ServiceProviderRow[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceProviderRow | null>(null);
  const [viewing, setViewing] = useState<ServiceProviderRow | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('MOBILE_MONEY');
  const [providerCode, setProviderCode] = useState('MPESA_TZ');
  const [mode, setMode] = useState('SANDBOX');
  const [baseUrl, setBaseUrl] = useState('');
  const [businessShortCode, setBusinessShortCode] = useState('');
  const [senderId, setSenderId] = useState('');
  const [callbackUrl, setCallbackUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [isDefault, setIsDefault] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ServiceProviderRow | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setForbidden(false);
    setError(null);
    try {
      const qs = categoryFilter && categoryFilter !== 'ALL' ? `?category=${encodeURIComponent(categoryFilter)}` : '';
      const data = await apiGet<ServiceProviderRow[]>(`/api/settings/service-providers${qs}`, controller.signal);
      if (controller.signal.aborted) return;
      setRows(data);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (isApiError(err) && err.status === 403) setForbidden(true);
      else setError(err instanceof Error ? err.message : 'Unable to load service providers.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  const openModal = (item?: ServiceProviderRow) => {
    if (item) {
      setEditing(item);
      setName(item.name);
      setCategory(item.category);
      setProviderCode(item.providerCode);
      setMode(item.mode);
      setBaseUrl(item.baseUrl ?? '');
      setBusinessShortCode(item.businessShortCode ?? '');
      setSenderId(item.senderId ?? '');
      setCallbackUrl(item.callbackUrl ?? '');
      setApiKey('');
      setWebhookSecret('');
      setIsEnabled(item.isEnabled);
      setIsDefault(item.isDefault);
    } else {
      setEditing(null);
      setName('');
      setCategory('MOBILE_MONEY');
      setProviderCode('MPESA_TZ');
      setMode('SANDBOX');
      setBaseUrl('');
      setBusinessShortCode('');
      setSenderId('');
      setCallbackUrl('/api/mobile-money/callbacks/mpesa_tz');
      setApiKey('');
      setWebhookSecret('');
      setIsEnabled(true);
      setIsDefault(true);
    }
    setModalOpen(true);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      notify.error({ title: 'Required field', message: 'Enter a service name.' });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        providerCode,
        category,
        mode,
        baseUrl: baseUrl.trim() || null,
        businessShortCode: businessShortCode.trim() || null,
        senderId: senderId.trim() || null,
        callbackUrl: callbackUrl.trim() || null,
        apiKey: apiKey.trim() || null,
        webhookSecret: webhookSecret.trim() || null,
        isEnabled,
        isDefault,
      };
      if (editing) {
        await apiSend('PUT', `/api/settings/service-providers/${editing.id}`, payload);
        notify.success({ title: 'Provider updated', message: `${name.trim()} saved.` });
      } else {
        await apiSend('POST', '/api/settings/service-providers', payload);
        notify.success({ title: 'Provider added', message: `${name.trim()} created.` });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify.error({ title: 'Save failed', message: err instanceof Error ? err.message : 'Unable to save provider.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async (item: ServiceProviderRow) => {
    setTestingId(item.id);
    try {
      const res = await apiSend<TestResult>('POST', `/api/settings/service-providers/${item.id}/test`);
      if (res.status === 'PASS') notify.success({ title: 'Connectivity check passed', message: res.message });
      else notify.error({ title: 'Connectivity check failed', message: res.message });
      await load();
    } catch (err) {
      notify.error({ title: 'Test failed', message: err instanceof Error ? err.message : 'Unable to test provider.' });
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiSend('DELETE', `/api/settings/service-providers/${deleteTarget.id}`);
      notify.success({ title: 'Provider removed', message: `${deleteTarget.name} deleted.` });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify.error({ title: 'Delete failed', message: err instanceof Error ? err.message : 'Unable to delete provider.' });
    } finally {
      setBusy(false);
    }
  };

  if (forbidden) return <ForbiddenState />;
  if (loading && rows.length === 0) return <LoadingState label="Loading service providers…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const enabledCount = rows.filter((r) => r.isEnabled).length;
  const sandboxCount = rows.filter((r) => r.mode === 'SANDBOX').length;
  const liveCount = rows.filter((r) => r.mode === 'LIVE').length;

  return (
    <div className="page account-form-page">
      <PageHeader
        title="Services"
        icon={<LayoutGrid size={20} />}
        description="Configure Tanzania mobile-money wallets, SMS gateways, SMTP email relays, and webhook integrations."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Configured</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{rows.length}</div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Enabled</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{enabledCount}</div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Sandbox</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{sandboxCount}</div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Live</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{liveCount}</div>
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14 }}>
          <div className="account-form-field" style={{ minWidth: 190 }}>
            <PopupSelect
              label="Category"
              ariaLabel="Category filter"
              value={categoryFilter}
              options={CATEGORY_FILTERS}
              onChange={setCategoryFilter}
            />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => void load()}>
              Refresh
            </ActionButton>
            {canEdit && (
              <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => openModal()}>
                Add service
              </ActionButton>
            )}
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            title="No service providers configured"
            description="Add a mobile-money, SMS, email, or webhook integration to enable automated notifications and wallet flows."
          />
        ) : (
          <div className="account-form-table-wrap">
            <table>
                <caption className="visually-hidden">Service provider configurations</caption>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Provider</th>
                  <th>Category</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th>Last check</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} {...clickableRowProps(() => setViewing(row))}>
                    <td>
                      <strong>{row.name}</strong>
                      {row.isDefault && (
                        <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--color-blue)', fontWeight: 600 }}>
                          Default
                        </span>
                      )}
                    </td>
                    <td>{row.providerCode}</td>
                    <td>{row.category.replaceAll('_', ' ')}</td>
                    <td>
                      <span
                        style={{
                          ...badgeStyle(row.mode),
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderWidth: 1,
                          borderStyle: 'solid',
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        {row.mode}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          ...badgeStyle(row.isEnabled ? 'ENABLED' : 'DISABLED'),
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderWidth: 1,
                          borderStyle: 'solid',
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        {row.isEnabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      {row.lastTestStatus ? (
                        <span
                          title={row.lastTestMessage ?? ''}
                          style={{
                            ...badgeStyle(row.lastTestStatus),
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderWidth: 1,
                            borderStyle: 'solid',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 600,
                          }}
                        >
                          {row.lastTestStatus}
                        </span>
                      ) : (
                        'Not tested'
                      )}
                    </td>
                    <td>
                      {canEdit || canDelete ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          {canEdit && (
                            <>
                              <ActionButton type="button" icon={<Activity />} className="button-secondary" disabled={testingId === row.id} onClick={() => void handleTest(row)}>
                                {testingId === row.id ? 'Testing…' : 'Test'}
                              </ActionButton>
                              <ActionButton type="button" icon={<Pencil />} className="button-secondary" onClick={() => openModal(row)}>
                                Edit
                              </ActionButton>
                            </>
                          )}
                          {canDelete && (
                            <ActionButton type="button" icon={<Trash2 />} className="button-secondary" onClick={() => setDeleteTarget(row)}>
                              Delete
                            </ActionButton>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RecordDetailModal
        open={viewing !== null}
        title={viewing ? viewing.name : 'Service provider details'}
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Integration details',
          fields: [
            { label: 'Service name', value: viewing.name },
            { label: 'Provider code', value: viewing.providerCode },
            { label: 'Category', value: viewing.category.replaceAll('_', ' ') },
            { label: 'Mode', value: viewing.mode },
            { label: 'Status', value: viewing.isEnabled ? 'Enabled' : 'Disabled' },
            { label: 'Default provider', value: viewing.isDefault ? 'Yes' : 'No' },
            { label: 'Base URL', value: viewing.baseUrl || 'Not configured', wide: true },
            { label: 'Business short code', value: viewing.businessShortCode || '—' },
            { label: 'Sender ID', value: viewing.senderId || '—' },
            { label: 'Callback URL', value: viewing.callbackUrl || '—', wide: true },
            { label: 'API key stored', value: viewing.hasApiKey ? 'Configured (encrypted)' : 'Not configured' },
            { label: 'Webhook secret stored', value: viewing.hasWebhookSecret ? 'Configured (encrypted)' : 'Not configured' },
            { label: 'Last health check', value: viewing.lastTestStatus || 'Not tested' },
            { label: 'Last checked at', value: viewing.lastTestedAt ? new Date(viewing.lastTestedAt).toLocaleString() : '—' },
            { label: 'Last check message', value: viewing.lastTestMessage || '—', wide: true },
          ],
        }] : []}
        actions={viewing && canEdit ? (
          <>
            <ActionButton
              type="button"
              icon={<Activity />}
              className="button-secondary"
              disabled={testingId === viewing.id}
              onClick={() => {
                const target = viewing;
                setViewing(null);
                void handleTest(target);
              }}
            >
              Test connection
            </ActionButton>
            <ActionButton
              type="button"
              icon={<Pencil />}
              className="button-primary"
              onClick={() => {
                const target = viewing;
                setViewing(null);
                openModal(target);
              }}
            >
              Edit service
            </ActionButton>
          </>
        ) : undefined}
      />

      <DialogShell
        title={editing ? `Edit ${editing.name}` : 'Add service provider'}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="submit" form="service-provider-form" icon={<Save />} className="button-primary" disabled={busy}>
              Save service
            </ActionButton>
          </>
        }
      >
        <form id="service-provider-form" className="account-form-grid" onSubmit={(e) => void handleSave(e)}>
          <label className="account-form-field account-form-field-full">
            Service name
            <input value={name} placeholder="Vodacom M-Pesa Tanzania" onChange={(e) => setName(e.target.value)} required />
          </label>
          <div className="account-form-field">
            <PopupSelect label="Category" ariaLabel="Category" value={category} options={CATEGORY_OPTIONS} onChange={setCategory} floatingMenu />
          </div>
          <div className="account-form-field">
            <PopupSelect label="Provider" ariaLabel="Provider" value={providerCode} options={PROVIDER_CODE_OPTIONS} onChange={setProviderCode} floatingMenu />
          </div>
          <div className="account-form-field">
            <PopupSelect label="Mode" ariaLabel="Mode" value={mode} options={MODE_OPTIONS} onChange={setMode} floatingMenu />
          </div>
          <label className="account-form-field">
            {category === 'SMS' ? 'Sender ID' : 'Business shortcode'}
            <input
              value={category === 'SMS' ? senderId : businessShortCode}
              placeholder={category === 'SMS' ? 'AIMSCAMS' : '123456'}
              onChange={(e) => {
                if (category === 'SMS') setSenderId(e.target.value);
                else setBusinessShortCode(e.target.value);
              }}
            />
          </label>
          <label className="account-form-field account-form-field-full">
            Base URL (required for LIVE mode)
            <input value={baseUrl} placeholder="https://api.provider.co.tz" onChange={(e) => setBaseUrl(e.target.value)} />
          </label>
          <label className="account-form-field account-form-field-full">
            Callback URL
            <input value={callbackUrl} placeholder="/api/mobile-money/callbacks/mpesa_tz" onChange={(e) => setCallbackUrl(e.target.value)} />
          </label>
          <label className="account-form-field">
            API Key {editing?.hasApiKey ? '(Configured — leave blank to keep)' : '(optional in Sandbox)'}
            <input type="password" value={apiKey} autoComplete="new-password" onChange={(e) => setApiKey(e.target.value)} />
          </label>
          <label className="account-form-field">
            Webhook Secret {editing?.hasWebhookSecret ? '(Configured — leave blank to keep)' : '(optional in Sandbox)'}
            <input type="password" value={webhookSecret} autoComplete="new-password" onChange={(e) => setWebhookSecret(e.target.value)} />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} />
            Enabled
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
            Default for category
          </label>
        </form>
      </DialogShell>

      <DialogShell
        title="Delete service provider"
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setDeleteTarget(null)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={busy} onClick={() => void handleDelete()}>
              Delete
            </ActionButton>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Remove <strong>{deleteTarget?.name}</strong>? Historical transactions and outbox records are preserved.
        </p>
      </DialogShell>
    </div>
  );
}
