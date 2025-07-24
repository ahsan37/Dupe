// // renderer/src/components/SourcesPane.jsx

// import PropTypes from 'prop-types'
// import { FiExternalLink, FiBookOpen } from 'react-icons/fi'

// export default function SourcesPane({ citations, hoveredCitation }) {
//   return (
//     <div className="h-full p-6 overflow-auto">
//       {citations.length === 0 ? (
//         <div className="flex flex-col items-center justify-center h-full text-center">
//           <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mb-4">
//             <FiBookOpen className="w-8 h-8 text-stone-400" />
//           </div>
//           <h3 className="text-lg font-medium text-stone-900 mb-2">No sources yet</h3>
//           <p className="text-stone-500 text-sm">Sources will appear here when you search</p>
//         </div>
//       ) : (
//         <div className="space-y-4">
//           {citations.map((c, index) => {
//             const isHovered = c.id === hoveredCitation
//             return (
//               <div
//                 key={c.id}
//                 className={`relative p-4 border rounded-xl mb-3 cursor-pointer transition-all duration-200 ${
//                   isHovered
//                     ? 'shadow-md scale-[1.02]'
//                     : 'border-stone-200/60 hover:border-stone-300/80 hover:shadow-sm hover:bg-stone-50/30'
//                 }`}
//                 style={
//                   isHovered
//                     ? {
//                         borderColor: 'rgba(98, 173, 209, 0.4)',
//                         backgroundColor: 'rgba(98, 173, 209, 0.05)'
//                       }
//                     : {}
//                 }
//               >
//                 {/* Citation number badge */}
//                 {isHovered && (
//                   <div
//                     className="absolute -top-2 -left-2 w-6 h-6 rounded-full flex items-center justify-center"
//                     style={{ backgroundColor: '#62add1' }}
//                   >
//                     <span className="text-white text-xs font-bold">{c.id}</span>
//                   </div>
//                 )}

//                 <div className="space-y-3">
//                   <h3 className="font-semibold text-stone-900 leading-snug pr-8">{c.title}</h3>

//                   <p className="text-sm text-stone-600 leading-relaxed line-clamp-4">{c.snippet}</p>

//                   {c.sourceUrl && (
//                     <div className="flex items-center justify-between pt-2 border-t border-amber-100">
//                       <a
//                         href={c.sourceUrl}
//                         target="_blank"
//                         rel="noopener noreferrer"
//                         className="inline-flex items-center space-x-1 text-sm font-medium transition-colors duration-200"
//                         style={{ color: '#62add1' }}
//                         onMouseEnter={(e) => (e.target.style.color = '#4a8fb8')}
//                         onMouseLeave={(e) => (e.target.style.color = '#62add1')}
//                       >
//                         <span>View source</span>
//                         <FiExternalLink size={12} />
//                       </a>

//                       <div className="text-xs text-stone-400">Source {index + 1}</div>
//                     </div>
//                   )}
//                 </div>

//                 {isHovered && (
//                   <div
//                     className="absolute inset-0 rounded-xl pointer-events-none"
//                     style={{
//                       background:
//                         'linear-gradient(to right, rgba(98, 173, 209, 0.02), rgba(98, 173, 209, 0.03))'
//                     }}
//                   ></div>
//                 )}
//               </div>
//             )
//           })}
//         </div>
//       )}
//     </div>
//   )
// }

// SourcesPane.propTypes = {
//   citations: PropTypes.arrayOf(
//     PropTypes.shape({
//       id: PropTypes.number.isRequired,
//       title: PropTypes.string.isRequired,
//       snippet: PropTypes.string.isRequired,
//       sourceUrl: PropTypes.string
//     })
//   ).isRequired,
//   hoveredCitation: PropTypes.number
// }
