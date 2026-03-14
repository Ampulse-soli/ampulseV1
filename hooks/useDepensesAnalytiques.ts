import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface DepenseAnalytique {
  id: number;
  hotel_id: number;
  date_depense: string;
  montant: number;
  categorie: string;
  libelle: string;
  notes: string | null;
  chambre_id: number | null;
  reservation_id: number | null;
  fournisseur: string | null;
  est_recurrente: boolean;
  frequence: 'hebdomadaire' | 'mensuelle' | 'trimestrielle' | 'annuelle' | null;
  date_debut_recurrence: string | null;
  date_fin_recurrence: string | null;
  statut: 'active' | 'archivee' | 'annulee';
  justificatif_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DepenseFilters {
  dateDebut?: string;
  dateFin?: string;
  categorie?: string;
  chambreId?: number;
  reservationId?: number;
  estRecurrente?: boolean;
}

export interface AnalytiqueSummary {
  totalDepenses: number;
  totalRevenus: number;
  marge: number;
  depensesRecurrentes: number;
  depensesPonctuelles: number;
  nbDepenses: number;
}

export const CATEGORIES_DEPENSES = [
  'Entretien & ménage',
  'Maintenance & réparations',
  'Fournitures',
  'Énergie & fluides',
  'Assurance',
  'Charges locatives',
  'Personnel',
  'Alimentation',
  'Équipement',
  'Taxes & impôts',
  'Communication & marketing',
  'Services externes',
  'Autre',
];

export function useDepensesAnalytiques(hotelId?: number, filters?: DepenseFilters) {
  const [depenses, setDepenses] = useState<DepenseAnalytique[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDepenses = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('depenses_analytiques')
        .select('*')
        .eq('statut', 'active')
        .order('date_depense', { ascending: false });

      if (hotelId) query = query.eq('hotel_id', hotelId);
      if (filters?.dateDebut) query = query.gte('date_depense', filters.dateDebut);
      if (filters?.dateFin) query = query.lte('date_depense', filters.dateFin);
      if (filters?.categorie) query = query.eq('categorie', filters.categorie);
      if (filters?.chambreId) query = query.eq('chambre_id', filters.chambreId);
      if (filters?.reservationId) query = query.eq('reservation_id', filters.reservationId);
      if (filters?.estRecurrente !== undefined) query = query.eq('est_recurrente', filters.estRecurrente);

      const { data, error } = await query;
      if (error) throw error;
      setDepenses(data || []);
    } catch (err) {
      console.error('Erreur chargement dépenses:', err);
    } finally {
      setLoading(false);
    }
  }, [hotelId, filters?.dateDebut, filters?.dateFin, filters?.categorie, filters?.chambreId, filters?.reservationId, filters?.estRecurrente]);

  useEffect(() => { fetchDepenses(); }, [fetchDepenses]);

  const createDepense = async (depense: Omit<DepenseAnalytique, 'id' | 'created_at' | 'updated_at' | 'statut'> & { created_by?: string | null }) => {
    const { data, error } = await supabase
      .from('depenses_analytiques')
      .insert(depense)
      .select()
      .single();
    if (error) throw error;
    await fetchDepenses();
    return data;
  };

  const updateDepense = async (id: number, updates: Partial<DepenseAnalytique>) => {
    const { error } = await supabase.from('depenses_analytiques').update(updates).eq('id', id);
    if (error) throw error;
    await fetchDepenses();
  };

  const deleteDepense = async (id: number) => {
    const { error } = await supabase.from('depenses_analytiques').update({ statut: 'annulee' }).eq('id', id);
    if (error) throw error;
    await fetchDepenses();
  };

  // Calcul du résumé analytique
  const getSummary = useCallback((): AnalytiqueSummary => {
    const totalDepenses = depenses.reduce((s, d) => s + Number(d.montant), 0);
    const depensesRecurrentes = depenses.filter(d => d.est_recurrente).reduce((s, d) => s + Number(d.montant), 0);
    const depensesPonctuelles = totalDepenses - depensesRecurrentes;
    return {
      totalDepenses,
      totalRevenus: 0, // sera calculé côté composant avec les données de réservations
      marge: 0,
      depensesRecurrentes,
      depensesPonctuelles,
      nbDepenses: depenses.length,
    };
  }, [depenses]);

  return {
    depenses,
    loading,
    summary: getSummary(),
    refetch: fetchDepenses,
    createDepense,
    updateDepense,
    deleteDepense,
  };
}
