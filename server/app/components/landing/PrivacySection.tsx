export function PrivacySection() {
    return (
      <section className="pt-20 pb-24 px-8 text-stone-800">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl md:text-4xl font-light">Privacy First</h2>
            <p className="text-stone-600 font-light mt-2 max-w-2xl mx-auto">
              Control what’s visible and revoke in a click. Answers stay scoped to your permissions.
            </p>
          </div>
  
          {/* Pillars */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card
              icon={<ShieldIcon />}
              title="Private by default"
              text={
                <>Nothing is shared unless you share it. Set rules for your data, passwords for public links, and more.</>
              }
              chips={['Revoke anytime', 'Link expiry']}
            />
  
            <Card
              icon={<NoTrainIcon />}
              title="We don’t train on your data"
              text={
                <>Your content isn’t used to train shared models. Responses are generated only against the knowledge you connect and allow.</>
              }
              chips={['No training', 'Scoped answers']}
            />
  
            <Card
              icon={<LockIcon />}
              title="Secure by design"
              text={
                <>Encryption in transit and at rest. Least-privilege access to connected sources and clear visibility into what’s shared.</>
              }
              chips={['Encryption', 'Least privilege']}
            />
          </div>
  
          {/* Details accordion */}
          <div className="mt-8 border border-stone-200 shadow-sm rounded-2xl overflow-hidden">
            <details className="group">
              <summary className="cursor-pointer list-none px-5 py-4 hover:bg-stone-100/60 flex items-center justify-between">
                <span className="text-sm font-medium">View privacy & security details</span>
                <span className="text-stone-700 group-open:rotate-180 transition">▾</span>
              </summary>
              <div className="p-5 grid md:grid-cols-2 gap-6 text-sm text-stone-700">
                <ul className="space-y-2">
                  <li>• Data visibility is explicit: share by link or in-network, per knowledge base.</li>
                  <li>• Link options: optional expiry and instant revoke.</li>
                  <li>• Exclusions: omit specific folders/labels/channels from ingestion.</li>
                  <li>• Delete sources at any time; answers reflect the change.</li>
                </ul>
                <ul className="space-y-2">
                  <li>• Not used to train shared models.</li>
                  <li>• Encryption at rest and in transit.</li>
                  <li>• Least-privilege access to connected services.</li>
                  <li>• Transparent policies: privacy, subprocessors, and status.</li>
                </ul>
              </div>
            </details>
          </div>
  
        </div>
      </section>
    )
  }
  
  /** --- Small building blocks --- */
  function Card({
    icon, title, text, chips = [],
  }: {
    icon: React.ReactNode
    title: string
    text: React.ReactNode
    chips?: string[]
  }) {
    return (
      <div className="border border-stone-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center gap-3 mb-2">
          {icon}
          <h3 className="text-base font-semibold">{title}</h3>
        </div>
        <p className="text-sm text-stone-600">{text}</p>
        {chips.length > 0 && (
          <div className="mt-3 text-[11px] text-stone-600 flex gap-2 flex-wrap">
            {chips.map((c) => <Pill key={c}>{c}</Pill>)}
          </div>
        )}
      </div>
    )
  }
  
  function Pill({ children }: { children: React.ReactNode }) {
    return (
      <span className="border border-stone-300 text-stone-600 rounded-full px-2 py-0.5">{children}</span>
    )
  }
  
  /** Minimal inline icons (monochrome, calm) */
  function ShieldIcon() {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-stone-700" aria-hidden>
        <path fill="currentColor" d="M12 2l7 3v6c0 5.25-3.438 9.75-7 11-3.562-1.25-7-5.75-7-11V5l7-3z" />
      </svg>
    )
  }
  function NoTrainIcon() {
    // circle with a slash over small nodes
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-stone-700" aria-hidden>
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <line x1="6" y1="18" x2="18" y2="6" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="9" cy="10" r="1" fill="currentColor" />
        <circle cx="15" cy="14" r="1" fill="currentColor" />
      </svg>
    )
  }
  function LockIcon() {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 text-stone-700" aria-hidden>
        <path fill="currentColor" d="M12 1a5 5 0 00-5 5v3H5a2 2 0 00-2 2v8a2 2 0 002 2h14a2 2 0 002-2v-8a2 2 0 00-2-2h-2V6a5 5 0 00-5-5zm-3 8V6a3 3 0 116 0v3H9z" />
      </svg>
    )
  }
  