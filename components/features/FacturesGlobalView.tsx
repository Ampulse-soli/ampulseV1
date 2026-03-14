'use client';

import { useState } from 'react';
import {
  Receipt,
  FileText,
  Search,
  Filter,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  Euro,
  Calendar,
  Users,
  Building2,
  Eye,
  Download,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Ban,
  ArrowRightLeft,
  CreditCard,
  TrendingUp,
  Printer,
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Hotel } from '../../types';
import {
  useFacturationGlobale,
  type SejourFacturation,
} from '../../hooks/useReservationFacturation';

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('fr-FR') : '—';

const STATUT_FACTURATION_COLORS: Record<string, string> = {
  non_facture: 'bg-gray-100 text-gray-700',
  partiellement_facture: 'bg-yellow-100 text-yellow-700',
  facture: 'bg-green-100 text-green-700',
  avoir_partiel: 'bg-orange-100 text-orange-700',
};

const STATUT_FACTURATION_LABELS: Record<string, string> = {
  non_facture: 'Non facturé',
  partiellement_facture: 'Partiel',
  facture: 'Facturé',
  avoir_partiel: 'Avoir partiel',
};

const STATUT_PAIEMENT_COLORS: Record<string, string> = {
  non_paye: 'bg-gray-100 text-gray-600',
  partiellement_paye: 'bg-yellow-100 text-yellow-700',
  paye: 'bg-green-100 text-green-700',
  en_retard: 'bg-red-100 text-red-700',
};

const STATUT_PAIEMENT_LABELS: Record<string, string> = {
  non_paye: 'Non payé',
  partiellement_paye: 'Partiel',
  paye: 'Payé',
  en_retard: 'En retard',
};

const FACTURE_STATUT_COLORS: Record<string, string> = {
  brouillon: 'bg-gray-100 text-gray-600',
  emise: 'bg-blue-100 text-blue-700',
  payee: 'bg-green-100 text-green-700',
  partiellement_payee: 'bg-yellow-100 text-yellow-700',
  annulee: 'bg-red-100 text-red-600',
  en_retard: 'bg-red-100 text-red-700',
};

const FACTURE_STATUT_LABELS: Record<string, string> = {
  brouillon: 'Brouillon',
  emise: 'Émise',
  payee: 'Payée',
  partiellement_payee: 'Partiel',
  annulee: 'Annulée',
  en_retard: 'En retard',
};

// ─── Props ──────────────────────────────────────────────────────────────────

interface FacturesGlobalViewProps {
  hotelId?: number;
  hotels: Hotel[];
}

// ─── Composant principal ────────────────────────────────────────────────────

export default function FacturesGlobalView({ hotelId, hotels }: FacturesGlobalViewProps) {
  const [search, setSearch] = useState('');
  const [statutFacturation, setStatutFacturation] = useState('tous');
  const [statutPaiement, setStatutPaiement] = useState('tous');
  const [dateDebutSejour, setDateDebutSejour] = useState('');
  const [dateFinSejour, setDateFinSejour] = useState('');
  const [hasImpaye, setHasImpaye] = useState(false);
  const [hasAvoir, setHasAvoir] = useState(false);
  const [hasPeriodesRestantes, setHasPeriodesRestantes] = useState(false);
  const [expandedSejour, setExpandedSejour] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const { sejours, globalStats, loading, error, refresh } = useFacturationGlobale(hotelId, {
    statutFacturation: statutFacturation !== 'tous' ? statutFacturation : undefined,
    statutPaiement: statutPaiement !== 'tous' ? statutPaiement : undefined,
    search: search || undefined,
    dateDebutSejour: dateDebutSejour || undefined,
    dateFinSejour: dateFinSejour || undefined,
    hasImpaye: hasImpaye || undefined,
    hasAvoir: hasAvoir || undefined,
    hasPeriodesRestantes: hasPeriodesRestantes || undefined,
  });

  return (
    <div className="space-y-6">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Factures & Séjours</h2>
          <p className="text-sm text-gray-500">Vue globale de la facturation par séjour</p>
        </div>
        <button
          onClick={refresh}
          className="p-2 border border-gray-300 rounded hover:bg-gray-50"
          title="Actualiser"
        >
          <RefreshCw className="h-4 w-4 text-gray-500" />
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Séjours"
          value={`${globalStats.totalSejours}`}
          detail={`${globalStats.nonFactures} non facturés`}
          icon={Calendar}
          color="blue"
        />
        <KpiCard
          label="Facturé"
          value={`${fmt(globalStats.totalFacture)} €`}
          detail={`${globalStats.factures + globalStats.partiellementFactures} facture(s)`}
          icon={Receipt}
          color="green"
        />
        <KpiCard
          label="Encaissé"
          value={`${fmt(globalStats.totalPaye)} €`}
          detail={globalStats.totalFacture > 0 ? `${Math.round((globalStats.totalPaye / globalStats.totalFacture) * 100)}% recouvrement` : '—'}
          icon={CreditCard}
          color="emerald"
        />
        <KpiCard
          label="Restant dû"
          value={`${fmt(globalStats.totalRestantDu)} €`}
          detail={`${globalStats.nbImpayes} impayé(s)`}
          icon={AlertCircle}
          color="orange"
        />
        <KpiCard
          label="Avoirs"
          value={`${fmt(globalStats.totalAvoirs)} €`}
          detail=""
          icon={ArrowRightLeft}
          color="purple"
        />
      </div>

      {/* Filtres rapides */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-md text-sm"
            placeholder="Rechercher usager, n° réservation..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <select
          value={statutFacturation}
          onChange={e => setStatutFacturation(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
        >
          <option value="tous">Facturation: Tous</option>
          <option value="non_facture">Non facturé</option>
          <option value="partiellement_facture">Partiellement facturé</option>
          <option value="facture">Entièrement facturé</option>
          <option value="avoir_partiel">Avoir partiel</option>
        </select>

        <select
          value={statutPaiement}
          onChange={e => setStatutPaiement(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm"
        >
          <option value="tous">Paiement: Tous</option>
          <option value="non_paye">Non payé</option>
          <option value="partiellement_paye">Partiellement payé</option>
          <option value="paye">Payé</option>
          <option value="en_retard">En retard</option>
        </select>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-2 border rounded-md text-sm transition-colors ${
            showFilters ? 'bg-blue-50 border-blue-300 text-blue-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'
          }`}
        >
          <Filter className="h-4 w-4" />
          Filtres
          {(hasImpaye || hasAvoir || hasPeriodesRestantes || dateDebutSejour || dateFinSejour) && (
            <span className="w-2 h-2 bg-blue-500 rounded-full" />
          )}
        </button>
      </div>

      {/* Filtres avancés */}
      {showFilters && (
        <div className="bg-white border border-gray-200 rounded-lg p-4 space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Séjour du</label>
              <input
                type="date"
                className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                value={dateDebutSejour}
                onChange={e => setDateDebutSejour(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Séjour au</label>
              <input
                type="date"
                className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
                value={dateFinSejour}
                onChange={e => setDateFinSejour(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={hasImpaye}
                onChange={e => setHasImpaye(e.target.checked)}
                className="rounded border-gray-300"
              />
              <AlertCircle className="w-3.5 h-3.5 text-red-500" />
              Impayés uniquement
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={hasAvoir}
                onChange={e => setHasAvoir(e.target.checked)}
                className="rounded border-gray-300"
              />
              <ArrowRightLeft className="w-3.5 h-3.5 text-orange-500" />
              Avec avoirs
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={hasPeriodesRestantes}
                onChange={e => setHasPeriodesRestantes(e.target.checked)}
                className="rounded border-gray-300"
              />
              <Clock className="w-3.5 h-3.5 text-yellow-500" />
              Périodes restant à facturer
            </label>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => {
                setDateDebutSejour('');
                setDateFinSejour('');
                setHasImpaye(false);
                setHasAvoir(false);
                setHasPeriodesRestantes(false);
                setStatutFacturation('tous');
                setStatutPaiement('tous');
                setSearch('');
              }}
              className="text-xs text-blue-600 hover:underline"
            >
              Réinitialiser les filtres
            </button>
          </div>
        </div>
      )}

      {/* Erreur */}
      {error && (
        <div className="p-3 bg-red-50 text-red-700 rounded-md text-sm">{error}</div>
      )}

      {/* Table des séjours */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">Séjours ({sejours.length})</h3>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-400">
            <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />
            Chargement...
          </div>
        ) : sejours.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            <Receipt className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">Aucun séjour trouvé</p>
            <p className="text-xs mt-1">Modifiez les filtres pour afficher des résultats</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {sejours.map(sejour => (
              <SejourRow
                key={sejour.reservation_id}
                sejour={sejour}
                expanded={expandedSejour === sejour.reservation_id}
                onToggle={() =>
                  setExpandedSejour(
                    expandedSejour === sejour.reservation_id ? null : sejour.reservation_id
                  )
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Composant ligne séjour ─────────────────────────────────────────────────

function SejourRow({
  sejour,
  expanded,
  onToggle,
}: {
  sejour: SejourFacturation;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div>
      <div
        onClick={onToggle}
        className={`px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors ${
          expanded ? 'bg-blue-50/50' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          {/* Info séjour */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button className="shrink-0 p-0.5">
              {expanded ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-blue-600 font-semibold">
                  {sejour.reservation_number}
                </span>
                <span className="text-sm font-medium text-gray-900 truncate">
                  {sejour.usager}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                <span>{sejour.hotel_nom}</span>
                <span>
                  {fmtDate(sejour.date_arrivee)} → {fmtDate(sejour.date_depart)}
                </span>
                <span>{sejour.duree}n</span>
                {sejour.prescripteur !== '—' && (
                  <span className="truncate max-w-[150px]">{sejour.prescripteur}</span>
                )}
              </div>
            </div>
          </div>

          {/* Montants + Statuts */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right text-xs">
              <p className="text-gray-500">Total séjour</p>
              <p className="font-semibold text-sm text-gray-800">{fmt(sejour.montant_total)} €</p>
            </div>
            <div className="text-right text-xs">
              <p className="text-gray-500">Facturé</p>
              <p className="font-semibold text-sm text-green-700">{fmt(sejour.montant_facture)} €</p>
            </div>
            {sejour.montant_restant > 0 && (
              <div className="text-right text-xs">
                <p className="text-gray-500">Restant</p>
                <p className="font-semibold text-sm text-orange-600">{fmt(sejour.montant_restant)} €</p>
              </div>
            )}
            <Badge
              className={`text-[10px] px-1.5 py-0.5 ${STATUT_FACTURATION_COLORS[sejour.statut_facturation]}`}
            >
              {STATUT_FACTURATION_LABELS[sejour.statut_facturation]}
            </Badge>
            <Badge
              className={`text-[10px] px-1.5 py-0.5 ${STATUT_PAIEMENT_COLORS[sejour.statut_paiement]}`}
            >
              {STATUT_PAIEMENT_LABELS[sejour.statut_paiement]}
            </Badge>
          </div>
        </div>
      </div>

      {/* Détails expandés */}
      {expanded && (
        <div className="px-4 pb-4 bg-gray-50/50 border-t border-gray-100">
          <div className="pt-3 space-y-2">
            {sejour.factures.length === 0 ? (
              <p className="text-sm text-gray-400 py-2">
                Aucune facture émise pour ce séjour.
              </p>
            ) : (
              <>
                <p className="text-xs font-semibold text-gray-500 uppercase">
                  Factures & Avoirs ({sejour.factures.length})
                </p>
                {sejour.factures.map(f => (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between p-2.5 rounded-md text-sm ${
                      f.type === 'avoir' ? 'bg-orange-50 border border-orange-100' : 'bg-white border border-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {f.type === 'avoir' ? (
                        <ArrowRightLeft className="w-4 h-4 text-orange-500" />
                      ) : (
                        <FileText className="w-4 h-4 text-blue-500" />
                      )}
                      <div>
                        <span className="font-mono text-xs font-semibold text-blue-600">{f.numero}</span>
                        <span className="text-xs text-gray-500 ml-2">{fmtDate(f.date_emission)}</span>
                      </div>
                      <Badge className={`text-[10px] px-1.5 py-0 ${FACTURE_STATUT_COLORS[f.statut] || 'bg-gray-100 text-gray-600'}`}>
                        {FACTURE_STATUT_LABELS[f.statut] || f.statut}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className={`text-sm font-semibold ${f.type === 'avoir' ? 'text-orange-600' : 'text-gray-800'}`}>
                          {f.type === 'avoir' ? '-' : ''}{fmt(Math.abs(f.montant_ttc))} €
                        </span>
                        {f.type !== 'avoir' && f.montant_paye > 0 && (
                          <span className="text-xs text-green-600 ml-2">
                            (payé: {fmt(f.montant_paye)} €)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* Résumé du séjour */}
            <div className="flex items-center gap-4 pt-2 text-xs text-gray-500 border-t border-gray-200">
              <span>Total séjour: <strong className="text-gray-800">{fmt(sejour.montant_total)} €</strong></span>
              <span>Facturé: <strong className="text-green-700">{fmt(sejour.montant_facture)} €</strong></span>
              {sejour.montant_avoir > 0 && (
                <span>Avoirs: <strong className="text-orange-600">{fmt(sejour.montant_avoir)} €</strong></span>
              )}
              {sejour.montant_restant > 0 && (
                <span>Restant dû: <strong className="text-red-600">{fmt(sejour.montant_restant)} €</strong></span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── KPI Card ───────────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  detail,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
  color: string;
}) {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-green-50 text-green-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    orange: 'bg-orange-50 text-orange-700',
    red: 'bg-red-50 text-red-700',
    purple: 'bg-purple-50 text-purple-700',
  };

  return (
    <div className={`rounded-lg p-3 ${colorClasses[color] || 'bg-gray-50 text-gray-700'}`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className="h-4 w-4 opacity-60" />
        <span className="text-xs font-medium opacity-80">{label}</span>
      </div>
      <p className="text-lg font-bold">{value}</p>
      {detail && <p className="text-xs opacity-70 mt-0.5">{detail}</p>}
    </div>
  );
}
