import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useDupe } from './useDupe';

export function useKnowledgeBases() {
  const { dupe } = useDupe();
  const [knowledgeBases, setKnowledgeBases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchKnowledgeBases = async () => {
    if (!dupe) {
      setKnowledgeBases([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetch KBs owned by the user with document counts
      const { data: ownedKBs, error: ownedError } = await supabase
        .from('knowledge_bases')
        .select(`
          *,
          knowledge_items(count)
        `)
        .eq('dupe_id', dupe.id)
        .order('created_at', { ascending: false });

      if (ownedError) throw ownedError;

      // TODO: Fetch shared KBs when access control is implemented
      // For now, just return owned KBs
      setKnowledgeBases(ownedKBs || []);
    } catch (err) {
      console.error('Error fetching knowledge bases:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKnowledgeBases();
  }, [dupe]);

  const createKnowledgeBase = async (kbData) => {
    if (!dupe) throw new Error('No dupe found');

    try {
      const { data, error } = await supabase
        .rpc('create_knowledge_base', {
          p_dupe_id: dupe.id,
          p_name: kbData.name,
          p_visibility: kbData.visibility || 'private'
        });

      if (error) throw error;

      // Refresh the list
      await fetchKnowledgeBases();
      return data;
    } catch (err) {
      console.error('Error creating knowledge base:', err);
      setError(err.message);
      throw err;
    }
  };

  const updateKnowledgeBase = async (kbId, updates) => {
    try {
      const { data, error } = await supabase
        .from('knowledge_bases')
        .update(updates)
        .eq('id', kbId)
        .eq('dupe_id', dupe?.id) // Ensure ownership
        .select()
        .single();

      if (error) throw error;

      // Update the local state
      setKnowledgeBases(prev => 
        prev.map(kb => kb.id === kbId ? data : kb)
      );

      return data;
    } catch (err) {
      console.error('Error updating knowledge base:', err);
      setError(err.message);
      throw err;
    }
  };

  const deleteKnowledgeBase = async (kbId) => {
    try {
      const { error } = await supabase
        .from('knowledge_bases')
        .delete()
        .eq('id', kbId)
        .eq('dupe_id', dupe?.id); // Ensure ownership

      if (error) throw error;

      // Remove from local state
      setKnowledgeBases(prev => 
        prev.filter(kb => kb.id !== kbId)
      );

      return true;
    } catch (err) {
      console.error('Error deleting knowledge base:', err);
      setError(err.message);
      throw err;
    }
  };

  // Helper methods for filtering (similar to your mock data structure)
  const getMyKBs = () => knowledgeBases;
  const getSharedKBs = () => []; // TODO: Implement when access control is ready
  const getPublicKBs = () => knowledgeBases.filter(kb => kb.visibility === 'public');

  return {
    knowledgeBases,
    loading,
    error,
    createKnowledgeBase,
    updateKnowledgeBase,
    deleteKnowledgeBase,
    refetch: fetchKnowledgeBases,
    // Filtered results
    myKBs: getMyKBs(),
    sharedKBs: getSharedKBs(),
    publicKBs: getPublicKBs()
  };
} 