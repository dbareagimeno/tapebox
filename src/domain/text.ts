/** Lowercase and without accents, to compare with what someone types. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Whether any of the fields contains the text, ignoring case and accents. Empty text matches all. */
export function matchesText(text: string, ...fields: (string | undefined)[]): boolean {
  const wanted = normalizeText(text);
  if (!wanted) return true;
  return fields.some((field) => field !== undefined && normalizeText(field).includes(wanted));
}
