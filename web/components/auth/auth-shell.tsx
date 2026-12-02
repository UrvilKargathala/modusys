import { AuthShowcasePanel } from "@/components/auth/auth-showcase-panel";
import { BrandLogo } from "@/components/shared/brand-logo";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full">
      <div className="flex w-full flex-col items-center justify-center bg-light px-4 py-10 lg:w-1/2 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center gap-1 text-center">
            <BrandLogo layout="stacked" className="mb-1 h-20 text-primary" />
            <span className="text-sm font-body text-grey-400">Modular Business Platform</span>
          </div>

          {/* No Sign Up: accounts are created by the Super Admin (Users > Invite). */}
          <div className="mt-2">{children}</div>
        </div>
      </div>

      <AuthShowcasePanel />
    </div>
  );
}
