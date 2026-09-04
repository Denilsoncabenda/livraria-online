/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // Remove cabeçalho X-Powered-By: Next.js para dificultar reconhecimento de stack
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.blob.vercel-storage.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "lh4.googleusercontent.com",
      },
    ],
  },
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    config.resolve.alias.encoding = false;
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN", // Permite renderizar iframe do leitor no mesmo domínio e bloqueia clickjacking externo
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff", // Impede que navegadores adivinhem o MIME-type de arquivos
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // Next.js requer unsafe-eval e unsafe-inline para HMR em dev e hydration em prod
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://accounts.google.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              // Permite imagens do próprio domínio, blobs (leitor de PDF), data URIs e avatares do Google
              "img-src 'self' data: blob: https://lh3.googleusercontent.com https://lh4.googleusercontent.com https://*.blob.vercel-storage.com",
              "font-src 'self' https://fonts.gstatic.com",
              // Permite chamadas à própria API e ao Google OAuth
              "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com",
              "frame-src https://accounts.google.com",
              // Bloqueia que esta página seja embebida noutros sites (anti-clickjacking)
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self' https://accounts.google.com",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
