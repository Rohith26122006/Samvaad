import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "img.clerk.com" },
      { protocol: "https", hostname: "images.clerk.dev" },
    ],
  },
  webpack: (config) => {
    // Ably's prebuilt bundle contains "because clientOptions", which matches Next's
    // `/use client/` force-transpile regex and causes SWC to rewrite `(...args) => super(...args)`
    // into an invalid `super` inside a regular function.
    const ablyRegex = /[/\\]node_modules[/\\](?:ably|@ably)[/\\]/;
    for (const rule of config.module?.rules ?? []) {
      if (rule && typeof rule === "object" && Array.isArray(rule.oneOf)) {
        for (const one of rule.oneOf) {
          if (!one || typeof one !== "object" || !one.use) continue;
          const uses = Array.isArray(one.use) ? one.use : [one.use];
          const usesSwc = uses.some(
            (u: unknown) =>
              typeof u === "object" &&
              u !== null &&
              "loader" in u &&
              String((u as { loader: unknown }).loader).includes("next-swc-loader"),
          );
          if (usesSwc) {
            one.exclude = one.exclude
              ? Array.isArray(one.exclude)
                ? [...one.exclude, ablyRegex]
                : [one.exclude, ablyRegex]
              : ablyRegex;
          }
        }
      }
    }
    return config;
  },
};

export default nextConfig;
