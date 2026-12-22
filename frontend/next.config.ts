import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    output: 'standalone',
    // Agent rules live in the root AGENTS.md; do not generate another file here.
    agentRules: false,
    experimental: { agentUpgrade: false },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'randomuser.me',
            },
            {
                protocol: 'https',
                hostname: 'images.unsplash.com',
            },
            {
                protocol: 'https',
                hostname: 'picsum.photos',
            },
            {
                protocol: 'https',
                hostname: 'i.pravatar.cc',
            },
            {
                protocol: 'https',
                hostname: 'ieltstrainingonline.com',
            },
            {
                protocol: 'https',
                hostname: 'd3s4wd2jidlo5b.cloudfront.net',
            },
        ],
        qualities: [75, 85, 90, 100],
    },
};

export default nextConfig;
