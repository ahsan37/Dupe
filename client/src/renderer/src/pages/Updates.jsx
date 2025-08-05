import { useAuth } from '../hooks/useAuth'
import { FiShield, FiFolder, FiChevronRight } from 'react-icons/fi'
import TablePanel from '../components/TablePanel'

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
  const greeting = getTimeBasedGreeting()
  const firstName = getFirstName(user)

  // Sample counts - will be replaced with API data
  const privacyItemsCount = 5
  const unsortedItemsCount = 12

  // Sample email data
  const emailColumns = [
    { header: 'Space', key: 'space', className: 'w-32 flex-shrink-0' },
    { header: 'Date Synced', key: 'dateSynced', className: 'w-32 flex-shrink-0' },
    { header: 'Subject', key: 'subject', className: 'flex-1 min-w-0 mr-6' },
    { header: 'Sender', key: 'sender', className: 'w-48 flex-shrink-0 mr-4' },
    { header: 'Snippet', key: 'snippet', className: 'flex-1 min-w-0' }
  ]

  const emailData = [
    {
      space: 'Infra & Storage',
      dateSynced: '2 days ago',
      subject: 'Q4 Project Proposal Review',
      sender: 'sarah.johnson@company.com',
      snippet: 'Hi team, I\'ve reviewed the Q4 project proposal and have some feedback on the timeline and resource allocation...'
    },
    {
      space: 'Customer Feedback',
      dateSynced: '1 day ago',
      subject: 'Weekly Team Standup Notes',
      sender: 'michael.chen@company.com',
      snippet: 'Today\'s standup covered sprint progress, blockers, and upcoming deliverables. Key highlights include...'
    },
    {
      space: 'Customer Feedback',
      dateSynced: '3 hours ago',
      subject: 'Client Feedback on Latest Design',
      sender: 'alex.rivera@clientcorp.com',
      snippet: 'Thank you for the updated designs. Overall we\'re very pleased with the direction. A few minor adjustments...'
    },
    {
      space: 'Investor Sales',
      dateSynced: '5 hours ago',
      subject: 'Budget Approval for Marketing Campaign',
      sender: 'finance@company.com',
      snippet: 'The marketing budget for Q1 has been approved. Please find the detailed breakdown and next steps attached...'
    }
  ]

  const handleRowClick = (row, rowIndex) => {
    console.log('Row clicked:', row, rowIndex)
    // TODO: Implement row click functionality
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
          
          {/* Description paragraph */}
          <p className="text-base text-stone-600 leading-relaxed max-w-4xl mb-20">
            You have 22 new updates in your Dupe today, mostly centered around project proposals, team meeting notes, and client communications. We've automatically synced these to your spaces from your connected apps. Take a moment to review, keep what's useful, and customize your Dupe exactly how you like it.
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