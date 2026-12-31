import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  // Elsewhere it covers the article's facts or the save status.
  devIndicators: { position: 'top-right' },
};

export default nextConfig;
