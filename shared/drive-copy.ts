export type DriveCopyStatus = "waiting" | "running" | "paused" | "done" | "failed";
export type DriveCopy = { status: DriveCopyStatus; problem: string };

const RETRY_MINUTES = [1, 5, 15, 30, 60, 120, 240, 480, 480];

export const driveRetryMinutes = (tries: number): number | null => RETRY_MINUTES[tries - 1] ?? null;

export const canRetryDrive = (copy: DriveCopy) => copy.status === "failed" || (copy.status === "waiting" && copy.problem !== "");

export const driveCopyMoving = (copy: DriveCopy) => copy.status === "running" || (copy.status === "waiting" && copy.problem === "");

export function driveCopyLabel(copy: DriveCopy): string {
  if (copy.status === "done") return "In Drive";
  if (copy.status === "failed") return "Not in Drive";
  if (copy.status === "paused") return "Not in Drive yet, Drive is off for this customer";
  if (copy.status === "running") return "Copying to Drive";
  return copy.problem ? "Waiting for Drive, will try again" : "Waiting for Drive";
}

export function driveFolderLabel(copy: DriveCopy): string {
  if (copy.status === "failed") return "Drive folder not updated";
  if (copy.status === "done") return "Drive folder up to date";
  if (copy.status === "paused") return "Drive folder not updated, Drive is off for this customer";
  return copy.problem && copy.status === "waiting" ? "Drive folder not updated yet, will try again" : "Updating the Drive folder";
}

export const toDriveCopy = (job: { status: string; lastError: string } | null): DriveCopy | null =>
  job && { status: job.status as DriveCopyStatus, problem: job.lastError };
