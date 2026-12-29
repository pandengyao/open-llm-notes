// Normalize one field at a time. Joining the end of a name with the next word can
// turn the end of “DeepSeek” plus a version prefix into a spurious abbreviation.
function normalize(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s_‐‑–—-]+/gu, ' ')
    .trim();
}

export function searchRank(query: string, terms: string[], groups: string[]): number {
  const needle = normalize(query).replaceAll(' ', '');
  if (!needle) return -1;
  function match(value: string) {
    const normalized = normalize(value);
    const compact = normalized.replaceAll(' ', '');
    if (compact === needle) return 0;
    if (compact.startsWith(needle)) return 1;
    if (normalized.includes(needle)) return 2;
    // Test the entire suffix at each boundary, not just the first word after it.
    // A match may span separators but must not start halfway through a Latin word.
    for (let i = 1; i < normalized.length; i++) {
      if (/[a-z]/.test(normalized[i - 1]) && /[a-z]/.test(normalized[i])) continue;
      if (normalized[i] === needle[0] && normalized.slice(i).replaceAll(' ', '').startsWith(needle))
        return 2;
    }
    return -1;
  }
  const scores = terms.map(match);
  if (scores.includes(0)) return 0;
  if (scores[0] === 1) return 1;
  if (scores.includes(1)) return 2;
  if (scores.includes(2)) return 3;
  return groups.some((group) => match(group) >= 0) ? 4 : -1;
}
