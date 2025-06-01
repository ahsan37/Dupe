import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useAuth } from './useAuth';

export function useDupe() {
  const { user } = useAuth();
  const [dupe, setDupe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDupe = async () => {
    if (!user) {
      setDupe(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('dupes')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No dupe found - this shouldn't happen with auto-creation, but handle gracefully
          setDupe(null);
        } else {
          throw error;
        }
      } else {
        setDupe(data);
      }
    } catch (err) {
      console.error('Error fetching dupe:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDupe();
  }, [user]);

  const updateDupe = async (updates) => {
    if (!dupe) return;

    try {
      const { data, error } = await supabase
        .rpc('update_dupe', {
          p_dupe_id: dupe.id,
          p_display_name: updates.display_name
        });

      if (error) throw error;

      setDupe(data);
      return data;
    } catch (err) {
      console.error('Error updating dupe:', err);
      setError(err.message);
      throw err;
    }
  };

  return {
    dupe,
    loading,
    error,
    updateDupe,
    refetch: fetchDupe
  };
} 