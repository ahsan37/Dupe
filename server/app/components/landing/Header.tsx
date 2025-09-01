export function Header() {
  return (
    <header className="sticky top-0 z-50 bg-stone-800/95 backdrop-blur-sm border-b border-stone-700/50">
      <div className="max-w-6xl mx-auto px-8 py-4">
        <div className="flex justify-between items-center">
          {/* Logo/Brand */}
          <div className="flex items-center">
            <h1 className="text-2xl font-light text-stone-200">
              <span className="text-stone-400">Dupe</span>
            </h1>
          </div>
          
          {/* Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            <a 
              href="#features" 
              className="text-stone-300 hover:text-stone-100 transition-colors duration-200 font-light"
            >
              Features
            </a>
            <a 
              href="#how-it-works" 
              className="text-stone-300 hover:text-stone-100 transition-colors duration-200 font-light"
            >
              How it Works
            </a>
            <a 
              href="#privacy" 
              className="text-stone-300 hover:text-stone-100 transition-colors duration-200 font-light"
            >
              Privacy
            </a>
            <a 
              href="#contact" 
              className="text-stone-300 hover:text-stone-100 transition-colors duration-200 font-light"
            >
              Contact
            </a>
          </nav>
          
          {/* CTA Button */}
          <div className="flex items-center space-x-4">
            <button className="px-4 py-2 rounded-full font-medium text-sm bg-stone-700 hover:bg-stone-600 text-stone-200 transition-all duration-200">
              Sign In
            </button>
            <button className="px-4 py-2 rounded-full font-medium text-sm bg-stone-200 hover:bg-stone-100 text-stone-800 transition-all duration-200">
              Get Started
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
