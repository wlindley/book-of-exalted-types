export function normalizeName(name: string, label: string): string {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (normalized.length === 0) {
    throw new RangeError(`${label} must be a non-empty string`);
  }
  return normalized;
}
