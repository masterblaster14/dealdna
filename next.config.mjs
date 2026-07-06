/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hindsight + cascadeflow SDKs are optional at build time and loaded
  // dynamically at runtime; keep them out of the server bundle.
  experimental: {
    serverComponentsExternalPackages: [
      "@vectorize-io/hindsight-client",
      "@cascadeflow/core",
    ],
  },
};

export default nextConfig;
