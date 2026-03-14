import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface GeneratedDocument {
  id: number;
  template_id: number;
  reservation_id: number | null;
  nom: string;
  type: string;
  contenu: string;
  variables_remplies: Record<string, unknown> | null;
  date_generation: string;
  fichier_url: string | null;
  statut: 'genere' | 'envoye' | 'archive';
  created_at: string;
}

export function useReservationDocuments(reservationId: number | undefined) {
  const [documents, setDocuments] = useState<GeneratedDocument[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDocuments = useCallback(async () => {
    if (!reservationId) {
      setDocuments([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .eq('reservation_id', reservationId)
        .order('date_generation', { ascending: false });

      if (error) throw error;
      setDocuments(data || []);
    } catch (err) {
      console.error('Erreur chargement documents:', err);
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const hasDocument = (type: string) => documents.some(d => d.type === type);

  const getDocumentsByType = (type: string) => documents.filter(d => d.type === type);

  const recordGeneratedDocument = async (params: {
    templateId: number;
    nom: string;
    type: string;
    variables: Record<string, unknown>;
  }) => {
    if (!reservationId) return null;
    try {
      const { data, error } = await supabase
        .from('documents')
        .insert({
          template_id: params.templateId,
          reservation_id: reservationId,
          nom: params.nom,
          type: params.type,
          contenu: '',
          variables_remplies: params.variables,
          statut: 'genere' as const,
        })
        .select()
        .single();

      if (error) throw error;
      await fetchDocuments();
      return data;
    } catch (err) {
      console.error('Erreur enregistrement document:', err);
      return null;
    }
  };

  return {
    documents,
    loading,
    hasDocument,
    getDocumentsByType,
    recordGeneratedDocument,
    refreshDocuments: fetchDocuments,
  };
}
