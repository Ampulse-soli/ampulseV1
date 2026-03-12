'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import type {
  Facture,
  LigneFacture,
  Paiement,
  JournalComptable,
  EcritureComptable,
  TauxTva,
  CentreAnalytique,
  ExportComptable,
  ParametresComptables,
  TaxeSejour,
  FactureWithDetails,
} from '@/lib/supabase';

// =============================================
// HOOK: Taux de TVA
// =============================================
export function useTauxTva(hotelId?: number) {
  const [taux, setTaux] = useState<TauxTva[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      const query = supabase
        .from('taux_tva')
        .select('*')
        .eq('actif', true)
        .order('taux', { ascending: false });

      const { data, error: err } = await query;
      if (err) throw err;
      setTaux(data || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erreur chargement TVA';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const create = async (payload: Omit<TauxTva, 'id' | 'created_at' | 'updated_at'>) => {
    const { data, error: err } = await supabase.from('taux_tva').insert(payload).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  const update = async (id: number, payload: Partial<TauxTva>) => {
    const { data, error: err } = await supabase.from('taux_tva').update(payload).eq('id', id).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  const remove = async (id: number) => {
    const { error: err } = await supabase.from('taux_tva').update({ actif: false }).eq('id', id);
    if (err) throw err;
    await fetch();
  };

  return { taux, loading, error, refetch: fetch, create, update, remove };
}

// =============================================
// HOOK: Centres Analytiques
// =============================================
export function useCentresAnalytiques(hotelId?: number) {
  const [centres, setCentres] = useState<CentreAnalytique[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let query = supabase.from('centres_analytiques').select('*').eq('actif', true).order('nom');
      if (hotelId) query = query.eq('hotel_id', hotelId);
      const { data, error: err } = await query;
      if (err) throw err;
      setCentres(data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = async (payload: Omit<CentreAnalytique, 'id' | 'created_at' | 'updated_at'>) => {
    const { data, error: err } = await supabase.from('centres_analytiques').insert(payload).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  const update = async (id: number, payload: Partial<CentreAnalytique>) => {
    const { data, error: err } = await supabase.from('centres_analytiques').update(payload).eq('id', id).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  const remove = async (id: number) => {
    const { error: err } = await supabase.from('centres_analytiques').update({ actif: false }).eq('id', id);
    if (err) throw err;
    await fetch();
  };

  return { centres, loading, error, refetch: fetch, create, update, remove };
}

// =============================================
// HOOK: Journaux Comptables
// =============================================
export function useJournauxComptables(hotelId?: number) {
  const [journaux, setJournaux] = useState<JournalComptable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let query = supabase.from('journaux_comptables').select('*').eq('actif', true).order('code');
      if (hotelId) query = query.eq('hotel_id', hotelId);
      const { data, error: err } = await query;
      if (err) throw err;
      setJournaux(data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => { fetch(); }, [fetch]);

  return { journaux, loading, error, refetch: fetch };
}

// =============================================
// HOOK: Écritures Comptables
// =============================================
export function useEcrituresComptables(hotelId?: number, filters?: {
  journalId?: number;
  dateDebut?: string;
  dateFin?: string;
  statut?: string;
}) {
  const [ecritures, setEcritures] = useState<EcritureComptable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('ecritures_comptables')
        .select('*, journal:journaux_comptables(code, nom, type)', { count: 'exact' })
        .order('date_ecriture', { ascending: false })
        .order('id', { ascending: false })
        .limit(100);

      if (hotelId) query = query.eq('hotel_id', hotelId);
      if (filters?.journalId) query = query.eq('journal_id', filters.journalId);
      if (filters?.dateDebut) query = query.gte('date_ecriture', filters.dateDebut);
      if (filters?.dateFin) query = query.lte('date_ecriture', filters.dateFin);
      if (filters?.statut) query = query.eq('statut', filters.statut);

      const { data, error: err, count } = await query;
      if (err) throw err;
      setEcritures(data || []);
      setTotal(count || 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [hotelId, filters?.journalId, filters?.dateDebut, filters?.dateFin, filters?.statut]);

  useEffect(() => { fetch(); }, [fetch]);

  return { ecritures, loading, error, total, refetch: fetch };
}

// =============================================
// HOOK: Factures
// =============================================
export function useFactures(hotelId?: number, filters?: {
  statut?: string;
  dateDebut?: string;
  dateFin?: string;
  search?: string;
}) {
  const [factures, setFactures] = useState<Facture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    payees: 0,
    enAttente: 0,
    enRetard: 0,
    montantTotal: 0,
    montantPaye: 0,
    montantRestant: 0,
  });

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('factures')
        .select('*')
        .order('date_emission', { ascending: false })
        .order('id', { ascending: false })
        .limit(200);

      if (hotelId) query = query.eq('hotel_id', hotelId);
      if (filters?.statut && filters.statut !== 'tous') query = query.eq('statut', filters.statut);
      if (filters?.dateDebut) query = query.gte('date_emission', filters.dateDebut);
      if (filters?.dateFin) query = query.lte('date_emission', filters.dateFin);
      if (filters?.search) {
        query = query.or(`numero.ilike.%${filters.search}%,client_nom.ilike.%${filters.search}%`);
      }

      const { data, error: err } = await query;
      if (err) throw err;
      const items = data || [];
      setFactures(items);

      // Calculer les stats
      setStats({
        total: items.length,
        payees: items.filter(f => f.statut === 'payee').length,
        enAttente: items.filter(f => ['emise', 'brouillon', 'partiellement_payee'].includes(f.statut)).length,
        enRetard: items.filter(f => f.statut === 'en_retard').length,
        montantTotal: items.reduce((sum, f) => sum + (f.montant_ttc || 0), 0),
        montantPaye: items.reduce((sum, f) => sum + (f.montant_paye || 0), 0),
        montantRestant: items.reduce((sum, f) => sum + Math.max(0, (f.montant_ttc || 0) - (f.montant_paye || 0)), 0),
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [hotelId, filters?.statut, filters?.dateDebut, filters?.dateFin, filters?.search]);

  useEffect(() => { fetch(); }, [fetch]);

  const getFactureWithDetails = async (id: number): Promise<FactureWithDetails | null> => {
    const [factureRes, lignesRes, paiementsRes] = await Promise.all([
      supabase.from('factures').select('*').eq('id', id).single(),
      supabase.from('lignes_facture').select('*').eq('facture_id', id).order('ordre'),
      supabase.from('paiements').select('*').eq('facture_id', id).order('date_paiement'),
    ]);
    if (factureRes.error) throw factureRes.error;
    return {
      ...factureRes.data,
      lignes: lignesRes.data || [],
      paiements: paiementsRes.data || [],
    };
  };

  const createFacture = async (
    payload: Omit<Facture, 'id' | 'numero' | 'montant_paye' | 'created_at' | 'updated_at'>,
    lignes: Omit<LigneFacture, 'id' | 'facture_id' | 'created_at'>[]
  ) => {
    // Générer le numéro de facture
    const { data: numData, error: numErr } = await supabase.rpc('generate_numero_facture', {
      p_hotel_id: payload.hotel_id,
      p_prefixe: payload.type === 'avoir' ? 'AVO' : 'FAC',
    });
    if (numErr) throw numErr;

    const { data: facture, error: factErr } = await supabase
      .from('factures')
      .insert({ ...payload, numero: numData, montant_paye: 0 })
      .select()
      .single();
    if (factErr) throw factErr;

    if (lignes.length > 0) {
      const { error: lignesErr } = await supabase.from('lignes_facture').insert(
        lignes.map((l, i) => ({ ...l, facture_id: facture.id, ordre: i }))
      );
      if (lignesErr) throw lignesErr;
    }

    await fetch();
    return facture;
  };

  const updateFacture = async (id: number, payload: Partial<Facture>) => {
    const { data, error: err } = await supabase.from('factures').update(payload).eq('id', id).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  const annulerFacture = async (id: number) => {
    const { error: err } = await supabase.from('factures').update({ statut: 'annulee' }).eq('id', id);
    if (err) throw err;
    await fetch();
  };

  const updateStatuts = useCallback(async () => {
    // Marquer les factures en retard (date_echeance dépassée et non payées)
    if (!hotelId) return;
    await supabase
      .from('factures')
      .update({ statut: 'en_retard' })
      .eq('hotel_id', hotelId)
      .eq('statut', 'emise')
      .lt('date_echeance', new Date().toISOString().split('T')[0]);
    await fetch();
  }, [hotelId, fetch]);

  return {
    factures, loading, error, stats, refetch: fetch,
    getFactureWithDetails, createFacture, updateFacture, annulerFacture, updateStatuts
  };
}

// =============================================
// HOOK: Paiements
// =============================================
export function usePaiements(hotelId?: number, factureId?: number) {
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('paiements')
        .select('*')
        .order('date_paiement', { ascending: false });

      if (hotelId) query = query.eq('hotel_id', hotelId);
      if (factureId) query = query.eq('facture_id', factureId);

      const { data, error: err } = await query;
      if (err) throw err;
      setPaiements(data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [hotelId, factureId]);

  useEffect(() => { fetch(); }, [fetch]);

  const createPaiement = async (payload: Omit<Paiement, 'id' | 'created_at' | 'updated_at'>) => {
    const { data, error: err } = await supabase.from('paiements').insert(payload).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  const annulerPaiement = async (id: number) => {
    const { error: err } = await supabase.from('paiements').update({ statut: 'annule' }).eq('id', id);
    if (err) throw err;
    await fetch();
  };

  return { paiements, loading, error, refetch: fetch, createPaiement, annulerPaiement };
}

// =============================================
// HOOK: Paramètres Comptables
// =============================================
export function useParametresComptables(hotelId?: number) {
  const [parametres, setParametres] = useState<ParametresComptables | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!hotelId) { setLoading(false); return; }
    try {
      setLoading(true);
      const { data, error: err } = await supabase
        .from('parametres_comptables')
        .select('*')
        .eq('hotel_id', hotelId)
        .single();
      if (err && err.code !== 'PGRST116') throw err;
      setParametres(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => { fetch(); }, [fetch]);

  const save = async (payload: Partial<ParametresComptables>) => {
    if (!hotelId) return;
    if (parametres) {
      const { data, error: err } = await supabase
        .from('parametres_comptables')
        .update(payload)
        .eq('hotel_id', hotelId)
        .select()
        .single();
      if (err) throw err;
      setParametres(data);
      return data;
    } else {
      const { data, error: err } = await supabase
        .from('parametres_comptables')
        .insert({ ...payload, hotel_id: hotelId })
        .select()
        .single();
      if (err) throw err;
      setParametres(data);
      return data;
    }
  };

  return { parametres, loading, error, refetch: fetch, save };
}

// =============================================
// HOOK: Taxe de Séjour
// =============================================
export function useTaxeSejour(hotelId?: number) {
  const [taxes, setTaxes] = useState<TaxeSejour[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('taxe_sejour')
        .select('*')
        .order('periode_debut', { ascending: false });
      if (hotelId) query = query.eq('hotel_id', hotelId);
      const { data, error: err } = await query;
      if (err) throw err;
      setTaxes(data || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = async (payload: Omit<TaxeSejour, 'id' | 'created_at' | 'updated_at'>) => {
    const { data, error: err } = await supabase.from('taxe_sejour').insert(payload).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  const update = async (id: number, payload: Partial<TaxeSejour>) => {
    const { data, error: err } = await supabase.from('taxe_sejour').update(payload).eq('id', id).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  return { taxes, loading, error, refetch: fetch, create, update };
}

// =============================================
// HOOK: Exports Comptables
// =============================================
export function useExportsComptables(hotelId?: number) {
  const [exports, setExports] = useState<ExportComptable[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('exports_comptables')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (hotelId) query = query.eq('hotel_id', hotelId);
      const { data, error: err } = await query;
      if (err) throw err;
      setExports(data || []);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => { fetch(); }, [fetch]);

  const createExport = async (payload: Omit<ExportComptable, 'id' | 'created_at'>) => {
    const { data, error: err } = await supabase.from('exports_comptables').insert(payload).select().single();
    if (err) throw err;
    await fetch();
    return data;
  };

  // Générer le contenu CSV/FEC pour export
  const generateCSV = async (hotelId: number, dateDebut: string, dateFin: string): Promise<string> => {
    const { data: ecritures } = await supabase
      .from('ecritures_comptables')
      .select('*, journal:journaux_comptables(code, nom)')
      .eq('hotel_id', hotelId)
      .gte('date_ecriture', dateDebut)
      .lte('date_ecriture', dateFin)
      .order('date_ecriture');

    if (!ecritures || ecritures.length === 0) return '';

    const headers = ['Date', 'Journal', 'N° Écriture', 'Pièce', 'Libellé', 'Compte Débit', 'Compte Crédit', 'Montant', 'Statut'];
    const rows = ecritures.map(e => [
      e.date_ecriture,
      (e.journal as { code: string } | null)?.code || '',
      e.numero_ecriture || '',
      e.piece_reference || '',
      e.libelle,
      e.compte_debit || '',
      e.compte_credit || '',
      e.montant.toFixed(2),
      e.statut,
    ]);

    return [headers, ...rows].map(r => r.join(';')).join('\n');
  };

  // Générer le FEC (Fichier des Écritures Comptables) format DGFiP
  const generateFEC = async (hotelId: number, dateDebut: string, dateFin: string): Promise<string> => {
    const { data: ecritures } = await supabase
      .from('ecritures_comptables')
      .select('*, journal:journaux_comptables(code, nom)')
      .eq('hotel_id', hotelId)
      .gte('date_ecriture', dateDebut)
      .lte('date_ecriture', dateFin)
      .eq('statut', 'valide')
      .order('date_ecriture');

    if (!ecritures || ecritures.length === 0) return '';

    // En-têtes FEC obligatoires (DGFiP)
    const headers = [
      'JournalCode', 'JournalLib', 'EcritureNum', 'EcritureDate',
      'CompteNum', 'CompteLib', 'CompAuxNum', 'CompAuxLib',
      'PieceRef', 'PieceDate', 'EcritureLib',
      'Debit', 'Credit', 'EcritureLet', 'DateLet',
      'ValidDate', 'Montantdevise', 'Idevise',
    ];

    const rows = ecritures.flatMap(e => {
      const j = e.journal as { code: string; nom: string } | null;
      const dateFormatted = e.date_ecriture.replace(/-/g, '');
      const baseRow = [
        j?.code || '',
        j?.nom || '',
        e.numero_ecriture || String(e.id),
        dateFormatted,
        '', '', '', '',
        e.piece_reference || '',
        dateFormatted,
        e.libelle,
        '', '',
        '', '',
        dateFormatted,
        '', 'EUR',
      ];
      const rowDebit = [...baseRow];
      rowDebit[4] = e.compte_debit || '';
      rowDebit[11] = e.montant.toFixed(2);
      rowDebit[12] = '0.00';

      const rowCredit = [...baseRow];
      rowCredit[4] = e.compte_credit || '';
      rowCredit[11] = '0.00';
      rowCredit[12] = e.montant.toFixed(2);

      return [rowDebit, rowCredit];
    });

    return [headers, ...rows].map(r => r.join('\t')).join('\n');
  };

  return { exports, loading, refetch: fetch, createExport, generateCSV, generateFEC };
}

// =============================================
// HOOK: Statistiques comptables consolidées
// =============================================
export function useComptabiliteStats(hotelId?: number) {
  const [stats, setStats] = useState({
    chiffreAffaires: 0,
    chiffreAffairesMois: 0,
    facturesEnAttente: 0,
    paiementsRecus: 0,
    tauxRecouvrement: 0,
    ecrituresCount: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      if (!hotelId) { setLoading(false); return; }
      try {
        const now = new Date();
        const debutMois = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];

        const [facturesRes, moisRes, ecrituresRes] = await Promise.all([
          supabase.from('factures').select('montant_ttc, montant_paye, statut').eq('hotel_id', hotelId),
          supabase.from('factures').select('montant_ttc').eq('hotel_id', hotelId).gte('date_emission', debutMois),
          supabase.from('ecritures_comptables').select('id', { count: 'exact', head: true }).eq('hotel_id', hotelId),
        ]);

        const allFactures = facturesRes.data || [];
        const totalCA = allFactures.reduce((s, f) => s + (f.montant_ttc || 0), 0);
        const totalPaye = allFactures.reduce((s, f) => s + (f.montant_paye || 0), 0);
        const enAttente = allFactures.filter(f => ['emise', 'partiellement_payee', 'en_retard'].includes(f.statut)).length;
        const caMois = (moisRes.data || []).reduce((s, f) => s + (f.montant_ttc || 0), 0);

        setStats({
          chiffreAffaires: totalCA,
          chiffreAffairesMois: caMois,
          facturesEnAttente: enAttente,
          paiementsRecus: totalPaye,
          tauxRecouvrement: totalCA > 0 ? Math.round((totalPaye / totalCA) * 100) : 0,
          ecrituresCount: ecrituresRes.count || 0,
        });
      } catch {
        // fallback silencieux
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [hotelId]);

  return { stats, loading };
}
