const MAX_RECENT = 8;

export function addRecentSearch(recent: string[], query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return recent;
  const others = recent.filter((q) => q.toLowerCase() !== trimmed.toLowerCase());
  return [trimmed, ...others].slice(0, MAX_RECENT);
}
