export async function sha256Hex(buffer: ArrayBuffer): Promise<string | null> {
  if (!globalThis.crypto?.subtle) return null;
  try {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

export type IntegrityState = 'verified' | 'mismatch' | 'calculated' | 'unknown';

export function compareIntegrity(actual: string | null, expected?: string | null): IntegrityState {
  if (!actual) return 'unknown';
  if (!expected) return 'calculated';
  return actual.toLowerCase() === expected.trim().toLowerCase() ? 'verified' : 'mismatch';
}
