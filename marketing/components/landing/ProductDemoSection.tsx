import { AnimatedChat } from '../demo/AnimatedChat'

export function ProductDemoSection() {
  return (
    <div className="relative z-10 text-stone-800 pt-28 pb-55 px-8 px-8">
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-24 items-center">
        <div className="w-full max-w-md mx-auto border-2 border-stone-800 rounded-2xl p-6">
          <AnimatedChat />
        </div>
        <div className="space-y-8">
          <h2 className="text-4xl font-light text-stone-800">Anyone, anywhere, anytime.</h2>
          <p className="text-lg text-stone-600 font-light leading-relaxed">
            Dupe turns your individual expertise into part of a networked intelligence. It’s not just your productivity that benefits; everyone who touches your Dupe moves faster.
          </p>
          <div className="space-y-6 pt-4">
            <div className="flex items-start gap-4">
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-1">Link, don’t schedule</h3>
                <p className="text-stone-600 font-light">
                  Create a shareable link to your Dupe and let teammates or clients self serve answers without needing
                  to book a meeting or interrupting your flow..
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-1">Instant trust, sourced answers</h3>
                <p className="text-stone-600 font-light">
                  Every reply cites the original email, doc, or chat. So you know what’s true, what’s current, and what needs updating.”
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}


