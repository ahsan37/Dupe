// import { supabase } from '../supabaseClient'

// const API_BASE_URL = 'http://localhost:3000/api'

// /**
//  * API service for getting responses from Dupe (Graphlit)
//  */
// class DupeResponseAPI {
//   /**
//    * Get a response from Dupe using knowledge bases
//    * @param {string[]} kbIds - Array of knowledge base IDs
//    * @param {string} question - The question to ask
//    * @returns {Promise<Object>} Response with answer and citations
//    */
//   async getDupeResponse(kbIds, question) {
//     try {
//       // Get auth token from Supabase session
//       const {
//         data: { session },
//         error: sessionError
//       } = await supabase.auth.getSession()

//       if (sessionError || !session?.access_token) {
//         throw new Error('Authentication required. Please log in again.')
//       }

//       const apiUrl = `${API_BASE_URL}/get-dupe-response`
//       console.log(`Requesting Dupe response for ${kbIds.length} KBs with question: "${question}"`)
//       console.log('KB IDs being sent to backend:', kbIds)
//       console.log('User token preview:', session.access_token.substring(0, 20) + '...')

//       const requestBody = {
//         kb_ids: kbIds,
//         question: question
//       }
//       console.log('Complete request body:', requestBody)

//       // Call backend API
//       const response = await fetch(apiUrl, {
//         method: 'POST',
//         headers: {
//           'Content-Type': 'application/json',
//           Authorization: `Bearer ${session.access_token}`
//         },
//         body: JSON.stringify(requestBody)
//       })

//       console.log(`Response status from ${apiUrl}: ${response.status}`)

//       if (!response.ok) {
//         let errorData = {
//           error: `Request failed with status: ${response.status} ${response.statusText}`
//         }
//         try {
//           const text = await response.text()
//           console.log(`Error response text from ${apiUrl}: ${text}`)
//           if (text) {
//             errorData = JSON.parse(text)
//           }
//         } catch (e) {
//           console.error('Failed to parse error response as JSON:', e)
//         }
//         throw new Error(errorData.error || `Request failed with status: ${response.status}`)
//       }

//       const result = await response.json()
//       console.log(`Successfully received Dupe response. Conversation ID: ${result.conversation_id}`)
//       console.log('Complete API response:', JSON.stringify(result, null, 2))

//       return result
//     } catch (error) {
//       console.error('Dupe response error:', error)
//       if (error instanceof Error) {
//         throw error
//       } else {
//         throw new Error(String(error))
//       }
//     }
//   }

//   /**
//    * Format citations from Graphlit response for display
//    * @param {Array} graphlitCitations - Citations from Graphlit
//    * @returns {Array} Formatted citations for UI
//    */
//   formatCitations(graphlitCitations) {
//     console.log('Raw citations from Graphlit:', graphlitCitations)

//     if (!Array.isArray(graphlitCitations)) {
//       console.log('Citations is not an array:', typeof graphlitCitations, graphlitCitations)
//       return []
//     }

//     if (graphlitCitations.length === 0) {
//       console.log('Citations array is empty')
//       return []
//     }

//     // Log the structure of the first citation to understand the format
//     console.log('First citation structure:', JSON.stringify(graphlitCitations[0], null, 2))

//     return graphlitCitations.map((citation, index) => {
//       console.log(`Processing citation ${index + 1}:`, citation)

//       // Handle the expected Graphlit citation structure
//       const formatted = {
//         id: citation.index + 1 || index + 1, // Use Graphlit's index if available
//         title:
//           citation.content?.name ||
//           citation.content?.title ||
//           citation.title ||
//           citation.name ||
//           `Document ${citation.index + 1 || index + 1}`,
//         snippet:
//           citation.text ||
//           citation.snippet ||
//           citation.content?.snippet ||
//           citation.content?.text ||
//           citation.excerpt ||
//           'No preview available',
//         sourceUrl:
//           citation.content?.uri ||
//           citation.content?.url ||
//           citation.sourceUrl ||
//           citation.url ||
//           citation.uri ||
//           null,
//         // Add additional metadata from Graphlit
//         pageNumber: citation.pageNumber || null,
//         startTime: citation.startTime || null,
//         endTime: citation.endTime || null,
//         contentId: citation.content?.id || null,
//         graphlitData: citation // Store original Graphlit data for debugging
//       }

//       console.log(`Formatted citation ${index + 1}:`, formatted)
//       return formatted
//     })
//   }

//   /**
//    * Format response text to add citation markers
//    * @param {string} responseText - Raw response text
//    * @param {Array} citations - Array of citations
//    * @returns {string} Response text with citation markers
//    */
//   formatResponseWithCitations(responseText, citations) {
//     if (!responseText || !Array.isArray(citations) || citations.length === 0) {
//       return responseText
//     }

//     // This is a simple implementation - the backend might already include citation markers
//     // If Graphlit returns text with [1], [2] etc., we can use it as-is
//     return responseText
//   }
// }

// export default new DupeResponseAPI()
