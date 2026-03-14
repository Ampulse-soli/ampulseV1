import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { ReservationProlongation } from '@/types';

interface AvailableRoom {
  id: number;
  numero: string;
  type: string;
  prix_nuit: number;
  hotel_id: number;
}

interface CreateProlongationParams {
  reservationId: number;
  dateFin: string;
  motif: string;
  chambreId: number;
  chambreNumero: string;
  prixNuit: number;
  changementChambre: boolean;
  ancienneChambreId?: number;
  ancienneChambreNumero?: string;
}

export function useReservationProlongations(reservationId: number | undefined) {
  const [prolongations, setProlongations] = useState<ReservationProlongation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProlongations = useCallback(async () => {
    if (!reservationId) { setProlongations([]); setLoading(false); return; }
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('reservation_prolongations')
        .select('*')
        .eq('reservation_id', reservationId)
        .order('date_debut', { ascending: true });

      if (error) throw error;
      setProlongations(data || []);
    } catch (err) {
      console.error('Erreur chargement prolongations:', err);
      setProlongations([]);
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => { fetchProlongations(); }, [fetchProlongations]);

  // Récupère les chambres disponibles pour une plage de dates
  const getAvailableRooms = async (hotelId: number, dateDebut: string, dateFin: string, excludeReservationId?: number): Promise<AvailableRoom[]> => {
    try {
      // Récupérer toutes les chambres de l'hôtel
      const { data: allRooms, error: roomsError } = await supabase
        .from('rooms')
        .select('id, numero, type, prix_nuit, hotel_id')
        .eq('hotel_id', hotelId);

      if (roomsError || !allRooms) return [];

      // Récupérer les réservations qui chevauchent la période
      let query = supabase
        .from('reservations')
        .select('chambre_id')
        .eq('hotel_id', hotelId)
        .in('statut', ['confirmed', 'pending', 'CONFIRMEE', 'EN_COURS'])
        .lt('date_arrivee', dateFin)
        .gt('date_depart', dateDebut);

      if (excludeReservationId) {
        query = query.neq('id', excludeReservationId);
      }

      const { data: conflicts } = await query;
      const occupiedRoomIds = new Set((conflicts || []).map((c: any) => c.chambre_id));

      return allRooms.filter((room: any) => !occupiedRoomIds.has(room.id));
    } catch (err) {
      console.error('Erreur vérification disponibilité:', err);
      return [];
    }
  };

  // Crée une nouvelle prolongation et met à jour la réservation
  const createProlongation = async (params: CreateProlongationParams) => {
    if (!reservationId) return null;

    try {
      // Récupérer la réservation actuelle pour la date de départ courante
      const { data: currentRes, error: resError } = await supabase
        .from('reservations')
        .select('date_depart, date_arrivee, chambre_id, duree, total_amount, prix')
        .eq('id', reservationId)
        .single();

      if (resError || !currentRes) throw resError || new Error('Réservation introuvable');

      const dateDebut = currentRes.date_depart; // La prolongation commence là où la réservation finit
      const dateFin = params.dateFin;
      const nuits = Math.ceil((new Date(dateFin).getTime() - new Date(dateDebut).getTime()) / (1000 * 60 * 60 * 24));

      if (nuits <= 0) throw new Error('La date de fin doit être après la date de départ actuelle');

      const total = nuits * params.prixNuit;

      // 1. Insérer la prolongation
      const { data: prolongation, error: insertError } = await supabase
        .from('reservation_prolongations')
        .insert({
          reservation_id: reservationId,
          date_debut: dateDebut,
          date_fin: dateFin,
          nuits,
          chambre_id: params.chambreId,
          chambre_numero: params.chambreNumero,
          changement_chambre: params.changementChambre,
          ancienne_chambre_id: params.ancienneChambreId || currentRes.chambre_id,
          ancienne_chambre_numero: params.ancienneChambreNumero,
          prix_nuit: params.prixNuit,
          total,
          motif: params.motif,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // 2. Mettre à jour la réservation (nouvelle date de départ, durée, total, chambre si changée)
      const newDuree = Math.ceil((new Date(dateFin).getTime() - new Date(currentRes.date_arrivee).getTime()) / (1000 * 60 * 60 * 24));
      const updateData: Record<string, any> = {
        date_depart: dateFin,
        duree: newDuree,
        total_amount: (currentRes.total_amount || currentRes.prix * currentRes.duree) + total,
      };

      // Si changement de chambre, mettre à jour la chambre de la réservation
      if (params.changementChambre) {
        updateData.chambre_id = params.chambreId;
        updateData.room_rate = params.prixNuit;
        updateData.prix = params.prixNuit;
      }

      const { error: updateError } = await supabase
        .from('reservations')
        .update(updateData)
        .eq('id', reservationId);

      if (updateError) throw updateError;

      await fetchProlongations();
      return prolongation;
    } catch (err) {
      console.error('Erreur création prolongation:', err);
      throw err;
    }
  };

  // Calcule la timeline complète d'occupation
  const getOccupationTimeline = () => {
    return prolongations.map(p => ({
      type: p.changement_chambre ? 'prolongation + changement' : 'prolongation',
      dateDebut: p.date_debut,
      dateFin: p.date_fin,
      nuits: p.nuits,
      chambre: p.chambre_numero,
      prixNuit: p.prix_nuit,
      total: p.total,
      motif: p.motif,
      numero: p.numero_prolongation,
    }));
  };

  // Calcule le total pour une période donnée
  const calculatePeriodTotal = (dateDebut: string, dateFin: string, basePrixNuit: number, baseDateArrivee: string, baseDateDepart: string) => {
    const start = new Date(dateDebut);
    const end = new Date(dateFin);
    let total = 0;
    let details: { periode: string; chambre: string; nuits: number; prixNuit: number; sousTotal: number }[] = [];

    // Période initiale (avant toute prolongation)
    const firstProlStart = prolongations.length > 0 ? new Date(prolongations[0].date_debut) : null;
    const baseEnd = firstProlStart ? new Date(Math.min(firstProlStart.getTime(), end.getTime())) : end;
    const baseStart = new Date(Math.max(start.getTime(), new Date(baseDateArrivee).getTime()));

    if (baseStart < baseEnd && baseStart < (firstProlStart || end)) {
      const nuits = Math.ceil((baseEnd.getTime() - baseStart.getTime()) / (1000 * 60 * 60 * 24));
      if (nuits > 0) {
        const st = nuits * basePrixNuit;
        total += st;
        details.push({ periode: `${baseStart.toLocaleDateString('fr-FR')} → ${baseEnd.toLocaleDateString('fr-FR')}`, chambre: 'Initiale', nuits, prixNuit: basePrixNuit, sousTotal: st });
      }
    }

    // Prolongations qui chevauchent la période demandée
    for (const p of prolongations) {
      const pStart = new Date(Math.max(start.getTime(), new Date(p.date_debut).getTime()));
      const pEnd = new Date(Math.min(end.getTime(), new Date(p.date_fin).getTime()));
      if (pStart < pEnd) {
        const nuits = Math.ceil((pEnd.getTime() - pStart.getTime()) / (1000 * 60 * 60 * 24));
        if (nuits > 0) {
          const st = nuits * p.prix_nuit;
          total += st;
          details.push({ periode: `${pStart.toLocaleDateString('fr-FR')} → ${pEnd.toLocaleDateString('fr-FR')}`, chambre: p.chambre_numero || 'N/A', nuits, prixNuit: p.prix_nuit, sousTotal: st });
        }
      }
    }

    return { total, details };
  };

  return {
    prolongations,
    loading,
    createProlongation,
    getAvailableRooms,
    getOccupationTimeline,
    calculatePeriodTotal,
    refreshProlongations: fetchProlongations,
  };
}
