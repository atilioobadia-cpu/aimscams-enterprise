type ReportRow = Record<string, unknown>;

function asNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const amount = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(amount) ? amount : null;
}

export function derivedOutstandingBalance(record: ReportRow): unknown {
  const disbursed = asNumber(record.disbursedPrincipalMinorUnits);
  const repaid = asNumber(record.repaidPrincipalMinorUnits);
  if (disbursed === null || repaid === null) return undefined;
  return (disbursed - repaid) / 100;
}

const ACTIVE_STATUSES = new Set(['DISBURSED', 'ACTIVE', 'DELINQUENT', 'NON-PERFORMING', 'RESCHEDULED']);

export function isActiveLoanStatus(record: ReportRow): boolean {
  return ACTIVE_STATUSES.has(String(record.status ?? '').trim().toLocaleUpperCase());
}

export function conciseClassification(record: ReportRow): unknown {
  const status = String(record.classificationStatus ?? '').trim();
  return status.startsWith('Unavailable:') ? 'Not classified' : status;
}
