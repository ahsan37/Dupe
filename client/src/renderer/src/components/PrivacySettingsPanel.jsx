import { useState } from 'react'
import PropTypes from 'prop-types'
import { FiInfo, FiSave } from 'react-icons/fi'

export default function PrivacySettingsPanel({ title = 'Privacy Settings', description }) {
  const [privacyText, setPrivacyText] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [toggles, setToggles] = useState({
    pii: true,
    financial: true,
    legal: false,
    location: false
  })

  const toggle = (key) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const ToggleSwitch = ({ checked, onClick, label }) => (
    <button
      type="button"
      aria-pressed={checked}
      aria-label={label}
      onClick={onClick}
      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-400/30 ${
        checked ? 'bg-blue-400' : 'bg-stone-600'
      }`}
      style={checked ? { backgroundColor: '#62add1' } : {}}
    >
      <span
        className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  )

  return (
    <div>
      <div className="w-full bg-white border border-stone-800 rounded-lg" style={{ borderWidth: '1px' }}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-800">
          <h2 className="text-lg font-medium text-stone-900">{title}</h2>
        </div>

        {/* Content */}
        <div className="px-6 py-6 space-y-6">
          {/* Privacy description */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-stone-700">
                Tell your Dupe what's off-limits
              </label>
              <button
                type="button"
                onClick={async () => {
                  try {
                    setIsSaving(true)
                    // Hook up persistence here if needed
                    // await onSave?.(privacyText, toggles)
                    // For now, just log locally
                    // eslint-disable-next-line no-console
                    console.log('Privacy settings saved', { privacyText, toggles })
                  } finally {
                    setIsSaving(false)
                  }
                }}
                disabled={isSaving}
                className="flex items-center space-x-1 px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white rounded-lg transition-colors text-xs font-medium disabled:opacity-50"
              >
                <FiSave size={12} />
                <span>{isSaving ? 'Saving…' : 'Save'}</span>
              </button>
            </div>
            <textarea
              value={privacyText}
              onChange={(e) => setPrivacyText(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 rounded-lg focus:ring-2 focus:ring-stone-800 focus:border-stone-800 transition-all text-stone-900 text-sm resize-none"
              rows={4}
              placeholder="Never include logistics data from Acme Corp&#10;Never include conversations between me and John Smith"
            />
          </div>

          {/* Security Toggles */}
          <div className="pt-4">
            <h3 className="text-base font-medium text-stone-700 mb-3">Security Filters</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* PII */}
              <div className="flex items-center justify-between p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div className="mr-4">
                  <div className="text-sm font-medium text-stone-800">PII</div>
                  <div className="text-xs text-stone-500">
                    {toggles.pii ? 'Personal info excluded from responses' : 'Personal info included in responses'}
                  </div>
                </div>
                <ToggleSwitch checked={toggles.pii} onClick={() => toggle('pii')} label="Toggle PII Protection" />
              </div>

              {/* Financial */}
              <div className="flex items-center justify-between p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div className="mr-4">
                  <div className="text-sm font-medium text-stone-800">Financial Data</div>
                  <div className="text-xs text-stone-500">
                    {toggles.financial ? 'Financial details excluded from responses' : 'Financial details included in responses'}
                  </div>
                </div>
                <ToggleSwitch checked={toggles.financial} onClick={() => toggle('financial')} label="Toggle Financial Data Protection" />
              </div>

              {/* Legal */}
              <div className="flex items-center justify-between p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div className="mr-4">
                  <div className="text-sm font-medium text-stone-800">Legal Information</div>
                  <div className="text-xs text-stone-500">
                    {toggles.legal ? 'Legal content excluded from responses' : 'Legal content included in responses'}
                  </div>
                </div>
                <ToggleSwitch checked={toggles.legal} onClick={() => toggle('legal')} label="Toggle Legal Information Protection" />
              </div>

              {/* Location */}
              <div className="flex items-center justify-between p-3 bg-stone-50 rounded-lg border border-stone-200">
                <div className="mr-4">
                  <div className="text-sm font-medium text-stone-800">Location Data</div>
                  <div className="text-xs text-stone-500">
                    {toggles.location ? 'Location info excluded from responses' : 'Location info included in responses'}
                  </div>
                </div>
                <ToggleSwitch checked={toggles.location} onClick={() => toggle('location')} label="Toggle Location Data Protection" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Info section outside the box */}
      {description && (
        <div className="flex items-center space-x-2 mt-3 px-2">
          <FiInfo className="w-3.5 h-3.5 text-stone-500 flex-shrink-0" />
          <p className="text-sm text-stone-500 font-light leading-relaxed">
            {description}
          </p>
        </div>
      )}
    </div>
  )
}

PrivacySettingsPanel.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string
}


