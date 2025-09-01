import { AnimatedChat } from '../demo/AnimatedChat'

export function ProductDemoSection() {
  return (
    <div className="relative z-10 text-stone-800 py-24 md:py-32 px-8">
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-24 items-center">
        <div className="w-full max-w-md mx-auto border-2 border-stone-800 rounded-2xl p-6">
          {/* Optional: mode chips to hint at how sharing works */}
          {/* <div className="flex gap-2 mb-4">
            <span className="text-xs border border-stone-300 text-stone-600 rounded-full px-2 py-0.5">Public link</span>
            <span className="text-xs border border-stone-300 text-stone-600 rounded-full px-2 py-0.5">In-network</span>
          </div> */}
          <AnimatedChat />
        </div>

        <div className="space-y-8">
          <h2 className="text-4xl font-light text-stone-800">Anyone, anywhere, anytime.</h2>
          <p className="text-lg text-stone-600 font-light leading-relaxed">
            Share a link or connect on Dupe. Your knowledge becomes callable on others time with your permissions and citations carried along.
          </p>

          <div className="space-y-6 pt-4">
            <div className="flex items-start gap-4">
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-1">Share a link</h3>
                <p className="text-stone-600 font-light">
                  Post your Dupe anywhere — email signature, LinkedIn, client portal. People can self serve answers with the access you allow. No scheduling, no meetings.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-1">Connect with others</h3>
                <p className="text-stone-600 font-light">
                  Colleagues can connect to with your Dupe on the platform and ask you or multiple Dupes directly.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div>
                <h3 className="text-xl font-semibold text-stone-800 mb-1">Answers with receipts</h3>
                <p className="text-stone-600 font-light">
                  Every reply cites the original email, doc, or chat, so what’s said is verifiable and current. Inspect sources when needed; stay in flow otherwise.
                </p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
