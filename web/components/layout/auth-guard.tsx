"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCurrentUser, useSessionResolved } from "@/lib/session";

const CHANGE_PASSWORD_PATH = "/account/change-password";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();
  const resolved = useSessionResolved();
  const mustChange = !!user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH;

  useEffect(() => {
    if (!resolved) return;
    if (!user.id) {
      router.replace("/sign-in");
    } else if (mustChange) {
      router.replace(CHANGE_PASSWORD_PATH);
    }
  }, [resolved, user.id, mustChange, router]);

  if (!resolved || !user.id || mustChange) return null;
  return <>{children}</>;
}
