import { formatEnum } from './enumLabels';

export function formatCurrency(amount: number | null | undefined): string {
  if (amount == null || Number.isNaN(amount)) return 'N/A';
  return `TZS ${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const INTEREST_METHOD_LABELS: Record<string, string> = {
  REDUCING_BALANCE_EQUAL_INSTALLMENT: 'Reducing balance, equal instalments',
  REDUCING_BALANCE_EQUAL_PRINCIPAL: 'Reducing balance, equal principal',
  FLAT_RATE: 'Flat rate',
};

export function formatInterestMethod(value: string | null | undefined): string {
  if (!value) return 'N/A';
  return INTEREST_METHOD_LABELS[value.toUpperCase()] ?? value;
}

export function formatInterestRate(rate: number | null | undefined, period: string | null | undefined): string {
  if (rate == null || Number.isNaN(rate)) return 'N/A';
  const p = period ? formatEnum(period) : '';
  return p ? `${rate}% per ${p.toLowerCase()}` : `${rate}%`;
}