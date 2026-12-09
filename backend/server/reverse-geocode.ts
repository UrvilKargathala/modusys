import "server-only";

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const data = await nominatimReverse(lat, lng);
  return data && typeof data.display_name === "string" ? data.display_name : null;
}

export async function reverseGeocodeShort(lat: number, lng: number): Promise<string | null> {
  const data = await nominatimReverse(lat, lng);
  if (!data) return null;
  const a = data.address ?? {};
  const locality = a.suburb || a.neighbourhood || a.city_district || a.town || a.village;
  const city = a.city || a.town || a.state_district;
  const parts = [locality, city].filter((p, i, arr) => p && arr.indexOf(p) === i);
  if (parts.length > 0) return parts.join(", ");
  return typeof data.display_name === "string" ? data.display_name : null;
}

async function nominatimReverse(lat: number, lng: number): Promise<{ display_name?: string; address?: Record<string, string> } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Modusys/1.0 (attendance@modusys.in)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
