import {
  LayoutDashboard,
  Users,
  FileText,
  ShoppingCart,
  Contact,
  Building2,
  UserCog,
  LayoutTemplate,
  Wallet,
  ScrollText,
  ScanLine,
  MapPin,
  CalendarOff,
  BarChart3,
  CheckSquare,
  Link2,
  FolderSync,
  type LucideIcon,
  ClipboardList,
  IdCard,
  CalendarDays,
  IndianRupee,
  Ruler,
  Hammer,
  Truck,
  Calculator,
  CircleCheck,
  CircleX,
  FilePen,
  Trash2,
  Store,
  Landmark,
  BookOpen,
  Tags,
  PieChart,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  roles?: string[];
  group?: string;
  alsoActive?: string[];
  factory?: boolean;
};

const ADMIN_UP = ["admin", "super-admin"];
const SUPER = ["super-admin"];

export function canSeeNav(item: NavItem, role: string, ownFactory = true): boolean {
  return (!item.roles || item.roles.includes(role)) && (ownFactory || !item.factory);
}

export const navigationItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, roles: SUPER },
  { label: "CRM", href: "/crm", icon: Users },
  { label: "All Quotes", href: "/quotes", icon: FileText, roles: ADMIN_UP, group: "Quotes" },
  { label: "Draft Quotes", href: "/quotes/draft", icon: FilePen, roles: ADMIN_UP, group: "Quotes" },
  { label: "Confirmed Quotes", href: "/quotes/confirmed", icon: CircleCheck, roles: ADMIN_UP, group: "Quotes" },
  { label: "Cancelled Quotes", href: "/quotes/cancelled", icon: CircleX, roles: ADMIN_UP, group: "Quotes" },
  { label: "Deleted Quotes", href: "/quotes/deleted", icon: Trash2, roles: ADMIN_UP, group: "Quotes" },
  { label: "Requirement Orders", href: "/procurement", icon: ClipboardList, roles: ADMIN_UP, group: "Purchase" },
  { label: "Purchase Orders", href: "/purchase-orders", icon: ShoppingCart, roles: ADMIN_UP, group: "Purchase", alsoActive: ["/direct-purchase-orders"] },
  { label: "Panel Calculator", href: "/calculator", icon: Calculator, roles: ADMIN_UP, group: "Purchase" },
  { label: "Proforma Invoices", href: "/proforma-invoices", icon: FileText, roles: ADMIN_UP, group: "Production Planning", factory: true },
  { label: "Production Work Order", href: "/proforma-invoices/production", icon: Ruler, roles: ADMIN_UP, group: "Production Planning", factory: true },
  { label: "Manufacturing", href: "/proforma-invoices/manufacturing", icon: Hammer, roles: ADMIN_UP, group: "Manufacturing & Dispatch", factory: true },
  { label: "Packing & Dispatch", href: "/proforma-invoices/packing", icon: Truck, roles: ADMIN_UP, group: "Manufacturing & Dispatch", factory: true },
  { label: "Customer Master", href: "/customers", icon: Contact, group: "Masters" },
  { label: "Architect Master", href: "/architects", icon: Building2, group: "Masters" },
  { label: "Vendor Master", href: "/vendors", icon: Store, roles: ADMIN_UP, group: "Masters" },
  { label: "Dealer Master", href: "/dealers", icon: Store, roles: ADMIN_UP, group: "Masters", factory: true },
  { label: "Dashboard", href: "/accounts", icon: Landmark, roles: SUPER, group: "Accounts" },
  { label: "Entries", href: "/accounts/entries", icon: BookOpen, roles: SUPER, group: "Accounts" },
  { label: "Reports", href: "/accounts/reports", icon: PieChart, roles: SUPER, group: "Accounts" },
  { label: "Account Heads", href: "/accounts/heads", icon: Tags, roles: SUPER, group: "Accounts" },
  { label: "Payment Accounts", href: "/accounts/payment-accounts", icon: Wallet, roles: SUPER, group: "Accounts" },
  { label: "Templates", href: "/templates", icon: LayoutTemplate, roles: ADMIN_UP },
];

export const attendanceItems: NavItem[] = [
  { label: "Dashboard", href: "/attendance/calendar", icon: CalendarDays, roles: SUPER },
  { label: "My Attendance", href: "/my-attendance", icon: MapPin },
  { label: "My Leaves", href: "/leaves", icon: CalendarOff },
  { label: "Team Attendance", href: "/attendance", icon: ScanLine, roles: SUPER },
  { label: "Leave Approvals", href: "/admin/leaves", icon: CheckSquare, roles: SUPER },
  { label: "Reports", href: "/attendance/reports", icon: BarChart3 },
];

export const payrollItems: NavItem[] = [
  { label: "Salary", href: "/attendance/payroll", icon: IndianRupee, roles: SUPER },
  { label: "Employees", href: "/attendance/employees", icon: IdCard, roles: SUPER },
];

export const administrationItems: NavItem[] = [
  { label: "User Management", href: "/users", icon: UserCog, roles: SUPER },
  { label: "Users ↔ Employees", href: "/admin/users-employees", icon: Link2, roles: SUPER },
  { label: "Google Drive", href: "/admin/drive", icon: FolderSync, roles: SUPER },
  { label: "Logs", href: "/admin/logs", icon: ScrollText, roles: SUPER },
];

export const mobileTabItems: NavItem[] = [
  navigationItems[0],
  navigationItems[1],
  { ...navigationItems[2], label: "Quotes" },
];

export const mobileMoreItems: NavItem[] = [...navigationItems.slice(3), ...attendanceItems, ...payrollItems];

const under = (pathname: string, h: string) => pathname === h || pathname.startsWith(`${h}/`);
export function navActive(pathname: string, item: Pick<NavItem, "href" | "alsoActive">): boolean {
  if (![item.href, ...(item.alsoActive ?? [])].some((h) => under(pathname, h))) return false;
  const all = [...navigationItems, ...attendanceItems, ...payrollItems, ...administrationItems];
  return !all.some((o) => o.href.startsWith(`${item.href}/`) && under(pathname, o.href));
}
