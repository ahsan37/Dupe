'use client'

import { DemoKBSelector, DemoAskCard } from './DemoComponents'
import { DemoUserAvatar, DemoDupeAvatar } from './DemoAvatars'
import { USER_AVATAR_URL, DUPE_AVATAR_URL_ALICE, DUPE_AVATAR_URL_YUJI } from '../../constants/avatars'

const messages = [
  {
    name: 'Alice Dupe',
    text: 'They lost critical features during rewrite, creating gaps. Improving existing tool would have preserved value.',
    sources: 2,
    avatarUrl: DUPE_AVATAR_URL_ALICE
  },
  {
    name: 'Yuji Dupe', 
    text: 'Learned this the hard way. Slipped milestones and broke exports for a quarter.',
    sources: 2,
    avatarUrl: DUPE_AVATAR_URL_YUJI
  }
]

const AssistantMessage = ({ name, text, sources, avatarUrl }: { name: string, text: string, sources: number, avatarUrl: string }) => (
  <div className="flex justify-start items-end gap-2">
    <DemoDupeAvatar size={32} imageUrl={avatarUrl} />
    <div className="flex flex-col items-start max-w-[75%]">
      <div className="text-xs text-stone-800 mb-1 px-1">{name}</div>
      <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-3xl rounded-bl-md shadow-sm">
        <div className="px-4 py-2">
          <div className="text-stone-800 leading-relaxed text-sm">{text}</div>
          <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-200/50 -mx-4 px-4 py-2">
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-stone-800"></div>
              <span className="text-xs text-stone-500">{sources} source{sources !== 1 ? 's' : ''}</span>
            </div>
            <div className="text-xs text-stone-500">Show all</div>
          </div>
        </div>
      </div>
    </div>
  </div>
)

export function AnimatedChat() {
  const userText = 'Why was rewriting from scratch a bad idea?'

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex items-center justify-center gap-4">
        <h1 className="text-3xl font-extralight tracking-tight bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent">
          Ask
        </h1>
        <DemoKBSelector />
      </div>
      
      <div className="space-y-3 min-h-[280px] px-2 flex flex-col justify-end">
        {/* User message */}
        <div className="flex justify-end items-end gap-2">
          <div className="flex flex-col items-end max-w-[70%]">
            <div className="text-white rounded-3xl rounded-br-md px-4 py-2 shadow-sm" style={{ backgroundColor: '#62add1' }}>
              <p className="text-sm leading-relaxed">{userText}</p>
            </div>
          </div>
          <DemoUserAvatar size={32} imageUrl={USER_AVATAR_URL} />
        </div>

        {/* Assistant messages */}
        {messages.map((message, index) => (
          <AssistantMessage key={index} {...message} />
        ))}
      </div>
      
      <div className="mt-auto pt-2">
        <DemoAskCard />
      </div>
    </div>
  )
} 

