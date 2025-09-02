import { SiSlack, SiGmail, SiNotion, SiGoogledrive, SiGithub } from 'react-icons/si'
import { MdEmail, MdGroups } from 'react-icons/md'

const INTEGRATIONS: { name: string; Icon: React.ElementType | null }[] = [
  { name: 'Slack', Icon: SiSlack },
  { name: 'Teams', Icon: MdGroups },
  { name: 'Outlook', Icon: MdEmail },
  { name: 'Gmail', Icon: SiGmail },
  { name: 'Google Drive', Icon: SiGoogledrive },
  { name: 'GitHub', Icon: SiGithub },
  { name: 'Notion', Icon: SiNotion },
]

function Logo({ name, Icon }: { name: string; Icon: React.ElementType | null }) {
  return (
    <div className="group relative w-14 md:w-25 flex items-center justify-center">
      <div className="relative flex items-center justify-center">
        <span
          className="pointer-events-none absolute opacity-0 group-hover:opacity-100 transition"
          style={{
            width: 28,
            height: 28,
            borderRadius: '9999px',
            background: 'radial-gradient(closest-side, rgba(98,173,209,0.22), rgba(98,173,209,0))',
            filter: 'blur(8px)',
            transform: 'translate(-50%, -50%)',
            left: '50%',
            top: '50%'
          }}
        />
        {Icon ? (
          <Icon
            className="relative w-6 h-6 md:w-8 md:h-8 text-stone-600 transition-all duration-300 group-hover:text-stone-800 group-hover:scale-110"
            aria-label={name}
          />
        ) : (
          <div className="relative w-6 h-6 md:w-8 md:h-8 rounded bg-stone-200" aria-hidden />
        )}
      </div>
    </div>
  )
}

export function IntegrationsSection() {
  return (
    <section className="relative z-10 text-stone-800 mt-20 mb-20 md:py-32 px-8">
      <div className="max-w-full mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-light">Connect your tools</h2>
          <p className="text-lg text-stone-600 font-light leading-relaxed max-w-5xl mx-auto mt-4">
            Dupe's magic lies in its ability to intelligently analyze your enterprise knowledge using your messages, meetings, emails, and other collaboration tools. We construct a knowledge graph that uniquely represents you and always stays up to date.
          </p>
        </div>

        <div className="flex items-center justify-center gap-x-4 md:gap-x-8 max-w-7xl mx-auto flex-wrap gap-y-10">
          {INTEGRATIONS.map((item) => (
            <Logo key={item.name} {...item} />
          ))}
        </div>
      </div>
    </section>
  )
}
