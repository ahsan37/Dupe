import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full text-center space-y-8 p-8">
        <div>
          <h1 className="text-6xl font-bold text-gray-400">404</h1>
          <h2 className="mt-4 text-3xl font-bold text-gray-900">
            Share link not found
          </h2>
          <p className="mt-2 text-gray-600">
            This share link doesn&apos;t exist, has been revoked, or has expired.
          </p>
        </div>
        <div>
          <Link
            href="/"
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            Go to home page
          </Link>
        </div>
      </div>
    </div>
  );
}
