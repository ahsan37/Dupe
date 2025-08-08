import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiCheck, FiX, FiLoader } from 'react-icons/fi'

export default function GmailCallback() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('processing') // 'processing', 'success', 'error'
  const [message, setMessage] = useState('Processing Gmail authorization...')

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Get URL parameters
        const urlParams = new URLSearchParams(window.location.search)
        const code = urlParams.get('code')
        const error = urlParams.get('error')

        if (error) {
          setStatus('error')
          setMessage(`OAuth Error: ${error}`)
          setTimeout(() => {
            window.close() // Close the popup window
          }, 3000)
          return
        }

        if (!code) {
          setStatus('error')
          setMessage('No authorization code received from Google')
          setTimeout(() => {
            window.close()
          }, 3000)
          return
        }

        // If this is running in a popup window, we just need to let the parent handle the code
        if (window.opener) {
          setStatus('success')
          setMessage('Authorization successful! You can close this window.')
          // The parent window will detect the URL change and extract the code
          setTimeout(() => {
            window.close()
          }, 1000)
          return
        }

        // If this is not in a popup (fallback), redirect to integrations
        setStatus('success')
        setMessage('Authorization successful! Redirecting...')
        setTimeout(() => {
          navigate('/integrations')
        }, 2000)

      } catch (error) {
        console.error('Gmail callback error:', error)
        setStatus('error')
        setMessage('Failed to process Gmail authorization')
        setTimeout(() => {
          if (window.opener) {
            window.close()
          } else {
            navigate('/integrations')
          }
        }, 3000)
      }
    }

    handleCallback()
  }, [navigate])

  const getIcon = () => {
    switch (status) {
      case 'success':
        return <FiCheck className="w-8 h-8 text-green-600" />
      case 'error':
        return <FiX className="w-8 h-8 text-red-600" />
      default:
        return <FiLoader className="w-8 h-8 text-blue-600 animate-spin" />
    }
  }

  const getBackgroundColor = () => {
    switch (status) {
      case 'success':
        return 'bg-green-50'
      case 'error':
        return 'bg-red-50'
      default:
        return 'bg-blue-50'
    }
  }

  return (
    <div className={`min-h-screen flex items-center justify-center ${getBackgroundColor()}`}>
      <div className="max-w-md w-full mx-4">
        <div className="bg-white rounded-lg shadow-lg p-8 text-center">
          <div className="flex justify-center mb-4">
            {getIcon()}
          </div>
          
          <h1 className="text-xl font-semibold text-gray-900 mb-2">
            Gmail Authorization
          </h1>
          
          <p className="text-gray-600 mb-6">
            {message}
          </p>
          
          {status === 'processing' && (
            <div className="flex items-center justify-center space-x-2">
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
          )}
          
          {status === 'error' && (
            <button
              onClick={() => window.close()}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Close Window
            </button>
          )}
          
          {status === 'success' && !window.opener && (
            <button
              onClick={() => navigate('/integrations')}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              Go to Integrations
            </button>
          )}
        </div>
      </div>
    </div>
  )
} 