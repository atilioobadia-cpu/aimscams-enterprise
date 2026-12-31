import { useEffect, useState } from 'react';
import { apiGet, apiSend, isApiError } from './api/client';
import { ActionButton } from './ui/ActionButton';
import { Save, X } from 'lucide-react';
import { notify } from './ui/notify';

type ClientDetail = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  profileJson: string;
};

export default function ClientEditDialog({ clientId, onClose, onSaved }: { clientId: string; onClose: () => void; onSaved?: () => void }) {
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<ClientDetail>(`/api/clients/${clientId}`).then((data) => {
      setClient(data);
      setFullName(data.fullName ?? '');
      setPhone(data.phone ?? '');
      setEmail(data.email ?? '');
    }).catch(() => setError('Could not load client.'));
  }, [clientId]);

  async function handleSave() {
    if (!client) return;
    setSaving(true);
    setError(null);
    try {
      const profile = JSON.parse(client.profileJson || '{}');
      profile.fullName = fullName;
      profile.phone = phone;
      profile.email = email;
      await apiSend('PUT', `/api/clients/${clientId}/profile`, JSON.stringify(profile));
      notify.success({ title: 'Client updated', message: `${fullName.trim()} was saved.` });
      onSaved?.();
      onClose();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Could not save changes.';
      setError(message);
      notify.error({ title: 'Client update failed', message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog open className="client-preview-dialog" aria-labelledby="client-edit-title">
      <div className="client-preview-header">
        <h2 id="client-edit-title">Edit client</h2>
        <button type="button" className="client-preview-close" onClick={onClose} aria-label="Close">&times;</button>
      </div>
      <div className="client-preview-body">
        {error && <p className="form-error" role="alert">{error}</p>}
        <label className="client-preview-field"><span className="client-preview-field-label">Full name</span><input value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
        <label className="client-preview-field"><span className="client-preview-field-label">Phone</span><input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="client-preview-field"><span className="client-preview-field-label">Email</span><input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      </div>
      <div className="client-preview-actions">
        <ActionButton type="button" icon={<X size={14} />} className="button-secondary" onClick={onClose}>Cancel</ActionButton>
        <ActionButton type="button" icon={<Save size={14} />} className="button-primary" disabled={saving || !client} onClick={() => void handleSave()}>{saving ? 'Saving…' : 'Save'}</ActionButton>
      </div>
    </dialog>
  );
}
