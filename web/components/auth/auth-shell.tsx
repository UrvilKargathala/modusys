import { AuthShowcasePanel } from "@/components/auth/auth-showcase-panel";
import { BrandLogo } from "@/components/shared/brand-logo";
import { SantaHat } from "@/components/festive/santa-hat";
import { SeasonGreeting } from "@/components/festive/season-greeting";
import { Snowfall } from "@/components/festive/snowfall";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full">
      <div className="flex w-full flex-col items-center justify-center bg-light px-4 py-10 lg:w-1/2 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center gap-1 text-center">
            <div className="relative mb-1">
              <BrandLogo layout="stacked" className="h-20 text-primary" />
              <SantaHat className="-top-4 left-[34px] w-8" />
            </div>
            <span className="text-sm font-body text-grey-400">Modular Business Platform</span>
            <SeasonGreeting className="mt-2" />
          </div>

          <div className="mt-2">{children}</div>
        </div>
      </div>

      <AuthShowcasePanel />
      <Snowfall />
    </div>
  );
}
