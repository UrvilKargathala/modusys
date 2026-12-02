import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// The repo root holds web/, backend/, shared/ and mobile/. The website is built
// from here, but the one .env.local file lives at the repo root. Next.js has
// already loaded env files from web/ (there are none) and caches that, so
// force a reload from the root. Real environment variables (Coolify) always win.
const repoRoot = path.resolve(__dirname, "..");
loadEnvConfig(repoRoot, process.env.NODE_ENV !== "production", console, true);

// UniFi Access controller uses a self-signed certificate
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// Browser protections sent with every response.
// - SAMEORIGIN: other sites can't put the app in a hidden frame (clickjacking).
// - HSTS: browsers always use HTTPS. No includeSubDomains, so other subdomains
//   are unaffected. Browsers ignore it on plain-http localhost.
// - CSP is report-only for now: it blocks nothing, the browser console lists
//   what it would block. Make it enforcing once the console is clean.
const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  {
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https:",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // backend/ and shared/ sit next to web/, so build from the repo root.
  turbopack: { root: repoRoot },
  outputFileTracingRoot: repoRoot,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
