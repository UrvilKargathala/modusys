export function isComputer(userAgent: string, touchPoints: number): boolean {
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) return false;
  return !(/Macintosh/.test(userAgent) && touchPoints > 1);
}

export function alertsWhenClosed(userAgent: string): boolean {
  if (/Edg\//.test(userAgent)) return /Windows/.test(userAgent);
  return /Macintosh/.test(userAgent) && /Version\/[\d.]+ Safari\//.test(userAgent);
}
