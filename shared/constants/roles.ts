export type RoleKey = "super-admin" | "admin" | "staff";

export type Role = {
  key: RoleKey;
  label: string;
  permissions: string[];
};

export const roles: Role[] = [
  {
    key: "super-admin",
    label: "Super Admin",
    permissions: [
      "Full access to every module",
      "Manage billing, credits, and org settings",
      "Add, remove, and change roles for any user",
    ],
  },
  {
    key: "admin",
    label: "Admin",
    permissions: [
      "Manage CRM, quotes, purchase orders, and templates",
      "Invite users and assign non-admin roles",
      "No access to billing or credits",
    ],
  },
  {
    key: "staff",
    label: "Staff",
    permissions: [
      "Create and manage day-to-day CRM, quotes, and orders",
      "No access to billing, org settings, or user management",
    ],
  },
];

export function getRole(key: RoleKey) {
  return roles.find((r) => r.key === key);
}

export const roleKeys = roles.map((r) => r.key) as [RoleKey, ...RoleKey[]];
