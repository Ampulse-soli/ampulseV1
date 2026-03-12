'use client';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AnalyticsKPIs {
  totalHotels: number;
  totalRooms: number;
  roomsDisponibles: number;
  roomsOccupees: number;
  roomsMaintenance: number;
  tauxOccupation: number;
  totalReservations: number;
  reservationsActives: number;
  reservationsTerminees: number;
  reservationsAnnulees: number;
  reservationsPending: number;
  totalMaintenanceTasks: number;
  maintenanceEnAttente: number;
  maintenanceEnCours: number;
  maintenanceTerminees: number;
  totalOperateurs: number;
  totalClients: number;
}

export interface ReservationsByDay {
  date: string;       // display label (e.g. "12 mars")
  rawDate: string;    // ISO date
  dayIndex: number;   // 0 = oldest, periodDays = newest
  total: number;
  actives: number;
  terminees: number;
  annulees: number;
}

export interface RoomStatByHotel {
  hotelNom: string;
  disponibles: number;
  occupees: number;
  maintenance: number;
  total: number;
  tauxOccupation: number;
}

export interface ReservationsByStatus {
  name: string;
  value: number;
  color: string;
}

export interface ReservationsByHotel {
  hotelNom: string;
  total: number;
  actives: number;
  terminees: number;
  annulees: number;
}

export interface MaintenanceByStatus {
  name: string;
  value: number;
  color: string;
}

export interface MaintenanceByPriority {
  priority: string;
  count: number;
}

export interface OperateurStats {
  nom: string;
  nbReservations: number;
  commune?: string;
}

export interface RecentReservation {
  id: number;
  hotelNom: string;
  chambreNumero: string;
  statut: string;
  dateArrivee: string;
  dateDepart: string;
  prescripteur?: string;
}

// ─── Hook ────────────────────────────────────────────────────────────────────

const STATUTS_ACTIFS = ['confirmed', 'CONFIRMEE', 'EN_COURS', 'pending'];
const STATUTS_TERMINES = ['completed', 'TERMINEE'];
const STATUTS_ANNULES = ['cancelled', 'ANNULEE'];

/**
 * @param hotelId   — filter by hotel (null = all)
 * @param periodDays — number of days in the window
 * @param dateOffset — shift window backwards by N days (0 = current, periodDays = previous period, 365 = same period last year)
 * @param enabled   — when false, skip fetching (useful for conditional comparison)
 */
export function useAnalytics(
  hotelId?: number | null,
  periodDays = 30,
  dateOffset = 0,
  enabled = true,
) {
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [periodLabel, setPeriodLabel] = useState('');

  const [kpis, setKpis] = useState<AnalyticsKPIs>({
    totalHotels: 0, totalRooms: 0, roomsDisponibles: 0, roomsOccupees: 0,
    roomsMaintenance: 0, tauxOccupation: 0, totalReservations: 0,
    reservationsActives: 0, reservationsTerminees: 0, reservationsAnnulees: 0,
    reservationsPending: 0, totalMaintenanceTasks: 0, maintenanceEnAttente: 0,
    maintenanceEnCours: 0, maintenanceTerminees: 0, totalOperateurs: 0, totalClients: 0,
  });

  const [reservationsByDay, setReservationsByDay] = useState<ReservationsByDay[]>([]);
  const [roomsByHotel, setRoomsByHotel] = useState<RoomStatByHotel[]>([]);
  const [reservationsByStatus, setReservationsByStatus] = useState<ReservationsByStatus[]>([]);
  const [reservationsByHotel, setReservationsByHotel] = useState<ReservationsByHotel[]>([]);
  const [maintenanceByStatus, setMaintenanceByStatus] = useState<MaintenanceByStatus[]>([]);
  const [maintenanceByPriority, setMaintenanceByPriority] = useState<MaintenanceByPriority[]>([]);
  const [operateurStats, setOperateurStats] = useState<OperateurStats[]>([]);
  const [recentReservations, setRecentReservations] = useState<RecentReservation[]>([]);

  const fetch = useCallback(async () => {
    if (!enabled) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      // Compute date range
      const dateTo = new Date();
      dateTo.setDate(dateTo.getDate() - dateOffset);
      const dateToStr = dateTo.toISOString().split('T')[0];

      const dateFrom = new Date(dateTo);
      dateFrom.setDate(dateFrom.getDate() - periodDays);
      const dateFromStr = dateFrom.toISOString().split('T')[0];

      setPeriodLabel(
        `${dateFrom.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${dateTo.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`
      );

      // ── Parallel queries ───────────────────────────────────────────────────
      const [hotelsRes, roomsRes, reservationsRes, maintenanceRes, operateursRes, clientsRes] =
        await Promise.all([
          supabase.from('hotels').select('id, nom'),
          hotelId
            ? supabase.from('rooms').select('id, hotel_id, statut, numero, type').eq('hotel_id', hotelId)
            : supabase.from('rooms').select('id, hotel_id, statut, numero, type'),
          hotelId
            ? supabase.from('reservations').select('id, hotel_id, chambre_id, statut, date_arrivee, date_depart, prescripteur, created_at').eq('hotel_id', hotelId).gte('created_at', dateFromStr).lte('created_at', dateToStr)
            : supabase.from('reservations').select('id, hotel_id, chambre_id, statut, date_arrivee, date_depart, prescripteur, created_at').gte('created_at', dateFromStr).lte('created_at', dateToStr),
          hotelId
            ? supabase.from('maintenance_tasks').select('id, hotel_id, room_id, statut, priorite, created_at, title').eq('hotel_id', hotelId)
            : supabase.from('maintenance_tasks').select('id, hotel_id, room_id, statut, priorite, created_at, title'),
          supabase.from('operateurs_sociaux').select('id, nom, commune'),
          supabase.from('clients').select('id', { count: 'exact', head: true }),
        ]);

      const hotels = hotelsRes.data || [];
      const rooms = roomsRes.data || [];
      const reservations = reservationsRes.data || [];
      const maintenance = maintenanceRes.data || [];
      const operateurs = operateursRes.data || [];
      const clientsCount = clientsRes.count || 0;

      const hotelMap = new Map(hotels.map(h => [h.id, h.nom]));
      const roomMap = new Map(rooms.map(r => [r.id, r.numero]));

      // ── KPIs ──────────────────────────────────────────────────────────────
      const filteredHotels = hotelId ? hotels.filter(h => h.id === hotelId) : hotels;
      const roomsDisp = rooms.filter(r => r.statut === 'disponible').length;
      const roomsOcc = rooms.filter(r => r.statut === 'occupee').length;
      const roomsMaint = rooms.filter(r => r.statut?.startsWith('maintenance')).length;
      const tauxOcc = rooms.length > 0 ? Math.round((roomsOcc / rooms.length) * 100) : 0;

      const resActives = reservations.filter(r => STATUTS_ACTIFS.includes(r.statut)).length;
      const resTerminees = reservations.filter(r => STATUTS_TERMINES.includes(r.statut)).length;
      const resAnnulees = reservations.filter(r => STATUTS_ANNULES.includes(r.statut)).length;
      const resPending = reservations.filter(r => r.statut === 'pending').length;

      const maintAttente = maintenance.filter(m => m.statut === 'en_attente').length;
      const maintEnCours = maintenance.filter(m => m.statut === 'en_cours').length;
      const maintTerminees = maintenance.filter(m => m.statut === 'terminee').length;

      setKpis({
        totalHotels: filteredHotels.length,
        totalRooms: rooms.length,
        roomsDisponibles: roomsDisp,
        roomsOccupees: roomsOcc,
        roomsMaintenance: roomsMaint,
        tauxOccupation: tauxOcc,
        totalReservations: reservations.length,
        reservationsActives: resActives,
        reservationsTerminees: resTerminees,
        reservationsAnnulees: resAnnulees,
        reservationsPending: resPending,
        totalMaintenanceTasks: maintenance.length,
        maintenanceEnAttente: maintAttente,
        maintenanceEnCours: maintEnCours,
        maintenanceTerminees: maintTerminees,
        totalOperateurs: operateurs.length,
        totalClients: clientsCount,
      });

      // ── Réservations par statut (pie) ─────────────────────────────────────
      const statusCount: Record<string, number> = {};
      reservations.forEach(r => {
        const label = normalizeStatut(r.statut);
        statusCount[label] = (statusCount[label] || 0) + 1;
      });
      setReservationsByStatus(
        Object.entries(statusCount)
          .map(([name, value]) => ({ name, value, color: getStatusColor(name) }))
          .sort((a, b) => b.value - a.value)
      );

      // ── Réservations par établissement (bar) ──────────────────────────────
      const byHotel: Record<number, ReservationsByHotel> = {};
      reservations.forEach(r => {
        if (!byHotel[r.hotel_id]) {
          byHotel[r.hotel_id] = {
            hotelNom: hotelMap.get(r.hotel_id) || `Hôtel ${r.hotel_id}`,
            total: 0, actives: 0, terminees: 0, annulees: 0,
          };
        }
        byHotel[r.hotel_id].total++;
        if (STATUTS_ACTIFS.includes(r.statut)) byHotel[r.hotel_id].actives++;
        if (STATUTS_TERMINES.includes(r.statut)) byHotel[r.hotel_id].terminees++;
        if (STATUTS_ANNULES.includes(r.statut)) byHotel[r.hotel_id].annulees++;
      });
      setReservationsByHotel(Object.values(byHotel).sort((a, b) => b.total - a.total));

      // ── Chambres par établissement (bar) ──────────────────────────────────
      const byHotelRooms: Record<number, RoomStatByHotel> = {};
      const hotelsForRooms = hotelId ? hotels.filter(h => h.id === hotelId) : hotels;
      hotelsForRooms.forEach(h => {
        byHotelRooms[h.id] = {
          hotelNom: h.nom, disponibles: 0, occupees: 0, maintenance: 0, total: 0, tauxOccupation: 0,
        };
      });
      rooms.forEach(r => {
        if (!byHotelRooms[r.hotel_id]) {
          byHotelRooms[r.hotel_id] = {
            hotelNom: hotelMap.get(r.hotel_id) || `Hôtel ${r.hotel_id}`,
            disponibles: 0, occupees: 0, maintenance: 0, total: 0, tauxOccupation: 0,
          };
        }
        byHotelRooms[r.hotel_id].total++;
        if (r.statut === 'disponible') byHotelRooms[r.hotel_id].disponibles++;
        else if (r.statut === 'occupee') byHotelRooms[r.hotel_id].occupees++;
        else if (r.statut?.startsWith('maintenance')) byHotelRooms[r.hotel_id].maintenance++;
      });
      Object.values(byHotelRooms).forEach(h => {
        h.tauxOccupation = h.total > 0 ? Math.round((h.occupees / h.total) * 100) : 0;
      });
      setRoomsByHotel(Object.values(byHotelRooms).sort((a, b) => b.total - a.total));

      // ── Réservations par jour (area) — indexed relative to dateTo ─────────
      const byDay: Record<string, ReservationsByDay> = {};
      for (let i = periodDays; i >= 0; i--) {
        const d = new Date(dateTo);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().split('T')[0];
        byDay[key] = {
          rawDate: key,
          date: d.toLocaleDateString('fr-FR', { month: 'short', day: 'numeric' }),
          dayIndex: periodDays - i,
          total: 0, actives: 0, terminees: 0, annulees: 0,
        };
      }
      reservations.forEach(r => {
        const day = (r.created_at || '').split('T')[0];
        if (byDay[day]) {
          byDay[day].total++;
          if (STATUTS_ACTIFS.includes(r.statut)) byDay[day].actives++;
          if (STATUTS_TERMINES.includes(r.statut)) byDay[day].terminees++;
          if (STATUTS_ANNULES.includes(r.statut)) byDay[day].annulees++;
        }
      });
      setReservationsByDay(Object.values(byDay).sort((a, b) => a.dayIndex - b.dayIndex));

      // ── Maintenance par statut (pie) ──────────────────────────────────────
      setMaintenanceByStatus([
        { name: 'En attente', value: maintAttente, color: '#F59E0B' },
        { name: 'En cours', value: maintEnCours, color: '#3B82F6' },
        { name: 'Terminée', value: maintTerminees, color: '#10B981' },
        { name: 'Annulée', value: maintenance.filter(m => m.statut === 'annulee').length, color: '#EF4444' },
      ].filter(s => s.value > 0));

      // ── Maintenance par priorité (bar) ────────────────────────────────────
      const priorityCount: Record<string, number> = {};
      maintenance.forEach(m => {
        const p = m.priorite || 'non définie';
        priorityCount[p] = (priorityCount[p] || 0) + 1;
      });
      setMaintenanceByPriority(
        Object.entries(priorityCount)
          .map(([priority, count]) => ({ priority, count }))
          .sort((a, b) => b.count - a.count)
      );

      // ── Opérateurs sociaux (bar) ──────────────────────────────────────────
      const allResForOp = hotelId
        ? await supabase.from('reservations').select('prescripteur').eq('hotel_id', hotelId).gte('created_at', dateFromStr).lte('created_at', dateToStr)
        : await supabase.from('reservations').select('prescripteur').gte('created_at', dateFromStr).lte('created_at', dateToStr);
      const opResCount: Record<string, number> = {};
      (allResForOp.data || []).forEach(r => {
        const key = r.prescripteur || 'Non renseigné';
        opResCount[key] = (opResCount[key] || 0) + 1;
      });
      setOperateurStats(
        Object.entries(opResCount)
          .map(([nom, nbReservations]) => ({ nom, nbReservations }))
          .sort((a, b) => b.nbReservations - a.nbReservations)
          .slice(0, 10)
      );

      // ── Réservations récentes ─────────────────────────────────────────────
      const recentRes = await (hotelId
        ? supabase.from('reservations').select('id, hotel_id, chambre_id, statut, date_arrivee, date_depart, prescripteur').eq('hotel_id', hotelId).order('created_at', { ascending: false }).limit(10)
        : supabase.from('reservations').select('id, hotel_id, chambre_id, statut, date_arrivee, date_depart, prescripteur').order('created_at', { ascending: false }).limit(10));
      setRecentReservations(
        (recentRes.data || []).map(r => ({
          id: r.id,
          hotelNom: hotelMap.get(r.hotel_id) || `Hôtel ${r.hotel_id}`,
          chambreNumero: roomMap.get(r.chambre_id) || String(r.chambre_id),
          statut: r.statut,
          dateArrivee: r.date_arrivee,
          dateDepart: r.date_depart,
          prescripteur: r.prescripteur,
        }))
      );

    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Erreur chargement données');
    } finally {
      setLoading(false);
    }
  }, [hotelId, periodDays, dateOffset, enabled]);

  useEffect(() => {
    if (enabled) fetch();
    else setLoading(false);
  }, [fetch, enabled]);

  return {
    loading, error, kpis, periodLabel,
    reservationsByDay, roomsByHotel,
    reservationsByStatus, reservationsByHotel,
    maintenanceByStatus, maintenanceByPriority,
    operateurStats, recentReservations,
    refetch: fetch,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function normalizeStatut(statut: string): string {
  const map: Record<string, string> = {
    confirmed: 'Confirmée', CONFIRMEE: 'Confirmée',
    EN_COURS: 'En cours', pending: 'En attente',
    completed: 'Terminée', TERMINEE: 'Terminée',
    cancelled: 'Annulée', ANNULEE: 'Annulée',
  };
  return map[statut] || statut;
}

function getStatusColor(name: string): string {
  const colors: Record<string, string> = {
    'Confirmée': '#3B82F6', 'En cours': '#10B981',
    'En attente': '#F59E0B', 'Terminée': '#6B7280', 'Annulée': '#EF4444',
  };
  return colors[name] || '#94A3B8';
}
