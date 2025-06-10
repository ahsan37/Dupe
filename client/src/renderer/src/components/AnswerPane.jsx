// // renderer/src/components/AnswerPane.jsx

// import { useState } from 'react'
// import PropTypes from 'prop-types'
// import { FiUser, FiBook, FiChevronDown, FiChevronUp } from 'react-icons/fi'

// export default function AnswerPane({
//   answerText,
//   onHoverCitation,
//   citations,
//   selectedKBs,
//   availableKBs,
//   hoveredCitation
// }) {
//   const [showSources, setShowSources] = useState(false)

//   const tokens = answerText.split(/(\[\d+\])/g)

//   const respondingKB = availableKBs.find((kb) => selectedKBs.includes(kb.id)) || availableKBs[0]

//   return (
//     <div className="h-full flex flex-col">
//       <div className="flex items-center gap-3 p-6 pb-4 border-b border-stone-200/50">
//         <div
//           className="w-10 h-10 rounded-full flex items-center justify-center shadow-lg"
//           style={{ background: 'linear-gradient(to bottom right, #62add1, #4a8fb8)' }}
//         >
//           <FiUser className="text-white" size={16} />
//         </div>
//         <div>
//           <div className="font-medium text-stone-900 text-sm">
//             {respondingKB?.owner || 'Assistant'}
//           </div>
//           <div className="text-xs text-stone-500">
//             from {respondingKB?.name?.replace('Dupe ', '') || 'Knowledge Base'}
//           </div>
//         </div>
//         <div className="ml-auto">
//           <div className="flex items-center gap-1 text-xs text-stone-400">
//             <div className="w-2 h-2 bg-green-500 rounded-full"></div>
//             <span>just now</span>
//           </div>
//         </div>
//       </div>

//       {/* Message Content */}
//       <div className="flex-1 p-6 overflow-auto">
//         <div className="bg-white/60 rounded-2xl border border-stone-200/60 p-5 shadow-sm">
//           {/* Message bubble */}
//           <div className="prose prose-stone max-w-none">
//             <div className="text-stone-700 leading-relaxed text-base">
//               {tokens.map((token, idx) => {
//                 const match = token.match(/^\[(\d+)\]$/)
//                 if (match) {
//                   const citeId = Number(match[1])
//                   return (
//                     <span
//                       key={idx}
//                       className="inline-flex items-center justify-center w-5 h-5 text-xs font-medium text-white rounded-full cursor-pointer hover:scale-110 transition-all duration-200 mx-1 hover:shadow-lg"
//                       style={{ backgroundColor: '#62add1' }}
//                       onMouseEnter={() => onHoverCitation(citeId)}
//                       onMouseLeave={() => onHoverCitation(null)}
//                       title={`Source ${citeId}`}
//                     >
//                       {citeId}
//                     </span>
//                   )
//                 }
//                 return (
//                   <span key={idx} className="text-stone-700">
//                     {token}
//                   </span>
//                 )
//               })}
//             </div>
//           </div>

//           {/* Sources toggle */}
//           {citations && citations.length > 0 && (
//             <div className="mt-4 pt-4 border-t border-stone-200/50">
//               <button
//                 onClick={() => setShowSources(!showSources)}
//                 className="flex items-center gap-2 text-sm text-stone-600 hover:text-stone-800 transition-colors"
//               >
//                 <FiBook size={14} />
//                 <span>
//                   {citations.length} source{citations.length !== 1 ? 's' : ''}
//                 </span>
//                 {showSources ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
//               </button>

//               {/* Sources dropdown */}
//               {showSources && (
//                 <div className="mt-3 space-y-3 animate-in slide-in-from-top-1 duration-200">
//                   {citations.map((citation) => (
//                     <div
//                       key={citation.id}
//                       className={`group relative p-4 rounded-xl border transition-all duration-200 ${
//                         citation.id === hoveredCitation
//                           ? 'shadow-md scale-[1.02]'
//                           : 'border-amber-100 bg-stone-50/60 hover:border-amber-200 hover:shadow-sm'
//                       }`}
//                       style={
//                         citation.id === hoveredCitation
//                           ? {
//                               borderColor: 'rgba(98, 173, 209, 0.4)',
//                               backgroundColor: 'rgba(98, 173, 209, 0.05)'
//                             }
//                           : {}
//                       }
//                     >
//                       <div className="flex items-start gap-3">
//                         <div
//                           className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
//                           style={{ backgroundColor: '#62add1' }}
//                         >
//                           <span className="text-white text-xs font-bold">{citation.id}</span>
//                         </div>
//                         <div className="flex-1 min-w-0">
//                           <h4 className="font-medium text-stone-900 text-sm mb-1 leading-snug">
//                             {citation.title}
//                           </h4>
//                           <p className="text-xs text-stone-600 leading-relaxed mb-2">
//                             {citation.snippet}
//                           </p>
//                           {citation.sourceUrl && (
//                             <a
//                               href={citation.sourceUrl}
//                               target="_blank"
//                               rel="noopener noreferrer"
//                               className="inline-flex items-center text-xs font-medium transition-colors"
//                               style={{ color: '#62add1' }}
//                               onMouseEnter={(e) => (e.target.style.color = '#4a8fb8')}
//                               onMouseLeave={(e) => (e.target.style.color = '#62add1')}
//                             >
//                               View source →
//                             </a>
//                           )}
//                         </div>
//                       </div>
//                     </div>
//                   ))}
//                 </div>
//               )}
//             </div>
//           )}
//         </div>
//       </div>
//     </div>
//   )
// }

// AnswerPane.propTypes = {
//   answerText: PropTypes.string.isRequired,
//   onHoverCitation: PropTypes.func.isRequired,
//   citations: PropTypes.array,
//   selectedKBs: PropTypes.array,
//   availableKBs: PropTypes.array,
//   hoveredCitation: PropTypes.number
// }
