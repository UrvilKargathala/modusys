"use client";

import { usePathname } from "next/navigation";

// Page-open motion for every page in the app: when the page changes, the title glides in from the left and
// the page's blocks (and the cards in its grids) fade and rise in one after another. Styles: .page-enter in globals.css.
// Keyed on the path, so it plays on each new page but not when only the URL's ?query changes (tabs, filters).
export function PageEnter({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
