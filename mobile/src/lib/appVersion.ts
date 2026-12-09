export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export function needsUpdate(installed: string, minVersion: unknown): boolean {
  if (typeof minVersion !== 'string' || !/^\d+(\.\d+)*$/.test(minVersion.trim())) return false;
  return compareVersions(installed, minVersion.trim()) < 0;
}
