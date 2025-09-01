export function PrivacySection() {
    return (
      <section className="pt-20 pb-24 px-8 text-stone-800">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl md:text-4xl font-light">Privacy First</h2>
            <p className="text-stone-600 font-light mt-2 max-w-3xl mx-auto">
              Our privacy-first design means you control what's visible and can revoke access instantly. Answers stay scoped to your permissions, always.
            </p>
          </div>
  
          {/* Pillars */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card
              title="Private by default"
              text={
                <>Dupe has zero backdoor access to view your personal data or emails. Nothing is shared unless you share it. Set rules for your data, passwords for public links, and more.</>
              }
              chips={['Revoke anytime', 'Link expiry']}
            />
  
            <Card
              title="We don't train on your data"
              text={
                <>Your content isn't used to train shared models. Responses are generated only against the knowledge you connect and allow.</>
              }
              chips={['No training', 'Scoped answers']}
            />
  
            <Card
              title="Secure by design"
              text={
                <>End-to-end encryption protects your data in transit and storage. Connections access only what they need, and you see precisely what's shared at all times.</>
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
  icon?: React.ReactNode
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