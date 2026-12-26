const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/\s*,[\s,]*/g, ", ").replace(/^[\s,]+|[\s,]+$/g, "");

export function shortAddress(c: { address?: string | null; city?: string | null }): string {
  const address = tidy(c.address ?? "");
  const city = tidy(c.city ?? "");
  const cityIsName = city !== "" && !/^\d+$/.test(city);
  if (!cityIsName || address.toLowerCase().includes(city.toLowerCase())) return address;
  return address ? `${address}, ${city}` : city;
}
