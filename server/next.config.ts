// eslint-disable-next-line @typescript-eslint/no-var-requires
const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'static.vecteezy.com',
                port: '',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'gupuvhguurujhgtfnyqd.supabase.co',
                port: '',
                pathname: '/**',
            }
        ],
    },
    // Temporarily ignore ESLint errors during build for deployment
    eslint: {
        ignoreDuringBuilds: true,
    },
    // Ignore TypeScript errors during build for deployment
    typescript: {
        ignoreBuildErrors: true,
    },
    webpack: (config) => {
        config.resolve = config.resolve || {};
        config.resolve.alias = {
            ...(config.resolve.alias || {}),
            '@': path.resolve(__dirname),
        };
        return config;
    },
};

module.exports = nextConfig;
