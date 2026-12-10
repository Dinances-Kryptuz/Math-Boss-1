// Class codes: short, easy to read aloud, no look-alike characters (no 0/O, 1/I/L). 32 symbols x 6 places = about a billion codes.
export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;

/** Turns 12 random hex digits (e.g. from a UUID) into a code. 256 is a multiple of 32, so every symbol is equally likely. */
export function makeClassCode(randomHex: string): string {
  const hex = String(randomHex).replace(/[^a-fA-F0-9]/g, '');
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) out += CODE_ALPHABET[parseInt(hex.slice(i * 2, i * 2 + 2).padEnd(2, '0'), 16) % 32];
  return out;
}

/** What a student typed, tidied: upper case, spaces and dashes ignored. */
export const normalizeCode = (s: unknown): string => String(typeof s === 'string' ? s : '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Compares every character, so the time taken does not reveal how much of a guess was right. */
export function safeEqual(a: string, b: string): boolean {
  let diff = a.length === b.length ? 0 : 1;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 1);
  return diff === 0;
}
