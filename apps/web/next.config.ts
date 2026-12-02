import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@pbm/ui'],
  // Photos pass through server actions. The API enforces 10 MB, and a form adds a little.
  experimental: { serverActions: { bodySizeLimit: '11mb' } },
};

export default config;
