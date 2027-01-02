"use client";

import { Download, Moon, Snowflake } from "lucide-react";
import { AccountCard, SettingRow } from "@/components/account/parts";
import { ComputerAlertsRow } from "@/components/layout/computer-alerts-row";
import { Button } from "@/components/ui/button";
import { useSnow } from "@/lib/layout/snow";
import { useTheme } from "@/lib/layout/theme";
import { isStandalone, pwaInstallStore, usePwaInstall } from "@/lib/store/pwa-install-store";
import { cn } from "@/lib/utils";

function Switch({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-primary" : "bg-grey-200")}>
      <span className={cn("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform", on && "translate-x-4")} />
    </button>
  );
}

export function Preferences() {
  const [theme, toggleTheme] = useTheme();
  const snow = useSnow();
  const { variant } = usePwaInstall();

  return (
    <AccountCard title="Preferences">
      <p className="-mt-3 text-xs font-body text-grey-500">Saved on this device only.</p>
      <SettingRow icon={<Moon className="h-[18px] w-[18px]" />} title="Dark theme" hint="Use dark colours across modusys.">
        <Switch on={theme === "dark"} label="Dark theme" onClick={toggleTheme} />
      </SettingRow>
      {snow.inSeason && (
        <SettingRow icon={<Snowflake className="h-[18px] w-[18px]" />} title="Festive effects" hint="Snow and lights during the season.">
          <Switch on={snow.on} label="Festive effects" onClick={snow.toggle} />
        </SettingRow>
      )}
      {variant && !isStandalone() && (
        <SettingRow icon={<Download className="h-[18px] w-[18px]" />} title="Install app" hint="Open modusys from your home screen or desktop.">
          <Button type="button" variant="outline" onClick={() => pwaInstallStore.show()}>Install App</Button>
        </SettingRow>
      )}
      <div className="-mx-4 -mb-4 empty:hidden">
        <ComputerAlertsRow />
      </div>
    </AccountCard>
  );
}
