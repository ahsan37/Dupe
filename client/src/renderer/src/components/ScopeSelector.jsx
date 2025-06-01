// // renderer/src/components/ScopeSelector.jsx
// import { useState, useRef, useEffect } from 'react';
// import PropTypes from 'prop-types';
// import { FiChevronDown } from 'react-icons/fi';

// export default function ScopeSelector({ scope, onSelectScope }) {
//   const [open, setOpen] = useState(false);
//   const ref = useRef();

//   const availableScopes = ['My Dupe', 'My KBs', 'Shared With Me', 'Public KBs'];

//   // Close the dropdown when clicked outside
//   useEffect(() => {
//     function handleClickOutside(event) {
//       if (ref.current && !ref.current.contains(event.target)) {
//         setOpen(false);
//       }
//     }
//     document.addEventListener('mousedown', handleClickOutside);
//     return () => document.removeEventListener('mousedown', handleClickOutside);
//   }, [ref]);

//   return (
//     <div ref={ref} className="relative inline-block">
//       <button
//         onClick={() => setOpen((prev) => !prev)}
//         className="inline-flex items-center bg-white/60 backdrop-blur-xl text-slate-700 text-sm font-medium px-4 py-2.5 rounded-2xl border border-white/30 shadow-sm hover:bg-white/80 hover:shadow-md transition-all duration-200 hover:scale-[1.02]"
//       >
//         <span className="font-medium">{scope}</span>
//         <FiChevronDown 
//           size={16} 
//           className={`ml-2 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} 
//         />
//       </button>

//       {open && (
//         <div className="absolute mt-3 w-48 bg-white/90 backdrop-blur-2xl border border-white/40 rounded-2xl shadow-2xl shadow-slate-900/20 z-50 overflow-hidden animate-in slide-in-from-top-2 duration-200">
//           <div className="py-2">
//             {availableScopes.map((s) => (
//               <div
//                 key={s}
//                 onClick={() => {
//                   onSelectScope(s);
//                   setOpen(false);
//                 }}
//                 className={`px-4 py-3 text-sm cursor-pointer transition-all duration-150 ${
//                   s === scope 
//                     ? 'bg-gradient-to-r from-blue-500/10 to-cyan-400/10 text-blue-700 font-semibold border-l-2 border-blue-500' 
//                     : 'text-slate-600 hover:bg-white/60 hover:text-slate-800'
//                 }`}
//               >
//                 {s}
//               </div>
//             ))}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// ScopeSelector.propTypes = {
//   scope: PropTypes.string.isRequired,
//   onSelectScope: PropTypes.func.isRequired,
// };
