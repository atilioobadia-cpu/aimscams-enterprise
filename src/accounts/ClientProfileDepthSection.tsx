import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { notify } from '../ui/notify';

type DocumentVersionRow = {
  id: string;
  documentType: string;
  fileName: string;
  contentType: string;
  versionNumber: number;
  isCurrent: boolean;
  sha256Checksum: string;
  sizeBytes: number;
  verificationStatus: string;
  notes: string | null;
  uploadedAt: string;
};

type NextOfKinRow = {
  id: string;
  fullName: string;
  relationship: string;
  phone: string | null;
  nationalId: string | null;
  address: string | null;
  allocationPercent: number;
  isActive: boolean;
};

type Props = {
  clientId: string;
  mode: 'documents' | 'nextOfKin';
  canEdit: boolean;
};

function readFileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export default function ClientProfileDepthSection({ clientId, mode, canEdit }: Props) {
  const [documents, setDocuments] = useState<DocumentVersionRow[]>([]);
  const [docType, setDocType] = useState('NIDA');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docNotes, setDocNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const [nokList, setNokList] = useState<NextOfKinRow[]>([]);
  const [nokName, setNokName] = useState('');
  const [nokRelationship, setNokRelationship] = useState('');
  const [nokPhone, setNokPhone] = useState('');
  const [nokAllocation, setNokAllocation] = useState('100');
  const [savingNok, setSavingNok] = useState(false);

  const loadDocuments = useCallback(async () => {
    try {
      const rows = await apiGet<DocumentVersionRow[]>(`/api/clients/${encodeURIComponent(clientId)}/documents`);
      setDocuments(Array.isArray(rows) ? rows : []);
    } catch {
      setDocuments([]);
    }
  }, [clientId]);

  const loadNextOfKin = useCallback(async () => {
    try {
      const rows = await apiGet<NextOfKinRow[]>(`/api/clients/${encodeURIComponent(clientId)}/next-of-kin`);
      setNokList(Array.isArray(rows) ? rows : []);
    } catch {
      setNokList([]);
    }
  }, [clientId]);

  useEffect(() => {
    if (mode === 'documents') void loadDocuments();
    else void loadNextOfKin();
  }, [mode, loadDocuments, loadNextOfKin]);

  const totalAllocation = useMemo(
    () => nokList.reduce((sum, item) => sum + Number(item.allocationPercent || 0), 0),
    [nokList],
  );

  async function handleUploadDocument() {
    if (!selectedFile) {
      notify.error({ title: 'File required', message: 'Choose a file to upload.' });
      return;
    }
    setUploading(true);
    try {
      const contentBase64 = await readFileBase64(selectedFile);
      await apiSend('POST', `/api/clients/${encodeURIComponent(clientId)}/documents`, {
        documentType: docType,
        fileName: selectedFile.name,
        contentBase64,
        contentType: selectedFile.type || 'application/octet-stream',
        notes: docNotes.trim() || null,
      });
      notify.success({ title: 'Document uploaded', message: `${docType} version saved with SHA-256 checksum.` });
      setSelectedFile(null);
      setDocNotes('');
      await loadDocuments();
    } catch (cause) {
      notify.error({ title: 'Upload failed', message: isApiError(cause) ? cause.message : 'Could not upload document.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleVerify(documentId: string, approved: boolean) {
    try {
      await apiSend(
        'POST',
        `/api/clients/${encodeURIComponent(clientId)}/documents/${encodeURIComponent(documentId)}/verify`,
        { approved },
      );
      notify.success({ title: approved ? 'Document verified' : 'Document rejected', message: 'Verification status updated.' });
      await loadDocuments();
    } catch (cause) {
      notify.error({ title: 'Update failed', message: isApiError(cause) ? cause.message : 'Could not update document status.' });
    }
  }

  async function handleAddNextOfKin() {
    const allocationPercent = Number(nokAllocation.trim());
    if (!nokName.trim() || !nokRelationship.trim() || !Number.isFinite(allocationPercent) || allocationPercent <= 0) {
      notify.error({ title: 'Validation error', message: 'Name, relationship, and positive allocation percentage are required.' });
      return;
    }
    setSavingNok(true);
    try {
      await apiSend('POST', `/api/clients/${encodeURIComponent(clientId)}/next-of-kin`, {
        fullName: nokName.trim(),
        relationship: nokRelationship.trim(),
        phone: nokPhone.trim() || null,
        nationalId: null,
        address: null,
        allocationPercent,
      });
      notify.success({ title: 'Beneficiary added', message: `Added ${nokName.trim()} (${allocationPercent}%).` });
      setNokName('');
      setNokRelationship('');
      setNokPhone('');
      await loadNextOfKin();
    } catch (cause) {
      notify.error({ title: 'Save failed', message: isApiError(cause) ? cause.message : 'Could not add next-of-kin record.' });
    } finally {
      setSavingNok(false);
    }
  }

  async function handleRemoveNextOfKin(nokId: string) {
    const ok = await notify.confirm({
      title: 'Remove beneficiary?',
      message: 'This next-of-kin record will be deactivated.',
      destructive: true,
    });
    if (!ok) return;
    try {
      await apiSend('DELETE', `/api/clients/${encodeURIComponent(clientId)}/next-of-kin/${encodeURIComponent(nokId)}`);
      notify.success({ title: 'Removed', message: 'Beneficiary removed.' });
      await loadNextOfKin();
    } catch (cause) {
      notify.error({ title: 'Remove failed', message: isApiError(cause) ? cause.message : 'Could not remove beneficiary.' });
    }
  }

  if (mode === 'documents') {
    return (
      <div className="client-detail-section" style={{ marginTop: 16 }}>
        <h4>Document version history</h4>
        {canEdit && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
            <select aria-label="Document type" value={docType} onChange={(e) => setDocType(e.target.value)}>
              <option value="NIDA">NIDA</option>
              <option value="TIN">TIN</option>
              <option value="PASSPORT">Passport</option>
              <option value="PHOTO">Photo</option>
              <option value="SIGNATURE">Signature</option>
              <option value="OTHER">Other</option>
            </select>
            <input type="file" aria-label="Document file" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
            <input type="text" aria-label="Document notes" value={docNotes} onChange={(e) => setDocNotes(e.target.value)} />
            <ActionButton type="button" icon={<Upload size={14} />} className="button-secondary" disabled={uploading} onClick={() => { void handleUploadDocument(); }}>
              {uploading ? 'Uploading…' : 'Upload version'}
            </ActionButton>
          </div>
        )}
        {documents.length === 0 ? (
          <p className="client-detail-empty">No versioned documents uploaded yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Type</th>
                <th>Version</th>
                <th>File</th>
                <th>SHA-256</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id}>
                  <td>{doc.documentType}</td>
                  <td>v{doc.versionNumber}{doc.isCurrent ? ' (Current)' : ''}</td>
                  <td>{doc.fileName}</td>
                  <td><code title={doc.sha256Checksum}>{doc.sha256Checksum.slice(0, 12)}…</code></td>
                  <td>{doc.verificationStatus}</td>
                  <td>
                    {canEdit && doc.verificationStatus === 'PENDING' && (
                      <div style={{ display: 'flex', gap: 4 }}>
                        <ActionButton type="button" icon={<Check size={12} />} className="button-secondary" onClick={() => { void handleVerify(doc.id, true); }}>
                          Verify
                        </ActionButton>
                        <ActionButton type="button" icon={<X size={12} />} className="button-secondary" onClick={() => { void handleVerify(doc.id, false); }}>
                          Reject
                        </ActionButton>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  }

  return (
    <div className="client-detail-section" style={{ marginTop: 12 }}>
      <h4>Beneficiary allocations ({totalAllocation}% / 100%)</h4>
      {canEdit && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10, alignItems: 'center' }}>
          <input type="text" aria-label="Beneficiary full name" value={nokName} onChange={(e) => setNokName(e.target.value)} />
          <input type="text" aria-label="Beneficiary relationship" value={nokRelationship} onChange={(e) => setNokRelationship(e.target.value)} />
          <input type="text" aria-label="Beneficiary phone" value={nokPhone} onChange={(e) => setNokPhone(e.target.value)} />
          <input type="number" min="1" max="100" step="0.01" aria-label="Allocation percent" value={nokAllocation} onChange={(e) => setNokAllocation(e.target.value)} style={{ width: 90 }} />
          <ActionButton type="button" icon={<Plus size={14} />} className="button-secondary" disabled={savingNok} onClick={() => { void handleAddNextOfKin(); }}>
            {savingNok ? 'Saving…' : 'Add'}
          </ActionButton>
        </div>
      )}
      {nokList.length === 0 ? (
        <p className="client-detail-empty">No persisted beneficiary records yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Relationship</th>
              <th>Phone</th>
              <th>Allocation</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {nokList.map((nok) => (
              <tr key={nok.id}>
                <td>{nok.fullName}</td>
                <td>{nok.relationship}</td>
                <td>{nok.phone ?? '—'}</td>
                <td>{nok.allocationPercent}%</td>
                <td>
                  {canEdit && (
                    <ActionButton type="button" icon={<Trash2 size={12} />} className="button-secondary" onClick={() => { void handleRemoveNextOfKin(nok.id); }}>
                      Remove
                    </ActionButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
