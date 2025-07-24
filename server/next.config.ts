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
};

module.exports = nextConfig;
