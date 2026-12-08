"use client";

import { useEffect } from "react";
import { SearchX } from "lucide-react";
import { BrandSymbol } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";

type StackGame = { mount: () => () => void };
declare global {
  interface Window {
    ModusysStackGame?: StackGame;
  }
}

// Any URL that doesn't exist (old bookmark, mistyped or deleted link). Same
// card as the "Something went wrong" screen, plus the offline page's waiting
// game "Module Stack" (public/offline-game.js, shared so there is one game).
export default function NotFound() {
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    const start = () => {
      if (!cancelled && window.ModusysStackGame) stop = window.ModusysStackGame.mount();
    };
    if (window.ModusysStackGame) start();
    else {
      const s = document.createElement("script");
      s.src = "/offline-game.js";
      s.onload = start;
      document.body.appendChild(s);
    }
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-light p-4 py-8">
      <BrandSymbol className="h-10 text-primary" title="Modusys" />
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border border-grey-100 bg-white p-6 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-transparent">
          <SearchX className="h-6 w-6 text-primary" />
        </div>
        <div className="flex flex-col gap-1">
          <p className="font-number text-sm font-semibold text-grey-400">404</p>
          <h1 className="font-heading text-xl font-semibold text-grey-900">Page not found</h1>
          <p className="font-body text-sm text-grey-500">
            This link is wrong, old, or the page has been removed. Check the address, or go back to where you were.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => (window.location.href = "/dashboard")}>Go to dashboard</Button>
          <Button
            variant="outline"
            onClick={() => (window.history.length > 1 ? window.history.back() : (window.location.href = "/dashboard"))}
          >
            Go back
          </Button>
        </div>
      </div>

      <div className="w-full max-w-md overflow-hidden rounded-xl border border-grey-100 bg-white">
        <div className="flex items-center justify-between px-4 pt-3 text-xs font-body text-grey-500">
          <span className="font-medium text-grey-700">Module Stack</span>
          <span>
            Score <b id="game-score" className="text-grey-900">0</b> · Best <b id="game-best" className="text-grey-900">0</b>
          </span>
        </div>
        <canvas
          id="offline-game"
          className="block h-64 w-full touch-none select-none"
          aria-label="Module Stack: tap or press Space to place each cabinet on the stack"
        />
        <p id="game-hint" className="px-4 pb-3 text-xs font-body text-grey-400">
          Lost? Build something. Tap (or press Space) to place each cabinet.
        </p>
      </div>
    </div>
  );
}
