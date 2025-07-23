export default function HomePage() {
  return (
    <div className="flex flex-col justify-center items-center min-h-screen p-8 text-center">
      <h1 className="text-6xl md:text-7xl font-bold mb-4 bg-gradient-to-r from-white to-indigo-100 bg-clip-text text-transparent drop-shadow-2xl">
        Welcome to Dupe
      </h1>
      <p className="text-xl md:text-2xl font-light mb-8 opacity-90 max-w-2xl leading-relaxed">
        Your intelligent platform for detecting and managing duplicates with precision and ease.
      </p>
      
      <div className="bg-white/10 backdrop-blur-lg border border-white/20 rounded-2xl p-8 mt-8 shadow-2xl">
        <div className="inline-block bg-green-500/20 text-green-400 px-4 py-2 rounded-full font-medium border border-green-500/30">
          🚀 System Online
        </div>
        <p className="mt-4 opacity-80">
          Frontend and backend successfully unified. Ready for deployment to Vercel.
        </p>
      </div>
    </div>
  )
} 