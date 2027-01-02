import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { csrfHeaders } from '../api/csrf';
import { SearchableSelect } from '../ui/SearchableSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type Group = { id: string; name: string; description: string | null; status: string };
type Member = { id: string; fullName: string; referenceNo: string; status: string };

export default function GroupMembershipPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [memberIdToAdd, setMemberIdToAdd] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [viewingMember, setViewingMember] = useState<Member | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const loadGroups = useCallback(async () => {
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/groups', { credentials: 'include', signal: c.signal, headers: await csrfHeaders() });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load groups.'); setLoading(false); return; }
      const data = await res.json();
      setGroups(Array.isArray(data) ? data : (data.items ?? []));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load groups.');
    } finally { setLoading(false); }
  }, []);

  const loadMembers = useCallback(async (groupId: string) => {
    if (!groupId) { setMembers([]); return; }
    try {
      const res = await fetch(`/api/groups/${groupId}/members`, { credentials: 'include', headers: await csrfHeaders() });
      if (res.ok) { const data = await res.json(); setMembers(Array.isArray(data) ? data : (data.items ?? [])); }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadGroups(); }, [loadGroups]);
  useEffect(() => { loadMembers(selectedGroup); }, [selectedGroup, loadMembers]);

  const createGroup = async () => {
    if (!newGroupName.trim()) { show('Group name is required.', 'error'); return; }
    const ok = await notify.confirm({ title: 'Create this group?', message: `Group "${newGroupName}".`, destructive: false });
    if (!ok) return;
    try {
      const headers = { 'Content-Type': 'application/json', ...(await csrfHeaders()) };
      const res = await fetch('/api/groups', {
        method: 'POST', credentials: 'include',
        headers,
        body: JSON.stringify({ name: newGroupName, description: newGroupDesc }),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Failed.', 'error'); return; }
      show('Group created.', 'success');
      setNewGroupName(''); setNewGroupDesc('');
      await loadGroups();
    } catch { show('Failed to create group.', 'error'); }
  };

  const addMember = async () => {
    if (!selectedGroup || !memberIdToAdd) { show('Select group and member.', 'error'); return; }
    const ok = await notify.confirm({ title: 'Add this member to the group?', message: 'The member will be added.', destructive: false });
    if (!ok) return;
    try {
      const res = await fetch(`/api/groups/${selectedGroup}/members?clientId=${memberIdToAdd}`, { method: 'POST', credentials: 'include', headers: await csrfHeaders() });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Failed.', 'error'); return; }
      show('Member added.', 'success');
      setMemberIdToAdd('');
      await loadMembers(selectedGroup);
    } catch { show('Failed to add member.', 'error'); }
  };

  const removeMember = async (clientId: string) => {
    if (!selectedGroup) return;
    const ok = await notify.confirm({ title: 'Remove this member from the group?', message: 'The member will be removed. This cannot be undone.', destructive: true });
    if (!ok) return;
    try {
      const res = await fetch(`/api/groups/${selectedGroup}/members/${clientId}`, { method: 'DELETE', credentials: 'include', headers: await csrfHeaders() });
      if (!res.ok) { show('Failed to remove member.', 'error'); return; }
      show('Member removed.', 'success');
      await loadMembers(selectedGroup);
    } catch { show('Failed to remove member.', 'error'); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={loadGroups} />;

  return (
    <div className="page account-form-page">
      <PageHeader title="Group membership management" />
      <div className="card account-form-card">
        <h3>Create group</h3>
        <div className="account-form-grid">
          <label className="account-form-field">Group name<input placeholder="Group name" value={newGroupName} onChange={e => setNewGroupName(e.target.value)} /></label>
          <label className="account-form-field">Description<input placeholder="Description" value={newGroupDesc} onChange={e => setNewGroupDesc(e.target.value)} /></label>
          <div className="account-form-actions account-form-field-full">
            <button type="button" className="account-form-submit" onClick={createGroup}>Create</button>
          </div>
        </div>
      </div>
      <div className="card account-form-card">
        <h3>Groups</h3>
        <div className="account-form-grid">
          <div className="account-form-field account-form-field-full">
            <SearchableSelect aria-label="Group" value={selectedGroup} placeholder="Select group..." options={groups.map(g => ({ value: g.id, label: `${g.name} (${g.status})` }))} onChange={setSelectedGroup} />
          </div>
        </div>
      </div>
      {selectedGroup && (
        <div className="card account-form-card-wide">
          <h3>Members</h3>
          <div className="account-form-grid">
            <label className="account-form-field">Member ID to add<input placeholder="Member ID to add" value={memberIdToAdd} onChange={e => setMemberIdToAdd(e.target.value)} /></label>
            <div className="account-form-actions">
              <button type="button" className="account-form-submit" onClick={addMember}>Add member</button>
            </div>
          </div>
          {members.length === 0 ? <p className="account-form-note">No members.</p> : (
            <section className="account-form-table-wrap" aria-label="Group members">
              <table>
                <thead><tr><th>Name</th><th>Reference</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>{members.map(m => (
                  <tr key={m.id} {...clickableRowProps(() => setViewingMember(m))}><td>{m.fullName}</td><td>{m.referenceNo}</td><td>{m.status}</td>
                    <td><button type="button" onClick={() => removeMember(m.id)}>Remove</button></td></tr>
                ))}</tbody>
              </table>
            </section>
          )}
        </div>
      )}
      <RecordDetailModal
        open={viewingMember !== null}
        title={viewingMember ? viewingMember.fullName : 'Group member details'}
        onClose={() => setViewingMember(null)}
        sections={viewingMember ? [{
          title: 'Member summary',
          fields: [
            { label: 'Full name', value: viewingMember.fullName },
            { label: 'Reference number', value: viewingMember.referenceNo },
            { label: 'Status', value: viewingMember.status },
          ],
        }] : []}
      />
    </div>
  );
}