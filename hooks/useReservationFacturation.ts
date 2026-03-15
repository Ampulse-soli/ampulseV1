'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type { FacturePeriode, Facture, LigneFacture } from '@/lib/supabase';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface PeriodeFacturable {
  id: string; // clé unique pour le rendu React
  type: FacturePeriode['type_periode'];
  label: string;
  date_debut: string;
  date_fin: string;
  nuits: number;
  prix_nuit: number;
  montant_ht: number;
  prolongation_id?: number;
  bon_commande_ref?: string;
  // Statut de facturation
  facturee: boolean;
  facture_id?: number;
  facture_numero?: string;
  facture_statut?: string;
  periode_id?: number; // id dans factures_periodes
  avoir_facture_id?: number;
  avoir_numero?: string;
  statut_periode?: FacturePeriode['statut'];
}

export interface FacturationStats {
  totalFacturable: number;
  totalFacture: number;
  totalAvoir: number;
  totalRestant: number;
  periodesFacturees: number;
  periodesNonFacturees: number;
  periodesAvoir: number;
}

export interface CreateFacturePeriodeParams {
  type_periode: FacturePeriode['type_periode'];
  date_debut: string;
  date_fin: string;
  nuits: number;
  prix_nuit: number;
  montant_ht: number;
  taux_tva: number;
  prolongation_id?: number;
  bon_commande_ref?: string;
  client_nom: string;
  client_email?: string;
  client_adresse?: string;
  operateur_id?: number;
  notes?: string;
}

// ─── Hook principal ─────────────────────────────────────────────────────────

export function useReservationFacturation(reservationId: number | undefined) {
  const [periodes, setPeriodes] = useState<PeriodeFacturable[]>([]);
  const [facturePeriodes, setFacturePeriodes] = useState<FacturePeriode[]>([]);
  const [facturesLiees, setFacturesLiees] = useState<Facture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Charger toutes les données de facturation ──────────────────────────

  const load = useCallback(async () => {
    if (!reservationId) { setLoading(false); return; }
    try {
      setLoading(true);
      setError(null);

      // 1. Données de la réservation
      const { data: reservation, error: resErr } = await supabase
        .from('reservations')
        .select('id, date_arrivee, date_depart, prix, duree, hotel_id, chambre_id, usager_id, operateur_id')
        .eq('id', reservationId)
        .single();
      if (resErr) throw resErr;
      if (!reservation) throw new Error('Réservation introuvable');

      // 2. Prolongations
      const { data: prolongations } = await supabase
        .from('reservation_prolongations')
        .select('*')
        .eq('reservation_id', reservationId)
        .order('date_debut')
        .limit(100);

      // 3. Périodes déjà facturées
      const { data: existingPeriodes } = await supabase
        .from('factures_periodes')
        .select('*')
        .eq('reservation_id', reservationId)
        .order('date_debut')
        .limit(100);

      // 4. Factures liées
      const factureIds = Array.from(new Set((existingPeriodes || []).map(p => p.facture_id).filter(Boolean)));
      const avoirIds = Array.from(new Set((existingPeriodes || []).filter(p => p.avoir_facture_id).map(p => p.avoir_facture_id!)));
      const allIds = Array.from(new Set(factureIds.concat(avoirIds)));

      let factures: Facture[] = [];
      if (allIds.length > 0) {
        const { data } = await supabase.from('factures').select('*').in('id', allIds).limit(100);
        factures = data || [];
      }

      setFacturePeriodes(existingPeriodes || []);
      setFacturesLiees(factures);

      // 5. Construire la liste des périodes facturables
      const periodesList: PeriodeFacturable[] = [];
      const prols = prolongations || [];
      const existing = existingPeriodes || [];

      // Période initiale : de date_arrivee jusqu'à la 1ère prolongation (ou date_depart si pas de prolongation)
      const dateFinInitiale = prols.length > 0 ? prols[0].date_debut : reservation.date_depart;
      const nuitsInitiales = Math.max(1, Math.ceil(
        (new Date(dateFinInitiale).getTime() - new Date(reservation.date_arrivee).getTime()) / (1000 * 60 * 60 * 24)
      ));

      const periodeInitiale = existing.find(
        p => p.type_periode === 'periode_initiale' && p.statut !== 'annulee'
      );
      const avoirInitiale = periodeInitiale?.avoir_facture_id
        ? factures.find(f => f.id === periodeInitiale.avoir_facture_id)
        : undefined;
      const factureInitiale = periodeInitiale
        ? factures.find(f => f.id === periodeInitiale.facture_id)
        : undefined;

      periodesList.push({
        id: 'initiale',
        type: 'periode_initiale',
        label: 'Période initiale',
        date_debut: reservation.date_arrivee,
        date_fin: dateFinInitiale,
        nuits: nuitsInitiales,
        prix_nuit: reservation.prix || 0,
        montant_ht: nuitsInitiales * (reservation.prix || 0),
        facturee: !!periodeInitiale && periodeInitiale.statut === 'facturee',
        facture_id: periodeInitiale?.facture_id,
        facture_numero: factureInitiale?.numero,
        facture_statut: factureInitiale?.statut,
        periode_id: periodeInitiale?.id,
        avoir_facture_id: periodeInitiale?.avoir_facture_id ?? undefined,
        avoir_numero: avoirInitiale?.numero,
        statut_periode: periodeInitiale?.statut,
      });

      // Prolongations
      prols.forEach((prol) => {
        const periodeProl = existing.find(
          p => p.type_periode === 'prolongation' && p.prolongation_id === prol.id && p.statut !== 'annulee'
        );
        const factureProl = periodeProl ? factures.find(f => f.id === periodeProl.facture_id) : undefined;
        const avoirProl = periodeProl?.avoir_facture_id
          ? factures.find(f => f.id === periodeProl.avoir_facture_id)
          : undefined;

        periodesList.push({
          id: `prol-${prol.id}`,
          type: 'prolongation',
          label: `Prolongation${prol.numero_prolongation ? ` ${prol.numero_prolongation}` : ''}`,
          date_debut: prol.date_debut,
          date_fin: prol.date_fin,
          nuits: prol.nuits,
          prix_nuit: prol.prix_nuit,
          montant_ht: prol.total,
          prolongation_id: prol.id,
          facturee: !!periodeProl && periodeProl.statut === 'facturee',
          facture_id: periodeProl?.facture_id,
          facture_numero: factureProl?.numero,
          facture_statut: factureProl?.statut,
          periode_id: periodeProl?.id,
          avoir_facture_id: periodeProl?.avoir_facture_id ?? undefined,
          avoir_numero: avoirProl?.numero,
          statut_periode: periodeProl?.statut,
        });
      });

      // Périodes personnalisées et bons de commande déjà facturés
      existing
        .filter(p => (p.type_periode === 'personnalise' || p.type_periode === 'bon_commande') && p.statut !== 'annulee')
        .forEach(p => {
          const facP = factures.find(f => f.id === p.facture_id);
          const avoirP = p.avoir_facture_id ? factures.find(f => f.id === p.avoir_facture_id) : undefined;
          periodesList.push({
            id: `custom-${p.id}`,
            type: p.type_periode as PeriodeFacturable['type'],
            label: p.type_periode === 'bon_commande'
              ? `Bon de commande ${p.bon_commande_ref || ''}`
              : `Personnalisée`,
            date_debut: p.date_debut,
            date_fin: p.date_fin,
            nuits: p.nuits,
            prix_nuit: p.prix_nuit,
            montant_ht: p.montant_ht,
            bon_commande_ref: p.bon_commande_ref || undefined,
            facturee: p.statut === 'facturee',
            facture_id: p.facture_id,
            facture_numero: facP?.numero,
            facture_statut: facP?.statut,
            periode_id: p.id,
            avoir_facture_id: p.avoir_facture_id ?? undefined,
            avoir_numero: avoirP?.numero,
            statut_periode: p.statut,
          });
        });

      setPeriodes(periodesList);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur chargement facturation');
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => { load(); }, [load]);

  // ── Stats de facturation ───────────────────────────────────────────────

  const stats: FacturationStats = (() => {
    const standard = periodes.filter(p => p.type === 'periode_initiale' || p.type === 'prolongation');
    const totalFacturable = standard.reduce((s, p) => s + p.montant_ht, 0);
    const totalFacture = standard.filter(p => p.facturee).reduce((s, p) => s + p.montant_ht, 0);
    const totalAvoir = standard.filter(p => p.statut_periode === 'avoir').reduce((s, p) => s + p.montant_ht, 0);
    return {
      totalFacturable,
      totalFacture,
      totalAvoir,
      totalRestant: totalFacturable - totalFacture + totalAvoir,
      periodesFacturees: periodes.filter(p => p.facturee).length,
      periodesNonFacturees: periodes.filter(p => !p.facturee && p.statut_periode !== 'avoir').length,
      periodesAvoir: periodes.filter(p => p.statut_periode === 'avoir').length,
    };
  })();

  // ── Créer une facture pour une période ─────────────────────────────────

  const creerFacturePeriode = async (params: CreateFacturePeriodeParams): Promise<Facture | null> => {
    if (!reservationId) return null;

    // Récupérer le hotel_id de la réservation
    const { data: res } = await supabase
      .from('reservations')
      .select('hotel_id')
      .eq('id', reservationId)
      .single();
    if (!res) throw new Error('Réservation introuvable');

    const montant_tva = params.montant_ht * (params.taux_tva / 100);
    const montant_ttc = params.montant_ht + montant_tva;

    // 1. Générer le numéro de facture
    const { data: numero, error: numErr } = await supabase.rpc('generate_numero_facture', {
      p_hotel_id: res.hotel_id,
      p_prefixe: 'FAC',
    });
    if (numErr) throw numErr;

    // 2. Créer la facture
    const { data: facture, error: factErr } = await supabase
      .from('factures')
      .insert({
        hotel_id: res.hotel_id,
        numero,
        type: 'standard' as const,
        client_id: null,
        client_nom: params.client_nom,
        client_email: params.client_email || null,
        client_adresse: params.client_adresse || null,
        client_siret: null,
        reservation_id: reservationId,
        operateur_id: params.operateur_id || null,
        facture_originale_id: null,
        date_emission: new Date().toISOString().split('T')[0],
        date_echeance: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        montant_ht: params.montant_ht,
        montant_tva,
        montant_ttc,
        montant_paye: 0,
        statut: 'emise' as const,
        notes: params.notes || null,
        reference_externe: null,
        conditions_paiement: '30 jours net',
        created_by: null,
      })
      .select()
      .single();
    if (factErr) throw factErr;

    // 3. Créer la ligne de facture
    const { error: ligneErr } = await supabase.from('lignes_facture').insert({
      facture_id: facture.id,
      description: `Hébergement ${params.nuits} nuit(s) du ${new Date(params.date_debut).toLocaleDateString('fr-FR')} au ${new Date(params.date_fin).toLocaleDateString('fr-FR')}`,
      quantite: params.nuits,
      prix_unitaire_ht: params.prix_nuit,
      taux_tva_id: null,
      taux_tva_valeur: params.taux_tva,
      remise_pourcentage: 0,
      montant_ht: params.montant_ht,
      montant_tva,
      montant_ttc,
      centre_analytique_id: null,
      ordre: 0,
    });
    if (ligneErr) throw ligneErr;

    // 4. Créer l'entrée factures_periodes
    const { error: periodeErr } = await supabase.from('factures_periodes').insert({
      facture_id: facture.id,
      reservation_id: reservationId,
      prolongation_id: params.prolongation_id || null,
      type_periode: params.type_periode,
      date_debut: params.date_debut,
      date_fin: params.date_fin,
      nuits: params.nuits,
      prix_nuit: params.prix_nuit,
      montant_ht: params.montant_ht,
      montant_tva,
      montant_ttc,
      statut: 'facturee',
      bon_commande_ref: params.bon_commande_ref || null,
    });
    if (periodeErr) throw periodeErr;

    await load();
    return facture;
  };

  // ── Créer un avoir pour une période facturée ───────────────────────────

  const creerAvoir = async (periodeId: number): Promise<Facture | null> => {
    // Récupérer la période
    const periode = facturePeriodes.find(p => p.id === periodeId);
    if (!periode) throw new Error('Période introuvable');

    const factureOriginale = facturesLiees.find(f => f.id === periode.facture_id);
    if (!factureOriginale) throw new Error('Facture originale introuvable');

    // Générer le numéro d'avoir
    const { data: numero, error: numErr } = await supabase.rpc('generate_numero_facture', {
      p_hotel_id: factureOriginale.hotel_id,
      p_prefixe: 'AVO',
    });
    if (numErr) throw numErr;

    // Créer l'avoir (montants négatifs)
    const { data: avoir, error: avoirErr } = await supabase
      .from('factures')
      .insert({
        hotel_id: factureOriginale.hotel_id,
        numero,
        type: 'avoir' as const,
        client_id: factureOriginale.client_id,
        client_nom: factureOriginale.client_nom,
        client_email: factureOriginale.client_email,
        client_adresse: factureOriginale.client_adresse,
        client_siret: factureOriginale.client_siret,
        reservation_id: reservationId!,
        operateur_id: factureOriginale.operateur_id,
        facture_originale_id: factureOriginale.id,
        date_emission: new Date().toISOString().split('T')[0],
        date_echeance: null,
        montant_ht: -periode.montant_ht,
        montant_tva: -periode.montant_tva,
        montant_ttc: -periode.montant_ttc,
        montant_paye: 0,
        statut: 'emise' as const,
        notes: `Avoir sur facture ${factureOriginale.numero}`,
        reference_externe: null,
        conditions_paiement: null,
        created_by: null,
      })
      .select()
      .single();
    if (avoirErr) throw avoirErr;

    // Créer la ligne de facture pour l'avoir (montants négatifs)
    const { error: ligneErr } = await supabase.from('lignes_facture').insert({
      facture_id: avoir.id,
      description: `Avoir — Hébergement ${periode.nuits} nuit(s) du ${new Date(periode.date_debut).toLocaleDateString('fr-FR')} au ${new Date(periode.date_fin).toLocaleDateString('fr-FR')} (annulation facture ${factureOriginale.numero})`,
      quantite: periode.nuits,
      prix_unitaire_ht: -periode.prix_nuit,
      taux_tva_id: null,
      taux_tva_valeur: periode.montant_tva && periode.montant_ht ? Math.round((periode.montant_tva / periode.montant_ht) * 100 * 100) / 100 : 10,
      remise_pourcentage: 0,
      montant_ht: -periode.montant_ht,
      montant_tva: -periode.montant_tva,
      montant_ttc: -periode.montant_ttc,
      centre_analytique_id: null,
      ordre: 0,
    });
    if (ligneErr) throw ligneErr;

    // Marquer la période comme avoir
    await supabase
      .from('factures_periodes')
      .update({ statut: 'avoir', avoir_facture_id: avoir.id })
      .eq('id', periodeId);

    await load();
    return avoir;
  };

  return {
    periodes,
    facturePeriodes,
    facturesLiees,
    stats,
    loading,
    error,
    creerFacturePeriode,
    creerAvoir,
    refresh: load,
  };
}

// ─── Hook pour la vue globale Comptabilité > Factures ────────────────────────

export interface SejourFacturation {
  reservation_id: number;
  reservation_number: string;
  usager: string;
  usager_id: number | null;
  hotel_id: number;
  hotel_nom: string;
  prescripteur: string;
  operateur_id: number | null;
  date_arrivee: string;
  date_depart: string;
  duree: number;
  prix_nuit: number;
  montant_total: number;
  statut_reservation: string;
  // Facturation
  montant_facture: number;
  montant_avoir: number;
  montant_restant: number;
  nb_factures: number;
  nb_avoirs: number;
  statut_facturation: 'non_facture' | 'partiellement_facture' | 'facture' | 'avoir_partiel';
  statut_paiement: 'non_paye' | 'partiellement_paye' | 'paye' | 'en_retard';
  factures: Array<{
    id: number;
    numero: string;
    montant_ttc: number;
    montant_paye: number;
    statut: string;
    date_emission: string;
    type: string;
  }>;
}

export function useFacturationGlobale(hotelId?: number, filters?: {
  statutFacturation?: string;
  statutPaiement?: string;
  search?: string;
  dateDebutSejour?: string;
  dateFinSejour?: string;
  dateDebutFacture?: string;
  dateFinFacture?: string;
  operateurId?: number;
  hasImpaye?: boolean;
  hasAvoir?: boolean;
  hasPeriodesRestantes?: boolean;
}) {
  const [sejours, setSejours] = useState<SejourFacturation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [globalStats, setGlobalStats] = useState({
    totalSejours: 0,
    nonFactures: 0,
    partiellementFactures: 0,
    factures: 0,
    totalFacture: 0,
    totalPaye: 0,
    totalRestantDu: 0,
    totalAvoirs: 0,
    nbImpayes: 0,
  });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Charger les réservations avec leurs factures_periodes
      let resQuery = supabase
        .from('reservations')
        .select('id, reservation_number, usager_id, hotel_id, date_arrivee, date_depart, duree, prix, total_amount, statut, operateur_id, usager:usagers(nom, prenom)')
        .order('date_arrivee', { ascending: false })
        .limit(500);

      if (hotelId) resQuery = resQuery.eq('hotel_id', hotelId);
      if (filters?.dateDebutSejour) resQuery = resQuery.gte('date_arrivee', filters.dateDebutSejour);
      if (filters?.dateFinSejour) resQuery = resQuery.lte('date_arrivee', filters.dateFinSejour);
      if (filters?.operateurId) resQuery = resQuery.eq('operateur_id', filters.operateurId);
      if (filters?.search) {
        resQuery = resQuery.or(`reservation_number.ilike.%${filters.search}%`);
      }

      const { data: reservations, error: resErr } = await resQuery;
      if (resErr) throw resErr;
      if (!reservations || reservations.length === 0) {
        setSejours([]);
        setGlobalStats({ totalSejours: 0, nonFactures: 0, partiellementFactures: 0, factures: 0, totalFacture: 0, totalPaye: 0, totalRestantDu: 0, totalAvoirs: 0, nbImpayes: 0 });
        setLoading(false);
        return;
      }

      const resIds = reservations.map(r => r.id);

      // Charger les périodes facturées
      const { data: allPeriodes } = await supabase
        .from('factures_periodes')
        .select('*')
        .in('reservation_id', resIds)
        .limit(2000);

      // Charger les factures liées
      const factureIds = Array.from(new Set((allPeriodes || []).map(p => p.facture_id)));
      const avoirFactureIds = Array.from(new Set((allPeriodes || []).filter(p => p.avoir_facture_id).map(p => p.avoir_facture_id!)));
      const allFactureIds = Array.from(new Set(factureIds.concat(avoirFactureIds)));

      let allFactures: Facture[] = [];
      if (allFactureIds.length > 0) {
        const { data } = await supabase.from('factures').select('*').in('id', allFactureIds).limit(2000);
        allFactures = data || [];
      }

      // Aussi charger les factures liées directement par reservation_id
      const { data: directFactures } = await supabase
        .from('factures')
        .select('*')
        .in('reservation_id', resIds)
        .limit(2000);
      if (directFactures) {
        const existingIds = new Set(allFactures.map(f => f.id));
        directFactures.forEach(f => {
          if (!existingIds.has(f.id)) allFactures.push(f);
        });
      }

      // Charger les hôtels pour les noms
      const hotelIds = Array.from(new Set(reservations.map(r => r.hotel_id)));
      const { data: hotels } = await supabase
        .from('hotels')
        .select('id, nom')
        .in('id', hotelIds)
        .limit(100);
      const hotelMap = new Map((hotels || []).map(h => [h.id, h.nom]));

      // Charger les opérateurs pour le prescripteur
      const opIds = Array.from(new Set(reservations.filter(r => r.operateur_id).map(r => r.operateur_id!)));
      let opMap = new Map<number, string>();
      if (opIds.length > 0) {
        const { data: ops } = await supabase
          .from('operateurs_sociaux')
          .select('id, nom, prenom, organisation')
          .in('id', opIds)
          .limit(100);
        opMap = new Map((ops || []).map(o => [o.id, `${o.prenom} ${o.nom} - ${o.organisation}`]));
      }

      // Construire les séjours
      const sejoursList: SejourFacturation[] = reservations.map(res => {
        const periodes = (allPeriodes || []).filter(p => p.reservation_id === res.id);
        const facIdsForRes = Array.from(new Set(periodes.map(p => p.facture_id)));
        const factures = allFactures.filter(f => facIdsForRes.includes(f.id) || f.reservation_id === res.id);

        const facturesStandard = factures.filter(f => f.type !== 'avoir');
        const avoirs = factures.filter(f => f.type === 'avoir');

        const montantTotal = res.total_amount || (res.prix || 0) * (res.duree || 0);
        const montantFacture = periodes.filter(p => p.statut === 'facturee').reduce((s, p) => s + (p.montant_ttc || 0), 0);
        const montantAvoir = avoirs.reduce((s, f) => s + Math.abs(f.montant_ttc || 0), 0);
        const montantPaye = facturesStandard.reduce((s, f) => s + (f.montant_paye || 0), 0);
        const montantRestant = montantFacture - montantPaye - montantAvoir;

        let statutFacturation: SejourFacturation['statut_facturation'] = 'non_facture';
        if (montantFacture > 0 && montantAvoir > 0 && montantAvoir < montantFacture) statutFacturation = 'avoir_partiel';
        else if (montantFacture >= montantTotal && montantTotal > 0) statutFacturation = 'facture';
        else if (montantFacture > 0) statutFacturation = 'partiellement_facture';

        let statutPaiement: SejourFacturation['statut_paiement'] = 'non_paye';
        if (facturesStandard.length > 0) {
          const hasEnRetard = facturesStandard.some(f => f.statut === 'en_retard');
          if (hasEnRetard) statutPaiement = 'en_retard';
          else if (montantPaye >= montantFacture && montantFacture > 0) statutPaiement = 'paye';
          else if (montantPaye > 0) statutPaiement = 'partiellement_paye';
        }

        return {
          reservation_id: res.id,
          reservation_number: res.reservation_number || `RES-${res.id}`,
          usager: (res.usager as any)?.prenom && (res.usager as any)?.nom ? `${(res.usager as any).prenom} ${(res.usager as any).nom}` : '—',
          usager_id: res.usager_id,
          hotel_id: res.hotel_id,
          hotel_nom: hotelMap.get(res.hotel_id) || '—',
          prescripteur: res.operateur_id ? (opMap.get(res.operateur_id) || '—') : '—',
          operateur_id: res.operateur_id,
          date_arrivee: res.date_arrivee,
          date_depart: res.date_depart,
          duree: res.duree || 0,
          prix_nuit: res.prix || 0,
          montant_total: montantTotal,
          statut_reservation: res.statut,
          montant_facture: montantFacture,
          montant_avoir: montantAvoir,
          montant_restant: Math.max(0, montantRestant),
          nb_factures: facturesStandard.length,
          nb_avoirs: avoirs.length,
          statut_facturation: statutFacturation,
          statut_paiement: statutPaiement,
          factures: factures.map(f => ({
            id: f.id,
            numero: f.numero,
            montant_ttc: f.montant_ttc,
            montant_paye: f.montant_paye,
            statut: f.statut,
            date_emission: f.date_emission,
            type: f.type,
          })),
        };
      });

      // Appliquer les filtres côté client
      let filtered = sejoursList;
      if (filters?.statutFacturation && filters.statutFacturation !== 'tous') {
        filtered = filtered.filter(s => s.statut_facturation === filters.statutFacturation);
      }
      if (filters?.statutPaiement && filters.statutPaiement !== 'tous') {
        filtered = filtered.filter(s => s.statut_paiement === filters.statutPaiement);
      }
      if (filters?.hasImpaye) {
        filtered = filtered.filter(s => s.montant_restant > 0);
      }
      if (filters?.hasAvoir) {
        filtered = filtered.filter(s => s.nb_avoirs > 0);
      }
      if (filters?.hasPeriodesRestantes) {
        filtered = filtered.filter(s => s.statut_facturation !== 'facture');
      }

      setSejours(filtered);

      // Stats globales
      setGlobalStats({
        totalSejours: sejoursList.length,
        nonFactures: sejoursList.filter(s => s.statut_facturation === 'non_facture').length,
        partiellementFactures: sejoursList.filter(s => s.statut_facturation === 'partiellement_facture').length,
        factures: sejoursList.filter(s => s.statut_facturation === 'facture').length,
        totalFacture: sejoursList.reduce((s, j) => s + j.montant_facture, 0),
        totalPaye: sejoursList.reduce((s, j) => s + j.factures.filter(f => f.type !== 'avoir').reduce((ss, f) => ss + f.montant_paye, 0), 0),
        totalRestantDu: sejoursList.reduce((s, j) => s + j.montant_restant, 0),
        totalAvoirs: sejoursList.reduce((s, j) => s + j.montant_avoir, 0),
        nbImpayes: sejoursList.filter(s => s.statut_paiement === 'en_retard').length,
      });

    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur chargement facturation globale');
    } finally {
      setLoading(false);
    }
  }, [hotelId, filters?.statutFacturation, filters?.statutPaiement, filters?.search, filters?.dateDebutSejour, filters?.dateFinSejour, filters?.operateurId, filters?.hasImpaye, filters?.hasAvoir, filters?.hasPeriodesRestantes]);

  useEffect(() => { load(); }, [load]);

  return { sejours, globalStats, loading, error, refresh: load };
}
