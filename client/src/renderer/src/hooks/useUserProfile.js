import { useDupe } from './useDupe'

// Semantic alias for useDupe when used for user profile management
// This makes it clear that "dupe" is really just "user profile" in your app
export function useUserProfile() {
  const { 
    dupe: profile, 
    loading, 
    error, 
    updateDupe: updateProfile, 
    uploadAvatar, 
    deleteAvatar, 
    refetch 
  } = useDupe()

  return {
    profile,       // Instead of "dupe"
    loading,
    error,
    updateProfile, // Instead of "updateDupe" 
    uploadAvatar,
    deleteAvatar,
    refetch
  }
} 