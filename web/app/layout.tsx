import type { Metadata, Viewport } from "next";
import { THEME_BOOT_SCRIPT } from "@/lib/theme-boot";
import "./globals.css";
import { fontClassName, fontStyle } from "./app-fonts";
import { Providers } from "@/components/providers";
import { Analytics } from "@vercel/analytics/react";
import { PWAInstallPrompt } from "@/components/pwa/pwa-install-prompt";
import { ToastViewport } from "@/components/shared/toast-viewport";
import { GlassToaster } from "@/components/liquid-glass/glass-toast";
import { AskDialogHost } from "@/components/shared/ask-dialog-host";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";

const BRAND = "#288AB8";

export const metadata: Metadata = {
  title: {
    default: "Modusys",
    template: "%s | Modusys",
  },
  description: "The Furn Enterprise — B2B modular kitchen & furniture platform",
  manifest: "/manifest.json?v=2",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Modusys",
  },
  icons: {
    icon: "/icons/icon-192.png?v=2",
    apple: "/icons/icon-192.png?v=2",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: BRAND,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fontClassName} h-full antialiased`}
      style={fontStyle}
      suppressHydrationWarning
    >
      <head>
        {/* Dark theme before first paint (see lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning className="min-h-full flex flex-col font-body">
        <Providers>{children}</Providers>
        {/* One toast area for every page (app, sign-in, PDFs). */}
        <ToastViewport />
        <GlassToaster />
        {/* The app's own confirm / text popups (ask.confirm, ask.text) in place of the browser's. */}
        <AskDialogHost />
        <PWAInstallPrompt />
        <ServiceWorkerRegister />
        <Analytics />
      </body>
    </html>
  );
}
