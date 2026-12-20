const ENUM_LABELS: Record<string, string> = {
  REDUCING_BALANCE_EQUAL_INSTALLMENT: 'Reducing balance, equal instalments',
  REDUCING_BALANCE_EQUAL_PRINCIPAL: 'Reducing balance, equal principal',
  FLAT_RATE: 'Flat rate',
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CASH: 'Cash at branch',
  BANK: 'Bank transfer',
  MNO: 'Mobile money',
  None: 'None',
};

export function formatEnum(value: string | null | undefined): string {
  if (value == null) return 'N/A';
  const trimmed = String(value).trim();
  if (trimmed === '') return 'N/A';
  const upper = trimmed.toUpperCase();
  if (ENUM_LABELS[upper]) return ENUM_LABELS[upper];
  if (ENUM_LABELS[trimmed]) return ENUM_LABELS[trimmed];
  // Sentence-case fallback: replace separators and capitalize only the first character.
  const sentence = trimmed
    .replace(/[_-]+/g, ' ')
    .toLowerCase();
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}
