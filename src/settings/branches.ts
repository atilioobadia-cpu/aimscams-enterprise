import { ApiError, apiGet, apiSend } from '../api/client';

/**
 * Branch data contracts. They mirror the Enterprise API views, which in turn
 * use the live branch resource captured on `/settings/branch`: the address is
 * named `address`, opening hours are a seven-day schedule, and special dates
 * override the weekly pattern.
 */

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export type BranchScheduleView = {
  day: string;
  isOpen: boolean;
  open: string | null;
  close: string | null;
};

export type BranchSpecialDateView = {
  date: string;
  name: string;
  isClosed: boolean;
  open: string | null;
  close: string | null;
};

export type Branch = {
  id: string;
  name: string;
  code: string;
  address: string | null;
  regionName: string;
  districtName: string | null;
  wardName: string | null;
  numberOfEmployees: number;
  ledgerCode: string | null;
  isDefault: boolean;
  isOpen: boolean;
  isActive: boolean;
  closedOn: string | null;
  weeklySchedule: BranchScheduleView[];
  specialDates: BranchSpecialDateView[];
};

export type BranchScheduleDraft = {
  day: Weekday;
  isOpen: boolean;
  open: string;
  close: string;
};

export type BranchSpecialDateDraft = {
  id: string;
  date: string;
  name: string;
  isClosed: boolean;
  open: string;
  close: string;
};

export type BranchDraft = {
  name: string;
  code: string;
  address: string;
  region: string;
  district: string;
  ward: string;
  employees: string;
  isDefault: boolean;
  schedule: BranchScheduleDraft[];
  specialDates: BranchSpecialDateDraft[];
};

export type BranchPayload = {
  name: string;
  code: string;
  addressLine: string | null;
  region: string;
  district: string;
  ward: string | null;
  numberOfEmployees: number;
  isDefault: boolean;
  weeklySchedule: { day: string; isOpen: boolean; open: string | null; close: string | null }[];
  specialDates: { date: string; name: string; isClosed: boolean; open: string | null; close: string | null }[];
};

export const DEFAULT_OPEN = '08:00';
export const DEFAULT_CLOSE = '17:00';

export function defaultSchedule(): BranchScheduleDraft[] {
  return WEEKDAYS.map((day) => ({
    day,
    isOpen: day !== 'Sunday',
    open: day === 'Sunday' ? '' : DEFAULT_OPEN,
    close: day === 'Sunday' ? '' : DEFAULT_CLOSE,
  }));
}

export function emptyDraft(isFirstBranch: boolean): BranchDraft {
  return {
    name: '',
    code: '',
    address: '',
    region: '',
    district: '',
    ward: '',
    employees: '0',
    isDefault: isFirstBranch,
    schedule: defaultSchedule(),
    specialDates: [],
  };
}

export function draftFromBranch(branch: Branch): BranchDraft {
  return {
    name: branch.name,
    code: branch.code,
    address: branch.address ?? '',
    region: branch.regionName,
    district: branch.districtName ?? '',
    ward: branch.wardName ?? '',
    employees: String(branch.numberOfEmployees),
    isDefault: branch.isDefault,
    schedule: WEEKDAYS.map((day) => {
      const entry = branch.weeklySchedule.find((row) => row.day === day);
      return {
        day,
        isOpen: entry?.isOpen ?? false,
        open: entry?.open ?? '',
        close: entry?.close ?? '',
      };
    }),
    specialDates: branch.specialDates.map((row) => ({
      id: crypto.randomUUID(),
      date: row.date,
      name: row.name,
      isClosed: row.isClosed,
      open: row.open ?? '',
      close: row.close ?? '',
    })),
  };
}

export function draftPayload(draft: BranchDraft): BranchPayload {
  return {
    name: draft.name.trim(),
    code: draft.code.trim().toUpperCase(),
    addressLine: optional(draft.address),
    region: draft.region.trim(),
    district: draft.district.trim(),
    ward: optional(draft.ward),
    numberOfEmployees: Number(draft.employees),
    isDefault: draft.isDefault,
    weeklySchedule: draft.schedule.map((row) => ({
      day: row.day,
      isOpen: row.isOpen,
      open: row.isOpen ? row.open : null,
      close: row.isOpen ? row.close : null,
    })),
    specialDates: draft.specialDates.map(({ id: _id, ...row }) => ({
      date: row.date,
      name: row.name.trim(),
      isClosed: row.isClosed,
      open: row.isClosed ? null : row.open,
      close: row.isClosed ? null : row.close,
    })),
  };
}

export function validateBranch(draft: BranchDraft): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = draft.name.trim();
  if (name.length < 2 || name.length > 64) {
    errors.name = 'Branch name must be between 2 and 64 characters.';
  } else if (!/^[\p{L} ]+$/u.test(name)) {
    errors.name = 'Branch name can contain letters and spaces only.';
  }

  const code = draft.code.trim();
  if (code.length > 0) {
    if (code.length < 2 || code.length > 15) {
      errors.code = 'Branch code must be between 2 and 15 characters.';
    } else if (!/^[A-Za-z0-9 ]+$/.test(code)) {
      errors.code = 'Branch code can contain letters, digits and spaces only.';
    }
  }

  const address = draft.address.trim();
  if (address.length > 0 && (address.length < 2 || address.length > 256)) {
    errors.address = 'Address must be between 2 and 256 characters.';
  }

  const region = draft.region.trim();
  if (region.length < 2 || region.length > 64) {
    errors.region = 'Region is required and must be at most 64 characters.';
  }

  const district = draft.district.trim();
  if (district.length < 2 || district.length > 64) {
    errors.district = 'District is required and must be at most 64 characters.';
  }

  if (draft.ward.trim().length > 64) {
    errors.ward = 'Ward must be at most 64 characters.';
  }

  const employees = Number(draft.employees);
  if (
    draft.employees.trim() === '' ||
    !Number.isInteger(employees) ||
    employees < 0 ||
    employees > 999_999_999
  ) {
    errors.employees = 'Employees must be a whole number between 0 and 999,999,999.';
  }

  const seen = new Set<string>();
  const scheduleError = draft.schedule
    .map((row) => {
      if (seen.has(row.day)) {
        return `The ${row.day.toLowerCase()} schedule appears more than once.`;
      }
      seen.add(row.day);
      if (!row.isOpen) return null;
      const opens = timeToMinute(row.open);
      const closes = timeToMinute(row.close);
      if (opens === null || closes === null) {
        return `${row.day} needs both an opening and a closing time.`;
      }
      if (closes <= opens) {
        return `Closing time on ${row.day.toLowerCase()} must be after opening time.`;
      }
      return null;
    })
    .find((message): message is string => message !== null);
  if (draft.schedule.length !== WEEKDAYS.length) {
    errors.schedule = 'The weekly schedule must contain all seven days.';
  } else if (scheduleError) {
    errors.schedule = scheduleError;
  }

  const dates = new Set<string>();
  for (const row of draft.specialDates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || Number.isNaN(Date.parse(row.date))) {
      errors.specialDates = 'Each special date needs a valid date.';
      break;
    }
    if (dates.has(row.date)) {
      errors.specialDates = 'Each special date can appear only once.';
      break;
    }
    dates.add(row.date);
    if (row.name.trim().length < 1 || row.name.trim().length > 64) {
      errors.specialDates = 'Each special date needs a name of at most 64 characters.';
      break;
    }
    if (!row.isClosed) {
      const opens = timeToMinute(row.open);
      const closes = timeToMinute(row.close);
      if (opens === null || closes === null) {
        errors.specialDates = `${row.date} needs both an opening and a closing time.`;
        break;
      }
      if (closes <= opens) {
        errors.specialDates = `Closing time on ${row.date} must be after opening time.`;
        break;
      }
    }
  }

  return errors;
}

export function timeToMinute(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function listBranches(search: string, signal?: AbortSignal): Promise<Branch[]> {
  const query = search.trim();
  return apiGet<unknown>(
    `/api/settings/branches${query ? `?search=${encodeURIComponent(query)}` : ''}`,
    signal,
  ).then((value) => {
    if (!Array.isArray(value) || value.some((item) =>
      typeof item !== 'object' || item === null ||
      typeof (item as Partial<Branch>).id !== 'string' ||
      typeof (item as Partial<Branch>).name !== 'string'
    )) {
      throw new ApiError(502, 'unavailable', 'The branch service returned an invalid response. Check the API connection.');
    }
    return value as Branch[];
  });
}

export function getBranch(id: string, signal?: AbortSignal): Promise<Branch> {
  return apiGet<Branch>(`/api/settings/branches/${encodeURIComponent(id)}`, signal);
}

export function createBranch(payload: BranchPayload): Promise<Branch> {
  return apiSend<Branch>('POST', '/api/settings/branches', payload);
}

export function updateBranch(id: string, payload: BranchPayload): Promise<Branch> {
  return apiSend<Branch>('PUT', `/api/settings/branches/${encodeURIComponent(id)}`, payload);
}

export function deleteBranch(id: string): Promise<void> {
  return apiSend<void>('DELETE', `/api/settings/branches/${encodeURIComponent(id)}`);
}

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
