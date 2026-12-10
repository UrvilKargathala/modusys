import type { RoleKey } from "../constants/roles";

export type UserStatus = "active" | "invited" | "inactive";

export type OrgUser = {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  role: RoleKey | "no-role";
  lastActive: string;
  mustChangePassword?: boolean;
  passwordUpdatedAt?: string;
};
