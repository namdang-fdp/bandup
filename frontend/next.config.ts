import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
    output: 'standalone',
    // Agent rules live in the root AGENTS.md; do not generate another file here.
    agentRules: false,
    experimental: { agentUpgrade: false },
};

export default createNextIntlPlugin()(nextConfig);
