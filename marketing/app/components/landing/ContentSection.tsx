export function ContentSection() {
  return (
    <div className="relative z-10 text-stone-800">
      <div className="min-h-screen py-24 px-8 flex items-start md:items-center">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-16 items-center">
          <div className="space-y-10">
            <div className="mt-20 md:mt-0">
              <h2 className="text-4xl font-light text-stone-800 mb-3">An extension of your mind.</h2>
              <p className="text-lg text-stone-600 font-light leading-relaxed">
                Dupe is a new way to share your knowledge in the workplace. We create a digital <i>Dupe</i> of you that can answer domain specific questions instantly. 
              </p>
            
            </div>
            <div>
              <h3 className="text-xl font-semibold text-stone-800 mb-2">Your expertise, available without you</h3>
              <p className="text-stone-600 font-light">
              Dupe answers the questions you usually field, pulled from your email, chats, docs, and more, so people move forward without interrupting your focus.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-stone-800 mb-2">The shortest path to anyone.</h3>
              <p className="text-stone-600 font-light">
              Reduce the degree of separation between you and anyone at your company to just 1.</p>
            </div>
            <div>
              <h3 className="text-xl font-semibold text-stone-800 mb-2">Many minds, one thread.</h3>
              <p className="text-stone-600 font-light">
              Speak to multiple Dupes at once and get perspectives with references to real conversations and documents. See where people agree, where they disagree, and why.</p>
            </div>
     
          </div>
          <div />
        </div>
      </div>
    </div>
  )
} 