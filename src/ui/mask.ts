export function maskEmail(value: string): string {
  const atIndex = value.indexOf('@');
  if (atIndex < 0) return maskText(value);
  const local = value.slice(0, atIndex);
  const domain = value.slice(atIndex);
  if (local.length <= 2) return `${local[0] ?? ''}*${domain}`;
  return `${local[0]}${'*'.repeat(Math.max(local.length - 2, 1))}${local[local.length - 1]}${domain}`;
}

export function maskPhone(value: string): string {
  const compact = value.replace(/\s+/g, '');
  if (compact.length <= 4) return compact;
  const hasPlus = compact.startsWith('+');
  const prefixLength = hasPlus ? 4 : 2;
  const suffixLength = 2;
  if (compact.length <= prefixLength + suffixLength) return compact;
  const prefix = compact.slice(0, prefixLength);
  const suffix = compact.slice(-suffixLength);
  const stars = '*'.repeat(compact.length - prefixLength - suffixLength);
  return `${prefix}${stars}${suffix}`;
}

function maskText(value: string): string {
  if (value.length <= 2) return value;
  if (value.length <= 4) return `${value[0]}${'*'.repeat(value.length - 2)}${value[value.length - 1]}`;
  return `${value.slice(0, 1)}${'*'.repeat(value.length - 2)}${value.slice(-1)}`;
}
