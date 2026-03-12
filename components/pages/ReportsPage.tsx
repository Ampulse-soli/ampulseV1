"use client";

import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import {
  BarChart3, RefreshCw, BedDouble, CalendarCheck, Wrench,
  TrendingUp, AlertCircle, Users, Download, Settings2,
} from 'lucide-react';
import ComparisonDatePicker from '../ui/ComparisonDatePicker';
import {
  AreaChart, Area,
  BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from 'recharts';
import { useAnalytics, type AnalyticsKPIs } from '@/hooks/useAnalytics';
import { useAnalyticsConfig } from '@/hooks/useAnalyticsConfig';

interface ReportsPageProps {
  hotels?: Array<{ id: number; nom: string }>;
  selectedHotelId?: number | null;
  onConfigureClick?: () => void;
}

// ─── Delta helper ─────────────────────────────────────────────────────────────
function Delta({ current, compare }: { current: number; compare: number }) {
  if (!compare) return null;
  const pct = Math.round(((current - compare) / compare) * 100);
  if (pct === 0) return <span className="text-xs text-gray-400">= 0%</span>;
  const up = pct > 0;
  return (
    <span className={`text-xs font-semibold ${up ? 'text-green-600' : 'text-red-500'}`}>
      {up ? '▲' : '▼'} {Math.abs(pct)}%
    </span>
  );
}

// ─── StatusBadge ─────────────────────────────────────────────────────────────
function StatusBadge({ statut }: { statut: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    confirmed: { label: 'Confirmée', cls: 'bg-blue-100 text-blue-700' },
    CONFIRMEE: { label: 'Confirmée', cls: 'bg-blue-100 text-blue-700' },
    EN_COURS: { label: 'En cours', cls: 'bg-green-100 text-green-700' },
    pending: { label: 'En attente', cls: 'bg-amber-100 text-amber-700' },
    completed: { label: 'Terminée', cls: 'bg-gray-100 text-gray-600' },
    TERMINEE: { label: 'Terminée', cls: 'bg-gray-100 text-gray-600' },
    cancelled: { label: 'Annulée', cls: 'bg-red-100 text-red-700' },
    ANNULEE: { label: 'Annulée', cls: 'bg-red-100 text-red-700' },
  };
  const s = map[statut] || { label: statut, cls: 'bg-gray-100 text-gray-600' };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>
      {s.label}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ReportsPage({ hotels = [], selectedHotelId, onConfigureClick }: ReportsPageProps) {
  const [filterHotelId, setFilterHotelId] = useState<number | null>(selectedHotelId ?? null);
  const [periodDays, setPeriodDays] = useState(30);
  const [compareEnabled, setCompareEnabled] = useState(false);
  const [compareType, setCompareType] = useState<'previous_period' | 'previous_year'>('previous_period');
  const [pdfLoading, setPdfLoading] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Current period
  const current = useAnalytics(filterHotelId, periodDays, 0, true);

  // Comparison period: offset by periodDays (previous period) or 365 (same period last year)
  const compareOffset = compareType === 'previous_year' ? 365 : periodDays;
  const comparison = useAnalytics(filterHotelId, periodDays, compareOffset, compareEnabled);

  const loading = current.loading;

  // ─── Display config ────────────────────────────────────────────────────────
  const { isEnabled } = useAnalyticsConfig();

  // ─── PDF Export ────────────────────────────────────────────────────────────
  const exportPDF = async () => {
    if (!contentRef.current) return;
    setPdfLoading(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const { jsPDF } = await import('jspdf');

      const canvas = await html2canvas(contentRef.current, {
        scale: 1.5,
        useCORS: true,
        backgroundColor: '#f9fafb',
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.88);

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const usableW = pageW - margin * 2;
      const imgH = (canvas.height * usableW) / canvas.width;

      let posY = margin;
      let heightLeft = imgH;

      // Header on first page
      pdf.setFillColor(37, 99, 235);
      pdf.rect(0, 0, pageW, 14, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Analyse de données — SoliReserve', margin, 9);
      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'normal');
      const dateStr = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
      const label = compareEnabled
        ? `${current.periodLabel}  vs  ${comparison.periodLabel}`
        : current.periodLabel;
      pdf.text(`${label}  •  Généré le ${dateStr}`, pageW - margin, 9, { align: 'right' });
      pdf.setTextColor(0, 0, 0);

      posY = 16;
      const firstPageH = pageH - posY - margin;

      pdf.addImage(imgData, 'JPEG', margin, posY, usableW, imgH, undefined, 'FAST');
      heightLeft -= firstPageH;
      posY = -(firstPageH);

      while (heightLeft > 0) {
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', margin, posY, usableW, imgH, undefined, 'FAST');
        heightLeft -= (pageH - margin * 2);
        posY -= (pageH - margin * 2);
      }

      const fileName = `analyse_${compareEnabled ? 'comparaison_' : ''}${periodDays}j_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(fileName);
    } catch (e) {
      console.error('PDF export error', e);
    } finally {
      setPdfLoading(false);
    }
  };

  // ─── Merged chart data ─────────────────────────────────────────────────────
  const mergedDays = current.reservationsByDay.map((d, i) => ({
    date: d.date,
    actives: d.actives,
    terminees: d.terminees,
    annulees: d.annulees,
    actives_cmp: comparison.reservationsByDay[i]?.actives ?? 0,
    terminees_cmp: comparison.reservationsByDay[i]?.terminees ?? 0,
  }));

  const mergedHotels = (() => {
    const names = [...new Set([
      ...current.reservationsByHotel.map(h => h.hotelNom),
      ...comparison.reservationsByHotel.map(h => h.hotelNom),
    ])];
    return names.map(nom => {
      const c = current.reservationsByHotel.find(h => h.hotelNom === nom);
      const p = comparison.reservationsByHotel.find(h => h.hotelNom === nom);
      return {
        hotelNom: nom,
        actives: c?.actives ?? 0,
        actives_cmp: p?.actives ?? 0,
        total: c?.total ?? 0,
        total_cmp: p?.total ?? 0,
      };
    });
  })();

  const mergedOperateurs = (() => {
    const names = [...new Set([
      ...current.operateurStats.map(o => o.nom),
      ...(compareEnabled ? comparison.operateurStats.map(o => o.nom) : []),
    ])];
    return names.slice(0, 10).map(nom => ({
      nom,
      reservations: current.operateurStats.find(o => o.nom === nom)?.nbReservations ?? 0,
      reservations_cmp: comparison.operateurStats.find(o => o.nom === nom)?.nbReservations ?? 0,
    }));
  })();

  // ─── KPI Cards definition ──────────────────────────────────────────────────
  type KpiDef = {
    title: string;
    value: (k: AnalyticsKPIs) => number;
    format: (n: number) => string;
    subtitle: (k: AnalyticsKPIs) => string;
    icon: React.ElementType;
    color: string;
    bg: string;
  };
  const kpiDefs: KpiDef[] = [
    {
      title: "Taux d'occupation",
      value: k => k.tauxOccupation,
      format: n => `${n} %`,
      subtitle: k => `${k.roomsOccupees} / ${k.totalRooms} chambres`,
      icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50',
    },
    {
      title: 'Chambres disponibles',
      value: k => k.roomsDisponibles,
      format: n => String(n),
      subtitle: k => `${k.roomsMaintenance} en maintenance`,
      icon: BedDouble, color: 'text-green-600', bg: 'bg-green-50',
    },
    {
      title: 'Réservations actives',
      value: k => k.reservationsActives,
      format: n => String(n),
      subtitle: k => `sur ${k.totalReservations} au total (${periodDays}j)`,
      icon: CalendarCheck, color: 'text-indigo-600', bg: 'bg-indigo-50',
    },
    {
      title: 'Réservations annulées',
      value: k => k.reservationsAnnulees,
      format: n => String(n),
      subtitle: k => `${k.totalReservations > 0 ? Math.round((k.reservationsAnnulees / k.totalReservations) * 100) : 0}% d'annulation`,
      icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50',
    },
    {
      title: 'Maintenance en attente',
      value: k => k.maintenanceEnAttente,
      format: n => String(n),
      subtitle: k => `${k.maintenanceEnCours} en cours`,
      icon: Wrench, color: 'text-amber-600', bg: 'bg-amber-50',
    },
    {
      title: 'Opérateurs / Clients',
      value: k => k.totalReservations,
      format: _ => `${current.kpis.totalOperateurs} / ${current.kpis.totalClients}`,
      subtitle: k => `${k.totalHotels} établissement${k.totalHotels > 1 ? 's' : ''}`,
      icon: Users, color: 'text-purple-600', bg: 'bg-purple-50',
    },
  ];

  const cmpPeriodLabel = compareEnabled
    ? (compareType === 'previous_year' ? 'Année précédente' : 'Période précédente')
    : '';

  return (
    <div className="p-6 space-y-8">
      {/* ─── Header ─── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <BarChart3 className="h-6 w-6 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Analyse de données</h1>
            {compareEnabled && (
              <p className="text-xs text-gray-500 mt-0.5">
                <span className="font-medium text-blue-600">{current.periodLabel}</span>
                {' '}vs{' '}
                <span className="font-medium text-gray-500">{comparison.periodLabel}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={filterHotelId ?? ''}
            onChange={e => setFilterHotelId(e.target.value ? Number(e.target.value) : null)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Tous les établissements</option>
            {hotels.map(h => <option key={h.id} value={h.id}>{h.nom}</option>)}
          </select>

          <div className="flex gap-1">
            {[7, 30, 90].map(d => (
              <Button key={d} variant={periodDays === d ? 'default' : 'outline'} size="sm" onClick={() => setPeriodDays(d)}>
                {d}j
              </Button>
            ))}
          </div>

          <ComparisonDatePicker
            compareEnabled={compareEnabled}
            compareType={compareType}
            onApply={(enabled, type) => {
              setCompareEnabled(enabled);
              setCompareType(type);
            }}
          />

          <Button variant="outline" size="sm" onClick={current.refetch} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </Button>

          <Button variant="outline" size="sm" onClick={exportPDF} disabled={pdfLoading || loading}>
            <Download className="h-4 w-4 mr-1" />
            {pdfLoading ? 'Export...' : 'PDF'}
          </Button>

          {onConfigureClick && (
            <Button variant="outline" size="sm" onClick={onConfigureClick} className="border-blue-300 text-blue-700 hover:bg-blue-50">
              <Settings2 className="h-4 w-4 mr-1" />
              Configurer l'affichage
            </Button>
          )}
        </div>
      </div>

      {current.error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {current.error}
        </div>
      )}

      {/* ─── Content captured for PDF ─── */}
      <div ref={contentRef} className="space-y-8">

        {/* ─── KPI Cards ─── */}
        {isEnabled('kpi_section') && <section>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
            Indicateurs clés — {periodDays} derniers jours
            {compareEnabled && <span className="ml-2 text-indigo-400">| vs {cmpPeriodLabel}</span>}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {kpiDefs.map(def => {
              const Icon = def.icon;
              const val = def.value(current.kpis);
              const cmpVal = def.value(comparison.kpis);
              return (
                <Card key={def.title}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-500">{def.title}</p>
                        {loading ? (
                          <div className="h-8 w-20 bg-gray-200 animate-pulse rounded mt-1" />
                        ) : (
                          <div className="flex items-baseline gap-2 mt-1">
                            <p className="text-3xl font-bold text-gray-900">{def.format(val)}</p>
                            {compareEnabled && !comparison.loading && (
                              <Delta current={val} compare={cmpVal} />
                            )}
                          </div>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">{def.subtitle(current.kpis)}</p>
                        {compareEnabled && !comparison.loading && (
                          <p className="text-xs text-indigo-400 mt-0.5">
                            {cmpPeriodLabel}: {def.format(cmpVal)}
                          </p>
                        )}
                      </div>
                      <div className={`${def.bg} p-3 rounded-xl flex-shrink-0`}>
                        <Icon className={`h-6 w-6 ${def.color}`} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>}

        {/* ─── Réservations ─── */}
        {(isEnabled('reservations_timeline') || isEnabled('reservations_status') || isEnabled('recent_reservations')) && <section>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Réservations</h2>
          {(isEnabled('reservations_timeline') || isEnabled('reservations_status')) && <div className={`grid grid-cols-1 gap-6 ${isEnabled('reservations_timeline') && isEnabled('reservations_status') ? 'lg:grid-cols-3' : ''}`}>
            {/* Area chart */}
            {isEnabled('reservations_timeline') && <Card className={isEnabled('reservations_status') ? 'lg:col-span-2' : ''}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Réservations dans le temps ({periodDays}j)
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-56 bg-gray-100 animate-pulse rounded" />
                ) : mergedDays.every(d => d.actives === 0 && d.actives_cmp === 0) ? (
                  <div className="h-56 flex items-center justify-center text-gray-400 text-sm">
                    Aucune réservation sur cette période
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={mergedDays} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                      <defs>
                        <linearGradient id="gradA" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gradCmp" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#A5B4FC" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#A5B4FC" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                      <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area type="monotone" dataKey="actives" name={`Actives (${current.periodLabel})`} stroke="#3B82F6" fill="url(#gradA)" strokeWidth={2} />
                      {compareEnabled && (
                        <Area type="monotone" dataKey="actives_cmp" name={`Actives (${comparison.periodLabel})`} stroke="#818CF8" fill="url(#gradCmp)" strokeWidth={1.5} strokeDasharray="5 3" />
                      )}
                      <Area type="monotone" dataKey="annulees" name="Annulées" stroke="#EF4444" fill="none" strokeWidth={1.5} strokeDasharray="4 2" />
                      {compareEnabled && (
                        <Area type="monotone" dataKey="annulees_cmp" name={`Annulées (${cmpPeriodLabel})`} stroke="#FCA5A5" fill="none" strokeWidth={1} strokeDasharray="4 2" />
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>}

            {/* Pie statut */}
            {isEnabled('reservations_status') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">Répartition par statut</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-56 bg-gray-100 animate-pulse rounded" />
                ) : current.reservationsByStatus.length === 0 ? (
                  <div className="h-56 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={150}>
                      <PieChart>
                        <Pie data={current.reservationsByStatus} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={2} dataKey="value">
                          {current.reservationsByStatus.map((e, i) => <Cell key={i} fill={e.color} />)}
                        </Pie>
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-2 space-y-1">
                      {current.reservationsByStatus.map(s => {
                        const cmpEntry = comparison.reservationsByStatus.find(c => c.name === s.name);
                        return (
                          <div key={s.name} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                              <span className="text-gray-600">{s.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold">{s.value}</span>
                              {compareEnabled && cmpEntry && (
                                <>
                                  <span className="text-gray-300">/</span>
                                  <span className="text-indigo-400">{cmpEntry.value}</span>
                                  <Delta current={s.value} compare={cmpEntry.value} />
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>}
          </div>}
        </section>}

        {/* ─── Chambres & Occupation ─── */}
        {(isEnabled('occupation_rooms') || isEnabled('occupation_reservations')) && <section>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Chambres &amp; Occupation</h2>
          <div className={`grid grid-cols-1 gap-6 ${isEnabled('occupation_rooms') && isEnabled('occupation_reservations') ? 'lg:grid-cols-2' : ''}`}>
            {isEnabled('occupation_rooms') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">Chambres par établissement</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <div className="h-56 bg-gray-100 animate-pulse rounded" /> :
                  current.roomsByHotel.length === 0 ? <div className="h-56 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div> : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={current.roomsByHotel} margin={{ top: 5, right: 10, left: -20, bottom: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                        <XAxis dataKey="hotelNom" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" interval={0} />
                        <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="disponibles" name="Disponibles" fill="#10B981" stackId="a" />
                        <Bar dataKey="occupees" name="Occupées" fill="#3B82F6" stackId="a" />
                        <Bar dataKey="maintenance" name="Maintenance" fill="#F59E0B" stackId="a" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
              </CardContent>
            </Card>}

            {isEnabled('occupation_reservations') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Réservations par établissement
                  {compareEnabled && <span className="text-indigo-400 font-normal ml-1">(comparaison)</span>}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <div className="h-56 bg-gray-100 animate-pulse rounded" /> :
                  mergedHotels.length === 0 ? <div className="h-56 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div> : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={mergedHotels} margin={{ top: 5, right: 10, left: -20, bottom: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                        <XAxis dataKey="hotelNom" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" interval={0} />
                        <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="actives" name={`Actives (${current.periodLabel})`} fill="#3B82F6" radius={[4, 4, 0, 0]} />
                        {compareEnabled && (
                          <Bar dataKey="actives_cmp" name={`Actives (${comparison.periodLabel})`} fill="#A5B4FC" radius={[4, 4, 0, 0]} />
                        )}
                        <Bar dataKey="total" name={`Total (${current.periodLabel})`} fill="#6B7280" radius={[4, 4, 0, 0]} />
                        {compareEnabled && (
                          <Bar dataKey="total_cmp" name={`Total (${comparison.periodLabel})`} fill="#D1D5DB" radius={[4, 4, 0, 0]} />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  )}
              </CardContent>
            </Card>}
          </div>
        </section>}

        {/* ─── Maintenance ─── */}
        {(isEnabled('maintenance_status') || isEnabled('maintenance_priority')) && <section>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Maintenance</h2>
          <div className={`grid grid-cols-1 gap-6 ${isEnabled('maintenance_status') && isEnabled('maintenance_priority') ? 'lg:grid-cols-2' : ''}`}>
            {isEnabled('maintenance_status') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">Tâches par statut</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <div className="h-48 bg-gray-100 animate-pulse rounded" /> :
                  current.maintenanceByStatus.length === 0 ? <div className="h-48 flex items-center justify-center text-gray-400 text-sm">Aucune tâche de maintenance</div> : (
                    <>
                      <ResponsiveContainer width="100%" height={140}>
                        <PieChart>
                          <Pie data={current.maintenanceByStatus} cx="50%" cy="50%" innerRadius={38} outerRadius={62} paddingAngle={2} dataKey="value">
                            {current.maintenanceByStatus.map((e, i) => <Cell key={i} fill={e.color} />)}
                          </Pie>
                          <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="mt-2 space-y-1">
                        {current.maintenanceByStatus.map(s => {
                          const cmpEntry = comparison.maintenanceByStatus.find(c => c.name === s.name);
                          return (
                            <div key={s.name} className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                                <span className="text-gray-600">{s.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold">{s.value}</span>
                                {compareEnabled && cmpEntry && (
                                  <>
                                    <span className="text-gray-300">/</span>
                                    <span className="text-indigo-400">{cmpEntry.value}</span>
                                    <Delta current={s.value} compare={cmpEntry.value} />
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
              </CardContent>
            </Card>}

            {isEnabled('maintenance_priority') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">Tâches par priorité</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <div className="h-48 bg-gray-100 animate-pulse rounded" /> :
                  current.maintenanceByPriority.length === 0 ? <div className="h-48 flex items-center justify-center text-gray-400 text-sm">Aucune tâche de maintenance</div> : (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={current.maintenanceByPriority} layout="vertical" margin={{ top: 5, right: 20, left: 60, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                        <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                        <YAxis dataKey="priority" type="category" tick={{ fontSize: 11 }} width={60} />
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        <Bar dataKey="count" name="Tâches" fill="#F59E0B" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
              </CardContent>
            </Card>}
          </div>
        </section>}

        {/* ─── Opérateurs ─── */}
        {(isEnabled('operateurs_chart') || isEnabled('operateurs_table')) && <section>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Opérateurs sociaux</h2>
          <div className={`grid grid-cols-1 gap-6 ${isEnabled('operateurs_chart') && isEnabled('operateurs_table') ? 'lg:grid-cols-2' : ''}`}>
            {isEnabled('operateurs_chart') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Top prescripteurs
                  {compareEnabled && <span className="text-indigo-400 font-normal ml-1">(comparaison)</span>}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <div className="h-48 bg-gray-100 animate-pulse rounded" /> :
                  mergedOperateurs.length === 0 ? <div className="h-48 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div> : (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={mergedOperateurs} layout="vertical" margin={{ top: 5, right: 20, left: 110, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                        <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                        <YAxis dataKey="nom" type="category" tick={{ fontSize: 10 }} width={110} />
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="reservations" name={current.periodLabel || 'Période actuelle'} fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                        {compareEnabled && (
                          <Bar dataKey="reservations_cmp" name={comparison.periodLabel || 'Période précédente'} fill="#C4B5FD" radius={[0, 4, 4, 0]} />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  )}
              </CardContent>
            </Card>}

            {isEnabled('operateurs_table') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">Détail opérateurs</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="h-8 bg-gray-100 animate-pulse rounded" />)}</div>
                ) : mergedOperateurs.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div>
                ) : (
                  <div className="overflow-auto max-h-56">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left">
                          <th className="pb-2 font-medium text-gray-500 text-xs">Prescripteur</th>
                          <th className="pb-2 font-medium text-gray-500 text-xs text-right">{current.periodLabel}</th>
                          {compareEnabled && <th className="pb-2 font-medium text-indigo-400 text-xs text-right">{comparison.periodLabel}</th>}
                          {compareEnabled && <th className="pb-2 font-medium text-gray-400 text-xs text-right">Δ</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {mergedOperateurs.map((op, i) => (
                          <tr key={i} className="border-b last:border-0 hover:bg-gray-50">
                            <td className="py-2 text-gray-700 truncate max-w-[150px]">{op.nom}</td>
                            <td className="py-2 font-semibold text-right">{op.reservations}</td>
                            {compareEnabled && <td className="py-2 text-right text-indigo-400">{op.reservations_cmp}</td>}
                            {compareEnabled && <td className="py-2 text-right"><Delta current={op.reservations} compare={op.reservations_cmp} /></td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>}
          </div>
        </section>}

        {/* ─── Réservations récentes ─── */}
        {isEnabled('recent_reservations') && <section>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Réservations récentes</h2>
          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-4 space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="h-10 bg-gray-100 animate-pulse rounded" />)}</div>
              ) : current.recentReservations.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">Aucune réservation récente</div>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">#</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Établissement</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Chambre</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Statut</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Arrivée</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Départ</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Prescripteur</th>
                      </tr>
                    </thead>
                    <tbody>
                      {current.recentReservations.map(r => (
                        <tr key={r.id} className="border-b last:border-0 hover:bg-gray-50">
                          <td className="px-4 py-2 text-gray-400 text-xs">{r.id}</td>
                          <td className="px-4 py-2 text-gray-700 font-medium">{r.hotelNom}</td>
                          <td className="px-4 py-2 text-gray-600">{r.chambreNumero}</td>
                          <td className="px-4 py-2"><StatusBadge statut={r.statut} /></td>
                          <td className="px-4 py-2 text-gray-600">{r.dateArrivee ? new Date(r.dateArrivee).toLocaleDateString('fr-FR') : '—'}</td>
                          <td className="px-4 py-2 text-gray-600">{r.dateDepart ? new Date(r.dateDepart).toLocaleDateString('fr-FR') : '—'}</td>
                          <td className="px-4 py-2 text-gray-500 truncate max-w-[140px]">{r.prescripteur || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </section>}

        {/* ─── Comptabilité ─── */}
        {(isEnabled('compta_kpi') || isEnabled('compta_ca_timeline') || isEnabled('compta_statut_factures') || isEnabled('compta_paiements_moyen') || isEnabled('compta_factures_recentes')) && <section>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Comptabilité</h2>

          {/* KPIs comptabilité */}
          {isEnabled('compta_kpi') && <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Chiffre d'affaires", value: `${Math.round(current.kpis.chiffreAffaires).toLocaleString('fr-FR')} €`, sub: `${current.kpis.totalFactures} factures`, color: 'text-teal-600', bg: 'bg-teal-50' },
              { label: 'Encaissé', value: `${Math.round(current.kpis.montantEncaisse).toLocaleString('fr-FR')} €`, sub: `${current.kpis.facturesPayees} avec paiement`, color: 'text-green-600', bg: 'bg-green-50' },
              { label: 'Restant dû', value: `${Math.round(current.kpis.montantRestant).toLocaleString('fr-FR')} €`, sub: `${current.kpis.facturesEnRetard} en retard`, color: 'text-red-600', bg: 'bg-red-50' },
              { label: 'En attente', value: String(current.kpis.facturesEnAttente), sub: 'factures à encaisser', color: 'text-amber-600', bg: 'bg-amber-50' },
            ].map(item => (
              <Card key={item.label}>
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500">{item.label}</p>
                    <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{item.sub}</p>
                  </div>
                  <div className={`p-3 rounded-xl flex-shrink-0 ${item.bg}`}>
                    <BarChart3 className={`h-6 w-6 ${item.color}`} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>}

          {/* CA + Statut factures */}
          {(isEnabled('compta_ca_timeline') || isEnabled('compta_statut_factures')) && <div className={`grid grid-cols-1 gap-6 mb-6 ${isEnabled('compta_ca_timeline') && isEnabled('compta_statut_factures') ? 'lg:grid-cols-3' : ''}`}>
            {isEnabled('compta_ca_timeline') && <Card className={isEnabled('compta_statut_factures') ? 'lg:col-span-2' : ''}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">Chiffre d'affaires ({periodDays}j)</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <div className="h-56 bg-gray-100 animate-pulse rounded" /> :
                  current.facturesByDay.every(d => d.ca === 0) ? <div className="h-56 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div> : (
                    <ResponsiveContainer width="100%" height={220}>
                      <AreaChart data={current.facturesByDay} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                        <defs>
                          <linearGradient id="gradCA" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gradEnc" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `${v}€`} />
                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => `${v.toLocaleString('fr-FR')} €`} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Area type="monotone" dataKey="ca" name="CA (TTC)" stroke="#14B8A6" fill="url(#gradCA)" strokeWidth={2} />
                        <Area type="monotone" dataKey="encaisse" name="Encaissé" stroke="#10B981" fill="url(#gradEnc)" strokeWidth={1.5} strokeDasharray="4 2" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
              </CardContent>
            </Card>}

            {isEnabled('compta_statut_factures') && <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold text-gray-700">Factures par statut</CardTitle>
              </CardHeader>
              <CardContent>
                {loading ? <div className="h-56 bg-gray-100 animate-pulse rounded" /> :
                  current.facturesByStatut.length === 0 ? <div className="h-56 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div> : (
                    <>
                      <ResponsiveContainer width="100%" height={150}>
                        <PieChart>
                          <Pie data={current.facturesByStatut} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={2} dataKey="value">
                            {current.facturesByStatut.map((e, i) => <Cell key={i} fill={e.color} />)}
                          </Pie>
                          <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="mt-2 space-y-1">
                        {current.facturesByStatut.map(s => (
                          <div key={s.name} className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                              <span className="text-gray-600">{s.name}</span>
                            </div>
                            <span className="font-semibold">{s.value}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
              </CardContent>
            </Card>}
          </div>}

          {/* Paiements par moyen */}
          {isEnabled('compta_paiements_moyen') && <Card className="mb-6">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700">Paiements par moyen</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? <div className="h-48 bg-gray-100 animate-pulse rounded" /> :
                current.paiementsByMoyen.length === 0 ? <div className="h-48 flex items-center justify-center text-gray-400 text-sm">Aucune donnée</div> : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={current.paiementsByMoyen} layout="vertical" margin={{ top: 5, right: 60, left: 90, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                      <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `${v}€`} />
                      <YAxis dataKey="moyen" type="category" tick={{ fontSize: 11 }} width={90} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => `${v.toLocaleString('fr-FR')} €`} />
                      <Bar dataKey="montant" name="Montant (€)" fill="#14B8A6" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
            </CardContent>
          </Card>}

          {/* Factures récentes */}
          {isEnabled('compta_factures_recentes') && <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-gray-700">Factures récentes</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-4 space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="h-10 bg-gray-100 animate-pulse rounded" />)}</div>
              ) : current.recentFactures.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">Aucune facture</div>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Numéro</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Client</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Émission</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Montant TTC</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Encaissé</th>
                        <th className="px-4 py-3 text-left font-medium text-gray-500 text-xs">Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {current.recentFactures.map(f => {
                        const statutStyle: Record<string, string> = {
                          emise: 'bg-indigo-100 text-indigo-700',
                          payee: 'bg-green-100 text-green-700',
                          envoyee: 'bg-blue-100 text-blue-700',
                          brouillon: 'bg-gray-100 text-gray-600',
                          partiellement_payee: 'bg-amber-100 text-amber-700',
                          en_retard: 'bg-red-100 text-red-700',
                          annulee: 'bg-gray-100 text-gray-500',
                        };
                        const statutLabel: Record<string, string> = {
                          emise: 'Émise', payee: 'Payée', envoyee: 'Envoyée', brouillon: 'Brouillon',
                          partiellement_payee: 'Partielle', en_retard: 'En retard', annulee: 'Annulée',
                        };
                        return (
                          <tr key={f.id} className="border-b last:border-0 hover:bg-gray-50">
                            <td className="px-4 py-2 font-mono text-xs text-gray-700">{f.numero}</td>
                            <td className="px-4 py-2 text-gray-700 truncate max-w-[140px]">{f.clientNom}</td>
                            <td className="px-4 py-2 text-gray-500 text-xs">{f.dateEmission}</td>
                            <td className="px-4 py-2 font-semibold">{f.montantTtc.toLocaleString('fr-FR')} €</td>
                            <td className="px-4 py-2 text-green-700">{f.montantPaye.toLocaleString('fr-FR')} €</td>
                            <td className="px-4 py-2">
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${statutStyle[f.statut] || 'bg-gray-100 text-gray-600'}`}>
                                {statutLabel[f.statut] || f.statut}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>}
        </section>}

      </div>{/* end contentRef */}
    </div>
  );
}
