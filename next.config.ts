import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Wie bei TeamPayer, aber die Kamera ist für die eigene Seite erlaubt (Barcode-Scan).
// Passkeys (publickey-credentials-*) werden bewusst nicht gesperrt.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" +
      (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "") +
      "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; " +
      "connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // next/image wird nicht benutzt. Damit antwortet auch /_next/image nicht (dort gab es DoS-Lücken).
  images: { unoptimized: true },
  serverExternalPackages: ["pg", "sharp"],
  outputFileTracingIncludes: { "/*": ["./drizzle/**/*"] },
  // Der Container ist schreibgeschützt: kein Seiten-Cache auf die Platte
  experimental: { isrFlushToDisk: false, serverActions: { bodySizeLimit: "12mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
