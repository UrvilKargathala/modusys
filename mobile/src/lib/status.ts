import { statusConfig as sharedStatus, type StatusKey } from '@shared/status';
import { colors } from '../theme/tokens';

export type { StatusKey };

const badgeColours: Record<StatusKey, { color: string; bg: string }> = {
  draft: { color: colors.grey, bg: colors.greyTint },
  approved: { color: colors.success, bg: colors.successTint },
  'in-procurement': { color: colors.indigo, bg: colors.indigoTint },
  'in-production': { color: colors.warningText, bg: colors.warningTint },
  manufacturing: { color: colors.orange, bg: colors.orangeTint },
  dispatched: { color: colors.cyan, bg: colors.cyanTint },
  installation: { color: colors.cyan, bg: colors.cyanTint },
  completed: { color: colors.teal, bg: colors.tealTint },
  cancelled: { color: colors.error, bg: colors.errorTint },
};

export const statusConfig = Object.fromEntries(
  (Object.keys(badgeColours) as StatusKey[]).map((key) => [key, { label: sharedStatus[key].label, ...badgeColours[key] }]),
) as Record<StatusKey, { label: string; color: string; bg: string }>;

export function isStatusKey(value: string): value is StatusKey {
  return value in statusConfig;
}

export type AttendanceKey = 'FULL_DAY' | 'HALF_DAY' | 'IN_PROGRESS' | 'late' | 'leave' | 'absent' | 'no-checkout';

export const attendanceConfig: Record<AttendanceKey, { label: string; color: string; bg: string }> = {
  FULL_DAY: { label: 'Full Day', color: colors.success, bg: colors.successTint },
  HALF_DAY: { label: 'Half Day', color: colors.orange, bg: colors.orangeTint },
  IN_PROGRESS: { label: 'In Progress', color: colors.cyan, bg: colors.cyanTint },
  late: { label: 'Late', color: colors.warningText, bg: colors.warningTint },
  leave: { label: 'Leave', color: colors.indigo, bg: colors.indigoTint },
  absent: { label: 'Absent', color: colors.error, bg: colors.errorTint },
  'no-checkout': { label: 'No check-out', color: colors.error, bg: colors.errorTint },
};

export type LeaveStatusKey = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export const leaveStatusConfig: Record<LeaveStatusKey, { label: string; color: string; bg: string }> = {
  PENDING: { label: 'Pending', color: colors.warningText, bg: colors.warningTint },
  APPROVED: { label: 'Approved', color: colors.success, bg: colors.successTint },
  REJECTED: { label: 'Rejected', color: colors.error, bg: colors.errorTint },
  CANCELLED: { label: 'Cancelled', color: colors.grey, bg: colors.greyTint },
};
export function isLeaveStatusKey(value: string): value is LeaveStatusKey {
  return value in leaveStatusConfig;
}

export function isAttendanceKey(value: string): value is AttendanceKey {
  return value in attendanceConfig;
}
