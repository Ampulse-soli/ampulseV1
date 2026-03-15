'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Receipt,
  FileText,
  Download,
  Eye,
  Plus,
  X,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  Calendar,
  Euro,
  Ban,
  CreditCard,
  ArrowRightLeft,
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Reservation, OperateurSocial } from '../../types';
import { supabase, type FactureWithDetails } from '../../lib/supabase';
import { generateFactureDocument } from '../../utils/factureDocumentGenerator';
import {
  useReservationFacturation,
  type PeriodeFacturable,
  type CreateFacturePeriodeParams,
} from '../../hooks/useReservationFacturation';

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d: string) => new Date(d).toLocaleDateString('fr-FR');

const STATUT_COLORS: Record<string, string> = {
  facturee: 'bg-green-100 text-green-800 border-green-200',
  avoir: 'bg-orange-100 text-orange-800 border-orange-200',
  annulee: 'bg-gray-100 text-gray-600 border-gray-200',
  // Facture statuts
  emise: 'bg-blue-100 text-blue-700',
  payee: 'bg-green-100 text-green-700',
  partiellement_payee: 'bg-yellow-100 text-yellow-700',
  en_retard: 'bg-red-100 text-red-700',
  brouillon: 'bg-gray-100 text-gray-600',
};

const STATUT_LABELS: Record<string, string> = {
  facturee: 'Facturée',
  avoir: 'Avoir',
  annulee: 'Annulée',
  emise: 'Émise',
  payee: 'Payée',
  partiellement_payee: 'Partiel',
  en_retard: 'En retard',
  brouillon: 'Brouillon',
};

// ─── Types ──────────────────────────────────────────────────────────────────

interface ReservationFacturationProps {
  reservation: Reservation;
  operateur?: OperateurSocial;
  onFactureCreated?: () => void;
}

// ─── Composant principal ────────────────────────────────────────────────────

export default function ReservationFacturation({
  reservation,
  operateur,
  onFactureCreated,
}: ReservationFacturationProps) {
  const {
    periodes,
    facturesLiees,
    stats,
    loading,
    error,
    creerFacturePeriode,
    creerAvoir,
    refresh,
  } = useReservationFacturation(reservation.id);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [confirmAvoir, setConfirmAvoir] = useState<number | null>(null);
  const [generating, setGenerating] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [downloading, setDownloading] = useState<number | null>(null);
  const msgTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
    };
  }, []);

  // Formulaire période personnalisée
  const [customForm, setCustomForm] = useState({
    type: 'personnalise' as 'personnalise' | 'bon_commande',
    date_debut: reservation.dateArrivee,
    date_fin: reservation.dateDepart,
    prix_nuit: reservation.prix,
    taux_tva: 10,
    bon_commande_ref: '',
    notes: '',
  });

  const customNuits = Math.max(1, Math.ceil(
    (new Date(customForm.date_fin).getTime() - new Date(customForm.date_debut).getTime()) / (1000 * 60 * 60 * 24)
  ));
  const customMontant = customNuits * customForm.prix_nuit;

  // ── Restriction : facturation uniquement pour périodes passées ou à venir
  //    dans la limite de la date de fin du bon de réservation ────────────
  const canFacturerPeriode = (periode: PeriodeFacturable): boolean => {
    const today = new Date().toISOString().split('T')[0];
    const dateFinReservation = reservation.dateDepart;
    // Période passée (date_fin <= aujourd'hui) ou dans les limites du bon (date_fin <= date_depart)
    return periode.date_fin <= today || periode.date_fin <= dateFinReservation;
  };

  const canFacturerCustom = (() => {
    const today = new Date().toISOString().split('T')[0];
    const dateFinReservation = reservation.dateDepart;
    return customForm.date_fin <= today || customForm.date_fin <= dateFinReservation;
  })();

  // ── Facturer une période ───────────────────────────────────────────────

  const handleFacturer = async (periode: PeriodeFacturable) => {
    setGenerating(periode.id);
    setMsg(null);
    try {
      // La facture est adressée au prescripteur (opérateur social),
      // avec mention de l'usager pris en charge
      const clientNom = operateur
        ? operateur.organisation
        : reservation.usager;

      const params: CreateFacturePeriodeParams = {
        type_periode: periode.type,
        date_debut: periode.date_debut,
        date_fin: periode.date_fin,
        nuits: periode.nuits,
        prix_nuit: periode.prix_nuit,
        montant_ht: periode.montant_ht,
        taux_tva: 10,
        prolongation_id: periode.prolongation_id,
        client_nom: clientNom,
        client_email: operateur?.email,
        client_adresse: operateur?.adresse,
        operateur_id: reservation.operateur_id,
        notes: `${periode.label} — Réservation #${reservation.id} — Usager pris en charge : ${reservation.usager}`,
      };

      const facture = await creerFacturePeriode(params);
      if (facture) {
        setMsg({ text: `Facture ${facture.numero} créée`, type: 'success' });
        onFactureCreated?.();
      }
    } catch (e: unknown) {
      setMsg({ text: e instanceof Error ? e.message : 'Erreur création facture', type: 'error' });
    } finally {
      setGenerating(null);
      if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
      msgTimeoutRef.current = setTimeout(() => setMsg(null), 5000);
    }
  };

  // ── Facturer période personnalisée ─────────────────────────────────────

  const handleFacturerCustom = async () => {
    setGenerating('custom');
    setMsg(null);
    try {
      const clientNom = operateur
        ? operateur.organisation
        : reservation.usager;

      const params: CreateFacturePeriodeParams = {
        type_periode: customForm.type,
        date_debut: customForm.date_debut,
        date_fin: customForm.date_fin,
        nuits: customNuits,
        prix_nuit: customForm.prix_nuit,
        montant_ht: customMontant,
        taux_tva: customForm.taux_tva,
        bon_commande_ref: customForm.type === 'bon_commande' ? customForm.bon_commande_ref : undefined,
        client_nom: clientNom,
        client_email: operateur?.email,
        client_adresse: operateur?.adresse,
        operateur_id: reservation.operateur_id,
        notes: customForm.notes || `${customForm.type === 'bon_commande' ? 'Bon de commande' : 'Période personnalisée'} — Réservation #${reservation.id} — Usager pris en charge : ${reservation.usager}`,
      };

      const facture = await creerFacturePeriode(params);
      if (facture) {
        setMsg({ text: `Facture ${facture.numero} créée`, type: 'success' });
        setShowCustomForm(false);
        onFactureCreated?.();
      }
    } catch (e: unknown) {
      setMsg({ text: e instanceof Error ? e.message : 'Erreur création facture', type: 'error' });
    } finally {
      setGenerating(null);
      if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
      msgTimeoutRef.current = setTimeout(() => setMsg(null), 5000);
    }
  };

  // ── Créer un avoir ─────────────────────────────────────────────────────

  const handleAvoir = async (periodeId: number) => {
    setGenerating(`avoir-${periodeId}`);
    setMsg(null);
    try {
      const avoir = await creerAvoir(periodeId);
      if (avoir) {
        setMsg({ text: `Avoir ${avoir.numero} créé`, type: 'success' });
        setConfirmAvoir(null);
        onFactureCreated?.();
      }
    } catch (e: unknown) {
      setMsg({ text: e instanceof Error ? e.message : 'Erreur création avoir', type: 'error' });
    } finally {
      setGenerating(null);
      if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
      msgTimeoutRef.current = setTimeout(() => setMsg(null), 5000);
    }
  };

  // ── Télécharger un PDF (facture ou avoir) ─────────────────────────────

  const handleDownload = async (factureId: number) => {
    setDownloading(factureId);
    try {
      const [factureRes, lignesRes, paiementsRes] = await Promise.all([
        supabase.from('factures').select('*').eq('id', factureId).single(),
        supabase.from('lignes_facture').select('*').eq('facture_id', factureId).order('ordre'),
        supabase.from('paiements').select('*').eq('facture_id', factureId).order('date_paiement'),
      ]);
      if (factureRes.error || !factureRes.data) throw new Error('Facture introuvable');
      if (lignesRes.error) throw new Error('Erreur chargement lignes facture');
      if (paiementsRes.error) throw new Error('Erreur chargement paiements');
      const data: FactureWithDetails = {
        ...factureRes.data,
        lignes: lignesRes.data || [],
        paiements: paiementsRes.data || [],
      };
      await generateFactureDocument(data, reservation.hotel || 'Établissement');
    } catch (e: unknown) {
      setMsg({ text: e instanceof Error ? e.message : 'Erreur téléchargement PDF', type: 'error' });
      if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
      msgTimeoutRef.current = setTimeout(() => setMsg(null), 5000);
    } finally {
      setDownloading(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-gray-400 text-sm">
          Chargement de la facturation...
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4" />
            Facturation
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setShowCustomForm(!showCustomForm)}
              variant="outline"
              size="sm"
              className="text-xs h-7"
            >
              <Plus className="w-3 h-3 mr-1" />
              Personnalisée
            </Button>
          </div>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Message */}
        {msg && (
          <div className={`p-2.5 rounded text-sm ${msg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
            {msg.text}
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded text-sm bg-red-50 text-red-700">{error}</div>
        )}

        {/* Stats résumé */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-blue-50 rounded-lg p-2.5 text-center">
            <p className="text-xs text-blue-600 font-medium">Facturable</p>
            <p className="text-sm font-bold text-blue-800">{fmt(stats.totalFacturable)} €</p>
          </div>
          <div className="bg-green-50 rounded-lg p-2.5 text-center">
            <p className="text-xs text-green-600 font-medium">Facturé</p>
            <p className="text-sm font-bold text-green-800">{fmt(stats.totalFacture)} €</p>
          </div>
          <div className="bg-orange-50 rounded-lg p-2.5 text-center">
            <p className="text-xs text-orange-600 font-medium">Avoirs</p>
            <p className="text-sm font-bold text-orange-800">{fmt(stats.totalAvoir)} €</p>
          </div>
          <div className="bg-purple-50 rounded-lg p-2.5 text-center">
            <p className="text-xs text-purple-600 font-medium">Restant</p>
            <p className="text-sm font-bold text-purple-800">{fmt(stats.totalRestant)} €</p>
          </div>
        </div>

        {/* Périodes facturables */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Périodes</p>

          {periodes.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">Aucune période détectée</p>
          ) : (
            periodes.map((periode) => (
              <PeriodeLine
                key={periode.id}
                periode={periode}
                generating={generating}
                confirmAvoir={confirmAvoir}
                canFacturer={canFacturerPeriode(periode)}
                onFacturer={() => handleFacturer(periode)}
                onAvoir={() => periode.periode_id && handleAvoir(periode.periode_id)}
                onConfirmAvoir={() => setConfirmAvoir(periode.periode_id || null)}
                onCancelAvoir={() => setConfirmAvoir(null)}
              />
            ))
          )}
        </div>

        {/* Formulaire période personnalisée */}
        {showCustomForm && (
          <div className="border border-blue-200 rounded-lg p-4 space-y-3 bg-blue-50/30">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-900">Facturation personnalisée</h4>
              <button onClick={() => setShowCustomForm(false)}>
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
                <select
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                  value={customForm.type}
                  onChange={e => setCustomForm(f => ({ ...f, type: e.target.value as typeof f.type }))}
                >
                  <option value="personnalise">Période personnalisée</option>
                  <option value="bon_commande">Bon de commande / Prise en charge</option>
                </select>
              </div>

              {customForm.type === 'bon_commande' && (
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">Référence BC</label>
                  <input
                    className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                    value={customForm.bon_commande_ref}
                    onChange={e => setCustomForm(f => ({ ...f, bon_commande_ref: e.target.value }))}
                    placeholder="N° bon de commande..."
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Du</label>
                <input
                  type="date"
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                  value={customForm.date_debut}
                  onChange={e => setCustomForm(f => ({ ...f, date_debut: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Au</label>
                <input
                  type="date"
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                  value={customForm.date_fin}
                  max={reservation.dateDepart}
                  onChange={e => setCustomForm(f => ({ ...f, date_fin: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Prix / nuit</label>
                <input
                  type="number"
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                  value={customForm.prix_nuit}
                  onChange={e => setCustomForm(f => ({ ...f, prix_nuit: parseFloat(e.target.value) || 0 }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Taux TVA (%)</label>
                <select
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                  value={customForm.taux_tva}
                  onChange={e => setCustomForm(f => ({ ...f, taux_tva: parseFloat(e.target.value) }))}
                >
                  <option value={20}>20%</option>
                  <option value={10}>10%</option>
                  <option value={5.5}>5.5%</option>
                  <option value={0}>0%</option>
                </select>
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                <input
                  className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                  value={customForm.notes}
                  onChange={e => setCustomForm(f => ({ ...f, notes: e.target.value }))}
                  placeholder="Notes (optionnel)..."
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <div className="text-sm">
                <span className="text-gray-500">{customNuits} nuit(s)</span>
                <span className="mx-2 text-gray-300">|</span>
                <span className="font-bold text-blue-700">HT: {fmt(customMontant)} €</span>
                <span className="mx-2 text-gray-300">|</span>
                <span className="text-gray-600">TTC: {fmt(customMontant * (1 + customForm.taux_tva / 100))} €</span>
              </div>
              <Button
                onClick={handleFacturerCustom}
                disabled={generating === 'custom' || customNuits <= 0 || !canFacturerCustom}
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white text-xs"
                title={!canFacturerCustom ? 'La date de fin dépasse la date du bon de réservation' : undefined}
              >
                {generating === 'custom' ? 'Création...' : 'Facturer'}
              </Button>
              {!canFacturerCustom && (
                <span className="text-[10px] text-red-500">Date hors limites du bon</span>
              )}
            </div>
          </div>
        )}

        {/* Factures liées */}
        {facturesLiees.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Factures & Avoirs</p>
            {facturesLiees.map(f => (
              <div
                key={f.id}
                className={`flex items-center justify-between p-2 rounded text-sm ${
                  f.type === 'avoir' ? 'bg-orange-50' : 'bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {f.type === 'avoir' ? (
                    <ArrowRightLeft className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  )}
                  <span className="font-mono text-xs font-semibold text-blue-600">{f.numero}</span>
                  <Badge className={`text-[10px] px-1.5 py-0 ${STATUT_COLORS[f.statut] || 'bg-gray-100 text-gray-600'}`}>
                    {STATUT_LABELS[f.statut] || f.statut}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-semibold ${f.type === 'avoir' ? 'text-orange-600' : 'text-gray-700'}`}>
                    {f.type === 'avoir' ? '-' : ''}{fmt(Math.abs(f.montant_ttc))} €
                  </span>
                  <span className="text-[10px] text-gray-400">{fmtDate(f.date_emission)}</span>
                  <Button
                    onClick={() => handleDownload(f.id)}
                    disabled={downloading === f.id}
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-gray-400 hover:text-blue-600"
                    title={`Télécharger ${f.type === 'avoir' ? 'l\'avoir' : 'la facture'} ${f.numero}`}
                  >
                    {downloading === f.id ? (
                      <Clock className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Sous-composant : ligne de période ──────────────────────────────────────

function PeriodeLine({
  periode,
  generating,
  confirmAvoir,
  canFacturer,
  onFacturer,
  onAvoir,
  onConfirmAvoir,
  onCancelAvoir,
}: {
  periode: PeriodeFacturable;
  generating: string | null;
  confirmAvoir: number | null;
  canFacturer: boolean;
  onFacturer: () => void;
  onAvoir: () => void;
  onConfirmAvoir: () => void;
  onCancelAvoir: () => void;
}) {
  const isGenerating = generating === periode.id;
  const isAvoirGenerating = generating === `avoir-${periode.periode_id}`;
  const showAvoirConfirm = confirmAvoir === periode.periode_id;

  return (
    <div className={`rounded-lg border p-3 ${
      periode.facturee
        ? 'border-green-200 bg-green-50/30'
        : periode.statut_periode === 'avoir'
          ? 'border-orange-200 bg-orange-50/30'
          : 'border-gray-200 bg-white'
    }`}>
      <div className="flex items-center justify-between gap-2">
        {/* Info période */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {periode.facturee ? (
              <CheckCircle className="w-3.5 h-3.5 text-green-600 shrink-0" />
            ) : periode.statut_periode === 'avoir' ? (
              <Ban className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            )}
            <span className="text-sm font-medium text-gray-900">{periode.label}</span>
            {periode.statut_periode && (
              <Badge className={`text-[10px] px-1.5 py-0 ${STATUT_COLORS[periode.statut_periode] || 'bg-gray-100 text-gray-600'}`}>
                {STATUT_LABELS[periode.statut_periode] || periode.statut_periode}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-500">
            <span>{fmtDate(periode.date_debut)} → {fmtDate(periode.date_fin)}</span>
            <span>{periode.nuits} nuit(s)</span>
            <span>{fmt(periode.prix_nuit)} €/n</span>
          </div>
          {periode.facture_numero && (
            <div className="text-xs text-blue-600 mt-0.5">
              <span className="font-mono">{periode.facture_numero}</span>
              {periode.avoir_numero && (
                <span className="text-orange-500 ml-2">Avoir: {periode.avoir_numero}</span>
              )}
            </div>
          )}
        </div>

        {/* Montant + Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-bold text-gray-800">{fmt(periode.montant_ht)} €</span>

          {/* Non facturée → bouton Facturer (seulement si période passée ou dans les limites du bon) */}
          {!periode.facturee && periode.statut_periode !== 'avoir' && canFacturer && (
            <Button
              onClick={onFacturer}
              disabled={isGenerating}
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white text-xs h-7 px-2"
            >
              <Receipt className="w-3 h-3 mr-1" />
              {isGenerating ? '...' : 'Facturer'}
            </Button>
          )}

          {/* Période future hors limites du bon → badge non facturable */}
          {!periode.facturee && periode.statut_periode !== 'avoir' && !canFacturer && (
            <Badge className="text-[10px] px-1.5 py-0 bg-gray-100 text-gray-500 border border-gray-200">
              <Clock className="w-3 h-3 mr-1" />
              Non facturable
            </Badge>
          )}

          {/* Facturée → Avoir */}
          {periode.facturee && periode.periode_id && !showAvoirConfirm && (
            <Button
              onClick={onConfirmAvoir}
              variant="outline"
              size="sm"
              className="text-orange-600 border-orange-300 hover:bg-orange-50 text-xs h-7 px-2"
            >
              <Ban className="w-3 h-3 mr-1" />
              Avoir
            </Button>
          )}

          {/* Confirmation avoir */}
          {showAvoirConfirm && (
            <div className="flex items-center gap-1">
              <Button
                onClick={onAvoir}
                disabled={isAvoirGenerating}
                size="sm"
                className="bg-orange-600 hover:bg-orange-700 text-white text-xs h-7 px-2"
              >
                {isAvoirGenerating ? '...' : 'Confirmer'}
              </Button>
              <Button
                onClick={onCancelAvoir}
                variant="ghost"
                size="sm"
                className="text-xs h-7 px-1.5"
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
          )}

          {/* Avoir → badge info */}
          {periode.statut_periode === 'avoir' && (
            <Badge className="bg-orange-100 text-orange-700 text-[10px]">Annulée</Badge>
          )}
        </div>
      </div>
    </div>
  );
}
