import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // The keychain designer's geometry engine (WebAssembly) and fonts, used by the server-side design check.
  serverExternalPackages: ["manifold-3d"],
  outputFileTracingIncludes: { "/api/designer/designs": ["./public/designer/fonts/*.woff", "./public/designer/art/*.json", "./node_modules/manifold-3d/manifold.wasm"] },
  partialPrefetching: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
