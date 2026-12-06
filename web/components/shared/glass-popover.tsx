"use client";

import { useContext, type ComponentProps, type ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { GlassPopupAnchor, GlassPopupContext, GlassPopupSurface, useGlassPopup } from "@/components/liquid-glass/glass-popup";
import { cn } from "@/lib/utils";

// Liquid Glass popover for small triggers (a calendar icon, a colour swatch, a "Columns" button).
// Same parts as the app's shadcn Popover (Popover / PopoverTrigger / PopoverContent), so a file can swap its import.
// The trigger keeps its own look at rest; on open the panel pours out of it as glass on a neck
// (the kit's GlassPopup "stretch" opening, the same motion as the PDF menu on Quotes rows).

export function GlassPop({ children, ...props }: { children?: ReactNode } & Omit<ComponentProps<typeof Popover>, "children">) {
  const popup = useGlassPopup({ opening: "stretch" });
  return (
    <Popover {...props}>
      <GlassPopupContext.Provider value={popup}>{children}</GlassPopupContext.Provider>
    </Popover>
  );
}

export function GlassPopTrigger({ className, children, ...props }: { className?: string; children?: ReactNode } & Omit<ComponentProps<typeof PopoverTrigger>, "className" | "children" | "render">) {
  const popup = useContext(GlassPopupContext);
  return (
    <PopoverTrigger
      data-glass-host=""
      // The glass on the trigger only shows while the panel is open, so at rest it looks as before.
      className={cn("relative isolate [&:not([aria-expanded=true])>canvas]:opacity-0", className)}
      {...props}
    >
      {popup && <GlassPopupAnchor popup={popup} />}
      {children}
    </PopoverTrigger>
  );
}

export function GlassPopContent({
  className,
  children,
  align = "center",
  sideOffset = 10,
  ...props
}: { className?: string; children?: ReactNode; align?: "start" | "center" | "end"; sideOffset?: number } & Omit<ComponentProps<typeof PopoverContent>, "className" | "children" | "render" | "align" | "sideOffset">) {
  const popup = useContext(GlassPopupContext);
  return (
    <PopoverContent
      data-glass-popup=""
      data-glass-skip=""
      align={align}
      sideOffset={sideOffset}
      className={cn("z-50 max-w-[calc(100vw-1rem)] rounded-2xl text-sm font-body text-grey-900 outline-none", className)}
      {...props}
    >
      {popup && <GlassPopupSurface popup={popup} />}
      {/* A menu or select inside the panel is not this panel's anchor. */}
      <GlassPopupContext.Provider value={null}>
        <div data-glass-list="">{children}</div>
      </GlassPopupContext.Provider>
    </PopoverContent>
  );
}
