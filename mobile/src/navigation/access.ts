const ADMIN_UP = ['admin', 'super-admin'];
const SUPER = ['super-admin'];

export const screenRoles = {
  Dashboard: SUPER,
  QuoteFigures: ADMIN_UP,
  LeaveApprovals: SUPER,
} as const;

export function canSee(screen: keyof typeof screenRoles, role: string): boolean {
  return (screenRoles[screen] as readonly string[]).includes(role);
}
