// 'use client'

// import { motion } from 'framer-motion'
// import { DemoUserAvatar, DemoDupeAvatar } from './DemoAvatars'
// import { USER_AVATAR_URL, DUPE_AVATAR_URL } from '../../constants/avatars'

// interface MessageProps {
//   text: string
// }

// export function DemoUserMessage({ text }: MessageProps) {
//   return (
//     <motion.div
//       className="flex justify-end items-start gap-3 w-full"
//       initial={{ opacity: 0, y: 10 }}
//       animate={{ opacity: 1, y: 0 }}
//       transition={{ duration: 0.3, ease: 'easeOut' }}
//     >
//       <div
//         className="text-white rounded-3xl rounded-br-md px-3 py-1.5 shadow-sm max-w-[65%]"
//         style={{ backgroundColor: '#62add1' }}
//       >
//         <p className="text-xs leading-relaxed">{text}</p>
//       </div>
//       <DemoUserAvatar size={32} imageUrl={USER_AVATAR_URL} />
//     </motion.div>
//   )
// }

// export function DemoDupeMessage({ text }: MessageProps) {
//   return (
//     <motion.div
//       className="flex justify-start items-start gap-3 w-full"
//       initial={{ opacity: 0, y: 10 }}
//       animate={{ opacity: 1, y: 0 }}
//       transition={{ duration: 0.3, ease: 'easeOut' }}
//     >
//       <DemoDupeAvatar size={32} imageUrl={DUPE_AVATAR_URL} />
//       <div className="flex flex-col items-start max-w-[65%]">
//         <div className="text-xs text-stone-800 mb-1 px-1">Alice Dupe</div>
//         <div className="bg-white/90 backdrop-blur border border-stone-200/60 rounded-3xl rounded-bl-md shadow-sm">
//           <div className="px-3 py-1.5">
//             <p className="text-xs text-stone-700 leading-relaxed">{text}</p>
//           </div>
//         </div>
//       </div>
//     </motion.div>
//   )
// } 