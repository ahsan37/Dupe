import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export function useKnowledgeItems(kbId) {
  const [knowledgeItems, setKnowledgeItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchKnowledgeItems = async () => {
    if (!kbId) {
      setKnowledgeItems([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('knowledge_items')
        .select('*')
        .eq('kb_id', kbId)
        .order('ingested_at', { ascending: false });

      if (error) throw error;

      setKnowledgeItems(data || []);
    } catch (err) {
      console.error('Error fetching knowledge items:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKnowledgeItems();
  }, [kbId]);

  const addKnowledgeItem = async (itemData) => {
    try {
      const { data, error } = await supabase
        .from('knowledge_items')
        .insert({
          kb_id: kbId,
          source_type: itemData.source_type,
          source_ref: itemData.source_ref,
          raw_text: itemData.raw_text,
          metadata: itemData.metadata || {}
        })
        .select()
        .single();

      if (error) throw error;

      // Add to local state
      setKnowledgeItems(prev => [data, ...prev]);
      return data;
    } catch (err) {
      console.error('Error adding knowledge item:', err);
      setError(err.message);
      throw err;
    }
  };

  const updateKnowledgeItem = async (itemId, updates) => {
    try {
      const { data, error } = await supabase
        .from('knowledge_items')
        .update(updates)
        .eq('id', itemId)
        .eq('kb_id', kbId) // Ensure item belongs to this KB
        .select()
        .single();

      if (error) throw error;

      // Update local state
      setKnowledgeItems(prev => 
        prev.map(item => item.id === itemId ? data : item)
      );

      return data;
    } catch (err) {
      console.error('Error updating knowledge item:', err);
      setError(err.message);
      throw err;
    }
  };

  const deleteKnowledgeItem = async (itemId) => {
    try {
      const { error } = await supabase
        .from('knowledge_items')
        .delete()
        .eq('id', itemId)
        .eq('kb_id', kbId); // Ensure item belongs to this KB

      if (error) throw error;

      // Remove from local state
      setKnowledgeItems(prev => 
        prev.filter(item => item.id !== itemId)
      );

      return true;
    } catch (err) {
      console.error('Error deleting knowledge item:', err);
      setError(err.message);
      throw err;
    }
  };

  return {
    knowledgeItems,
    loading,
    error,
    addKnowledgeItem,
    updateKnowledgeItem,
    deleteKnowledgeItem,
    refetch: fetchKnowledgeItems
  };
} 