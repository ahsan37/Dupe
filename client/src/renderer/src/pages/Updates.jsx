import { useAuth } from '../hooks/useAuth'
import { FiShield, FiFolder, FiChevronRight } from 'react-icons/fi'
import TablePanel from '../components/TablePanel'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { updatesAPI } from '../api'

// Function to get time-based greeting
const getTimeBasedGreeting = () => {
  const hour = new Date().getHours()
  
  if (hour < 12) {
    return "Good Morning,"
  } else if (hour < 17) {
    return "Good Afternoon,"
  } else {
    return "Good Evening,"
  }
}

// Function to extract first name from user data
const getFirstName = (user) => {
  if (user?.user_metadata?.display_name) {
    return user.user_metadata.display_name.split(' ')[0]
  }
  if (user?.email) {
    if (user.email.split('@')[0] === 'paras.arora') {
      return 'Paras'
    }
    return user.email.split('@')[0]
  }
  return ''
}

export default function Updates() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const greeting = getTimeBasedGreeting()
  const firstName = getFirstName(user)

  // State for real data
  const [updatesData, setUpdatesData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Fetch updates data on component mount
  useEffect(() => {
    const fetchUpdatesData = async () => {
      try {
        setLoading(true)
        setError(null)
        console.log('Fetching updates data...')
        
        const data = await updatesAPI.getUpdatesData()
        console.log('Updates data received:', data)
        
        setUpdatesData(data)
      } catch (err) {
        console.error('Failed to fetch updates data:', err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    if (user) {
      fetchUpdatesData()
    }
  }, [user])

  // Email data columns configuration
  const emailColumns = [
    { header: 'Space', key: 'space', className: 'w-32 flex-shrink-0' },
    { header: 'Date Synced', key: 'dateSynced', className: 'w-32 flex-shrink-0' },
    { header: 'Subject', key: 'subject', className: 'flex-1 min-w-0 mr-6' },
    { header: 'Sender', key: 'sender', className: 'w-48 flex-shrink-0 mr-4' },
    { header: 'Snippet', key: 'snippet', className: 'flex-1 min-w-0' }
  ]

  const handleRowClick = (row, rowIndex) => {
    console.log('Row clicked:', row, rowIndex)
    
    // Navigate to ThreadDetail page with row data
    navigate('/thread-detail', {
      state: {
        threadData: row
      }
    })
  }

  const handleRowDelete = (row, rowIndex) => {
    console.log('Delete row:', row, rowIndex)
    // TODO: Implement row delete functionality
  }

  const handlePrivacyCheckClick = () => {
    console.log('Privacy check clicked')
    // TODO: Implement privacy check functionality
  }

  const handleUnsortedItemsClick = () => {
    console.log('Unsorted items clicked')
    // TODO: Implement unsorted items functionality
  }

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between mb-20">
            <div>
              <h1 className="text-3xl font-light text-stone-900 tracking-tight">Updates</h1>
              <p className="text-stone-600 mt-1">Manage what's been added to your Dupe</p>
            </div>
          </div>
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-stone-900 mx-auto mb-4"></div>
              <p className="text-stone-600">Loading your updates...</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between mb-20">
            <div>
              <h1 className="text-3xl font-light text-stone-900 tracking-tight">Updates</h1>
              <p className="text-stone-600 mt-1">Manage what's been added to your Dupe</p>
            </div>
          </div>
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="text-red-500 mb-4">
                <FiShield size={48} className="mx-auto mb-2" />
              </div>
              <h3 className="text-lg font-medium text-stone-900 mb-2">Failed to load updates</h3>
              <p className="text-stone-600 mb-4">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-stone-900 text-white rounded-lg hover:bg-stone-800 transition-colors"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Use real data or fallback to defaults
  const emailData = updatesData?.tableItems || []
  const privacyItemsCount = updatesData?.privacyItemsCount || 0
  const unsortedItemsCount = updatesData?.unsortedItemsCount || 0
  const totalUpdates = updatesData?.totalUpdates || 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50/80 via-stone-50 to-yellow-50/60">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Header Section - matching Dashboard */}
        <div className="flex items-center justify-between mb-20">
          <div>
            <h1 className="text-3xl font-light text-stone-900 tracking-tight">Updates</h1>
            <p className="text-stone-600 mt-1">Manage what's been added to your Dupe</p>
          </div>
        </div>

        {/* Main Content - aligned with header */}
        <div>
          {/* Time-based greeting */}
          <h1 className="text-4xl font-light text-stone-900 tracking-tight mb-6">
            {greeting} {firstName}
          </h1>
          
          {/* Description paragraph - keep as mock for now */}
          <p className="text-base text-stone-600 leading-relaxed max-w-4xl mb-20">
            You have {totalUpdates} new updates in your Dupe today, mostly centered around project proposals, team meeting notes, and client communications. We've automatically synced these to your spaces from your connected apps. Take a moment to review, keep what's useful, and customize your Dupe exactly how you like it.
          </p>

          {/* Needs Review Section */}
          <div className="mb-12">
            <h2 className="text-xl font-light text-stone-900 tracking-tight mb-4">
              Needs Review ({privacyItemsCount + unsortedItemsCount})
            </h2>
            
            <div className="flex flex-col md:flex-row md:space-x-56 space-y-4 md:space-y-0 max-w-6xl">
              {/* Privacy Check Card */}
              <div 
                onClick={handlePrivacyCheckClick}
                className="py-4 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-white rounded-lg shadow-sm border border-stone-200 flex items-center justify-center">
                    <FiShield className="w-6 h-6 text-stone-800" />
                  </div>
                  <div>
                    <h3 className="font-medium text-stone-800">Privacy check</h3>
                    <p className="text-sm text-stone-500">{privacyItemsCount} items that might be personal or sensitive</p>
                  </div>
                </div>
                <div className="w-10 h-10 bg-white rounded-lg shadow-sm border border-stone-200 flex items-center justify-center ml-20">
                  <FiChevronRight className="w-5 h-5 text-stone-800" />
                </div>
              </div>

              {/* Unsorted Items Card */}
              <div 
                onClick={handleUnsortedItemsClick}
                className="py-4 flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-white rounded-lg shadow-sm border border-stone-200 flex items-center justify-center">
                    <FiFolder className="w-6 h-6 text-stone-800" />
                  </div>
                  <div>
                    <h3 className="font-medium text-stone-800">Unsorted Items</h3>
                    <p className="text-sm text-stone-500">{unsortedItemsCount} items we couldn't find the right space for</p>
                  </div>
                </div>
                <div className="w-10 h-10 bg-white rounded-lg shadow-sm border border-stone-200 flex items-center justify-center ml-12">
                  <FiChevronRight className="w-5 h-5 text-stone-800" />
                </div>
              </div>
            </div>
          </div>

          {/* Email Updates Table */}
          <div className="w-full max-w-none">
            <TablePanel
              title="Recently Synced"
              columns={emailColumns}
              data={emailData}
              onRowClick={handleRowClick}
              onRowDelete={handleRowDelete}
            />
          </div>
        </div>
      </div>
    </div>
  )
} 