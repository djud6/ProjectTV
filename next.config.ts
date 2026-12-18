import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Avatar uploads go through a Server Action; the default 1 MB body limit is below the 2 MB cap.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
