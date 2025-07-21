import PropTypes from 'prop-types'

// Integration Icons for Onboarding - Minimal style to match app theme
export const GmailIcon = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L12 9.545l8.073-6.052C21.69 2.28 24 3.434 24 5.457z" />
  </svg>
)

GmailIcon.propTypes = {
  size: PropTypes.number,
  className: PropTypes.string
}

export const OutlookIcon = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M7.462 12c0-1.318.955-2.545 2.494-2.545 1.317 0 2.494 1.227 2.494 2.545 0 1.409-.955 2.545-2.494 2.545S7.462 13.409 7.462 12zm11.266-6h-3.321c-.727 0-1.364.636-1.364 1.364v9.272c0 .727.637 1.364 1.364 1.364h3.321c.728 0 1.364-.637 1.364-1.364V7.364c0-.728-.636-1.364-1.364-1.364z" />
    <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zM7.462 15c-1.773 0-3.168-1.364-3.168-3s1.395-3 3.168-3c1.864 0 3.168 1.364 3.168 3s-1.304 3-3.168 3z" />
  </svg>
)

OutlookIcon.propTypes = {
  size: PropTypes.number,
  className: PropTypes.string
}

export const NotionIcon = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466l1.823 1.447zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.747-.887l-15.177.887c-.56.047-.748.327-.748.934z" />
  </svg>
)

NotionIcon.propTypes = {
  size: PropTypes.number,
  className: PropTypes.string
}

export const GoogleDriveIcon = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M6.5 16L4 12l2.5-4h7l2.5 4-2.5 4h-7zM8.5 9l-1.5 3 1.5 3h3l1.5-3-1.5-3h-3z" />
    <path d="M14 7l-4 7h8l-4-7z" />
  </svg>
)

GoogleDriveIcon.propTypes = {
  size: PropTypes.number,
  className: PropTypes.string
}
