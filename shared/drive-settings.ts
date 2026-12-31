export const DRIVE_MODES = ["off", "chosen", "everyone"] as const;
export type DriveMode = (typeof DRIVE_MODES)[number];
export type DriveSettings = { mode: DriveMode; customerIds: string[] };
export type DriveJobCounts = { waiting: number; paused: number; failed: number };
export type DriveFolderGroup = { folder: string; customers: { id: string; folderName: string }[] };
export type DriveSettingsView = {
  mode: DriveMode;
  customers: { id: string; name: string; hint: string }[];
  ready: boolean;
  jobs: DriveJobCounts;
  toAdd: DriveFolderGroup[];
  sharedToAdd: boolean;
  stagesToAdd: boolean;
};

export const DRIVE_CHOSEN_MAX = 200;
export const DRIVE_OFF: DriveSettings = { mode: "off", customerIds: [] };

export const driveModeText: Record<DriveMode, { label: string; help: string }> = {
  off: { label: "Off", help: "Nothing is sent to Google Drive." },
  chosen: { label: "Chosen customers", help: "Only the customers you pick below use Google Drive." },
  everyone: { label: "Everyone", help: "Every customer uses Google Drive." },
};

export function driveOnFor(settings: DriveSettings, customerId: string): boolean {
  if (settings.mode === "everyone") return true;
  return settings.mode === "chosen" && settings.customerIds.includes(customerId);
}

export function toDriveSettings(row: { mode: string; customerIds: string[] } | null): DriveSettings {
  const mode = DRIVE_MODES.find((m) => m === row?.mode);
  return row && mode ? { mode, customerIds: [...new Set(row.customerIds)] } : DRIVE_OFF;
}

export function driveSettingsProblem(settings: DriveSettings): string | null {
  if (settings.mode === "chosen" && settings.customerIds.length === 0) return "Pick at least one customer";
  if (settings.customerIds.length > DRIVE_CHOSEN_MAX) return `Pick up to ${DRIVE_CHOSEN_MAX} customers, or choose Everyone`;
  return null;
}

export const sameDriveSettings = (a: DriveSettings, b: DriveSettings) =>
  a.mode === b.mode && a.customerIds.length === b.customerIds.length && a.customerIds.every((id) => b.customerIds.includes(id));
