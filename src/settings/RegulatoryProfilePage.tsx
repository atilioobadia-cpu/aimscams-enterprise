import { useCallback, useEffect, useState } from 'react';
import { Check, Landmark, Save } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import { formatDateTime } from '../ui/format';
import './branches.css';

type RequiredAttribute = { code: string; label: string };
type RegulatoryFact = {
  id: string;
  attributeCode: string;
  value: string;
  evidenceTitle: string;
  evidenceReference: string;
  effectiveFrom: string | null;
  status: 'EvidenceSubmitted' | 'Verified';
  submittedAt: string;
  verifiedAt: string | null;
  verificationNote: string | null;
};
type RegulatoryProfile = {
  requiredAttributes: RequiredAttribute[];
  facts: RegulatoryFact[];
  existingOrganisationValues: Record<string, string | null>;
  applicability: { enabled: boolean; missingOrUnverifiedAttributes: string[] };
};
type EvidenceDraft = { value: string; evidenceTitle: string; evidenceReference: string; effectiveFrom: string };

const blankDraft: EvidenceDraft = { value: '', evidenceTitle: '', evidenceReference: '', effectiveFrom: '' };

export default function RegulatoryProfilePage() {
  const { can } = useAuth();
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [profile, setProfile] = useState<RegulatoryProfile | null>(null);
  const [drafts, setDrafts] = useState<Record<string, EvidenceDraft>>({});
  const [loading, setLoading] = useState(true);
  const [savingCode, setSavingCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<RegulatoryProfile>('/api/settings/regulatory-profile', signal);
      setProfile(data);
      setDrafts(Object.fromEntries(data.requiredAttributes.map(attribute => {
        const fact = data.facts.find(item => item.attributeCode === attribute.code);
        return [attribute.code, fact ? {
          value: fact.value,
          evidenceTitle: fact.evidenceTitle,
          evidenceReference: fact.evidenceReference,
          effectiveFrom: fact.effectiveFrom ?? '',
        } : { ...blankDraft, value: data.existingOrganisationValues[attribute.code] ?? '' }];
      })));
    } catch (failure) {
      if (signal?.aborted) return;
      if (isApiError(failure) && failure.status === 403) setForbidden(true);
      else setError(isApiError(failure) ? failure.message : 'Could not load institution profile.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function submitEvidence(attribute: RequiredAttribute) {
    const draft = drafts[attribute.code] ?? blankDraft;
    setSavingCode(attribute.code);
    try {
      await apiSend<RegulatoryFact>('PUT', `/api/settings/regulatory-profile/${encodeURIComponent(attribute.code)}`, {
        value: draft.value,
        evidenceTitle: draft.evidenceTitle,
        evidenceReference: draft.evidenceReference,
        effectiveFrom: draft.effectiveFrom || null,
      });
      show(`${attribute.label} evidence saved for independent verification.`, 'success');
      await load();
    } catch (failure) {
      show(isApiError(failure) ? failure.message : `Could not save ${attribute.label.toLowerCase()} evidence.`, 'error');
    } finally {
      setSavingCode(null);
    }
  }

  async function verifyEvidence(attribute: RequiredAttribute) {
    setSavingCode(attribute.code);
    try {
      await apiSend('POST', `/api/settings/regulatory-profile/${encodeURIComponent(attribute.code)}/verify`, { note: '' });
      show(`${attribute.label} marked verified.`, 'success');
      await load();
    } catch (failure) {
      show(isApiError(failure) ? failure.message : `Could not verify ${attribute.label.toLowerCase()}.`, 'error');
    } finally {
      setSavingCode(null);
    }
  }

  return (
    <>
      <PageHeader title="Institution Profile" icon={<Landmark size={20} />} trail={[{ label: 'Settings' }, { label: 'Institution profile' }]} />
      <section className="shell-panel regulatory-profile-panel" aria-label="Institution regulatory profile">
        {forbidden ? <ForbiddenState message="Your role cannot view the institution profile." />
          : error ? <ErrorState message={error} onRetry={() => void load()} />
            : loading || !profile ? <LoadingState label="Loading institution profile…" /> : (
              <div className="regulatory-profile-body">
                <section className={`regulatory-gate ${profile.applicability.enabled ? 'is-enabled' : 'is-closed'}`} aria-live="polite">
                  <strong>Regulatory applicability: {profile.applicability.enabled ? 'Verified' : 'Not verified'}</strong>
                  {profile.applicability.enabled
                    ? <p>Required institution attributes have evidence and independent verification.</p>
                    : <p>Tier-specific behaviour remains disabled until all required attributes are verified: {profile.applicability.missingOrUnverifiedAttributes.join(', ')}.</p>}
                </section>

                <aside className="regulatory-owner-decision">
                  <strong>Owner decision recorded</strong>
                  <span>Mainland Tanzania is the jurisdiction baseline (OD-001). It is an owner-confirmed decision, not documentary verification.</span>
                  <span>Tier 3 SACCOS is a design target only; the institution’s actual legal form, licence, tier and supervisor remain unverified until evidence is submitted and reviewed.</span>
                </aside>

                <div className="regulatory-fact-list">
                  {profile.requiredAttributes.map(attribute => {
                    const fact = profile.facts.find(item => item.attributeCode === attribute.code);
                    const draft = drafts[attribute.code] ?? blankDraft;
                    const busy = savingCode === attribute.code;
                    const status = fact?.status === 'Verified' ? 'Verified' : fact ? 'Evidence submitted' : 'Unknown';
                    return (
                      <article className="regulatory-fact-card" key={attribute.code}>
                        <header>
                          <h2>{attribute.label}</h2>
                          <span className={`regulatory-status ${fact?.status === 'Verified' ? 'is-verified' : fact ? 'is-pending' : ''}`}>{status}</span>
                        </header>
                        {fact && <p className="regulatory-fact-audit">
                          Submitted {formatDateTime(fact.submittedAt)}
                          {fact.verifiedAt ? ` · Verified ${formatDateTime(fact.verifiedAt)}` : ''}
                          {fact.verificationNote ? ` · ${fact.verificationNote}` : ''}
                        </p>}
                        <div className="regulatory-evidence-grid">
                          <label className="branch-field"><span>{attribute.label} value <b className="required-mark">*</b></span>
                            <input maxLength={256} value={draft.value} disabled={!can('settings.regulatory.edit') || busy} onChange={event => setDrafts(current => ({ ...current, [attribute.code]: { ...draft, value: event.target.value } }))} />
                          </label>
                          <label className="branch-field"><span>Evidence document title <b className="required-mark">*</b></span>
                            <input maxLength={256} value={draft.evidenceTitle} disabled={!can('settings.regulatory.edit') || busy} onChange={event => setDrafts(current => ({ ...current, [attribute.code]: { ...draft, evidenceTitle: event.target.value } }))} />
                          </label>
                          <label className="branch-field"><span>Evidence reference <b className="required-mark">*</b></span>
                            <input maxLength={512} value={draft.evidenceReference} disabled={!can('settings.regulatory.edit') || busy} placeholder="Document number or controlled repository reference" onChange={event => setDrafts(current => ({ ...current, [attribute.code]: { ...draft, evidenceReference: event.target.value } }))} />
                          </label>
                          <div className="branch-field"><span>Effective from</span>
                            <DatePicker ariaLabel={`${attribute.label} effective from`} value={draft.effectiveFrom} disabled={!can('settings.regulatory.edit') || busy} onChange={value => setDrafts(current => ({ ...current, [attribute.code]: { ...draft, effectiveFrom: value } }))} />
                          </div>
                        </div>
                        <footer>
                          {can('settings.regulatory.edit') && <ActionButton type="button" icon={<Save size={16} />} className="button-secondary" disabled={busy || !draft.value.trim() || !draft.evidenceTitle.trim() || !draft.evidenceReference.trim()} onClick={() => void submitEvidence(attribute)}>
                            {busy ? 'Saving…' : 'Submit evidence'}
                          </ActionButton>}
                          {can('settings.regulatory.verify') && fact?.status === 'EvidenceSubmitted' && <ActionButton type="button" icon={<Check size={16} />} className="button-primary" disabled={busy} onClick={() => void verifyEvidence(attribute)}>
                            {busy ? 'Verifying…' : 'Verify evidence'}
                          </ActionButton>}
                        </footer>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
      </section>
    </>
  );
}
