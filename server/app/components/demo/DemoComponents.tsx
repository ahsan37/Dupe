import { DemoDupeAvatar } from './DemoAvatars'
import { DUPE_AVATAR_URL_ALICE, DUPE_AVATAR_URL_YUJI } from '../../constants/avatars'

export function DemoKBSelector() {
  return (
    <div className="inline-flex items-center bg-stone-50/90 backdrop-blur-2xl text-stone-700 text-sm font-medium pl-2 pr-3 py-1 rounded-3xl border border-stone-800 shadow-sm">
      <div className="flex -space-x-1 mr-2">
        <DemoDupeAvatar size={24} imageUrl={DUPE_AVATAR_URL_ALICE} />
        <DemoDupeAvatar size={24} imageUrl={DUPE_AVATAR_URL_YUJI} />
      </div>
      <div className="flex items-center space-x-1.5">
        <span className="font-medium text-sm">2 Dupes</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 9l6 6 6-6"
          />
        </svg>
      </div>
    </div>
  )
}


export function DemoAskCard() {
  return (
    <div className="w-full">
      <div className="relative bg-stone-50/90 backdrop-blur-2xl border border-stone-800 shadow-lg shadow-black/5 overflow-hidden rounded-full">
        <div className="flex items-center pl-5 pr-2 py-1">
          <p className="flex-1 text-stone-500 bg-transparent border-none outline-none font-normal text-base">
            Ask a follow-up...
          </p>
          <button
            disabled
            className="flex-shrink-0 ml-2 rounded-full flex items-center justify-center h-9 w-9 bg-stone-800 cursor-not-allowed"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              style={{ color: '#62ADD1' }}
            >
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 12h14m-7-7 7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
} 