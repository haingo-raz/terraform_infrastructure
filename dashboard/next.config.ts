import type { NextConfig } from "next";

// Static export: `next build` writes plain HTML/CSS/JS into out/.
// There is no Node server at runtime, so CloudFront can serve the folder from S3.
const nextConfig: NextConfig = {
  output: "export",
  // next/image needs a server optimizer, which a static export does not have.
  images: { unoptimized: true },
};

export default nextConfig;
