/**
 * Formatting helpers for values that cross the API boundary.
 *
 * Money always travels as an integer string in minor units. The currency scale
 * is not assumed: the caller supplies it from the configured currency, because
 * guessing the number of decimals would misstate balances.
 */

const INTEGER = /^-?(0|[1-9]\d*)$/;

export type MoneyFormatOptions = {
  currency: string;
  scale: number;
  locale?: string;
};

export function formatMoney(minorUnits: string, options: MoneyFormatOptions): string {
  if (!INTEGER.test(minorUnits)) {
    throw new Error('Money must be an integer string in minor units.');
  }
  if (!Number.isInteger(options.scale) || options.scale < 0 || options.scale > 4) {
    throw new Error('Money scale must be an integer between 0 and 4.');
  }
  const negative = minorUnits.startsWith('-');
  const digits = (negative ? minorUnits.slice(1) : minorUnits).padStart(options.scale + 1, '0');
  const whole = options.scale === 0 ? digits : digits.slice(0, -options.scale);
  const fraction = options.scale === 0 ? '' : digits.slice(-options.scale);
  const grouped = BigInt(whole).toLocaleString(options.locale ?? 'en-US');
  return `${negative ? '-' : ''}${options.currency} ${grouped}${fraction ? `.${fraction}` : ''}`;
}

export function parseMoneyToMinor(value: string): string | null {
  const trimmed = value.trim().replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, fraction = ''] = trimmed.split('.');
  return `${whole}${fraction.padEnd(2, '0')}`;
}

export type DateFormatOptions = {
  /** Pass "UTC" for date-only values so the day cannot shift across zones. */
  timeZone?: string;
  locale?: string;
};

export function formatDate(value: string | Date, options: DateFormatOptions = {}): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return new Intl.DateTimeFormat(options.locale ?? 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: options.timeZone,
  }).format(date);
}

export function formatDateTime(value: string | Date, options: DateFormatOptions = {}): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return new Intl.DateTimeFormat(options.locale ?? 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: options.timeZone,
  }).format(date);
}

export function dash(value: string | null | undefined): string {
  return value?.trim() ? value : 'N/A';
}
