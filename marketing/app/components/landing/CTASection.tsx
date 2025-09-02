export function CTASection() {
  return (
    <div className="relative z-10 py-24 md:py-32 px-8">
      <div className="max-w-3xl mx-auto text-center">
        <h2 className="text-4xl lg:text-5xl font-light text-stone-800 mb-6">Ready to Share Your Mind?</h2>
        <p className="text-lg text-stone-600 font-light mb-10">
          Create your AI duplicate and scale your impact.
        </p>
        <a 
          href="mailto:contact@askdupe.com?subject=Sales Inquiry"
          className="px-6 py-3 rounded-4xl font-medium text-lg bg-stone-800 transition-all duration-300 hover:scale-105 shadow-lg inline-block text-white hover:text-white"
        >
          Contact Sales
        </a>
      </div>
    </div>
  )
} 