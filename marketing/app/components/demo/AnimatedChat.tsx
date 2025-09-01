'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { DemoUserMessage, DemoDupeMessage } from './DemoMessages'
import { DemoKBSelector, DemoAskCard } from './DemoComponents'
import { DemoDupeAvatar } from './DemoAvatars'
import { DUPE_AVATAR_URL } from '../../constants/avatars'

export function AnimatedChat() {
  const [messages, setMessages] = useState<{ type: 'user' | 'dupe'; text: string }[]>([])
  const [key, setKey] = useState(0)

  const demoConversation = [
    { type: 'user' as const, text: 'What were the key takeaways from the Q3 planning session?' },
    { type: 'dupe' as const, text: 'The key takeaways were: 1) We are prioritizing international expansion, 2) The new "Orion" feature is set for a Q4 launch, and 3) We need to increase the marketing budget by 15%.' },
    { type: 'user' as const, text: 'Great, can you draft an email to the leadership team summarizing this?' },
    { type: 'dupe' as const, text: "Of course, I've drafted an email for you. It's ready for your review in your drafts folder." }
  ]

  useEffect(() => {
    const timeouts: NodeJS.Timeout[] = []

    const scheduleMessages = () => {
      demoConversation.forEach((msg, index) => {
        const timeout = setTimeout(() => {
          setMessages((prev) => [...prev, msg])
        }, index * 2500 + (index === 0 ? 500 : 1500))
        timeouts.push(timeout)
      })

      const loopTimeout = setTimeout(() => {
        setMessages([])
        setKey((prev) => prev + 1)
      }, demoConversation.length * 2500 + 3000)
      timeouts.push(loopTimeout)
    }

    scheduleMessages()

    return () => {
      timeouts.forEach(clearTimeout)
    }
  }, [key])

  return (
    <div className="w-full flex flex-col gap-4">
      <div className="flex items-center justify-center gap-4">
        <h1 className="text-3xl font-extralight tracking-tight bg-gradient-to-r from-stone-700 via-amber-900 to-stone-700 bg-clip-text text-transparent">
          Ask
        </h1>
        <DemoKBSelector />
      </div>
      <div className="space-y-4 min-h-[340px] px-2 flex flex-col justify-end">
        {messages.map((msg, i) =>
          msg.type === 'user' ? (
            <DemoUserMessage key={i} text={msg.text} />
          ) : (
            <DemoDupeMessage key={i} text={msg.text} />
          )
        )}
        {messages.length > 0 &&
          messages.length < demoConversation.length &&
          messages[messages.length - 1].type === 'user' && (
            <motion.div
              className="flex justify-start items-start gap-3"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: 'easeOut', delay: 0.5 }}
            >
              <DemoDupeAvatar size={32} imageUrl={DUPE_AVATAR_URL} />
              <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-3xl rounded-bl-md shadow-sm">
                <div className="px-4 py-3">
                  <div className="flex items-center space-x-1.5">
                    <div className="w-2 h-2 bg-stone-400 rounded-full animate-pulse" />
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.2s' }}
                    />
                    <div
                      className="w-2 h-2 bg-stone-400 rounded-full animate-pulse"
                      style={{ animationDelay: '0.4s' }}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
      </div>
      <div className="mt-auto pt-2">
        <DemoAskCard />
      </div>
    </div>
  )
} 