"use client";

import { useContext, type CSSProperties, type ReactNode } from "react";
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/react/menu";
import { GlassPopupAnchor, GlassPopupContext, GlassPopupSurface, useGlassPopup } from "@/components/liquid-glass/glass-popup";
import { cn } from "@/lib/utils";

// Liquid Glass drop-in for the shadcn DropdownMenu (same part names and the props this app uses:
// className / style / aria-label / title on the trigger, align + className on the content, onClick + className on items).
// A file switches by changing its import to "@/components/shared/glass-dropdown".
// The trigger keeps its own look at rest; on open the list pours out of it as glass on a neck
// (the kit's GlassPopup "stretch" opening, as on the Quotes PDF menu).

export function DropdownMenu({ children }: { children?: ReactNode }) {
  const popup = useGlassPopup({ opening: "stretch" });
  return (
    <Menu>
      <GlassPopupContext.Provider value={popup}>{children}</GlassPopupContext.Provider>
    </Menu>
  );
}

export function DropdownMenuTrigger({
  className,
  style,
  children,
  ...props
}: { className?: string; style?: CSSProperties; children?: ReactNode; "aria-label"?: string; title?: string; disabled?: boolean }) {
  const popup = useContext(GlassPopupContext);
  return (
    <MenuTrigger
      data-glass-host=""
      // The glass on the trigger only shows while the list is open.
      className={cn("relative isolate [&:not([aria-expanded=true])>canvas]:opacity-0", className)}
      style={style}
      {...props}
    >
      {popup && <GlassPopupAnchor popup={popup} />}
      {children}
    </MenuTrigger>
  );
}

export function DropdownMenuContent({
  className,
  children,
  align = "center",
  sideOffset = 10,
}: {
  className?: string;
  children?: ReactNode;
  align?: "start" | "center" | "end";
  sideOffset?: number;
}) {
  const popup = useContext(GlassPopupContext);
  return (
    <MenuContent
      data-glass-popup=""
      data-glass-skip=""
      align={align}
      sideOffset={sideOffset}
      className={cn("group/glass z-50 min-w-40 rounded-2xl p-1.5 text-sm font-body text-grey-900 outline-none", className)}
    >
      {popup && <GlassPopupSurface popup={popup} />}
      <div data-glass-list="" className="flex flex-col">
        {children}
      </div>
    </MenuContent>
  );
}

export function DropdownMenuItem({
  className,
  children,
  onClick,
  disabled,
}: {
  className?: string;
  children?: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <MenuItem
      disabled={disabled}
      onSelect={onClick}
      className={cn(
        "relative flex min-h-9 cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/5 [&_svg]:shrink-0",
        className
      )}
    >
      {children}
    </MenuItem>
  );
}

export function DropdownMenuSeparator({ className }: { className?: string }) {
  return <MenuSeparator className={cn("mx-2.5 my-1 h-px shrink-0 bg-current/15", className)} />;
}

export function DropdownMenuGroup({ className, children }: { className?: string; children?: ReactNode }) {
  return <MenuGroup className={className}>{children}</MenuGroup>;
}

export function DropdownMenuLabel({ className, children }: { className?: string; children?: ReactNode }) {
  return <MenuGroupLabel className={cn("px-2.5 pb-1 pt-1.5 text-xs font-semibold text-grey-400", className)}>{children}</MenuGroupLabel>;
}
