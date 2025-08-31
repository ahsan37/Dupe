/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      allowedOrigins: ['*']
    }
  },
  async rewrites() {
    return [
      // Allow direct access to SPA assets under /app
      {
        source: '/app/:path*',
        destination: '/app/:path*',
      },
    ]
  },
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


