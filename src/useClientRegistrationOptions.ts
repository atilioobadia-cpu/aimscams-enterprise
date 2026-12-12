import { useEffect, useState } from 'react';
import { apiGet, isApiError } from './api/client';

export type RegistrationBranchOption = { id: string; name: string; isDefault: boolean };
export type RegistrationGroupOption = { id: string; name: string };
export type RegistrationClientManagerOption = { id: string; name: string; email?: string | null };
export type RegistrationPolicyOption = { id: string; name: string; memberType: 'Individual' | 'Group'; status: string };
export type RegistrationOptions = {
  branches: RegistrationBranchOption[];
  membershipPolicies: RegistrationPolicyOption[];
  groups: RegistrationGroupOption[];
  clientManagers: RegistrationClientManagerOption[];
  nextMemberNo: string;
  nextReferenceNo: string;
};

const emptyOptions: RegistrationOptions = {
  branches: [],
  membershipPolicies: [],
  groups: [],
  clientManagers: [],
  nextMemberNo: '',
  nextReferenceNo: '',
};

function normalizeOptions(value: RegistrationOptions): RegistrationOptions {
  return {
    branches: Array.isArray(value?.branches) ? value.branches : [],
    membershipPolicies: Array.isArray(value?.membershipPolicies) ? value.membershipPolicies : [],
    groups: Array.isArray(value?.groups) ? value.groups : [],
    clientManagers: Array.isArray(value?.clientManagers) ? value.clientManagers : [],
    nextMemberNo: typeof value?.nextMemberNo === 'string' ? value.nextMemberNo : '',
    nextReferenceNo: typeof value?.nextReferenceNo === 'string' ? value.nextReferenceNo : '',
  };
}

export function useClientRegistrationOptions() {
  const [options, setOptions] = useState<RegistrationOptions>(emptyOptions);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void apiGet<RegistrationOptions>('/api/clients/registration-options', controller.signal)
      .then((result) => { if (!controller.signal.aborted) setOptions(normalizeOptions(result)); })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(isApiError(failure) ? failure.message : 'Could not load registration options.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  return { ...options, loading, error };
}
