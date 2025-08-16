/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
      },
      // add more Supabase storage hostnames as needed
    ],
  },
};

module.exports = nextConfig;


