/** 4 uppercase alphanumerics: ~1.6M combinations, short enough to read aloud. */
export function generateSessionCode(): string {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}
