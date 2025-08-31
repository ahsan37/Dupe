import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from './useAuth'

export function useDupe() {
  const { user } = useAuth()
  const [dupe, setDupe] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [mutationError, setMutationError] = useState(null)

  const fetchDupe = useCallback(async () => {
    if (!user) {
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const { data, error: fetchError } = await supabase
        .from('dupes')
        .select('*')
        .eq('user_id', user.id)
        .single()

      if (fetchError) {
        if (fetchError.code === 'PGRST116') {
          setDupe(null)
        } else {
          throw fetchError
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
  }, [user])

  useEffect(() => {
    fetchDupe()
  }, [fetchDupe])

  const updateDupe = async (updates) => {
    if (!dupe) return

    try {
      setMutationError(null)

      const { data, error: updateError } = await supabase.rpc('update_dupe', {
        p_dupe_id: dupe.id,
        p_display_name: updates.display_name,
        p_avatar_url: updates.avatar_url,
        p_username: updates.username
      })

      if (updateError) throw updateError

      // Refetch after update
      await fetchDupe()
      return data
    } catch (err) {
      console.error('Error updating dupe:', err)
      setMutationError(err.message)
      throw err
    }
  }

  const uploadAvatar = async (file) => {
    if (!dupe) throw new Error('No dupe found')

    try {
      setMutationError(null)

      if (!file) throw new Error('No file provided')

      if (!file.type.startsWith('image/')) {
        throw new Error('Please select an image file')
      }

      if (file.size > 5 * 1024 * 1024) {
        throw new Error('File size must be less than 5MB')
      }

      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}/avatar-${Date.now()}.${fileExt}`

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('user-profile-photo')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from('user-profile-photo')
        .getPublicUrl(uploadData.path)

      const avatarUrl = urlData.publicUrl

      await updateDupe({ avatar_url: avatarUrl })

      return avatarUrl
    } catch (err) {
      console.error('Error uploading avatar:', err)
      setMutationError(err.message)
      throw err
    }
  }

  const deleteAvatar = async () => {
    if (!dupe) throw new Error('No dupe found')

    try {
      setMutationError(null)

      if (dupe.avatar_url) {
        const url = new URL(dupe.avatar_url)
        const pathParts = url.pathname.split('/')
        let fileName
        if (pathParts.includes(user.id)) {
          fileName = `${user.id}/${pathParts[pathParts.length - 1]}`
        } else {
          fileName = pathParts[pathParts.length - 1]
        }

        const { error: deleteError } = await supabase.storage
          .from('user-profile-photo')
          .remove([fileName])

        if (deleteError) {
          console.warn('Could not delete old avatar:', deleteError)
        }
      }

      await updateDupe({ avatar_url: null })
    } catch (err) {
      console.error('Error deleting avatar:', err)
      setMutationError(err.message)
      throw err
    }
  }

  return {
    dupe,
    loading,
    error: error || mutationError,
    updateDupe,
    uploadAvatar,
    deleteAvatar,
    refetch: fetchDupe
  }
}
