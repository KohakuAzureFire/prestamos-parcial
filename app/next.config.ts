import type { NextConfig } from "next";

const nextConfig: NextConfig = {

  outputFileTracingIncludes: {
    "/api/comprobante": ["./node_modules/qrcode.react/lib/index.js", "./node_modules/qrcode.react/package.json",
      "./node_modules/react/**/*", "./node_modules/react-dom/**/*", "./node_modules/scheduler/**/*"],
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
