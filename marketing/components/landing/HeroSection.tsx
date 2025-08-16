export function HeroSection() {
  return (
    <div className="relative z-10 min-h-screen flex items-center justify-center px-8 text-stone-200">
      <div className="text-center max-w-2xl">
        <h1 className="text-6xl lg:text-7xl font-extralight tracking-tight mb-8">
          <span className="text-stone-700">Share your mind</span><br />
          <span className="font-light" style={{ color: '#62ADD1' }}>not your minutes</span>
        </h1>
        <p className="text-xl font-light text-stone-700 mb-12 leading-relaxed">
          Dupe creates an AI version of you by organizing your work into searchable, shareable knowledge.
        </p>
        <button className="px-6 py-3 rounded-4xl font-medium text-lg bg-stone-800 transition-all duration-300 hover:scale-105 shadow-lg">
          Coming Soon
        </button>
      </div>
    </div>
  )
}


