export function ContentSection() {
  return (
    <div className="relative z-10 text-stone-800">
      <div className="min-h-screen py-24 px-8 flex items-center">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-16 items-center">
          <div className="space-y-12">
            <div>
              <h2 className="text-4xl font-light text-stone-800 mb-4">An extension of your mind.</h2>
              <p className="text-lg text-stone-600 font-light leading-relaxed">
                Dupe is a new way to interact with information for knowledge workers. We create a digital <i>Dupe</i> of you that can answer domain specific questions instantly. Sharing your Dupe with your team (or even the world!) multiplies your impact and frees you to focus on work that matters.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-stone-800 mb-3">Your expertise, available without you</h3>
              <p className="text-stone-600 font-light">
                Dupe answers the questions you usually field, pulled from your email, chats, and docs, so people move forward without waiting on you.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-stone-800 mb-3">Knowledge that maintains itself</h3>
              <p className="text-stone-600 font-light">
                No tagging, folders, or upkeep. Dupe continuously ingests and organizes your work as you go, so it never goes stale.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-stone-800 mb-3">Context that doesn’t interrupt</h3>
              <p className="text-stone-600 font-light">
                Colleagues get concise, sourced answers on demand. You stay in flow; they get what they need without another ping.
              </p>
            </div>
          </div>
          <div />
        </div>
      </div>
    </div>
  )
}


