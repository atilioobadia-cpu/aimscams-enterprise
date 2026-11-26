import { useEffect, useState } from 'react';
import { apiGet, isApiError } from './api/client';

export type RegistrationBranchOption = { id: string; name: string; isDefault: boolean };
export type RegistrationPolicyOption = { id: string; name: string; memberType: 'Individual' | 'Group'; status: string };
type RegistrationOptions = { branches: RegistrationBranchOption[]; membershipPolicies: RegistrationPolicyOption[] };

export function useClientRegistrationOptions() {
  const [options, setOptions] = useState<RegistrationOptions>({ branches: [], membershipPolicies: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void apiGet<RegistrationOptions>('/api/clients/registration-options', controller.signal)
      .then((result) => { if (!controller.signal.aborted) setOptions(result); })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(isApiError(failure) ? failure.message : 'Could not load registration options.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  return { ...options, loading, error };
}
