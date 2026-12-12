import { apiGet, apiSend } from '../api/client';

export type OrganisationSettings = {
  institutionId: string;
  name: string;
  description: string | null;
  address: string | null;
  registrationNumber: string | null;
  licenceNumber: string | null;
  taxNumber: string | null;
  moduleTypeName: string | null;
  mode: string | null;
  stage: number;
  kycStatus: number;
  wakandiId: string | null;
  mpin: string | null;
  preferredSavingProductId: string | null;
};

export type OnlineCollectionSettings = {
  preferredSavingProductId: string | null;
  preferredSavingProductName: string | null;
  savingProducts: { id: number; name: string }[];
  id: number;
};

export function getOrganisationSettings(signal?: AbortSignal): Promise<OrganisationSettings> {
  return apiGet<OrganisationSettings>('/api/settings/account', signal);
}

export type UpdateOrganisationSettingsInput = {
  name?: string | null;
  description?: string | null;
  address?: string | null;
  registrationNumber?: string | null;
  licenceNumber?: string | null;
  taxNumber?: string | null;
  moduleTypeName?: string | null;
  mode?: string | null;
  stage?: number | null;
  kycStatus?: number | null;
  wakandiId?: string | null;
  mpin?: string | null;
  preferredSavingProductId?: string | null;
};

export function setOrganisationSettings(input: UpdateOrganisationSettingsInput): Promise<OrganisationSettings> {
  return apiSend<OrganisationSettings>('PUT', '/api/settings/account', input);
}

export function getOnlineCollectionSettings(signal?: AbortSignal): Promise<OnlineCollectionSettings> {
  return apiGet<OnlineCollectionSettings>('/api/settings/account/online-collection', signal);
}

export function stageLabel(stage: number): string {
  if (stage === 2) return 'Live';
  if (stage === 1) return 'Test';
  return String(stage);
}

export function kycLabel(status: number): string {
  if (status === 1) return 'Verified';
  if (status === 0) return 'Unverified';
  return String(status);
}