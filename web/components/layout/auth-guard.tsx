"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser, useSessionResolved } from "@/lib/auth/session";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useCurrentUser();
  const resolved = useSessionResolved();

  useEffect(() => {
    if (resolved && !user.id) router.replace("/sign-in");
  }, [resolved, user.id, router]);

  if (!resolved || !user.id) return null;
  return <>{children}</>;
}
