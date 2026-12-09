"use client";

import { useContext, type ComponentProps, type ReactNode } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { GlassPopupAnchor, GlassPopupContext, GlassPopupSurface, useGlassPopup } from "@/components/liquid-glass/glass-popup";
import { cn } from "@/lib/utils";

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
      <GlassPopupContext.Provider value={null}>
        <div data-glass-list="">{children}</div>
      </GlassPopupContext.Provider>
    </PopoverContent>
  );
}
