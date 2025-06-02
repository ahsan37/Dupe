import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from './useAuth'

export function useDupe() {
  const { user } = useAuth()
  const [dupe, setDupe] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchDupe = async () => {
    if (!user) {
      setDupe(null)
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)

      const { data, error } = await supabase
        .from('dupes')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (error) {
        if (error.code === 'PGRST116') {
          // No dupe found - this shouldn't happen with auto-creation, but handle gracefully
          setDupe(null)
        } else {
          throw error
        }
      } else {
        setDupe(data)
      }
    } catch (err) {
      console.error('Error fetching dupe:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDupe()
  }, [user])

  const updateDupe = async (updates) => {
    if (!dupe) return

    try {
      setError(null)

      const { data, error } = await supabase.rpc('update_dupe', {
        p_dupe_id: dupe.id,
        p_display_name: updates.display_name,
        p_avatar_url: updates.avatar_url
      })

      if (error) throw error

      setDupe(data)
      return data
    } catch (err) {
      console.error('Error updating dupe:', err)
      setError(err.message)
      throw err
    }
  }

  const uploadAvatar = async (file) => {
    if (!dupe) throw new Error('No dupe found')

    try {
      setError(null)

      if (!file) throw new Error('No file provided')

      // Validate file type
      if (!file.type.startsWith('image/')) {
        throw new Error('Please select an image file')
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        throw new Error('File size must be less than 5MB')
      }

      // Create unique filename organized by user ID
      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}/avatar-${Date.now()}.${fileExt}`

      // Upload to your existing storage bucket
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('user-profile-photo')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) throw uploadError

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('user-profile-photo')
        .getPublicUrl(uploadData.path)

      const avatarUrl = urlData.publicUrl

      // Update dupe with new avatar URL
      await updateDupe({ avatar_url: avatarUrl })

      return avatarUrl
    } catch (err) {
      console.error('Error uploading avatar:', err)
      setError(err.message)
      throw err
    }
  }

  const deleteAvatar = async () => {
    if (!dupe) throw new Error('No dupe found')

    try {
      setError(null)

      if (dupe.avatar_url) {
        // Extract filename from URL - handle both old and new format
        const url = new URL(dupe.avatar_url)
        const pathParts = url.pathname.split('/')
        // For new format: /storage/v1/object/public/user-profile-photo/USER_ID/avatar-timestamp.ext
        // For old format: /storage/v1/object/public/user-profile-photo/avatar-USER_ID-timestamp.ext
        let fileName
        if (pathParts.includes(user.id)) {
          // New format - get the last two parts (user_id/filename)
          fileName = `${user.id}/${pathParts[pathParts.length - 1]}`
        } else {
          // Old format - just the filename
          fileName = pathParts[pathParts.length - 1]
        }

        // Delete from storage
        const { error: deleteError } = await supabase.storage
          .from('user-profile-photo')
          .remove([fileName])

        if (deleteError) {
          console.warn('Could not delete old avatar:', deleteError)
        }
      }

      // Update dupe to remove avatar URL
      await updateDupe({ avatar_url: null })
    } catch (err) {
      console.error('Error deleting avatar:', err)
      setError(err.message)
      throw err
    }
  }

  return {
    dupe,
    loading,
    error,
    updateDupe,
    uploadAvatar,
    deleteAvatar,
    refetch: fetchDupe
  }
}
