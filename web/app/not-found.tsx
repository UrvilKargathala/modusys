"use client";

import { SearchX } from "lucide-react";
import { BrandSymbol } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";

// Any URL that doesn't exist (old bookmark, mistyped or deleted link). Same
// card as the "Something went wrong" screen (components/shared/error-screen).
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-light p-4">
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
    </div>
  );
}
