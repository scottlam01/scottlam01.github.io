import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // GitHub Pages only serves static files, so build the site into `out/`.
  output: 'export',
  images: { unoptimized: true },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
