const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';

class MeetingNotesService {
  constructor() {
    this.mockMode = true; // Set to false when backend is ready
  }

  // Connect calendar after OAuth completion
  async connectCalendar(dupeId, platform, oauthData) {
    if (this.mockMode) {
      // Mock successful connection
      await this.delay(2000);
      return {
        success: true,
        message: 'Calendar connected successfully',
        calendar: {
          id: 'mock-calendar-id',
          platform: platform,
          user_email: 'user@example.com',
          auto_join_enabled: false
        }
      };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/meeting-notes/connect-calendar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dupe_id: dupeId,
          platform: platform,
          oauth_data: oauthData
        })
      });

      return await response.json();
    } catch (error) {
      console.error('Failed to connect calendar:', error);
      return { success: false, error: error.message };
    }
  }

  // Get integration status
  async getStatus(dupeId) {
    if (this.mockMode) {
      await this.delay(500);
      return {
        connected: true,
        auto_join_enabled: false,
        platform: 'google',
        user_email: 'user@example.com',
        last_sync: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // 30 minutes ago
        meetings_this_month: 12,
        completed_meetings: 8
      };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/meeting-notes/status/${dupeId}`);
      return await response.json();
    } catch (error) {
      console.error('Failed to get status:', error);
      return { connected: false, error: error.message };
    }
  }

  // Toggle auto-join for all meetings
  async setAutoJoin(dupeId, platform, enabled) {
    if (this.mockMode) {
      await this.delay(1000);
      return {
        success: true,
        message: enabled ? 'Auto-join enabled for all meetings' : 'Auto-join disabled',
        auto_join_enabled: enabled
      };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/meeting-notes/auto-join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dupe_id: dupeId,
          platform: platform,
          enabled: enabled
        })
      });

      return await response.json();
    } catch (error) {
      console.error('Failed to set auto-join:', error);
      return { success: false, error: error.message };
    }
  }

  // Schedule one-off meeting bot
  async scheduleOneOffBot(dupeId, meetingUrl, meetingTitle, joinAt) {
    if (this.mockMode) {
      await this.delay(1500);
      
      // Mock validation
      if (!meetingUrl || !meetingUrl.trim()) {
        return { success: false, error: 'Meeting URL is required' };
      }

      const joinTime = new Date(joinAt);
      const minJoinTime = new Date(Date.now() + 10 * 60 * 1000);
      
      if (joinTime < minJoinTime) {
        return { success: false, error: 'Meeting must be scheduled at least 10 minutes in advance' };
      }

      return {
        success: true,
        message: 'Bot scheduled for meeting',
        meeting: {
          id: 'mock-meeting-' + Date.now(),
          title: meetingTitle || 'Manual Meeting',
          meeting_url: meetingUrl,
          scheduled_start: joinAt,
          platform: this.detectPlatform(meetingUrl),
          bot_status: 'scheduled'
        }
      };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/meeting-notes/schedule-bot`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dupe_id: dupeId,
          meeting_url: meetingUrl,
          meeting_title: meetingTitle,
          join_at: joinAt
        })
      });

      return await response.json();
    } catch (error) {
      console.error('Failed to schedule bot:', error);
      return { success: false, error: error.message };
    }
  }

  // Get user's meetings
  async getMeetings(dupeId, options = {}) {
    if (this.mockMode) {
      await this.delay(800);
      
      // Mock meeting data
      const mockMeetings = [
        {
          id: 'meeting-1',
          title: 'Team Standup',
          meeting_url: 'https://zoom.us/j/123456789',
          platform: 'zoom',
          scheduled_start: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
          status: 'scheduled',
          has_transcript: false,
          has_recording: false,
          participants_count: 5,
          is_manual: false
        },
        {
          id: 'meeting-2', 
          title: 'Client Demo',
          meeting_url: 'https://meet.google.com/abc-defg-hij',
          platform: 'google_meet',
          scheduled_start: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // Yesterday
          status: 'completed',
          has_transcript: true,
          has_recording: true,
          participants_count: 3,
          is_manual: true
        }
      ];

      return {
        success: true,
        meetings: mockMeetings
      };
    }

    try {
      const { limit = 20, offset = 0, status } = options;
      const params = new URLSearchParams({ limit, offset });
      if (status) params.append('status', status);

      const response = await fetch(
        `${API_BASE_URL}/meeting-notes/meetings/${dupeId}?${params}`
      );
      return await response.json();
    } catch (error) {
      console.error('Failed to get meetings:', error);
      return { success: false, error: error.message };
    }
  }

  // Disconnect calendar
  async disconnect(dupeId, platform) {
    if (this.mockMode) {
      await this.delay(1000);
      return {
        success: true,
        message: 'Calendar disconnected successfully'
      };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/meeting-notes/disconnect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ dupe_id: dupeId, platform: platform })
      });

      return await response.json();
    } catch (error) {
      console.error('Failed to disconnect:', error);
      return { success: false, error: error.message };
    }
  }

  // Manual sync
  async sync(dupeId) {
    if (this.mockMode) {
      await this.delay(2000);
      return {
        success: true,
        message: 'Sync completed',
        scheduled_bots: 3
      };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/meeting-notes/sync/${dupeId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      return await response.json();
    } catch (error) {
      console.error('Failed to sync:', error);
      return { success: false, error: error.message };
    }
  }

  // Start OAuth flow for calendar integration
  startOAuthFlow(provider = 'google') {
    if (this.mockMode) {
      // For demo purposes, just simulate OAuth success
      console.log(`Mock OAuth flow started for ${provider}`);
      return;
    }

    const oauthUrls = {
      google: 'https://accounts.google.com/oauth/authorize?' + new URLSearchParams({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        redirect_uri: `${window.location.origin}/oauth/callback`,
        scope: 'https://www.googleapis.com/auth/calendar.readonly',
        response_type: 'code',
        access_type: 'offline',
        prompt: 'consent'
      }),
      microsoft: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?' + new URLSearchParams({
        client_id: import.meta.env.VITE_MICROSOFT_CLIENT_ID,
        redirect_uri: `${window.location.origin}/oauth/callback`,
        scope: 'https://graph.microsoft.com/calendars.read offline_access',
        response_type: 'code',
        response_mode: 'query'
      })
    };

    if (oauthUrls[provider]) {
      window.location.href = oauthUrls[provider];
    } else {
      throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  // Utility methods
  detectPlatform(meetingUrl) {
    if (!meetingUrl) return 'unknown';
    if (meetingUrl.includes('zoom.us')) return 'zoom';
    if (meetingUrl.includes('teams.microsoft.com')) return 'teams';
    if (meetingUrl.includes('meet.google.com')) return 'google_meet';
    if (meetingUrl.includes('webex.com')) return 'webex';
    return 'unknown';
  }

  formatMeetingTime(dateString) {
    return new Date(dateString).toLocaleString();
  }

  getMeetingStatusColor(status) {
    switch (status) {
      case 'scheduled': return 'text-blue-600';
      case 'in_call': return 'text-green-600';
      case 'completed': return 'text-gray-600';
      case 'failed': return 'text-red-600';
      case 'cancelled': return 'text-gray-400';
      default: return 'text-gray-600';
    }
  }

  getMeetingStatusText(status) {
    switch (status) {
      case 'scheduled': return 'Scheduled';
      case 'in_call': return 'Recording';
      case 'completed': return 'Completed';
      case 'failed': return 'Failed';
      case 'cancelled': return 'Cancelled';
      default: status;
    }
  }

  // Mock delay helper
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Toggle mock mode
  setMockMode(enabled) {
    this.mockMode = enabled;
  }
}

export default new MeetingNotesService(); 