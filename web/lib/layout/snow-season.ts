export const SNOW_FROM = "2026-12-24";
export const SNOW_TO = "2027-01-01";
export const NEW_YEAR_FROM = "2026-12-31";

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const inSnowSeason = (d: Date) => dayKey(d) >= SNOW_FROM && dayKey(d) <= SNOW_TO;
export const seasonGreeting = (d: Date) => (dayKey(d) >= NEW_YEAR_FROM ? `Happy New Year ${SNOW_TO.slice(0, 4)}` : "Merry Christmas");

export const flakeCount = (width: number, height: number) => Math.min(width < 768 ? 32 : 110, Math.round((width * height) / 12000));
