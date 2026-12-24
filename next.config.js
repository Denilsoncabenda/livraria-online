/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    outputFileTracingExcludes: {
      "/**": [
        "./storage/**/*",
        "./public/uploads/**/*",
        "./public/images/1103874558716434362.jpeg",
        "./public/images/2.jpeg",
        "./public/images/23784704278150802.jpeg",
        "./public/images/3.jpeg",
        "./public/images/4.jpeg",
        "./public/images/735705289180119823.jpeg",
      ],
    },
  },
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
    const isProduction = process.env.NODE_ENV === "production";
    const securityHeaders = [
      {
        key: "X-DNS-Prefetch-Control",
        value: "on",
      },
      ...(isProduction
        ? [
            {
              key: "Strict-Transport-Security",
              value: "max-age=63072000; includeSubDomains; preload",
            },
          ]
        : []),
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
          // Next.js requer unsafe-eval e unsafe-inline para HMR em dev e hydration em prod;
          // cdnjs.cloudflare.com é necessário apenas para o worker do react-pdf em BookReader.tsx
          "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://accounts.google.com https://cdnjs.cloudflare.com",
          "worker-src 'self' blob: https://cdnjs.cloudflare.com",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          // Permite imagens do próprio domínio, blobs (leitor de PDF), data URIs e avatares do Google
          "img-src 'self' data: blob: https://lh3.googleusercontent.com https://lh4.googleusercontent.com https://*.blob.vercel-storage.com",
          "font-src 'self' https://fonts.gstatic.com",
          // Permite chamadas à própria API, blobs do leitor PDF e Google OAuth
          "connect-src 'self' blob: https://vercel.com https://*.blob.vercel-storage.com https://accounts.google.com https://oauth2.googleapis.com",
          // Permite o iframe do leitor PDF (blob: / mesmo domínio) e Google OAuth
          "frame-src 'self' blob: https://accounts.google.com",
          "object-src 'self' blob:",
          // Permite embedding apenas no próprio domínio (alinhado com X-Frame-Options: SAMEORIGIN)
          "frame-ancestors 'self'",
          "base-uri 'self'",
          "form-action 'self' https://accounts.google.com",
        ].join("; "),
      },
    ];

    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

module.exports = nextConfig;
