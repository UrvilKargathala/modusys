"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser, useSessionResolved } from "@/lib/session";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, Lock, Loader2, UserRound } from "lucide-react";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { IconInput } from "@/components/auth/icon-input";
import { ForgotPasswordDialog } from "@/components/auth/forgot-password-dialog";
import { setSessionUser } from "@/lib/session";

const signInSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type SignInValues = z.infer<typeof signInSchema>;

export default function SignInPage() {
  const router = useRouter();
  const [forgotOpen, setForgotOpen] = useState(false);
  // If a session already exists (e.g. the user hit /sign-in from a bookmark
  // or via Back), skip straight to the app — matches the "already
  // authenticated" guard the auth-flow spec calls for.
  const currentUser = useCurrentUser();
  const sessionResolved = useSessionResolved();
  useEffect(() => {
    if (sessionResolved && currentUser.id) router.replace("/dashboard");
  }, [sessionResolved, currentUser.id, router]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    mode: "onChange",
  });

  const onSubmit = async (values: SignInValues) => {
    const res = await fetch("/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!res.ok) {
      // 429 = too many attempts: show the server's "try again in N minutes".
      const body = res.status === 429 ? ((await res.json().catch(() => null)) as { error?: string } | null) : null;
      setError("password", { message: body?.error ?? "Incorrect email or password" });
      return;
    }
    const { user } = await res.json();
    setSessionUser(user);
    // replace, not push — so Back doesn't return to the sign-in page.
    router.replace("/dashboard");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3">
        <Avatar className="h-16 w-16">
          <AvatarFallback className="bg-primary-transparent text-primary">
            <UserRound className="h-8 w-8" />
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col gap-1 text-center">
          <h1 className="font-heading text-xl font-semibold text-grey-900">Welcome back</h1>
          <p className="text-sm font-body text-grey-400">Sign in to access your dashboard</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        <IconInput
          icon={Mail}
          label="Email"
          type="email"
          autoComplete="username"
          placeholder="you@example.com"
          error={errors.email?.message}
          disabled={isSubmitting}
          {...register("email")}
        />
        <IconInput
          icon={Lock}
          label="Password"
          type="password"
          // Lets the browser fill (and, after a change, update) the saved password for this email.
          autoComplete="current-password"
          placeholder="••••••••"
          error={errors.password?.message}
          disabled={isSubmitting}
          {...register("password")}
        />

        <GlassButton
          type="submit"
          material="tinted"
          size="lg"
          disabled={isSubmitting}
          className="mt-1 w-full bg-[#288AB8] font-body font-semibold text-white"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in…
            </>
          ) : (
            "Sign In"
          )}
        </GlassButton>

        <button
          type="button"
          onClick={() => setForgotOpen(true)}
          className="text-center text-sm font-body text-grey-900 hover:underline"
        >
          Forgot your password?
        </button>
      </form>

      <ForgotPasswordDialog open={forgotOpen} onOpenChange={setForgotOpen} />
    </div>
  );
}
