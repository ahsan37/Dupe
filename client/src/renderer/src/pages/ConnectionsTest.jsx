// import { useState } from 'react'
// import { useConnections } from '../hooks/useConnections'
// import { useKnowledgeBases } from '../hooks/useKnowledgeBases'

// export default function ConnectionsTest() {
//   const [testEmail, setTestEmail] = useState('')
//   const [testResults, setTestResults] = useState(null)
//   const [loading, setLoading] = useState(false)

//   const {
//     connections,
//     pendingRequests,
//     sentRequests,
//     acceptedConnections,
//     sendConnectionRequest,
//     acceptConnection,
//     rejectConnection,
//     shareKnowledgeBase,
//     refetch
//   } = useConnections()

//   const { knowledgeBases } = useKnowledgeBases()

//   const handleTestRequest = async () => {
//     if (!testEmail.trim()) return

//     setLoading(true)
//     try {
//       const result = await sendConnectionRequest(testEmail.trim())
//       setTestResults({ success: true, data: result })
//     } catch (error) {
//       setTestResults({ success: false, error: error.message })
//     }
//     setLoading(false)
//   }

//   const handleTestShare = async (connectionId) => {
//     if (knowledgeBases.length === 0) return

//     const connection = acceptedConnections.find((c) => c.id === connectionId)
//     if (!connection) return

//     try {
//       await shareKnowledgeBase({
//         kbId: knowledgeBases[0].id,
//         shareData: {
//           grantee_user_id: connection.otherUser.id,
//           permission: 'read'
//         }
//       })
//       alert('Knowledge base shared successfully!')
//     } catch (error) {
//       alert('Failed to share: ' + error.message)
//     }
//   }

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
//       <div className="max-w-6xl mx-auto px-6 py-8">
//         <h1 className="text-3xl font-bold text-stone-900 mb-8">Connections Test Dashboard</h1>

//         {/* Test Controls */}
//         <div className="bg-white rounded-2xl border border-stone-200 p-6 mb-8">
//           <h2 className="text-xl font-semibold text-stone-900 mb-4">Test Controls</h2>

//           <div className="flex gap-4 items-end mb-4">
//             <div className="flex-1">
//               <label className="block text-sm font-medium text-stone-700 mb-2">
//                 Test Email (send request to)
//               </label>
//               <input
//                 type="email"
//                 value={testEmail}
//                 onChange={(e) => setTestEmail(e.target.value)}
//                 className="w-full px-4 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-stone-500"
//                 placeholder="user@example.com"
//               />
//             </div>
//             <button
//               onClick={handleTestRequest}
//               disabled={loading || !testEmail.trim()}
//               className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
//             >
//               {loading ? 'Sending...' : 'Send Request'}
//             </button>
//             <button
//               onClick={refetch}
//               className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
//             >
//               Refresh Data
//             </button>
//           </div>

//           {testResults && (
//             <div
//               className={`p-4 rounded-lg ${testResults.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}
//             >
//               <h3 className="font-medium mb-2">Test Result:</h3>
//               <pre className="text-sm overflow-auto scrollbar-hide">{JSON.stringify(testResults, null, 2)}</pre>
//             </div>
//           )}
//         </div>

//         {/* Raw Data Display */}
//         <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
//           {/* All Connections */}
//           <div className="bg-white rounded-2xl border border-stone-200 p-6">
//             <h2 className="text-xl font-semibold text-stone-900 mb-4">
//               All Connections ({connections.length})
//             </h2>
//             <div className="space-y-3 max-h-96 overflow-auto scrollbar-hide">
//               {connections.map((conn) => (
//                 <div key={conn.id} className="p-3 bg-stone-50 rounded-lg">
//                   <div className="flex justify-between items-start mb-2">
//                     <div>
//                       <p className="font-medium">
//                         {conn.otherUser.display_name || conn.otherUser.email}
//                       </p>
//                       <p className="text-sm text-stone-600">{conn.otherUser.email}</p>
//                     </div>
//                     <span
//                       className={`px-2 py-1 rounded text-xs ${
//                         conn.status === 'accepted'
//                           ? 'bg-green-100 text-green-700'
//                           : conn.status === 'pending'
//                             ? 'bg-yellow-100 text-yellow-700'
//                             : 'bg-red-100 text-red-700'
//                       }`}
//                     >
//                       {conn.status}
//                     </span>
//                   </div>
//                   <p className="text-xs text-stone-500">
//                     {conn.isRequester ? 'Sent by you' : 'Received from them'}
//                   </p>

//                   {/* Action buttons */}
//                   <div className="flex gap-2 mt-2">
//                     {conn.status === 'pending' && !conn.isRequester && (
//                       <>
//                         <button
//                           onClick={() => acceptConnection(conn.id)}
//                           className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700"
//                         >
//                           Accept
//                         </button>
//                         <button
//                           onClick={() => rejectConnection(conn.id)}
//                           className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
//                         >
//                           Reject
//                         </button>
//                       </>
//                     )}
//                     {conn.status === 'accepted' && knowledgeBases.length > 0 && (
//                       <button
//                         onClick={() => handleTestShare(conn.id)}
//                         className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700"
//                       >
//                         Test Share KB
//                       </button>
//                     )}
//                   </div>
//                 </div>
//               ))}
//               {connections.length === 0 && (
//                 <p className="text-stone-500 text-center py-8">No connections yet</p>
//               )}
//             </div>
//           </div>

//           {/* Filtered Views */}
//           <div className="space-y-6">
//             {/* Pending Requests */}
//             <div className="bg-white rounded-2xl border border-stone-200 p-6">
//               <h2 className="text-xl font-semibold text-stone-900 mb-4">
//                 Pending Requests ({pendingRequests.length})
//               </h2>
//               <div className="space-y-2 max-h-48 overflow-auto scrollbar-hide">
//                 {pendingRequests.map((conn) => (
//                   <div key={conn.id} className="p-2 bg-yellow-50 rounded">
//                     <p className="font-medium text-sm">
//                       {conn.otherUser.display_name || conn.otherUser.email}
//                     </p>
//                     <p className="text-xs text-stone-600">Wants to connect</p>
//                   </div>
//                 ))}
//                 {pendingRequests.length === 0 && (
//                   <p className="text-stone-500 text-sm">No pending requests</p>
//                 )}
//               </div>
//             </div>

//             {/* Sent Requests */}
//             <div className="bg-white rounded-2xl border border-stone-200 p-6">
//               <h2 className="text-xl font-semibold text-stone-900 mb-4">
//                 Sent Requests ({sentRequests.length})
//               </h2>
//               <div className="space-y-2 max-h-48 overflow-auto">
//                 {sentRequests.map((conn) => (
//                   <div key={conn.id} className="p-2 bg-blue-50 rounded">
//                     <p className="font-medium text-sm">
//                       {conn.otherUser.display_name || conn.otherUser.email}
//                     </p>
//                     <p className="text-xs text-stone-600">Request sent</p>
//                   </div>
//                 ))}
//                 {sentRequests.length === 0 && (
//                   <p className="text-stone-500 text-sm">No sent requests</p>
//                 )}
//               </div>
//             </div>

//             {/* Accepted Connections */}
//             <div className="bg-white rounded-2xl border border-stone-200 p-6">
//               <h2 className="text-xl font-semibold text-stone-900 mb-4">
//                 Connected ({acceptedConnections.length})
//               </h2>
//               <div className="space-y-2 max-h-48 overflow-auto">
//                 {acceptedConnections.map((conn) => (
//                   <div key={conn.id} className="p-2 bg-green-50 rounded">
//                     <p className="font-medium text-sm">
//                       {conn.otherUser.display_name || conn.otherUser.email}
//                     </p>
//                     <p className="text-xs text-stone-600">Connected</p>
//                   </div>
//                 ))}
//                 {acceptedConnections.length === 0 && (
//                   <p className="text-stone-500 text-sm">No connections yet</p>
//                 )}
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Available KBs for sharing */}
//         <div className="bg-white rounded-2xl border border-stone-200 p-6 mt-6">
//           <h2 className="text-xl font-semibold text-stone-900 mb-4">
//             Available Knowledge Bases for Sharing ({knowledgeBases.length})
//           </h2>
//           <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//             {knowledgeBases.map((kb) => (
//               <div key={kb.id} className="p-3 bg-stone-50 rounded-lg">
//                 <h3 className="font-medium text-sm">{kb.name}</h3>
//                 <p className="text-xs text-stone-600">{kb.id}</p>
//               </div>
//             ))}
//             {knowledgeBases.length === 0 && (
//               <p className="text-stone-500 text-sm col-span-3">No knowledge bases available</p>
//             )}
//           </div>
//         </div>
//       </div>
//     </div>
//   )
// }
