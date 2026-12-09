"use client";

import { useContext, type ButtonHTMLAttributes } from "react";
import { GlassDropdownMenuTrigger } from "@/components/liquid-glass/glass-dropdown-menu";
import { GlassPopupAnchor, GlassPopupContext } from "@/components/liquid-glass/glass-popup";
import { cn } from "@/lib/utils";

export function GlassIconMenuTrigger({ className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const popup = useContext(GlassPopupContext);
  return (
    <GlassDropdownMenuTrigger asChild>
      <button
        type="button"
        data-glass-host=""
        className={cn(
          "relative isolate rounded-md p-1.5 text-grey-400 transition-colors hover:bg-light-600! hover:text-primary",
          "[&:not([aria-expanded=true])>canvas]:opacity-0",
          className
        )}
        {...props}
      >
        {popup && <GlassPopupAnchor popup={popup} />}
        {children}
      </button>
    </GlassDropdownMenuTrigger>
  );
}
