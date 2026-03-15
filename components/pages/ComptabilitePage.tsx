'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  DollarSign,
  Receipt,
  Calculator,
  TrendingUp,
  FileText,
  Download,
  Eye,
  Plus,
  Search,
  Filter,
  CreditCard,
  Banknote,
  Check,
  BarChart3,
  Users,
  Settings,
  Calendar,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  RefreshCw,
  Save,
  X,
  Edit,
  Printer,
} from 'lucide-react';
import { Hotel } from '../../types';
import { supabase } from '../../lib/supabase';
import {
  useFactures,
  usePaiements,
  useEcrituresComptables,
  useJournauxComptables,
  useTauxTva,
  useCentresAnalytiques,
  useTaxeSejour,
  useExportsComptables,
  useParametresComptables,
  useComptabiliteStats,
} from '../../hooks/useComptabilite';
import type {
  Facture,
  LigneFacture,
  Paiement,
  TauxTva,
  CentreAnalytique,
  ParametresComptables,
  FactureWithDetails,
} from '../../lib/supabase';
import { useDepensesAnalytiques, CATEGORIES_DEPENSES, type DepenseAnalytique } from '../../hooks/useDepensesAnalytiques';
import { useRooms } from '../../hooks/useSupabase';
import FacturesGlobalView from '../features/FacturesGlobalView';
import { generateFactureDocument } from '../../utils/factureDocumentGenerator';

interface ComptabilitePageProps {
  hotels: Hotel[];
  selectedHotelId?: number;
  activeSubTab?: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n: number) => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const STATUT_COLORS: Record<string, string> = {
  brouillon: 'bg-gray-100 text-gray-700',
  emise: 'bg-blue-100 text-blue-700',
  payee: 'bg-green-100 text-green-700',
  partiellement_payee: 'bg-yellow-100 text-yellow-700',
  annulee: 'bg-red-100 text-red-700',
  en_retard: 'bg-orange-100 text-orange-700',
  valide: 'bg-green-100 text-green-700',
  en_attente: 'bg-yellow-100 text-yellow-700',
  cloture: 'bg-purple-100 text-purple-700',
  calcule: 'bg-blue-100 text-blue-700',
  declare: 'bg-yellow-100 text-yellow-700',
  paye: 'bg-green-100 text-green-700',
};

const STATUT_LABELS: Record<string, string> = {
  brouillon: 'Brouillon',
  emise: 'Émise',
  payee: 'Payée',
  partiellement_payee: 'Partiel',
  annulee: 'Annulée',
  en_retard: 'En retard',
  valide: 'Validé',
  en_attente: 'En attente',
  cloture: 'Clôturé',
  calcule: 'Calculé',
  declare: 'Déclaré',
  paye: 'Payé',
};

const MOYENS_PAIEMENT = [
  { value: 'virement', label: 'Virement' },
  { value: 'cheque', label: 'Chèque' },
  { value: 'cb', label: 'Carte bancaire' },
  { value: 'especes', label: 'Espèces' },
  { value: 'carte_cadeau', label: 'Carte cadeau' },
  { value: 'ota', label: 'OTA' },
];

// ─── Composant principal ─────────────────────────────────────────────────────

export default function ComptabilitePage({
  hotels,
  selectedHotelId,
  activeSubTab = 'comptabilite-journaux',
}: ComptabilitePageProps) {
  const [activeTab, setActiveTab] = useState(
    activeSubTab && activeSubTab !== 'comptabilite' ? activeSubTab : 'comptabilite-journaux'
  );

  useEffect(() => {
    if (activeSubTab && activeSubTab !== 'comptabilite') setActiveTab(activeSubTab);
  }, [activeSubTab]);

  const hotelId = selectedHotelId || hotels[0]?.id;
  const hotel = hotels.find(h => h.id === hotelId);

  // Stats globales
  const { stats: globalStats, loading: statsLoading } = useComptabiliteStats(hotelId);

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* En-tête */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Comptabilité</h1>
            <p className="text-sm text-gray-500 mt-1">{hotel?.nom || 'Tous les établissements'}</p>
          </div>
          {!statsLoading && (
            <div className="flex gap-6 text-sm">
              <div className="text-center">
                <p className="font-bold text-lg text-blue-600">{fmt(globalStats.chiffreAffairesMois)} €</p>
                <p className="text-gray-500">CA ce mois</p>
              </div>
              <div className="text-center">
                <p className="font-bold text-lg text-orange-500">{globalStats.facturesEnAttente}</p>
                <p className="text-gray-500">Factures en attente</p>
              </div>
              <div className="text-center">
                <p className="font-bold text-lg text-green-600">{globalStats.tauxRecouvrement}%</p>
                <p className="text-gray-500">Taux recouvrement</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation interne */}
      <div className="bg-white border-b border-gray-200 px-6">
        <nav className="flex gap-1 overflow-x-auto">
          {[
            { id: 'comptabilite-journaux', label: 'Journaux', icon: FileText },
            { id: 'comptabilite-factures', label: 'Factures', icon: DollarSign },
            { id: 'comptabilite-facturation-paiements', label: 'Facturation', icon: Receipt },
            { id: 'comptabilite-analytique', label: 'Analytique', icon: BarChart3 },
            { id: 'comptabilite-exports', label: 'Exports', icon: Download },
            { id: 'comptabilite-tva-taxes', label: 'TVA & Taxes', icon: Calculator },
            { id: 'comptabilite-clients', label: 'Clients', icon: Users },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Contenu */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'comptabilite-journaux' && <JournauxSection hotelId={hotelId} />}
        {activeTab === 'comptabilite-factures' && <FacturesGlobalView hotelId={hotelId} hotels={hotels} />}
        {activeTab === 'comptabilite-facturation-paiements' && <FacturationSection hotelId={hotelId} hotels={hotels} />}
        {activeTab === 'comptabilite-analytique' && <AnalytiqueSection hotelId={hotelId} hotels={hotels} />}
        {activeTab === 'comptabilite-exports' && <ExportsSection hotelId={hotelId} />}
        {activeTab === 'comptabilite-tva-taxes' && <TVATaxesSection hotelId={hotelId} />}
        {activeTab === 'comptabilite-clients' && <ClientsComptaSection hotelId={hotelId} />}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Journaux Comptables
// ═══════════════════════════════════════════════════════════════════════════════

function JournauxSection({ hotelId }: { hotelId?: number }) {
  const [filtreJournal, setFiltreJournal] = useState('');
  const [filtreStatut, setFiltreStatut] = useState('');
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [form, setForm] = useState({ journal_id: '', libelle: '', montant: '', compte_debit: '', compte_credit: '', piece_reference: '', tiers: '' });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const { journaux } = useJournauxComptables(hotelId);
  const { ecritures, loading, total, refetch } = useEcrituresComptables(hotelId, {
    journalId: filtreJournal ? Number(filtreJournal) : undefined,
    statut: filtreStatut || undefined,
    dateDebut: dateDebut || undefined,
    dateFin: dateFin || undefined,
  });

  // Filtrage local par recherche texte
  const filtered = search
    ? ecritures.filter(e =>
        (e.libelle || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.piece_reference || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.numero_ecriture || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.compte_debit || '').includes(search) ||
        (e.compte_credit || '').includes(search)
      )
    : ecritures;

  const totalDebit = filtered.filter(e => e.compte_debit).reduce((s, e) => s + (e.montant || 0), 0);
  const totalCredit = filtered.filter(e => e.compte_credit).reduce((s, e) => s + (e.montant || 0), 0);

  const totalVentes = filtered.filter(e => e.journal?.type === 'VTE').reduce((s, e) => s + e.montant, 0);
  const totalReglements = filtered.filter(e => e.journal?.type === 'RGL' || e.journal?.type === 'CAI').reduce((s, e) => s + e.montant, 0);

  // Sync auto : générer les écritures depuis les factures et paiements existants
  const handleSync = async () => {
    if (!hotelId) return;
    setSyncing(true);
    try {
      const vteJ = journaux.find(j => j.type === 'VTE');
      const rglJ = journaux.find(j => j.type === 'RGL');
      if (!vteJ || !rglJ) { setMsg('Journaux VTE/RGL manquants. Créez-les dans les paramètres.'); setTimeout(() => setMsg(''), 4000); setSyncing(false); return; }

      // Récupérer les factures émises non encore en écriture
      const { data: factures } = await supabase
        .from('factures')
        .select('id, numero, client_nom, date_emission, montant_ttc, statut')
        .eq('hotel_id', hotelId)
        .in('statut', ['emise', 'payee', 'partiellement_payee']);

      // Récupérer les écritures existantes pour éviter les doublons
      const { data: existingE } = await supabase
        .from('ecritures_comptables')
        .select('facture_id, paiement_id')
        .eq('hotel_id', hotelId);

      const existingFactureIds = new Set((existingE || []).filter(e => e.facture_id).map(e => e.facture_id));
      const existingPaiementIds = new Set((existingE || []).filter(e => e.paiement_id).map(e => e.paiement_id));

      const newEntries: any[] = [];

      // Écritures de vente (factures)
      for (const f of (factures || [])) {
        if (existingFactureIds.has(f.id)) continue;
        newEntries.push({
          hotel_id: hotelId,
          journal_id: vteJ.id,
          date_ecriture: f.date_emission,
          libelle: `Facture ${f.numero} — ${f.client_nom || 'Client'}`,
          montant: f.montant_ttc,
          compte_debit: '411000',
          compte_credit: '706000',
          piece_reference: f.numero,
          facture_id: f.id,
          statut: 'valide',
        });
      }

      // Écritures de règlement (paiements)
      const { data: paiements } = await supabase
        .from('paiements')
        .select('id, facture_id, date_paiement, montant, moyen_paiement, reference, factures!inner(numero, client_nom, hotel_id)')
        .eq('factures.hotel_id', hotelId)
        .eq('statut', 'valide');

      for (const p of (paiements || [])) {
        if (existingPaiementIds.has(p.id)) continue;
        const facture = p.factures as any;
        const isEspeces = p.moyen_paiement === 'especes';
        const jId = isEspeces ? (journaux.find(j => j.type === 'CAI')?.id || rglJ.id) : rglJ.id;
        const compteDebit = isEspeces ? '530000' : '512000';
        newEntries.push({
          hotel_id: hotelId,
          journal_id: jId,
          date_ecriture: p.date_paiement,
          libelle: `Règlement ${facture?.numero || ''} — ${facture?.client_nom || ''} (${p.moyen_paiement})`,
          montant: p.montant,
          compte_debit: compteDebit,
          compte_credit: '411000',
          piece_reference: p.reference || facture?.numero || null,
          paiement_id: p.id,
          facture_id: p.facture_id,
          statut: 'valide',
        });
      }

      if (newEntries.length > 0) {
        await supabase.from('ecritures_comptables').insert(newEntries);
        setMsg(`${newEntries.length} écriture(s) synchronisée(s)`);
      } else {
        setMsg('Tout est à jour — aucune nouvelle écriture');
      }
      refetch();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur de synchronisation');
    } finally {
      setSyncing(false);
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleCreateEcriture = async () => {
    if (!hotelId || !form.libelle || !form.montant) return;
    setSaving(true);
    try {
      await supabase.from('ecritures_comptables').insert({
        hotel_id: hotelId,
        journal_id: form.journal_id ? Number(form.journal_id) : (journaux[0]?.id || null),
        libelle: form.libelle + (form.tiers ? ` — ${form.tiers}` : ''),
        montant: parseFloat(form.montant),
        compte_debit: form.compte_debit || null,
        compte_credit: form.compte_credit || null,
        piece_reference: form.piece_reference || null,
        statut: 'valide',
      });
      setForm({ journal_id: '', libelle: '', montant: '', compte_debit: '', compte_credit: '', piece_reference: '', tiers: '' });
      setShowForm(false);
      setMsg('Écriture créée');
      refetch();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setSaving(false);
      setTimeout(() => setMsg(''), 3000);
    }
  };

  const inp = "w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none";

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Journaux Comptables</h2>
          <p className="text-sm text-gray-500">Écritures centralisées depuis la facturation, les encaissements et les OD</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleSync} disabled={syncing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Sync...' : 'Synchroniser'}
          </button>
          <button onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm">
            <Plus className="h-4 w-4" /> Écriture manuelle
          </button>
        </div>
      </div>

      {msg && <div className="p-2.5 bg-green-50 text-green-700 rounded-md text-sm">{msg}</div>}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Écritures" value={`${filtered.length}`} icon={FileText} color="blue" />
        <KpiCard label="Ventes (VTE)" value={`${fmt(totalVentes)} €`} icon={Receipt} color="green" />
        <KpiCard label="Encaissements" value={`${fmt(totalReglements)} €`} icon={Banknote} color="purple" />
        <KpiCard label="Solde D/C" value={`${fmt(totalDebit)} / ${fmt(totalCredit)} €`} icon={Calculator} color="orange" />
      </div>

      {/* Formulaire nouvelle écriture */}
      {showForm && (
        <div className="bg-white rounded-lg border border-blue-200 p-4 space-y-3">
          <h3 className="font-semibold text-gray-900">Nouvelle écriture comptable</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Journal *</label>
              <select className={inp} value={form.journal_id} onChange={e => setForm(f => ({ ...f, journal_id: e.target.value }))}>
                <option value="">— Sélectionner —</option>
                {journaux.map(j => <option key={j.id} value={j.id}>{j.code} — {j.nom}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Libellé *</label>
              <input className={inp} value={form.libelle} onChange={e => setForm(f => ({ ...f, libelle: e.target.value }))} placeholder="Ex: Facture FAC-2026-001" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Montant (€) *</label>
              <input type="number" step="0.01" className={inp} value={form.montant} onChange={e => setForm(f => ({ ...f, montant: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Compte débit</label>
              <input className={inp} placeholder="411000" value={form.compte_debit} onChange={e => setForm(f => ({ ...f, compte_debit: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Compte crédit</label>
              <input className={inp} placeholder="706000" value={form.compte_credit} onChange={e => setForm(f => ({ ...f, compte_credit: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Tiers</label>
              <input className={inp} value={form.tiers} onChange={e => setForm(f => ({ ...f, tiers: e.target.value }))} placeholder="Nom client / fournisseur" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Réf. pièce</label>
              <input className={inp} value={form.piece_reference} onChange={e => setForm(f => ({ ...f, piece_reference: e.target.value }))} placeholder="FAC-2026-001" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50">Annuler</button>
            <button onClick={handleCreateEcriture} disabled={saving || !form.libelle || !form.montant}
              className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </div>
      )}

      {/* Filtres compacts */}
      <div className="flex items-center gap-2.5 flex-wrap bg-white border border-gray-200 rounded-lg px-3 py-2">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher libellé, pièce, compte..."
            className="w-full text-xs h-7 pl-7 pr-2 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:outline-none" />
          <Search className="absolute left-2 top-1.5 h-3.5 w-3.5 text-gray-400" />
        </div>
        <select value={filtreJournal} onChange={e => setFiltreJournal(e.target.value)}
          className="border border-gray-300 rounded px-2 py-1 text-xs h-7">
          <option value="">Tous journaux</option>
          {journaux.map(j => <option key={j.id} value={j.id}>{j.code} — {j.nom}</option>)}
        </select>
        <select value={filtreStatut} onChange={e => setFiltreStatut(e.target.value)}
          className="border border-gray-300 rounded px-2 py-1 text-xs h-7">
          <option value="">Tous statuts</option>
          <option value="brouillon">Brouillon</option>
          <option value="valide">Validé</option>
          <option value="cloture">Clôturé</option>
        </select>
        <div className="flex items-center gap-1.5">
          <input type="date" value={dateDebut} onChange={e => setDateDebut(e.target.value)}
            className="border border-gray-300 rounded px-2 py-1 text-xs h-7" />
          <span className="text-gray-400 text-xs">→</span>
          <input type="date" value={dateFin} onChange={e => setDateFin(e.target.value)}
            className="border border-gray-300 rounded px-2 py-1 text-xs h-7" />
        </div>
        {(search || filtreJournal || filtreStatut || dateDebut || dateFin) && (
          <button onClick={() => { setSearch(''); setFiltreJournal(''); setFiltreStatut(''); setDateDebut(''); setDateFin(''); }}
            className="text-xs text-blue-600 hover:underline">Réinitialiser</button>
        )}
      </div>

      {/* Table écritures */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 text-sm">Écritures comptables</h3>
          <span className="text-xs text-gray-500">{filtered.length} écriture(s){search ? ' (filtrées)' : ''}</span>
        </div>
        {loading ? (
          <div className="p-8 text-center text-gray-400"><RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />Chargement...</div>
        ) : filtered.length === 0 ? (
          <EmptyState
            message={ecritures.length === 0 ? "Aucune écriture comptable" : "Aucun résultat"}
            hint={ecritures.length === 0 ? 'Cliquez "Synchroniser" pour importer les écritures depuis vos factures et paiements' : 'Modifiez vos filtres pour voir plus de résultats'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {['Date', 'Journal', 'Pièce', 'Libellé', 'Débit', 'Crédit', 'Montant', 'Statut'].map(h => (
                    <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(e => {
                  const JOURNAL_COLORS: Record<string, string> = {
                    VTE: 'bg-green-50 text-green-700',
                    RGL: 'bg-blue-50 text-blue-700',
                    CAI: 'bg-yellow-50 text-yellow-700',
                    OD: 'bg-gray-100 text-gray-600',
                  };
                  const jColor = JOURNAL_COLORS[e.journal?.type || ''] || 'bg-gray-100 text-gray-600';
                  return (
                    <tr key={e.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2.5 text-gray-600 whitespace-nowrap text-xs">{new Date(e.date_ecriture).toLocaleDateString('fr-FR')}</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded text-xs font-mono font-medium ${jColor}`}>
                          {e.journal?.code || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-gray-500 text-xs font-mono">{e.piece_reference || '—'}</td>
                      <td className="px-3 py-2.5 text-gray-900 max-w-xs truncate">{e.libelle}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{e.compte_debit ? <span className="text-blue-700">{e.compte_debit}</span> : <span className="text-gray-300">—</span>}</td>
                      <td className="px-3 py-2.5 font-mono text-xs">{e.compte_credit ? <span className="text-green-700">{e.compte_credit}</span> : <span className="text-gray-300">—</span>}</td>
                      <td className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">{fmt(e.montant)} €</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUT_COLORS[e.statut] || 'bg-gray-100 text-gray-700'}`}>
                          {STATUT_LABELS[e.statut] || e.statut}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-50 border-t-2 border-gray-200">
                <tr className="font-semibold text-sm">
                  <td colSpan={4} className="px-3 py-2.5 text-right text-gray-500">Totaux</td>
                  <td className="px-3 py-2.5 text-blue-700 font-mono text-xs">{fmt(totalDebit)} €</td>
                  <td className="px-3 py-2.5 text-green-700 font-mono text-xs">{fmt(totalCredit)} €</td>
                  <td className="px-3 py-2.5 text-right">{fmt(filtered.reduce((s, e) => s + e.montant, 0))} €</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── PDF Generator (source unique : utils/factureDocumentGenerator.ts) ──────
// L'ancienne implémentation inline a été remplacée par generateFactureDocument()
// importée depuis utils/factureDocumentGenerator.ts pour garantir un design
// cohérent sur toute la plateforme.

async function generateFacturePDF(data: FactureWithDetails, hotelNom: string) {
  await generateFactureDocument(data, hotelNom);
}

// ─── Ancienne implémentation retirée ────────────────────────────────────────
// La fonction ci-dessous n'est plus utilisée — conservée comme référence
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function _legacyGenerateFacturePDF(data: FactureWithDetails, hotelNom: string) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  const W = 210;
  const margin = 15;
  const col2 = W / 2 + 5;
  let y = 15;

  const typeLabel: Record<string, string> = {
    standard: 'FACTURE', proforma: 'FACTURE PROFORMA', groupe: 'FACTURE GROUPE', avoir: 'AVOIR',
  };
  const isAvoir = data.type === 'avoir';

  // ── Header band
  doc.setFillColor(isAvoir ? 220 : 37, isAvoir ? 53 : 99, isAvoir ? 220 : 235);
  doc.rect(0, 0, W, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(typeLabel[data.type] || 'FACTURE', margin, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(hotelNom, margin, 19);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(data.numero, W - margin, 12, { align: 'right' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`Émise le ${new Date(data.date_emission).toLocaleDateString('fr-FR')}`, W - margin, 19, { align: 'right' });
  if (data.date_echeance) {
    doc.text(`Échéance : ${new Date(data.date_echeance).toLocaleDateString('fr-FR')}`, W - margin, 24, { align: 'right' });
  }

  y = 36;
  doc.setTextColor(30, 30, 30);

  // ── Client block
  doc.setFillColor(245, 247, 250);
  doc.rect(margin, y, 80, 28, 'F');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(100, 100, 100);
  doc.text('FACTURÉ À', margin + 3, y + 5);
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(data.client_nom || '—', margin + 3, y + 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  if (data.client_email) doc.text(data.client_email, margin + 3, y + 17);
  if (data.client_adresse) {
    const lines = doc.splitTextToSize(data.client_adresse, 70);
    doc.text(lines, margin + 3, y + 22);
  }

  // ── Statut badge (right side)
  const statutColors: Record<string, [number,number,number]> = {
    payee: [22, 163, 74], partiellement_payee: [234, 88, 12],
    emise: [37, 99, 235], annulee: [107, 114, 128],
    brouillon: [156, 163, 175], en_retard: [220, 38, 38],
  };
  const statutLabels: Record<string, string> = {
    payee: 'PAYÉE', partiellement_payee: 'PARTIEL', emise: 'ÉMISE',
    annulee: 'ANNULÉE', brouillon: 'BROUILLON', en_retard: 'EN RETARD',
  };
  const sc = statutColors[data.statut] || [100,100,100];
  doc.setFillColor(...sc);
  doc.roundedRect(col2 + 30, y + 2, 35, 8, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text(statutLabels[data.statut] || data.statut.toUpperCase(), col2 + 47.5, y + 7.5, { align: 'center' });
  doc.setTextColor(30, 30, 30);

  y += 36;

  // ── Lines table header
  doc.setFillColor(37, 99, 235);
  doc.rect(margin, y, W - 2 * margin, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Description', margin + 2, y + 5);
  doc.text('Qté', 122, y + 5, { align: 'right' });
  doc.text('P.U. HT', 140, y + 5, { align: 'right' });
  doc.text('TVA', 153, y + 5, { align: 'right' });
  doc.text('HT', 167, y + 5, { align: 'right' });
  doc.text('TTC', W - margin - 1, y + 5, { align: 'right' });
  y += 7;

  // ── Lines rows
  doc.setTextColor(30, 30, 30);
  const lignes = data.lignes || [];
  lignes.forEach((l, i) => {
    const bg = i % 2 === 0 ? [255,255,255] : [248,250,252];
    doc.setFillColor(bg[0], bg[1], bg[2]);
    doc.rect(margin, y, W - 2 * margin, 7, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const desc = doc.splitTextToSize(l.description, 95);
    doc.text(desc[0], margin + 2, y + 5);
    doc.text(String(l.quantite), 122, y + 5, { align: 'right' });
    doc.text(fmt(l.prix_unitaire_ht), 140, y + 5, { align: 'right' });
    doc.text(`${l.taux_tva_valeur}%`, 153, y + 5, { align: 'right' });
    doc.text(fmt(l.montant_ht), 167, y + 5, { align: 'right' });
    doc.text(fmt(l.montant_ttc), W - margin - 1, y + 5, { align: 'right' });
    y += 7;
    if (desc.length > 1) {
      doc.setFontSize(7);
      doc.setTextColor(100, 100, 100);
      doc.text(desc.slice(1).join(' '), margin + 2, y + 3);
      doc.setFontSize(8);
      doc.setTextColor(30, 30, 30);
      y += 4;
    }
  });

  // ── Totals block (right-aligned)
  y += 4;
  const totX = 130;
  const totW = W - margin - totX;

  const drawTotRow = (label: string, val: string, bold = false, color?: [number,number,number]) => {
    if (bold) {
      doc.setFillColor(37, 99, 235);
      doc.rect(totX, y, totW, 7, 'F');
      doc.setTextColor(255, 255, 255);
    } else {
      doc.setFillColor(245, 247, 250);
      doc.rect(totX, y, totW, 6, 'F');
      doc.setTextColor(color ? color[0] : 60, color ? color[1] : 60, color ? color[2] : 60);
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 9 : 8);
    doc.text(label, totX + 3, y + (bold ? 5 : 4));
    doc.text(val, W - margin - 1, y + (bold ? 5 : 4), { align: 'right' });
    doc.setTextColor(30, 30, 30);
    y += bold ? 7 : 6;
  };

  drawTotRow('Sous-total HT', `${fmt(data.montant_ht)} €`);
  drawTotRow('TVA', `${fmt(data.montant_tva)} €`);
  drawTotRow('TOTAL TTC', `${fmt(data.montant_ttc)} €`, true);
  if (data.montant_paye > 0) {
    drawTotRow('Payé', `${fmt(data.montant_paye)} €`, false, [22, 163, 74]);
    const restant = data.montant_ttc - data.montant_paye;
    if (restant > 0) {
      drawTotRow('Restant dû', `${fmt(restant)} €`, false, [220, 38, 38]);
    }
  }

  // ── Paiements
  const paiements = data.paiements || [];
  if (paiements.length > 0) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(60, 60, 60);
    doc.text('Historique des paiements', margin, y);
    y += 4;
    const moyenLabels: Record<string, string> = {
      especes: 'Espèces', cb: 'Carte bancaire', cheque: 'Chèque',
      virement: 'Virement', carte_cadeau: 'Carte cadeau', ota: 'OTA',
    };
    paiements.forEach((p, i) => {
      doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
      doc.rect(margin, y, W - 2 * margin, 6, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(80, 80, 80);
      doc.text(new Date(p.date_paiement).toLocaleDateString('fr-FR'), margin + 2, y + 4.2);
      doc.text(moyenLabels[p.moyen_paiement] || p.moyen_paiement, margin + 25, y + 4.2);
      if (p.reference) doc.text(p.reference, margin + 65, y + 4.2);
      doc.setTextColor(22, 163, 74);
      doc.setFont('helvetica', 'bold');
      doc.text(`+${fmt(p.montant)} €`, W - margin - 1, y + 4.2, { align: 'right' });
      doc.setTextColor(30, 30, 30);
      y += 6;
    });
  }

  // ── Notes
  if (data.notes) {
    y += 6;
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 100, 100);
    doc.text('Notes : ' + data.notes, margin, y);
  }

  // ── Footer
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 287, W, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text(hotelNom, margin, 293.5);
  doc.text(`Document généré le ${new Date().toLocaleDateString('fr-FR')}`, W - margin, 293.5, { align: 'right' });

  doc.save(`${data.numero}.pdf`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Facturation & Paiements
// ═══════════════════════════════════════════════════════════════════════════════

function FacturationSection({ hotelId, hotels }: { hotelId?: number; hotels: Hotel[] }) {
  const [filtreStatut, setFiltreStatut] = useState('tous');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [selectedFacture, setSelectedFacture] = useState<number | null>(null);
  const [showPaiementForm, setShowPaiementForm] = useState(false);
  const [msg, setMsg] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [paiementForm, setPaiementForm] = useState({ montant: '', moyen_paiement: 'virement', reference: '' });

  const { factures, loading, stats, refetch, annulerFacture, createFacture, getFactureWithDetails } = useFactures(hotelId, {
    statut: filtreStatut,
    search: search || undefined,
  });
  const { taux: tvaList } = useTauxTva(hotelId);
  const { paiements: factPaiements } = usePaiements(hotelId, selectedFacture || undefined);
  const { createPaiement } = usePaiements(hotelId);

  // Formulaire nouvelle facture
  const [newFacture, setNewFacture] = useState({
    client_nom: '',
    client_email: '',
    client_adresse: '',
    type: 'standard' as Facture['type'],
    date_echeance: '',
    conditions_paiement: '30 jours net',
    notes: '',
    lignes: [{ description: '', quantite: 1, prix_unitaire_ht: 0, taux_tva_id: null as number | null, taux_tva_valeur: 10 }],
  });

  const computeLigne = (l: typeof newFacture.lignes[0]) => {
    const ht = l.quantite * l.prix_unitaire_ht;
    const tva = ht * (l.taux_tva_valeur / 100);
    return { ht, tva, ttc: ht + tva };
  };

  const totals = newFacture.lignes.reduce((acc, l) => {
    const { ht, tva, ttc } = computeLigne(l);
    return { ht: acc.ht + ht, tva: acc.tva + tva, ttc: acc.ttc + ttc };
  }, { ht: 0, tva: 0, ttc: 0 });

  const handleCreateFacture = async () => {
    if (!hotelId || !newFacture.client_nom) return;
    try {
      const lignes = newFacture.lignes
        .filter(l => l.description && l.prix_unitaire_ht > 0)
        .map(l => {
          const { ht, tva, ttc } = computeLigne(l);
          return {
            description: l.description,
            quantite: l.quantite,
            prix_unitaire_ht: l.prix_unitaire_ht,
            taux_tva_id: l.taux_tva_id,
            taux_tva_valeur: l.taux_tva_valeur,
            remise_pourcentage: 0,
            montant_ht: ht,
            montant_tva: tva,
            montant_ttc: ttc,
            centre_analytique_id: null,
            ordre: 0,
          };
        });

      await createFacture(
        {
          hotel_id: hotelId,
          type: newFacture.type,
          client_id: null,
          client_nom: newFacture.client_nom,
          client_email: newFacture.client_email || null,
          client_adresse: newFacture.client_adresse || null,
          client_siret: null,
          reservation_id: null,
          operateur_id: null,
          facture_originale_id: null,
          date_emission: new Date().toISOString().split('T')[0],
          date_echeance: newFacture.date_echeance || null,
          montant_ht: totals.ht,
          montant_tva: totals.tva,
          montant_ttc: totals.ttc,
          statut: 'emise',
          notes: newFacture.notes || null,
          reference_externe: null,
          conditions_paiement: newFacture.conditions_paiement || null,
          created_by: null,
        },
        lignes
      );
      setShowForm(false);
      setMsg('Facture créée avec succès');
      setNewFacture({
        client_nom: '', client_email: '', client_adresse: '', type: 'standard',
        date_echeance: '', conditions_paiement: '30 jours net', notes: '',
        lignes: [{ description: '', quantite: 1, prix_unitaire_ht: 0, taux_tva_id: null, taux_tva_valeur: 10 }],
      });
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur création facture');
    } finally {
      setTimeout(() => setMsg(''), 4000);
    }
  };

  const handleAddPaiement = async () => {
    if (!hotelId || !selectedFacture || !paiementForm.montant) return;
    try {
      await createPaiement({
        facture_id: selectedFacture,
        hotel_id: hotelId,
        date_paiement: new Date().toISOString().split('T')[0],
        montant: parseFloat(paiementForm.montant),
        moyen_paiement: paiementForm.moyen_paiement as Paiement['moyen_paiement'],
        statut: 'valide',
        reference: paiementForm.reference || null,
        notes: null,
        created_by: null,
      });
      setShowPaiementForm(false);
      setPaiementForm({ montant: '', moyen_paiement: 'virement', reference: '' });
      setMsg('Paiement enregistré');
      refetch();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setTimeout(() => setMsg(''), 3000);
    }
  };

  const facture = factures.find(f => f.id === selectedFacture);

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Facturation & Paiements</h2>
          <p className="text-sm text-gray-500">Gérez vos factures et encaissements</p>
        </div>
        <button
          onClick={() => { setShowForm(true); setSelectedFacture(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
        >
          <Plus className="h-4 w-4" />
          Nouvelle facture
        </button>
      </div>

      {msg && <div className={`p-3 rounded-md text-sm ${msg.includes('Erreur') ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>{msg}</div>}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Total factures" value={`${fmt(stats.montantTotal)} €`} icon={Receipt} color="blue" />
        <KpiCard label="Encaissé" value={`${fmt(stats.montantPaye)} €`} icon={CheckCircle} color="green" />
        <KpiCard label="Restant dû" value={`${fmt(stats.montantRestant)} €`} icon={AlertCircle} color="orange" />
        <KpiCard label="En retard" value={`${stats.enRetard}`} icon={XCircle} color="red" />
      </div>

      {/* Formulaire nouvelle facture */}
      {showForm && (
        <div className="bg-white rounded-lg border border-blue-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-900">Nouvelle facture</h3>
            <button onClick={() => setShowForm(false)}><X className="h-4 w-4 text-gray-400" /></button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Client *</label>
              <input className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" value={newFacture.client_nom} onChange={e => setNewFacture(f => ({ ...f, client_nom: e.target.value }))} placeholder="Nom du client" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Email client</label>
              <input type="email" className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" value={newFacture.client_email} onChange={e => setNewFacture(f => ({ ...f, client_email: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Type</label>
              <select className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" value={newFacture.type} onChange={e => setNewFacture(f => ({ ...f, type: e.target.value as Facture['type'] }))}>
                <option value="standard">Standard</option>
                <option value="proforma">Proforma</option>
                <option value="groupe">Groupe</option>
                <option value="avoir">Avoir</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Échéance</label>
              <input type="date" className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" value={newFacture.date_echeance} onChange={e => setNewFacture(f => ({ ...f, date_echeance: e.target.value }))} />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Adresse facturation</label>
              <input className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" value={newFacture.client_adresse} onChange={e => setNewFacture(f => ({ ...f, client_adresse: e.target.value }))} />
            </div>
          </div>

          {/* Lignes */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Lignes de facture</label>
              <button
                onClick={() => setNewFacture(f => ({ ...f, lignes: [...f.lignes, { description: '', quantite: 1, prix_unitaire_ht: 0, taux_tva_id: null, taux_tva_valeur: 10 }] }))}
                className="text-xs text-blue-600 hover:underline flex items-center gap-1"
              >
                <Plus className="h-3 w-3" /> Ajouter ligne
              </button>
            </div>
            <div className="space-y-2">
              {newFacture.lignes.map((l, i) => {
                const { ht, ttc } = computeLigne(l);
                return (
                  <div key={i} className="grid grid-cols-12 gap-2 items-center text-sm">
                    <input className="col-span-4 border border-gray-300 rounded px-2 py-1 text-sm" placeholder="Description" value={l.description} onChange={e => setNewFacture(f => ({ ...f, lignes: f.lignes.map((x, j) => j === i ? { ...x, description: e.target.value } : x) }))} />
                    <input type="number" className="col-span-1 border border-gray-300 rounded px-2 py-1 text-sm" placeholder="Qté" value={l.quantite} onChange={e => setNewFacture(f => ({ ...f, lignes: f.lignes.map((x, j) => j === i ? { ...x, quantite: parseFloat(e.target.value) || 1 } : x) }))} />
                    <input type="number" className="col-span-2 border border-gray-300 rounded px-2 py-1 text-sm" placeholder="PU HT" value={l.prix_unitaire_ht} onChange={e => setNewFacture(f => ({ ...f, lignes: f.lignes.map((x, j) => j === i ? { ...x, prix_unitaire_ht: parseFloat(e.target.value) || 0 } : x) }))} />
                    <select className="col-span-2 border border-gray-300 rounded px-2 py-1 text-sm" value={l.taux_tva_valeur} onChange={e => setNewFacture(f => ({ ...f, lignes: f.lignes.map((x, j) => j === i ? { ...x, taux_tva_valeur: parseFloat(e.target.value) } : x) }))}>
                      {tvaList.map(t => <option key={t.id} value={t.taux}>{t.taux}%</option>)}
                      {tvaList.length === 0 && <>
                        <option value={20}>20%</option><option value={10}>10%</option><option value={5.5}>5.5%</option><option value={0}>0%</option>
                      </>}
                    </select>
                    <div className="col-span-2 text-right text-gray-600 text-xs">{fmt(ttc)} €</div>
                    <button className="col-span-1 text-red-400 hover:text-red-600" onClick={() => setNewFacture(f => ({ ...f, lignes: f.lignes.filter((_, j) => j !== i) }))}>
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex justify-end gap-4 text-sm border-t pt-2">
              <span className="text-gray-500">HT: <strong>{fmt(totals.ht)} €</strong></span>
              <span className="text-gray-500">TVA: <strong>{fmt(totals.tva)} €</strong></span>
              <span className="text-blue-700 font-bold">TTC: {fmt(totals.ttc)} €</span>
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50">Annuler</button>
            <button onClick={handleCreateFacture} className="px-4 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">Créer la facture</button>
          </div>
        </div>
      )}

      {/* Filtres */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="pl-9 pr-3 py-2 border border-gray-300 rounded text-sm"
            placeholder="Rechercher..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select value={filtreStatut} onChange={e => setFiltreStatut(e.target.value)} className="border border-gray-300 rounded px-3 py-2 text-sm">
          <option value="tous">Tous les statuts</option>
          <option value="brouillon">Brouillon</option>
          <option value="emise">Émise</option>
          <option value="payee">Payée</option>
          <option value="partiellement_payee">Partiel</option>
          <option value="en_retard">En retard</option>
          <option value="annulee">Annulée</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Liste factures */}
        <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Factures ({factures.length})</h3>
          </div>
          {loading ? (
            <div className="p-8 text-center text-gray-400"><RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />Chargement...</div>
          ) : factures.length === 0 ? (
            <EmptyState message="Aucune facture" hint="Créez votre première facture" />
          ) : (
            <div className="divide-y divide-gray-100">
              {factures.map(f => (
                <div
                  key={f.id}
                  onClick={() => setSelectedFacture(f.id === selectedFacture ? null : f.id)}
                  className={`px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors ${selectedFacture === f.id ? 'bg-blue-50 border-l-2 border-blue-500' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-sm font-semibold text-blue-600">{f.numero}</span>
                      <span className="ml-2 text-sm text-gray-600">{f.client_nom || '—'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-sm">{fmt(f.montant_ttc)} €</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUT_COLORS[f.statut] || 'bg-gray-100 text-gray-600'}`}>
                        {STATUT_LABELS[f.statut] || f.statut}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-1 text-xs text-gray-400">
                    <span>Émise le {new Date(f.date_emission).toLocaleDateString('fr-FR')}</span>
                    {f.date_echeance && <span>Échéance: {new Date(f.date_echeance).toLocaleDateString('fr-FR')}</span>}
                    {f.montant_paye > 0 && <span className="text-green-600">Payé: {fmt(f.montant_paye)} €</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Détail facture sélectionnée */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {!facture ? (
            <div className="p-6 text-center text-gray-400">
              <Eye className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Sélectionnez une facture</p>
            </div>
          ) : (
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-900">{facture.numero}</h3>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUT_COLORS[facture.statut]}`}>
                  {STATUT_LABELS[facture.statut]}
                </span>
              </div>

              <div className="text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">Client</span><span className="font-medium">{facture.client_nom || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Type</span><span>{facture.type}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">HT</span><span>{fmt(facture.montant_ht)} €</span></div>
                <div className="flex justify-between"><span className="text-gray-500">TVA</span><span>{fmt(facture.montant_tva)} €</span></div>
                <div className="flex justify-between font-bold text-blue-700"><span>TTC</span><span>{fmt(facture.montant_ttc)} €</span></div>
                <div className="flex justify-between text-green-600"><span className="text-gray-500">Payé</span><span>{fmt(facture.montant_paye)} €</span></div>
                {facture.montant_ttc > facture.montant_paye && (
                  <div className="flex justify-between text-orange-600 font-semibold">
                    <span>Restant dû</span>
                    <span>{fmt(facture.montant_ttc - facture.montant_paye)} €</span>
                  </div>
                )}
              </div>

              {/* Paiements */}
              {factPaiements.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Paiements</p>
                  <div className="space-y-1">
                    {factPaiements.map(p => (
                      <div key={p.id} className="flex justify-between text-xs">
                        <span className="text-gray-500">{new Date(p.date_paiement).toLocaleDateString('fr-FR')} - {p.moyen_paiement}</span>
                        <span className="font-medium text-green-600">+{fmt(p.montant)} €</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Formulaire paiement */}
              {showPaiementForm ? (
                <div className="space-y-2 border-t pt-3">
                  <p className="text-xs font-semibold text-gray-700">Enregistrer un paiement</p>
                  <input type="number" className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" placeholder="Montant" value={paiementForm.montant} onChange={e => setPaiementForm(p => ({ ...p, montant: e.target.value }))} />
                  <select className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" value={paiementForm.moyen_paiement} onChange={e => setPaiementForm(p => ({ ...p, moyen_paiement: e.target.value }))}>
                    {MOYENS_PAIEMENT.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </select>
                  <input className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm" placeholder="Référence (optionnel)" value={paiementForm.reference} onChange={e => setPaiementForm(p => ({ ...p, reference: e.target.value }))} />
                  <div className="flex gap-2">
                    <button onClick={() => setShowPaiementForm(false)} className="flex-1 py-1.5 text-xs border border-gray-300 rounded hover:bg-gray-50">Annuler</button>
                    <button onClick={handleAddPaiement} className="flex-1 py-1.5 text-xs bg-green-600 text-white rounded hover:bg-green-700">Valider</button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 border-t pt-3">
                  <button
                    onClick={async () => {
                      setPdfLoading(true);
                      try {
                        const data = await getFactureWithDetails(facture.id);
                        if (data) {
                          const hotel = hotels.find(h => h.id === hotelId);
                          await generateFacturePDF(data, hotel?.nom || 'Établissement');
                        }
                      } catch (e) {
                        console.error(e);
                      } finally {
                        setPdfLoading(false);
                      }
                    }}
                    disabled={pdfLoading}
                    className="w-full py-1.5 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Printer className="h-3 w-3" />
                    {pdfLoading ? 'Génération...' : 'Télécharger PDF'}
                  </button>
                  <div className="flex gap-2">
                  {['emise', 'partiellement_payee', 'en_retard'].includes(facture.statut) && (
                    <button onClick={() => setShowPaiementForm(true)} className="flex-1 py-1.5 text-xs bg-green-600 text-white rounded hover:bg-green-700 flex items-center justify-center gap-1">
                      <CreditCard className="h-3 w-3" /> Paiement
                    </button>
                  )}
                  {facture.statut !== 'annulee' && (
                    <button onClick={() => { annulerFacture(facture.id); setSelectedFacture(null); }} className="flex-1 py-1.5 text-xs border border-red-300 text-red-600 rounded hover:bg-red-50">
                      Annuler
                    </button>
                  )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Comptabilité Analytique
// ═══════════════════════════════════════════════════════════════════════════════

function AnalytiqueSection({ hotelId, hotels }: { hotelId?: number; hotels: Hotel[] }) {
  const [filters, setFilters] = useState<{ dateDebut?: string; dateFin?: string; categorie?: string; estRecurrente?: boolean }>({});
  const { depenses, loading, summary, createDepense, deleteDepense, refetch } = useDepensesAnalytiques(hotelId, filters);
  const { rooms } = useRooms(hotelId);
  const { stats: factureStats } = useComptabiliteStats(hotelId);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState('');
  const [activeView, setActiveView] = useState<'dashboard' | 'depenses'>('dashboard');

  // Revenus depuis les réservations existantes
  const [revenus, setRevenus] = useState({ reservations: 0, prolongations: 0, factures: 0 });
  useEffect(() => {
    if (!hotelId) return;
    (async () => {
      const { data: resData } = await supabase
        .from('reservations')
        .select('prix, duree')
        .eq('hotel_id', hotelId)
        .in('statut', ['confirmed', 'CONFIRMEE', 'EN_COURS', 'TERMINEE', 'completed']);
      const revRes = (resData || []).reduce((s: number, r: any) => s + (r.prix || 0) * (r.duree || 0), 0);

      const { data: prolData } = await supabase
        .from('reservation_prolongations')
        .select('total, reservation_id, reservations!inner(hotel_id)')
        .eq('reservations.hotel_id', hotelId);
      const revProl = (prolData || []).reduce((s: number, p: any) => s + (p.total || 0), 0);

      const revFact = factureStats.paiementsRecus || 0;
      setRevenus({ reservations: revRes, prolongations: revProl, factures: revFact });
    })();
  }, [hotelId, factureStats.paiementsRecus]);

  const totalRevenus = revenus.reservations + revenus.prolongations;
  const marge = totalRevenus - summary.totalDepenses;
  const margePercent = totalRevenus > 0 ? Math.round((marge / totalRevenus) * 100) : 0;

  // Formulaire nouvelle dépense
  const emptyForm = {
    libelle: '', montant: '', categorie: CATEGORIES_DEPENSES[0], date_depense: new Date().toISOString().slice(0, 10),
    chambre_id: '', reservation_id: '', fournisseur: '', notes: '',
    est_recurrente: false, frequence: 'mensuelle' as const, date_debut_recurrence: '', date_fin_recurrence: '',
  };
  const [form, setForm] = useState(emptyForm);

  const handleSubmit = async () => {
    if (!hotelId || !form.libelle || !form.montant) return;
    try {
      await createDepense({
        hotel_id: hotelId,
        date_depense: form.date_depense,
        montant: parseFloat(form.montant),
        categorie: form.categorie,
        libelle: form.libelle,
        notes: form.notes || null,
        chambre_id: form.chambre_id ? parseInt(form.chambre_id) : null,
        reservation_id: form.reservation_id ? parseInt(form.reservation_id) : null,
        fournisseur: form.fournisseur || null,
        est_recurrente: form.est_recurrente,
        frequence: form.est_recurrente ? form.frequence : null,
        date_debut_recurrence: form.est_recurrente ? (form.date_debut_recurrence || form.date_depense) : null,
        date_fin_recurrence: form.est_recurrente && form.date_fin_recurrence ? form.date_fin_recurrence : null,
        justificatif_url: null,
        created_by: null,
      });
      setMsg('Dépense enregistrée');
      setShowForm(false);
      setForm(emptyForm);
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setTimeout(() => setMsg(''), 3000);
    }
  };

  // Groupement par catégorie
  const parCategorie = depenses.reduce((acc, d) => {
    acc[d.categorie] = (acc[d.categorie] || 0) + Number(d.montant);
    return acc;
  }, {} as Record<string, number>);

  // Groupement par chambre
  const parChambre = depenses.filter(d => d.chambre_id).reduce((acc, d) => {
    const room = rooms.find(r => r.id === d.chambre_id);
    const label = room ? room.numero : `#${d.chambre_id}`;
    acc[label] = (acc[label] || 0) + Number(d.montant);
    return acc;
  }, {} as Record<string, number>);

  const inp = "w-full border border-gray-300 rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Comptabilité Analytique</h2>
          <p className="text-sm text-gray-500">Charges, revenus et rentabilité</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-gray-100 rounded-md p-0.5">
            {[{ id: 'dashboard' as const, label: 'Tableau de bord' }, { id: 'depenses' as const, label: 'Dépenses' }].map(v => (
              <button key={v.id} onClick={() => setActiveView(v.id)}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors ${activeView === v.id ? 'bg-white shadow-sm font-medium text-gray-900' : 'text-gray-500'}`}>
                {v.label}
              </button>
            ))}
          </div>
          <button onClick={() => { setShowForm(true); setForm(emptyForm); }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm">
            <Plus className="h-4 w-4" /> Dépense
          </button>
        </div>
      </div>

      {msg && <div className="p-2.5 bg-green-50 text-green-700 rounded-md text-sm">{msg}</div>}

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <KpiCard label="Revenus" value={`${fmt(totalRevenus)} €`} icon={TrendingUp} color="green" />
        <KpiCard label="Dépenses" value={`${fmt(summary.totalDepenses)} €`} icon={DollarSign} color="red" />
        <KpiCard label="Marge" value={`${fmt(marge)} € (${margePercent}%)`} icon={BarChart3} color={marge >= 0 ? 'blue' : 'red'} />
        <KpiCard label="Récurrentes" value={`${fmt(summary.depensesRecurrentes)} €`} icon={RefreshCw} color="orange" />
        <KpiCard label="Ponctuelles" value={`${fmt(summary.depensesPonctuelles)} €`} icon={Receipt} color="purple" />
        <KpiCard label="Encaissé" value={`${fmt(revenus.factures)} €`} icon={CreditCard} color="green" />
      </div>

      {/* Filtres */}
      <div className="flex items-center gap-3 flex-wrap bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm">
        <div className="flex items-center gap-1.5">
          <label className="text-xs text-gray-500">Du</label>
          <input type="date" value={filters.dateDebut || ''} onChange={e => setFilters(f => ({ ...f, dateDebut: e.target.value || undefined }))}
            className="border border-gray-300 rounded px-2 py-1 text-xs" />
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs text-gray-500">Au</label>
          <input type="date" value={filters.dateFin || ''} onChange={e => setFilters(f => ({ ...f, dateFin: e.target.value || undefined }))}
            className="border border-gray-300 rounded px-2 py-1 text-xs" />
        </div>
        <select value={filters.categorie || ''} onChange={e => setFilters(f => ({ ...f, categorie: e.target.value || undefined }))}
          className="border border-gray-300 rounded px-2 py-1 text-xs">
          <option value="">Toutes catégories</option>
          {CATEGORIES_DEPENSES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={filters.estRecurrente === undefined ? '' : filters.estRecurrente ? 'true' : 'false'}
          onChange={e => setFilters(f => ({ ...f, estRecurrente: e.target.value === '' ? undefined : e.target.value === 'true' }))}
          className="border border-gray-300 rounded px-2 py-1 text-xs">
          <option value="">Toutes</option>
          <option value="true">Récurrentes</option>
          <option value="false">Ponctuelles</option>
        </select>
        {(filters.dateDebut || filters.dateFin || filters.categorie || filters.estRecurrente !== undefined) && (
          <button onClick={() => setFilters({})} className="text-xs text-blue-600 hover:underline">Réinitialiser</button>
        )}
      </div>

      {/* Formulaire nouvelle dépense */}
      {showForm && (
        <div className="bg-white rounded-lg border border-blue-200 p-4 space-y-3">
          <h3 className="font-semibold text-gray-900">Nouvelle dépense</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Libellé *</label>
              <input className={inp} value={form.libelle} onChange={e => setForm(f => ({ ...f, libelle: e.target.value }))} placeholder="Ex: Produits ménagers" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Montant (€) *</label>
              <input type="number" step="0.01" className={inp} value={form.montant} onChange={e => setForm(f => ({ ...f, montant: e.target.value }))} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Date</label>
              <input type="date" className={inp} value={form.date_depense} onChange={e => setForm(f => ({ ...f, date_depense: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Catégorie</label>
              <select className={inp} value={form.categorie} onChange={e => setForm(f => ({ ...f, categorie: e.target.value }))}>
                {CATEGORIES_DEPENSES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Chambre</label>
              <select className={inp} value={form.chambre_id} onChange={e => setForm(f => ({ ...f, chambre_id: e.target.value }))}>
                <option value="">— Aucune —</option>
                {rooms.map(r => <option key={r.id} value={r.id}>{r.numero}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Fournisseur</label>
              <input className={inp} value={form.fournisseur} onChange={e => setForm(f => ({ ...f, fournisseur: e.target.value }))} placeholder="Nom fournisseur" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">N° Réservation</label>
              <input type="number" className={inp} value={form.reservation_id} onChange={e => setForm(f => ({ ...f, reservation_id: e.target.value }))} placeholder="ID" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
            <input className={inp} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Commentaire optionnel" />
          </div>
          {/* Récurrence */}
          <div className="border-t pt-3 space-y-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.est_recurrente} onChange={e => setForm(f => ({ ...f, est_recurrente: e.target.checked }))}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500" />
              Dépense récurrente
            </label>
            {form.est_recurrente && (
              <div className="grid grid-cols-3 gap-3 pl-6">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Fréquence</label>
                  <select className={inp} value={form.frequence} onChange={e => setForm(f => ({ ...f, frequence: e.target.value as any }))}>
                    <option value="hebdomadaire">Hebdomadaire</option>
                    <option value="mensuelle">Mensuelle</option>
                    <option value="trimestrielle">Trimestrielle</option>
                    <option value="annuelle">Annuelle</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Début</label>
                  <input type="date" className={inp} value={form.date_debut_recurrence} onChange={e => setForm(f => ({ ...f, date_debut_recurrence: e.target.value }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Fin (optionnel)</label>
                  <input type="date" className={inp} value={form.date_fin_recurrence} onChange={e => setForm(f => ({ ...f, date_fin_recurrence: e.target.value }))} />
                </div>
              </div>
            )}
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50">Annuler</button>
            <button onClick={handleSubmit} disabled={!form.libelle || !form.montant} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">Enregistrer</button>
          </div>
        </div>
      )}

      {/* Contenu principal */}
      {activeView === 'dashboard' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Répartition par catégorie */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 text-sm">Dépenses par catégorie</h3>
              <span className="text-xs text-gray-400">{Object.keys(parCategorie).length} catégories</span>
            </div>
            <div className="p-4 space-y-2">
              {Object.entries(parCategorie).sort((a, b) => b[1] - a[1]).map(([cat, montant]) => {
                const pct = summary.totalDepenses > 0 ? Math.round((montant / summary.totalDepenses) * 100) : 0;
                return (
                  <div key={cat} className="flex items-center gap-3 text-sm">
                    <span className="w-40 truncate text-gray-700">{cat}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-2">
                      <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-20 text-right font-medium text-gray-900">{fmt(montant)} €</span>
                    <span className="w-10 text-right text-xs text-gray-400">{pct}%</span>
                  </div>
                );
              })}
              {Object.keys(parCategorie).length === 0 && <p className="text-center text-xs text-gray-400 py-4">Aucune dépense</p>}
            </div>
          </div>

          {/* Répartition par chambre */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 text-sm">Dépenses par chambre</h3>
              <span className="text-xs text-gray-400">{Object.keys(parChambre).length} chambres</span>
            </div>
            <div className="p-4 space-y-2">
              {Object.entries(parChambre).sort((a, b) => b[1] - a[1]).map(([ch, montant]) => {
                const pct = summary.totalDepenses > 0 ? Math.round((montant / summary.totalDepenses) * 100) : 0;
                return (
                  <div key={ch} className="flex items-center gap-3 text-sm">
                    <span className="w-20 font-mono text-gray-700">{ch}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-2">
                      <div className="bg-purple-500 h-2 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-20 text-right font-medium text-gray-900">{fmt(montant)} €</span>
                  </div>
                );
              })}
              {Object.keys(parChambre).length === 0 && <p className="text-center text-xs text-gray-400 py-4">Aucune dépense rattachée à une chambre</p>}
            </div>
          </div>

          {/* Détail des revenus */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden lg:col-span-2">
            <div className="px-4 py-3 border-b border-gray-200">
              <h3 className="font-semibold text-gray-900 text-sm">Sources de revenus</h3>
            </div>
            <div className="grid grid-cols-3 divide-x divide-gray-100">
              <div className="p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{fmt(revenus.reservations)} €</p>
                <p className="text-xs text-gray-500 mt-1">Réservations</p>
              </div>
              <div className="p-4 text-center">
                <p className="text-2xl font-bold text-blue-600">{fmt(revenus.prolongations)} €</p>
                <p className="text-xs text-gray-500 mt-1">Prolongations</p>
              </div>
              <div className="p-4 text-center">
                <p className="text-2xl font-bold text-emerald-600">{fmt(revenus.factures)} €</p>
                <p className="text-xs text-gray-500 mt-1">Encaissements</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Liste des dépenses */
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
            <h3 className="font-semibold text-gray-900 text-sm">Dépenses ({depenses.length})</h3>
          </div>
          {loading ? (
            <div className="p-6 text-center text-gray-400">Chargement...</div>
          ) : depenses.length === 0 ? (
            <EmptyState message="Aucune dépense" hint="Ajoutez une dépense pour commencer le suivi analytique" />
          ) : (
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {['Date', 'Libellé', 'Catégorie', 'Chambre', 'Montant', 'Type', ''].map(h => (
                    <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {depenses.map(d => (
                  <tr key={d.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2.5 text-gray-500 whitespace-nowrap">{new Date(d.date_depense).toLocaleDateString('fr-FR')}</td>
                    <td className="px-3 py-2.5 font-medium text-gray-900">
                      {d.libelle}
                      {d.fournisseur && <span className="text-xs text-gray-400 ml-1">({d.fournisseur})</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{d.categorie}</span>
                    </td>
                    <td className="px-3 py-2.5 text-gray-500">
                      {d.chambre_id ? (rooms.find(r => r.id === d.chambre_id)?.numero || `#${d.chambre_id}`) : '—'}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-red-600 whitespace-nowrap">{fmt(Number(d.montant))} €</td>
                    <td className="px-3 py-2.5">
                      {d.est_recurrente ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-50 text-orange-700 rounded text-xs">
                          <RefreshCw className="h-3 w-3" /> {d.frequence}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-gray-50 text-gray-500 rounded text-xs">Ponctuelle</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <button onClick={() => { if (confirm('Supprimer cette dépense ?')) deleteDepense(d.id); }}
                        className="text-red-400 hover:text-red-600"><X className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Exports Comptables
// ═══════════════════════════════════════════════════════════════════════════════

function ExportsSection({ hotelId }: { hotelId?: number }) {
  const { exports, loading, createExport, generateCSV, generateFEC } = useExportsComptables(hotelId);
  const [dateDebut, setDateDebut] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
  );
  const [dateFin, setDateFin] = useState(new Date().toISOString().split('T')[0]);
  const [generating, setGenerating] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const handleExport = async (type: 'fec' | 'csv' | 'sage' | 'ebp') => {
    if (!hotelId) return;
    setGenerating(type);
    try {
      let content = '';
      let filename = '';
      let mimeType = 'text/plain';

      if (type === 'fec') {
        content = await generateFEC(hotelId, dateDebut, dateFin);
        filename = `FEC_${dateDebut}_${dateFin}.txt`;
        mimeType = 'text/plain';
      } else {
        content = await generateCSV(hotelId, dateDebut, dateFin);
        filename = `export_${type}_${dateDebut}_${dateFin}.csv`;
        mimeType = 'text/csv';
      }

      if (!content) {
        setMsg('Aucune écriture trouvée pour cette période');
        return;
      }

      // Télécharger le fichier
      const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Logger l'export
      const lines = content.split('\n').length - 1;
      await createExport({
        hotel_id: hotelId,
        type_export: type,
        periode_debut: dateDebut,
        periode_fin: dateFin,
        nb_ecritures: lines,
        fichier_nom: filename,
        fichier_url: null,
        statut: 'genere',
        created_by: null,
      });

      setMsg(`Export ${type.toUpperCase()} généré: ${filename}`);
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur export');
    } finally {
      setGenerating(null);
      setTimeout(() => setMsg(''), 5000);
    }
  };

  const EXPORT_FORMATS = [
    { id: 'fec', nom: 'FEC (DGFiP)', description: 'Fichier des Écritures Comptables - Format obligatoire administration fiscale', color: 'blue' },
    { id: 'csv', nom: 'CSV Standard', description: 'Export tabulé compatible Excel et tous logiciels comptables', color: 'green' },
    { id: 'sage', nom: 'Sage Comptabilité', description: 'Format d\'import compatible Sage 50, Sage 100', color: 'purple' },
    { id: 'ebp', nom: 'EBP Comptabilité', description: 'Format compatible EBP Compta et EBP Gestion', color: 'orange' },
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Exports Comptables</h2>
        <p className="text-sm text-gray-500">Générez vos fichiers d'export pour votre logiciel de comptabilité</p>
      </div>

      {msg && <div className={`p-3 rounded-md text-sm ${msg.includes('Erreur') || msg.includes('Aucune') ? 'bg-yellow-50 text-yellow-700' : 'bg-green-50 text-green-700'}`}>{msg}</div>}

      {/* Sélection de période */}
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="font-semibold text-gray-900 mb-3">Période d'export</h3>
        <div className="flex flex-wrap gap-4 items-center">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Date début</label>
            <input type="date" className="border border-gray-300 rounded px-3 py-2 text-sm" value={dateDebut} onChange={e => setDateDebut(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Date fin</label>
            <input type="date" className="border border-gray-300 rounded px-3 py-2 text-sm" value={dateFin} onChange={e => setDateFin(e.target.value)} />
          </div>
          <div className="flex gap-2 mt-5">
            {(['T1', 'T2', 'T3', 'T4', 'Année'] as const).map(p => {
              const now = new Date();
              const y = now.getFullYear();
              const ranges: Record<string, [string, string]> = {
                T1: [`${y}-01-01`, `${y}-03-31`],
                T2: [`${y}-04-01`, `${y}-06-30`],
                T3: [`${y}-07-01`, `${y}-09-30`],
                T4: [`${y}-10-01`, `${y}-12-31`],
                Année: [`${y}-01-01`, `${y}-12-31`],
              };
              return (
                <button key={p} onClick={() => { setDateDebut(ranges[p][0]); setDateFin(ranges[p][1]); }}
                  className="px-3 py-2 text-xs border border-gray-300 rounded hover:bg-gray-50">{p}</button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Formats d'export */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {EXPORT_FORMATS.map(f => (
          <div key={f.id} className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h4 className="font-semibold text-gray-900">{f.nom}</h4>
                <p className="text-sm text-gray-500 mt-1">{f.description}</p>
              </div>
              <button
                onClick={() => handleExport(f.id)}
                disabled={generating === f.id}
                className={`ml-4 flex items-center gap-2 px-4 py-2 rounded-md text-sm text-white disabled:opacity-50 transition-colors ${
                  f.color === 'blue' ? 'bg-blue-600 hover:bg-blue-700' :
                  f.color === 'green' ? 'bg-green-600 hover:bg-green-700' :
                  f.color === 'purple' ? 'bg-purple-600 hover:bg-purple-700' :
                  'bg-orange-500 hover:bg-orange-600'
                }`}
              >
                {generating === f.id ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Exporter
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Historique exports */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">Historique des exports</h3>
        </div>
        {loading ? (
          <div className="p-6 text-center text-gray-400">Chargement...</div>
        ) : exports.length === 0 ? (
          <EmptyState message="Aucun export enregistré" hint="Vos exports apparaîtront ici après génération" />
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Date', 'Type', 'Période', 'Écritures', 'Fichier', 'Statut'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {exports.map(e => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-gray-600">{new Date(e.created_at).toLocaleDateString('fr-FR')}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-semibold uppercase">{e.type_export}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{new Date(e.periode_debut).toLocaleDateString('fr-FR')} → {new Date(e.periode_fin).toLocaleDateString('fr-FR')}</td>
                  <td className="px-4 py-3">{e.nb_ecritures}</td>
                  <td className="px-4 py-3 text-xs text-gray-500 truncate max-w-xs">{e.fichier_nom || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${STATUT_COLORS[e.statut] || 'bg-gray-100 text-gray-600'}`}>
                      {e.statut}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: TVA & Taxes
// ═══════════════════════════════════════════════════════════════════════════════

function TVATaxesSection({ hotelId }: { hotelId?: number }) {
  const { taux, loading, create, update, remove } = useTauxTva(hotelId);
  const { taxes, loading: taxLoading, create: createTaxe } = useTaxeSejour(hotelId);
  const [showForm, setShowForm] = useState(false);
  const [showTaxeForm, setShowTaxeForm] = useState(false);
  const [form, setForm] = useState({ nom: '', taux: '', type: 'normal' as TauxTva['type'] });
  const [taxeForm, setTaxeForm] = useState({ periode_debut: '', periode_fin: '', montant_par_nuit: '', nombre_nuitees: '' });
  const [msg, setMsg] = useState('');

  const handleSaveTVA = async () => {
    if (!form.nom || !form.taux) return;
    try {
      await create({ hotel_id: hotelId || null, nom: form.nom, taux: parseFloat(form.taux), type: form.type, actif: true });
      setShowForm(false);
      setForm({ nom: '', taux: '', type: 'normal' });
      setMsg('Taux TVA créé');
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setTimeout(() => setMsg(''), 3000);
    }
  };

  const handleSaveTaxe = async () => {
    // Read from DOM as fallback (date inputs may not update React state in all browsers)
    const debutEl = document.getElementById('taxe-debut') as HTMLInputElement | null;
    const finEl = document.getElementById('taxe-fin') as HTMLInputElement | null;
    const debut = taxeForm.periode_debut || debutEl?.value || '';
    const fin = taxeForm.periode_fin || finEl?.value || '';
    if (!hotelId || !debut || !fin) return;
    try {
      const mnt = parseFloat(taxeForm.montant_par_nuit) || 0;
      const nb = parseInt(taxeForm.nombre_nuitees) || 0;
      await createTaxe({
        hotel_id: hotelId,
        periode_debut: debut,
        periode_fin: fin,
        montant_par_nuit: mnt,
        nombre_nuitees: nb,
        montant_total: mnt * nb,
        statut: 'calcule',
        notes: null,
      });
      setShowTaxeForm(false);
      setTaxeForm({ periode_debut: '', periode_fin: '', montant_par_nuit: '', nombre_nuitees: '' });
      setMsg('Taxe de séjour créée');
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Erreur');
    } finally {
      setTimeout(() => setMsg(''), 3000);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">TVA & Taxes</h2>
        <p className="text-sm text-gray-500">Taux de TVA et taxe de séjour</p>
      </div>

      {msg && <div className="p-3 bg-green-50 text-green-700 rounded-md text-sm">{msg}</div>}

      {/* TVA */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Taux de TVA</h3>
          <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800">
            <Plus className="h-4 w-4" /> Ajouter
          </button>
        </div>

        {showForm && (
          <div className="px-4 py-3 bg-blue-50 border-b border-blue-200">
            <div className="flex gap-3 items-end">
              <div>
                <label className="block text-xs text-gray-700 mb-1">Nom</label>
                <input className="border border-gray-300 rounded px-2 py-1.5 text-sm w-40" value={form.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} placeholder="TVA 20%" />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">Taux (%)</label>
                <input type="number" className="border border-gray-300 rounded px-2 py-1.5 text-sm w-24" value={form.taux} onChange={e => setForm(f => ({ ...f, taux: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">Type</label>
                <select className="border border-gray-300 rounded px-2 py-1.5 text-sm" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as TauxTva['type'] }))}>
                  <option value="normal">Normal</option>
                  <option value="reduit">Réduit</option>
                  <option value="super_reduit">Super-réduit</option>
                  <option value="exonere">Exonéré</option>
                </select>
              </div>
              <button onClick={handleSaveTVA} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">Créer</button>
              <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50">Annuler</button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-6 text-center text-gray-400">Chargement...</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Nom', 'Taux', 'Type', 'Statut', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {taux.map(t => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{t.nom}</td>
                  <td className="px-4 py-3 font-bold text-blue-700">{t.taux}%</td>
                  <td className="px-4 py-3 capitalize">
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{t.type.replace('_', ' ')}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${t.actif ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {t.actif ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => remove(t.id)} className="text-red-400 hover:text-red-600 text-xs">Désactiver</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Taxe de séjour */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Taxe de Séjour</h3>
          <button onClick={() => setShowTaxeForm(!showTaxeForm)} className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800">
            <Plus className="h-4 w-4" /> Nouvelle période
          </button>
        </div>

        {showTaxeForm && (
          <div className="px-4 py-3 bg-blue-50 border-b border-blue-200">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs text-gray-700 mb-1">Période début</label>
                <input id="taxe-debut" type="date" className="border border-gray-300 rounded px-2 py-1.5 text-sm" value={taxeForm.periode_debut} onChange={e => setTaxeForm(f => ({ ...f, periode_debut: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">Période fin</label>
                <input id="taxe-fin" type="date" className="border border-gray-300 rounded px-2 py-1.5 text-sm" value={taxeForm.periode_fin} onChange={e => setTaxeForm(f => ({ ...f, periode_fin: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">Montant/nuit (€)</label>
                <input type="number" step="0.01" className="border border-gray-300 rounded px-2 py-1.5 text-sm w-28" value={taxeForm.montant_par_nuit} onChange={e => setTaxeForm(f => ({ ...f, montant_par_nuit: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs text-gray-700 mb-1">Nb nuitées</label>
                <input type="number" className="border border-gray-300 rounded px-2 py-1.5 text-sm w-24" value={taxeForm.nombre_nuitees} onChange={e => setTaxeForm(f => ({ ...f, nombre_nuitees: e.target.value }))} />
              </div>
              <div className="text-sm text-gray-600">
                Total: <strong>{fmt((parseFloat(taxeForm.montant_par_nuit) || 0) * (parseInt(taxeForm.nombre_nuitees) || 0))} €</strong>
              </div>
              <button onClick={handleSaveTaxe} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">Créer</button>
              <button onClick={() => setShowTaxeForm(false)} className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50">Annuler</button>
            </div>
          </div>
        )}

        {taxLoading ? (
          <div className="p-6 text-center text-gray-400">Chargement...</div>
        ) : taxes.length === 0 ? (
          <EmptyState message="Aucune taxe de séjour" hint="Ajoutez une période de taxe de séjour" />
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Période', 'Montant/nuit', 'Nuitées', 'Total', 'Statut'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {taxes.map(t => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">{new Date(t.periode_debut).toLocaleDateString('fr-FR')} → {new Date(t.periode_fin).toLocaleDateString('fr-FR')}</td>
                  <td className="px-4 py-3">{fmt(t.montant_par_nuit)} €</td>
                  <td className="px-4 py-3">{t.nombre_nuitees}</td>
                  <td className="px-4 py-3 font-semibold">{fmt(t.montant_total)} €</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${STATUT_COLORS[t.statut] || 'bg-gray-100 text-gray-600'}`}>
                      {STATUT_LABELS[t.statut] || t.statut}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SECTION: Clients Comptables
// ═══════════════════════════════════════════════════════════════════════════════

function ClientsComptaSection({ hotelId }: { hotelId?: number }) {
  const { factures, loading } = useFactures(hotelId);
  const [search, setSearch] = useState('');

  // Agréger les données par client à partir des factures
  const clientsMap = new Map<string, {
    nom: string;
    nbFactures: number;
    montantTotal: number;
    montantPaye: number;
    restantDu: number;
    derniereFacture: string;
    statuts: string[];
  }>();

  factures.forEach(f => {
    const key = f.client_nom || 'Client inconnu';
    const existing = clientsMap.get(key) || {
      nom: key,
      nbFactures: 0,
      montantTotal: 0,
      montantPaye: 0,
      restantDu: 0,
      derniereFacture: f.date_emission,
      statuts: [],
    };
    existing.nbFactures += 1;
    existing.montantTotal += f.montant_ttc || 0;
    existing.montantPaye += f.montant_paye || 0;
    existing.restantDu += Math.max(0, (f.montant_ttc || 0) - (f.montant_paye || 0));
    if (f.date_emission > existing.derniereFacture) existing.derniereFacture = f.date_emission;
    if (!existing.statuts.includes(f.statut)) existing.statuts.push(f.statut);
    clientsMap.set(key, existing);
  });

  const clients = Array.from(clientsMap.values())
    .filter(c => !search || c.nom.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.montantTotal - a.montantTotal);

  const totalEncours = clients.reduce((s, c) => s + c.restantDu, 0);
  const totalCA = clients.reduce((s, c) => s + c.montantTotal, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Clients</h2>
        <p className="text-sm text-gray-500">Comptes clients et historique de facturation</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <KpiCard label="Clients actifs" value={`${clients.length}`} icon={Users} color="blue" />
        <KpiCard label="CA total" value={`${fmt(totalCA)} €`} icon={TrendingUp} color="green" />
        <KpiCard label="Encours" value={`${fmt(totalEncours)} €`} icon={AlertCircle} color="orange" />
      </div>

      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          className="pl-9 pr-3 py-2 border border-gray-300 rounded text-sm w-72"
          placeholder="Rechercher un client..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200">
          <h3 className="font-semibold text-gray-900">Clients ({clients.length})</h3>
        </div>
        {loading ? (
          <div className="p-6 text-center text-gray-400"><RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />Chargement...</div>
        ) : clients.length === 0 ? (
          <EmptyState message="Aucun client" hint="Les clients apparaissent automatiquement à partir des factures" />
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Client', 'Factures', 'CA Total', 'Payé', 'Encours', 'Dernière facture'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {clients.map((c, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{c.nom}</td>
                  <td className="px-4 py-3 text-center">
                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-semibold">{c.nbFactures}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold">{fmt(c.montantTotal)} €</td>
                  <td className="px-4 py-3 text-green-600">{fmt(c.montantPaye)} €</td>
                  <td className="px-4 py-3">
                    {c.restantDu > 0 ? (
                      <span className="font-semibold text-orange-600">{fmt(c.restantDu)} €</span>
                    ) : (
                      <span className="text-green-600 flex items-center gap-1"><Check className="h-3 w-3" /> Soldé</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{new Date(c.derniereFacture).toLocaleDateString('fr-FR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSANTS UTILITAIRES
// ═══════════════════════════════════════════════════════════════════════════════

function KpiCard({
  label, value, icon: Icon, color,
}: { label: string; value: string; icon: React.ElementType; color: 'blue' | 'green' | 'orange' | 'purple' | 'red' }) {
  const colors = {
    blue: { bg: 'bg-blue-50', icon: 'bg-blue-100 text-blue-600', text: 'text-blue-700' },
    green: { bg: 'bg-green-50', icon: 'bg-green-100 text-green-600', text: 'text-green-700' },
    orange: { bg: 'bg-orange-50', icon: 'bg-orange-100 text-orange-500', text: 'text-orange-600' },
    purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600', text: 'text-purple-700' },
    red: { bg: 'bg-red-50', icon: 'bg-red-100 text-red-500', text: 'text-red-600' },
  };
  const c = colors[color];
  return (
    <div className={`${c.bg} rounded-lg p-4 flex items-center gap-3`}>
      <div className={`${c.icon} p-2 rounded-lg`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className={`text-lg font-bold ${c.text}`}>{value}</p>
      </div>
    </div>
  );
}

function EmptyState({ message, hint }: { message: string; hint?: string }) {
  return (
    <div className="py-12 text-center">
      <FileText className="h-10 w-10 text-gray-300 mx-auto mb-3" />
      <p className="text-gray-500 font-medium">{message}</p>
      {hint && <p className="text-sm text-gray-400 mt-1">{hint}</p>}
    </div>
  );
}
