// Cache utilities for persistent storage across sessions

const CACHE_PREFIX = 'dupe-cache-'
const CACHE_VERSION = '1.0'
const MAX_CACHE_AGE = 24 * 60 * 60 * 1000 // 24 hours

// Cache entry structure
const createCacheEntry = (data) => ({
  data,
  timestamp: Date.now(),
  version: CACHE_VERSION
})

// Check if cache entry is valid
const isCacheValid = (entry, maxAge = MAX_CACHE_AGE) => {
  if (!entry || entry.version !== CACHE_VERSION) return false
  return (Date.now() - entry.timestamp) < maxAge
}

// Get cache key with prefix
const getCacheKey = (key) => `${CACHE_PREFIX}${key}`

// Cache management utilities
export const cache = {
  // Set cache entry
  set: (key, data, maxAge = MAX_CACHE_AGE) => {
    try {
      const entry = createCacheEntry(data)
      entry.maxAge = maxAge
      localStorage.setItem(getCacheKey(key), JSON.stringify(entry))
      return true
    } catch (error) {
      console.warn('Failed to set cache:', error)
      return false
    }
  },

  // Get cache entry
  get: (key, maxAge = MAX_CACHE_AGE) => {
    try {
      const stored = localStorage.getItem(getCacheKey(key))
      if (!stored) return null

      const entry = JSON.parse(stored)
      if (!isCacheValid(entry, maxAge)) {
        // Remove expired cache
        cache.remove(key)
        return null
      }

      return entry.data
    } catch (error) {
      console.warn('Failed to get cache:', error)
      cache.remove(key) // Remove corrupted cache
      return null
    }
  },

  // Remove cache entry
  remove: (key) => {
    try {
      localStorage.removeItem(getCacheKey(key))
      return true
    } catch (error) {
      console.warn('Failed to remove cache:', error)
      return false
    }
  },

  // Clear all cache entries
  clear: () => {
    try {
      const keys = Object.keys(localStorage).filter(key => 
        key.startsWith(CACHE_PREFIX)
      )
      keys.forEach(key => localStorage.removeItem(key))
      return true
    } catch (error) {
      console.warn('Failed to clear cache:', error)
      return false
    }
  },

  // Get cache info
  info: () => {
    try {
      const keys = Object.keys(localStorage).filter(key => 
        key.startsWith(CACHE_PREFIX)
      )
      
      const entries = keys.map(key => {
        const stored = localStorage.getItem(key)
        if (!stored) return null
        
        try {
          const entry = JSON.parse(stored)
          return {
            key: key.replace(CACHE_PREFIX, ''),
            size: stored.length,
            timestamp: entry.timestamp,
            valid: isCacheValid(entry),
            age: Date.now() - entry.timestamp
          }
        } catch {
          return null
        }
      }).filter(Boolean)

      return {
        totalEntries: entries.length,
        totalSize: entries.reduce((sum, entry) => sum + entry.size, 0),
        entries
      }
    } catch (error) {
      console.warn('Failed to get cache info:', error)
      return { totalEntries: 0, totalSize: 0, entries: [] }
    }
  }
}

// Specific cache keys for the app
export const CACHE_KEYS = {
  KNOWLEDGE_BASES: (dupeId) => `kb-${dupeId}`,
  DOCUMENT_COUNTS: (dupeId) => `counts-${dupeId}`,
  USER_PREFERENCES: (userId) => `prefs-${userId}`,
  RECENT_QUERIES: (userId) => `queries-${userId}`,
  CONNECTIONS: (userId) => `connections-${userId}`
}

// Initialize cache cleanup on app start
export const initializeCache = () => {
  // Clean up expired entries on startup
  const info = cache.info()
  const expiredKeys = info.entries
    .filter(entry => !entry.valid)
    .map(entry => entry.key)
  
  expiredKeys.forEach(key => cache.remove(key))
  
  if (expiredKeys.length > 0) {
    console.log(`Cleaned up ${expiredKeys.length} expired cache entries`)
  }
} 