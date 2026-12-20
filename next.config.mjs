const dev = process.env.NODE_ENV !== "production";
const policy = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  "media-src 'self' blob: https://*.supabase.co",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" +
    (dev ? " 'unsafe-eval'" : ""),
  "worker-src 'self' blob:",
  "connect-src 'self' data: blob: https://*.supabase.co" + (dev ? " ws:" : ""),
].join("; ");
export default {
  devIndicators: false,
  experimental: { cpus: 3 },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: Object.entries({
          "Content-Security-Policy": policy,
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
          "X-Frame-Options": "SAMEORIGIN",
        }).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};
