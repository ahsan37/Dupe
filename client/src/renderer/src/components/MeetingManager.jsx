import { useState, useEffect } from 'react'
import PropTypes from 'prop-types'
import {
  FiCalendar,
  FiPlay,
  FiCheck,
  FiX,
  FiClock,
  FiUsers,
  FiMic,
  FiVideo,
  FiPlus,
  FiRefreshCw,
  FiFileText,
  FiDownload
} from 'react-icons/fi'
import meetingNotesService from '../services/meeting-notes'

export default function MeetingManager({ dupeId, isVisible, onClose }) {
  const [meetings, setMeetings] = useState([])
  const [loading, setLoading] = useState(false)
  const [showScheduleForm, setShowScheduleForm] = useState(false)
  const [schedulingBot, setSchedulingBot] = useState(false)
  
  // Form state for scheduling one-off meetings
  const [scheduleForm, setScheduleForm] = useState({
    meetingUrl: '',
    meetingTitle: '',
    joinAt: ''
  })

  useEffect(() => {
    if (isVisible) {
      loadMeetings()
    }
  }, [isVisible, dupeId])

  const loadMeetings = async () => {
    setLoading(true)
    try {
      const result = await meetingNotesService.getMeetings(dupeId)
      if (result.success) {
        setMeetings(result.meetings)
      }
    } catch (error) {
      console.error('Failed to load meetings:', error)
    }
    setLoading(false)
  }

  const handleScheduleBot = async (e) => {
    e.preventDefault()
    setSchedulingBot(true)

    try {
      const result = await meetingNotesService.scheduleOneOffBot(
        dupeId,
        scheduleForm.meetingUrl,
        scheduleForm.meetingTitle,
        scheduleForm.joinAt
      )

      if (result.success) {
        alert('Bot scheduled successfully!')
        setShowScheduleForm(false)
        setScheduleForm({ meetingUrl: '', meetingTitle: '', joinAt: '' })
        loadMeetings() // Refresh the list
      } else {
        alert('Failed to schedule bot: ' + result.error)
      }
    } catch (error) {
      alert('Failed to schedule bot: ' + error.message)
    }

    setSchedulingBot(false)
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'scheduled':
        return <FiClock className="w-4 h-4 text-blue-500" />
      case 'in_call':
        return <FiMic className="w-4 h-4 text-green-500 animate-pulse" />
      case 'completed':
        return <FiCheck className="w-4 h-4 text-gray-600" />
      case 'failed':
        return <FiX className="w-4 h-4 text-red-500" />
      case 'cancelled':
        return <FiX className="w-4 h-4 text-gray-400" />
      default:
        return <FiClock className="w-4 h-4 text-gray-400" />
    }
  }

  const getPlatformIcon = (platform) => {
    switch (platform) {
      case 'zoom':
        return <FiVideo className="w-4 h-4 text-blue-600" />
      case 'google_meet':
        return <FiVideo className="w-4 h-4 text-green-600" />
      case 'teams':
        return <FiVideo className="w-4 h-4 text-purple-600" />
      case 'webex':
        return <FiVideo className="w-4 h-4 text-orange-600" />
      default:
        return <FiVideo className="w-4 h-4 text-gray-600" />
    }
  }

  const formatTimeUntil = (dateString) => {
    const meetingTime = new Date(dateString)
    const now = new Date()
    const diffMs = meetingTime - now
    
    if (diffMs < 0) {
      return 'Past'
    }
    
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    
    if (diffHours > 24) {
      const diffDays = Math.floor(diffHours / 24)
      return `${diffDays}d`
    } else if (diffHours > 0) {
      return `${diffHours}h ${diffMinutes}m`
    } else {
      return `${diffMinutes}m`
    }
  }

  if (!isVisible) return null

  return (
    <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-stone-50/95 backdrop-blur-2xl rounded-3xl border border-amber-100/40 shadow-2xl shadow-amber-900/25 max-w-4xl w-full max-h-[90vh] overflow-hidden">
        
        {/* Header */}
        <div className="p-8 border-b border-stone-200/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-stone-800 rounded-2xl flex items-center justify-center">
                <FiCalendar className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-light text-stone-900 tracking-tight">Meeting Notes</h2>
                <p className="text-stone-600 text-sm font-light">Manage your meeting recordings and transcripts</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowScheduleForm(!showScheduleForm)}
                className="flex items-center gap-2 px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-2xl transition-colors text-sm font-medium"
              >
                <FiPlus size={14} />
                Schedule Bot
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-stone-200/60 rounded-2xl transition-colors"
              >
                <FiX size={20} className="text-stone-600" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide">
          {/* Schedule Form */}
          {showScheduleForm && (
            <div className="p-8 bg-stone-100/50 border-b border-stone-200/50">
              <h3 className="text-lg font-medium text-stone-900 mb-6">Schedule One-off Meeting Bot</h3>
              <form onSubmit={handleScheduleBot} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-2">
                      Meeting URL *
                    </label>
                    <input
                      type="url"
                      value={scheduleForm.meetingUrl}
                      onChange={(e) => setScheduleForm(prev => ({ ...prev, meetingUrl: e.target.value }))}
                      placeholder="https://zoom.us/j/123456789"
                      className="w-full px-4 py-3 bg-white/60 border border-stone-200/50 rounded-2xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-2">
                      Meeting Title
                    </label>
                    <input
                      type="text"
                      value={scheduleForm.meetingTitle}
                      onChange={(e) => setScheduleForm(prev => ({ ...prev, meetingTitle: e.target.value }))}
                      placeholder="Team Meeting"
                      className="w-full px-4 py-3 bg-white/60 border border-stone-200/50 rounded-2xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-stone-700 mb-2">
                      Join Time *
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduleForm.joinAt}
                      onChange={(e) => setScheduleForm(prev => ({ ...prev, joinAt: e.target.value }))}
                      min={new Date(Date.now() + 10 * 60 * 1000).toISOString().slice(0, 16)}
                      className="w-full px-4 py-3 bg-white/60 border border-stone-200/50 rounded-2xl focus:ring-2 focus:ring-stone-800 focus:border-transparent text-sm transition-all"
                      required
                    />
                  </div>
                </div>
                <div className="flex gap-4">
                  <button
                    type="submit"
                    disabled={schedulingBot}
                    className="flex items-center gap-2 px-6 py-3 bg-stone-800 hover:bg-stone-900 text-white rounded-2xl transition-colors text-sm font-medium disabled:opacity-50"
                  >
                    {schedulingBot ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Scheduling...
                      </>
                    ) : (
                      <>
                        <FiPlay size={14} />
                        Schedule Bot
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScheduleForm(false)}
                    className="px-6 py-3 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-2xl transition-colors text-sm font-medium"
                  >
                    Cancel
                  </button>
                </div>
                <p className="text-xs text-stone-600">
                  * Bot must be scheduled at least 10 minutes in advance
                </p>
              </form>
            </div>
          )}

          {/* Meetings List */}
          <div className="p-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-medium text-stone-900">Recent Meetings</h3>
              <button
                onClick={loadMeetings}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-2xl transition-colors text-sm font-medium disabled:opacity-50"
              >
                <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-16">
                <div className="w-8 h-8 border-2 border-stone-300 border-t-stone-800 rounded-full animate-spin"></div>
              </div>
            ) : meetings.length === 0 ? (
              <div className="text-center py-16">
                <FiCalendar className="w-16 h-16 text-stone-300 mx-auto mb-6" />
                <p className="text-stone-600 text-lg font-light mb-2">No meetings found</p>
                <p className="text-stone-500 text-sm">
                  Connect your calendar or schedule a one-off bot to get started
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {meetings.map((meeting) => (
                  <div
                    key={meeting.id}
                    className="bg-white/60 rounded-2xl border border-stone-200/50 p-6 hover:bg-white/80 transition-all duration-200"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          {getStatusIcon(meeting.status)}
                          <h4 className="font-medium text-stone-900">{meeting.title}</h4>
                          {meeting.is_manual && (
                            <span className="px-2 py-1 bg-amber-100 text-amber-700 text-xs rounded-full font-medium">
                              Manual
                            </span>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-6 text-sm text-stone-600 mb-3">
                          <div className="flex items-center gap-2">
                            {getPlatformIcon(meeting.platform)}
                            <span className="capitalize">{meeting.platform.replace('_', ' ')}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FiClock size={14} />
                            <span>{meetingNotesService.formatMeetingTime(meeting.scheduled_start)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <FiUsers size={14} />
                            <span>{meeting.participants_count || 0} participants</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          <span className={`px-3 py-1 rounded-full font-medium ${
                            meeting.status === 'completed' ? 'bg-stone-200 text-stone-700' :
                            meeting.status === 'scheduled' ? 'bg-stone-200 text-stone-700' :
                            meeting.status === 'in_call' ? 'bg-stone-200 text-stone-700' :
                            'bg-stone-200 text-stone-700'
                          }`}>
                            {meetingNotesService.getMeetingStatusText(meeting.status)}
                          </span>
                          
                          {meeting.status === 'scheduled' && (
                            <span className="text-stone-500">
                              • {formatTimeUntil(meeting.scheduled_start)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 ml-6">
                        {meeting.has_transcript && (
                          <button className="p-2 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-2xl transition-colors">
                            <FiFileText size={16} />
                          </button>
                        )}
                        {meeting.has_recording && (
                          <button className="p-2 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-2xl transition-colors">
                            <FiDownload size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Info */}
        <div className="p-6 bg-stone-100/50 border-t border-stone-200/50">
          <div className="text-xs text-stone-600 text-center font-light">
            {meetingNotesService.mockMode ? (
              '🧪 Demo mode - showing mock meeting data'
            ) : (
              'Meeting transcripts are automatically captured and added to your knowledge base'
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

MeetingManager.propTypes = {
  dupeId: PropTypes.string.isRequired,
  isVisible: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired
} 