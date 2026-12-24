import Link from "next/link";
import { BrandLogo } from "@/components/shared/brand-logo";
import { COMPANY } from "@/lib/site/company";

const FOCUS = "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white font-body text-grey-700">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link href="/" className={FOCUS} aria-label="Modusys home">
          <BrandLogo className="h-7 text-primary sm:h-8" />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-5 text-sm sm:gap-7">
          <Link href="/support" className={`${FOCUS} py-2 text-grey-700 hover:text-primary`}>
            Support
          </Link>
          <Link
            href="/sign-in"
            className="rounded-lg border border-grey-200 px-4 py-2 text-grey-900 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Sign in
          </Link>
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-grey-100">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-grey-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            {COMPANY.name}, {COMPANY.city}
          </p>
          <nav aria-label="Footer" className="flex gap-6">
            <Link href="/support" className={`${FOCUS} py-1 hover:text-primary`}>
              Support
            </Link>
            <Link href="/privacy" className={`${FOCUS} py-1 hover:text-primary`}>
              Privacy policy
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
