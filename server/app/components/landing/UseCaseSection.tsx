import { useState } from 'react'
import { FiLink2, FiUsers, FiClock, FiCheckCircle } from 'react-icons/fi'

type Audience = 'individual' | 'team' | 'org'

type Scenario = {
  id: string
  title: string
  result: string
  chip: { label: string; icon: 'clock' | 'check' | 'link' | 'users' }
  examples: string[]
  mode?: 'link' | 'network' | 'both'
}

const ICONS = {
  clock: FiClock,
  check: FiCheckCircle,
  link: FiLink2,
  users: FiUsers,
}

const SCENARIOS: Record<Audience, Scenario[]> = {
    individual: [
      {
        id: 'deflect-repeat',
        title: 'Deflect repeat questions',
        result: 'People self-serve instead of pinging you.',
        chip: { label: '–3–5 hrs/wk', icon: 'clock' },
        examples: ['Where’s the latest deck?', 'What changed yesterday?'],
        mode: 'both',
      },
      {
        id: 'prep-updates',
        title: 'Prep updates fast',
        result: 'Pull a cited summary from recent work.',
        chip: { label: 'Cited answers', icon: 'check' },
        examples: ['Highlights from last week?', 'Blocked items?'],
        mode: 'network',
      },
      {
        id: 'decision-recall',
        title: 'Decision recall',
        result: 'Why we chose X and who signed off.',
        chip: { label: 'Receipts', icon: 'check' },
        examples: ['Why did we switch tools?', 'Who approved it?'],
        mode: 'network',
      },
    ],
    team: [
      {
        id: 'handoffs',
        title: 'Hand-offs',
        result: 'Momentum survives PTO and time zones.',
        chip: { label: 'Fewer status meetings', icon: 'check' },
        examples: ['What’s still open?', 'Risks before launch?'],
        mode: 'network',
      },
      {
        id: 'cross-team-qa',
        title: 'Cross-team Q&A',
        result: 'Ask multiple people in one thread, attributed.',
        chip: { label: 'Multi-Dupe', icon: 'users' },
        examples: ['Is the API stable?', 'Can design reuse this?'],
        mode: 'network',
      },
      {
        id: 'client-prep',
        title: 'Client prep',
        result: 'Share a controlled context packet.',
        chip: { label: 'Public link', icon: 'link' },
        examples: ['What’s our agreed scope?', 'Any open questions?'],
        mode: 'both',
      },
    ],
    org: [
        {
          id: 'one-hop-network',
          title: 'One-hop network',
          result: 'Your reach across the company becomes 0–1 hop.',
          chip: { label: '0–1 hop', icon: 'users' }, // uses your existing 'users' icon
          examples: ['Who’s the best person to ask?', 'Who last updated pricing?'],
          mode: 'network',
        },
        {
          id: 'new-hire',
          title: 'New-hire ramp',
          result: 'New teammates ramp themselves.',
          chip: { label: 'Faster onboarding', icon: 'clock' },
          examples: ['Who owns billing?', 'How do I get access?'],
          mode: 'both',
        },
        {
          id: 'memory',
          title: 'Institutional memory',
          result: 'Knowledge outlives turnover.',
          chip: { label: 'Updated · 2d ago', icon: 'clock' },
          examples: ['Rollout checklist?', 'Past incident summary?'],
          mode: 'network',
        },
      ],
  }
  

export function WhereItHelpsFirst() {
  const [audience, setAudience] = useState<Audience>('individual')
  const scenarios = SCENARIOS[audience]

  return (
    <section className="relative z-10 text-stone-800 py-24 md:py-32 px-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-3xl md:text-4xl font-light">Use Cases</h2>
            <p className="text-stone-600 font-ligh mt-3">Concrete scenarios for immediate value.</p>
          </div>

          {/* Optional role filter */}
          <div className="hidden md:flex items-center gap-2 border rounded-full p-1">
            {(['individual','team','org'] as Audience[]).map(a => (
              <button
                key={a}
                onClick={() => setAudience(a)}
                className={`text-sm rounded-full px-3 py-1.5 transition ${
                  audience === a ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {a.charAt(0).toUpperCase() + a.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {scenarios.map((s) => {
            const Icon = ICONS[s.chip.icon]
            return (
              <div
                key={s.id}
                className="border border-stone-200 rounded-2xl p-4 shadow-sm hover:shadow transition"
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <span className="text-[11px] text-stone-600 border border-stone-300 rounded-full px-2 py-0.5 flex items-center gap-1">
                    <Icon className="w-3.5 h-3.5" />
                    {s.chip.label}
                  </span>
                </div>
                <p className="text-stone-700 text-sm mb-3">{s.result}</p>

                <ul className="space-y-1.5">
                  {s.examples.map((ex, i) => (
                    <li key={i} className="text-stone-600 text-sm">
                      • {ex}
                    </li>
                  ))}
                </ul>

                {/* Optional mode pills to hint link vs in-network */}
                {s.mode && (
                  <div className="mt-3 flex gap-2">
                    {(s.mode === 'both' ? ['Public link','In-network'] : [s.mode === 'link' ? 'Public link' : 'In-network'])
                      .map(label => (
                        <span key={label} className="text-[10px] border border-stone-300 text-stone-600 rounded-full px-2 py-0.5">
                          {label}
                        </span>
                      ))}
                  </div>
                )}

                {/* Tiny micro-CTA you can wire to the demo modal */}
                {/* <button className="mt-3 text-xs text-stone-700 underline underline-offset-4">See sample answer</button> */}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
