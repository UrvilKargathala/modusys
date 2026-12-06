"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, AlertTriangle, Moon, Sun, Contact, Download, DraftingCompass, Factory, FileText, IndianRupee, KeyRound, Landmark, LogOut, UserRound, ScanLine, ShoppingCart, UserCog, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatInr } from "@/lib/format";
import { MOCK_CREDITS_BALANCE, MOCK_CREDITS_TOTAL } from "@shared/mock/credits";
import { navigationItems, administrationItems, attendanceItems, payrollItems, canSeeNav, navActive, type NavItem } from "@/lib/nav";
import { AttendanceHealthDot } from "@/components/attendance/health-dot";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getRole } from "@shared/constants/roles";
import { pwaInstallStore, usePwaInstall, isStandalone } from "@/lib/store/pwa-install-store";
import { useCurrentUser, signOut } from "@/lib/session";
import { useOwnFactory } from "@/lib/store/quote-template-store";
import { GlobalSearch } from "@/components/layout/global-search";
import { NotificationPanel } from "@/components/layout/notification-panel";
import { BrandLogo, BrandSymbol } from "@/components/shared/brand-logo";
import { useNotificationRows } from "@/components/layout/use-notification-rows";
import { useNavAttention, badgeFor } from "@/lib/nav-badges";
import { useTheme } from "@/lib/theme";
import { NavPill } from "@/components/layout/nav-pill";

// The desktop navigation: a left sidebar that collapses to icons and expands again. Groups (the order stages, Masters, Attendance, Admin) open
// as a list when expanded, and as a pop-out menu beside the icon when collapsed. The mobile bottom bar is separate.
type Entry = { kind: "link"; item: NavItem } | { kind: "group"; label: string; icon: LucideIcon; items: NavItem[] };

const GROUP_ICON: Record<string, LucideIcon> = { Quotes: FileText, Purchase: ShoppingCart, "Production Planning": DraftingCompass, "Manufacturing & Dispatch": Factory, Masters: Contact, Accounts: Landmark };
const STORAGE_KEY = "sidebar-collapsed";

export function Sidebar() {
  const pathname = usePathname();
  const user = useCurrentUser();
  const ownFactory = useOwnFactory();
  const [collapsed, setCollapsed] = useState(false);
  // The group the user opened or closed by hand, valid for the page it was done on; otherwise only the group holding the current page is open.
  const [choice, setChoice] = useState<{ label: string | null; path: string } | null>(null);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {}
  }, []);
  // Ctrl/Cmd + B collapses and expands the sidebar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const toggle = () => {
    // Start the menu from the top after collapsing/expanding (the active page is then scrolled into view).
    requestAnimationFrame(() => document.querySelector("aside nav")?.scrollTo({ top: 0 }));
    setCollapsed((c) => {
      try {
        localStorage.setItem(STORAGE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  };

  const isActive = (href: string) => navActive(pathname, navigationItems.find((i) => i.href === href) ?? { href });
  const visible = navigationItems.filter((i) => canSeeNav(i, user.role, ownFactory));
  const entries: Entry[] = [];
  for (const item of visible) {
    if (item.group) {
      if (entries.some((e) => e.kind === "group" && e.label === item.group)) continue;
      entries.push({ kind: "group", label: item.group, icon: GROUP_ICON[item.group] ?? item.icon, items: visible.filter((x) => x.group === item.group) });
    } else entries.push({ kind: "link", item });
  }
  const attendance = attendanceItems.filter((i) => canSeeNav(i, user.role));
  if (attendance.length) entries.push({ kind: "group", label: "Attendance", icon: ScanLine, items: attendance });
  const payroll = payrollItems.filter((i) => canSeeNav(i, user.role));
  if (payroll.length) entries.push({ kind: "group", label: "Payroll", icon: IndianRupee, items: payroll });
  const admin = administrationItems.filter((i) => canSeeNav(i, user.role));
  if (admin.length) entries.push({ kind: "group", label: "Admin", icon: UserCog, items: admin });

  const activeGroup = entries.flatMap((e) => (e.kind === "group" && e.items.some((m) => isActive(m.href)) ? [e.label] : []))[0];
  const isGroupOpen = (label: string) => (choice && choice.path === pathname ? choice.label === label : label === activeGroup);

  const router = useRouter();
  const { rows: notificationRows, markAllRead } = useNotificationRows();
  const roleLabel = user.role === "no-role" ? "" : getRole(user.role)?.label ?? user.role;
  const { variant: pwaVariant } = usePwaInstall();
  const handleSignOut = async () => {
    await signOut();
    router.push("/sign-in");
  };
  // Sections, each under a small heading: Overview (Dashboard, CRM), Orders (quotes to dispatch), Records (masters, accounts,
  // templates) and Team (attendance, payroll, admin).
  const entryKey = (e: Entry) => (e.kind === "link" ? e.item.label : e.label);
  const SECTION_OF: Record<string, string> = {
    Dashboard: "Overview", CRM: "Overview",
    Quotes: "Orders", Purchase: "Orders", "Production Planning": "Orders", "Manufacturing & Dispatch": "Orders",
    Masters: "Records", Accounts: "Records", Templates: "Records",
    Attendance: "Team", Payroll: "Team", Admin: "Team",
  };
  const sections = ["Overview", "Orders", "Records", "Team"].map((name) => ({ name, entries: entries.filter((e) => (SECTION_OF[entryKey(e)] ?? "Records") === name) })).filter((x) => x.entries.length);

  // Counts that need attention: overdue tasks on CRM, drafts on Draft Quotes, pending POs on Purchase Orders.
  const attention = useNavAttention();
  const [theme, toggleTheme] = useTheme();
  const entryBadge = (e: Entry) => (e.kind === "link" ? badgeFor(e.item.href, attention) : e.items.reduce((n, m) => n + badgeFor(m.href, attention), 0));
  const badge = (n: number, onActive = false) =>
    n > 0 ? (
      <span className={cn("ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-number font-semibold", onActive ? "bg-white text-orange" : "bg-orange text-white")}>
        {n > 99 ? "99+" : n}
      </span>
    ) : null;
  // Collapsed: a small orange dot on the icon instead of the number.
  const dotOn = (n: number) => (n > 0 ? <span aria-hidden className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-orange ring-2 ring-card" /> : null);

  // A light card: the active page is a bold blue pill with white text, the rest are plain grey.
  const row = (active: boolean) =>
    cn(
      // The blue pill behind the active row is one shared element (NavPill) that slides between rows; the text turns
      // white just after it arrives.
      "relative z-[1] flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-body transition-colors duration-200",
      active ? "font-semibold text-white delay-100" : "font-medium text-grey-600 hover:bg-light-600 hover:text-grey-900",
      collapsed && "justify-center px-0 py-[7px]"
    );

  const label = (text: string) =>
    collapsed ? <div className="mx-3 my-1 h-px bg-grey-100" /> : <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-grey-400">{text}</p>;

  const renderEntry = (e: Entry) => {
    if (e.kind === "link") {
      const Icon = e.item.icon;
      return (
        <Link key={e.item.href} href={e.item.href} title={collapsed ? e.item.label : undefined} data-nav-active={isActive(e.item.href) || undefined} className={row(isActive(e.item.href))}>
          <Icon className="h-[18px] w-[18px] shrink-0" />
          {!collapsed && <span className="truncate">{e.item.label}</span>}
          {collapsed ? dotOn(entryBadge(e)) : badge(entryBadge(e), isActive(e.item.href))}
        </Link>
      );
    }
    const Icon = e.icon;
    const groupActive = e.items.some((m) => isActive(m.href));
    const dot = e.label === "Attendance" && user.role === "super-admin" ? <AttendanceHealthDot /> : null;
    if (collapsed) {
      return (
        <DropdownMenu key={e.label}>
          <DropdownMenuTrigger title={e.label} data-nav-active={groupActive || undefined} className={row(groupActive)}>
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {dotOn(entryBadge(e))}
          </DropdownMenuTrigger>
          <DropdownMenuContent side="right" align="start" className="w-max min-w-52 rounded-xl">
            {e.items.map((m) => (
              <DropdownMenuItem key={m.href} render={<Link href={m.href} />} className={cn("flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm font-medium", isActive(m.href) && "bg-primary text-white hover:bg-primary hover:text-white focus:bg-primary focus:text-white")}>
                <m.icon className={cn("h-4 w-4 shrink-0", isActive(m.href) ? "text-white" : "text-grey-400")} />
                {m.label}
                {badge(badgeFor(m.href, attention), isActive(m.href))}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }
    const open = isGroupOpen(e.label);
    return (
      <div key={e.label} className="flex flex-col gap-1">
        <button type="button" onClick={() =>
            // Only one group stays open: opening a group closes the others.
            setChoice({ label: open ? null : e.label, path: pathname })
          } aria-expanded={open} data-nav-active={(groupActive && !open) || undefined} className={cn(row(groupActive && !open), "w-full", open && !groupActive && "bg-light-600 text-grey-900", open && groupActive && "bg-primary-transparent font-semibold text-primary")}>
          <Icon className="h-[18px] w-[18px] shrink-0" />
          <span className="flex flex-1 items-center gap-1.5 truncate text-left">
            {e.label}
            {dot}
          </span>
          {!open && badge(entryBadge(e), groupActive)}
          <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", open && "rotate-180")} />
        </button>
        {open && (
          <div className="sidebar-sub ml-[22px] flex flex-col gap-0.5 border-l border-grey-100 pl-3">
            {e.items.map((m) => (
              <Link key={m.href} href={m.href} data-nav-active={isActive(m.href) || undefined} className={cn("relative z-[1] flex items-center rounded-lg px-2 py-1.5 text-[13px] font-body transition-colors duration-200", isActive(m.href) ? "font-semibold text-white delay-100" : "font-medium text-grey-500 hover:bg-light-600 hover:text-grey-900")}>
                <span className="truncate">{m.label}</span>
                {badge(badgeFor(m.href, attention), isActive(m.href))}
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    // A light floating card on the left, with a gap around it.
    <aside className={cn("relative z-10 my-3 ml-3 hidden shrink-0 flex-col rounded-2xl border border-grey-100 bg-card/95 text-grey-700 shadow-[0_8px_30px_rgb(24_38_52/0.07)] backdrop-blur-xl transition-[width] duration-300 ease-out lg:flex", collapsed ? "w-[68px]" : "w-60")}>
      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title="Ctrl/Cmd + B"
        className="absolute -right-3 top-5 flex h-6 w-6 items-center justify-center rounded-full bg-card text-grey-600 shadow hover:text-grey-900"
      >
        {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
      </button>

      <div className={cn("flex items-center px-3 pt-3", collapsed ? "flex-col gap-2" : "justify-between pr-5")}>
        <Link href="/dashboard" className="flex items-center gap-2 px-1" aria-label="Modusys">
          {collapsed ? <BrandSymbol className="h-7 text-primary" /> : <BrandLogo className="h-6 text-grey-900" />}
        </Link>
        <div className={cn("flex items-center", collapsed && "flex-col")}>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Light theme" : "Dark theme"}
            className="flex h-9 w-9 items-center justify-center rounded-full text-grey-600 transition-colors hover:bg-light-600 hover:text-grey-900"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <NotificationPanel rows={notificationRows} onMarkAllRead={markAllRead} inSidebar />
        </div>
      </div>
      <div className="px-2 pb-1 pt-3">
        <GlobalSearch variant="row" collapsed={collapsed} />
        {/* Alert pill: overdue tasks, straight to the CRM task list. */}
        {attention.overdueTasks > 0 && (
          <Link
            href="/crm?tab=tasks"
            title={`${attention.overdueTasks} overdue task${attention.overdueTasks === 1 ? "" : "s"}`}
            className={cn(
              "mt-2 flex items-center gap-2 rounded-full bg-orange text-xs font-body font-semibold text-white shadow-[0_6px_16px_-6px_rgb(224_79_22/0.7)] transition-transform duration-200 hover:-translate-y-0.5",
              collapsed ? "mx-auto h-9 w-9 justify-center" : "px-3 py-1.5"
            )}
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
            {!collapsed && (
              <>
                <span className="flex-1 truncate">
                  {attention.overdueTasks} overdue task{attention.overdueTasks === 1 ? "" : "s"}
                </span>
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              </>
            )}
          </Link>
        )}
      </div>

      <nav className="relative flex flex-1 flex-col gap-0.5 overflow-y-auto px-2.5 pb-2">
        <NavPill watch={`${pathname}|${collapsed}|${choice?.label ?? ""}|${choice?.path ?? ""}`} />
        {sections.map((sec) => (
          <div key={sec.name} className="flex flex-col gap-0.5">
            {label(sec.name)}
            {sec.entries.map(renderEntry)}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-1 p-2">
        {/* Credits left: a dark card with the balance and a bar against the total. Red bar when under 20%. */}
        {(() => {
          const pct = Math.max(0, Math.min(100, (MOCK_CREDITS_BALANCE / MOCK_CREDITS_TOTAL) * 100));
          const low = pct < 20;
          return collapsed ? (
            <Link href="/credits" title={`Credits: ${formatInr(MOCK_CREDITS_BALANCE)} of ${formatInr(MOCK_CREDITS_TOTAL)}`} className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#182634] text-white dark:bg-[#22344a]">
              <Wallet className={cn("h-[18px] w-[18px]", low && "text-error-400")} />
            </Link>
          ) : (
            <Link href="/credits" className="flex flex-col gap-2 rounded-xl bg-[#182634] px-3.5 py-3 text-white dark:bg-[#22344a] transition-transform duration-200 hover:-translate-y-0.5">
              <div className="flex items-center justify-between text-[11px] font-body text-white/60">
                <span className="inline-flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" />Credits</span>
                <span>{Math.round(pct)}% left</span>
              </div>
              <span className="font-number text-xl font-semibold leading-none tracking-tight">{formatInr(MOCK_CREDITS_BALANCE)}</span>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={MOCK_CREDITS_TOTAL} aria-valuenow={MOCK_CREDITS_BALANCE} aria-label="Credits left" className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className={cn("bar-grow h-full rounded-full", low ? "bg-error" : "bg-[var(--sb-accent)]")} style={{ width: `${pct}%` }} />
              </div>
              <span className="text-[11px] font-body text-white/50">of <span className="font-number">{formatInr(MOCK_CREDITS_TOTAL)}</span></span>
            </Link>
          );
        })()}
        {/* The signed-in user: name and role, with Change Password, Install App and Sign out in its menu. */}
        <DropdownMenu>
          <DropdownMenuTrigger title={collapsed ? user.name || "Account" : undefined} className={cn("flex w-full items-center gap-3 rounded-xl border border-grey-100 bg-light-600 p-2 text-left transition-colors hover:bg-light-500", collapsed && "justify-center border-transparent bg-transparent p-1")}>
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarFallback className="bg-primary-transparent text-primary">
                <UserRound className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <>
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-sm font-body font-semibold text-grey-900">{user.name || "Not signed in"}</span>
                  <span className="truncate text-xs font-body text-grey-500">{roleLabel}</span>
                </span>
                <ChevronUp className="h-4 w-4 shrink-0 text-grey-400" />
              </>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="min-w-52 rounded-xl">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2.5 py-2 text-sm font-medium text-grey-700">{user.name || "Not signed in"}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {pwaVariant && !isStandalone() && (
                <DropdownMenuItem onClick={() => pwaInstallStore.show()} className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm">
                  <Download className="h-4 w-4 shrink-0 text-grey-400" />
                  Install App
                </DropdownMenuItem>
              )}
              <DropdownMenuItem render={<Link href="/account/change-password" />} className="flex items-center gap-2.5 whitespace-nowrap px-2.5 py-2 text-sm">
                <KeyRound className="h-4 w-4 shrink-0 text-grey-400" />
                Change Password
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <button type="button" onClick={handleSignOut} title={collapsed ? "Logout Account" : undefined} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-body font-medium text-grey-600 transition-colors hover:bg-error-transparent hover:text-error", collapsed && "justify-center px-0")}>
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {!collapsed && "Logout Account"}
        </button>
      </div>
    </aside>
  );
}
