"use client";

import { useState, useEffect } from 'react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { X, BedDouble, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Room } from '../../lib/supabase';

export interface ReservationForRoomChange {
  id: number;
  usager: string;
  chambre: string;
  chambre_id?: number;
  hotel_id?: number;
  dateArrivee: string;
  dateDepart: string;
  prix: number;
  duree: number;
}

interface ChangeRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  reservation: ReservationForRoomChange | null;
  onSuccess: (updatedFields: { id: number; chambre: string; chambre_id: number }) => void;
}

export default function ChangeRoomModal({ isOpen, onClose, reservation, onSuccess }: ChangeRoomModalProps) {
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen && reservation) {
      setSelectedRoomId(null);
      setError(null);
      setSuccess(false);
      loadAvailableRooms();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, reservation?.id]);

  const loadAvailableRooms = async () => {
    if (!reservation?.hotel_id) {
      setError("Impossible de charger les chambres : établissement non trouvé.");
      return;
    }

    setLoadingRooms(true);
    setError(null);

    try {
      // 1. All usable rooms in the hotel, excluding current room and hors_usage
      const { data: allRooms, error: roomsError } = await supabase
        .from('rooms')
        .select('*')
        .eq('hotel_id', reservation.hotel_id)
        .not('statut', 'eq', 'maintenance_hors_usage')
        .order('numero');

      if (roomsError) {
        console.error('[ChangeRoomModal] Rooms query error:', roomsError);
        throw new Error(roomsError.message || 'Erreur lors de la récupération des chambres');
      }

      // Exclude current room client-side
      const otherRooms = (allRooms ?? []).filter(r => r.id !== (reservation.chambre_id ?? -1));

      // 2. Find rooms with overlapping active reservations (strict overlap check)
      const { data: busy, error: busyError } = await supabase
        .from('reservations')
        .select('chambre_id')
        .neq('id', reservation.id)
        .in('statut', ['confirmed', 'pending'])
        .lt('date_arrivee', reservation.dateDepart)
        .gt('date_depart', reservation.dateArrivee);

      if (busyError) {
        console.error('[ChangeRoomModal] Busy rooms query error:', busyError);
        throw new Error(busyError.message || 'Erreur lors de la vérification de disponibilité');
      }

      const occupiedIds = new Set(
        (busy ?? []).map(r => r.chambre_id).filter((id): id is number => id != null)
      );

      setAvailableRooms(otherRooms.filter(r => !occupiedIds.has(r.id)));
    } catch (err) {
      const msg = err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Erreur lors du chargement des chambres disponibles';
      console.error('[ChangeRoomModal] loadAvailableRooms error:', err);
      setError(msg);
    } finally {
      setLoadingRooms(false);
    }
  };

  const handleConfirm = async () => {
    if (!selectedRoomId || !reservation) return;

    const newRoom = availableRooms.find(r => r.id === selectedRoomId);
    if (!newRoom) {
      setError('Chambre sélectionnée introuvable.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Update reservation's chambre_id
      const { error: updateError } = await supabase
        .from('reservations')
        .update({ chambre_id: selectedRoomId, updated_at: new Date().toISOString() })
        .eq('id', reservation.id);

      if (updateError) throw updateError;

      // 2. Mark new room as occupied
      await supabase
        .from('rooms')
        .update({ statut: 'occupee', updated_at: new Date().toISOString() })
        .eq('id', selectedRoomId);

      // 3. Free old room if no other active reservation remains on it
      if (reservation.chambre_id) {
        const { data: remaining } = await supabase
          .from('reservations')
          .select('id')
          .eq('chambre_id', reservation.chambre_id)
          .in('statut', ['confirmed', 'pending'])
          .neq('id', reservation.id)
          .limit(1);

        if (!remaining || remaining.length === 0) {
          await supabase
            .from('rooms')
            .update({ statut: 'disponible', updated_at: new Date().toISOString() })
            .eq('id', reservation.chambre_id);
        }
      }

      setSuccess(true);
      setTimeout(() => {
        onSuccess({ id: reservation.id, chambre: newRoom.numero, chambre_id: selectedRoomId });
        onClose();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du changement de chambre');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !reservation) return null;

  const selectedRoom = availableRooms.find(r => r.id === selectedRoomId);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Changer de chambre</h2>
            <p className="text-sm text-gray-500 mt-1">
              {reservation.usager} — {reservation.duree} nuit(s)
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0" disabled={loading}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-6 space-y-5">
          {/* Current → New room summary */}
          <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="min-w-0">
              <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Chambre actuelle</p>
              <p className="font-semibold text-gray-900 mt-0.5">{reservation.chambre}</p>
            </div>
            <ArrowRight className="h-5 w-5 text-gray-400 flex-shrink-0 mx-1" />
            <div className="min-w-0">
              <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">Nouvelle chambre</p>
              {selectedRoom ? (
                <p className="font-semibold text-blue-600 mt-0.5">Chambre {selectedRoom.numero}</p>
              ) : (
                <p className="text-gray-400 italic text-sm mt-0.5">Non sélectionnée</p>
              )}
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-50 text-red-700 rounded-lg border border-red-200">
              <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          {/* Success */}
          {success && (
            <div className="flex items-center gap-2 p-3 bg-green-50 text-green-700 rounded-lg border border-green-200">
              <CheckCircle className="h-4 w-4 flex-shrink-0" />
              <p className="text-sm font-medium">Chambre changée avec succès !</p>
            </div>
          )}

          {/* Room list */}
          {loadingRooms ? (
            <div className="text-center py-10 text-gray-500">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto mb-3" />
              <p className="text-sm">Chargement des chambres disponibles…</p>
            </div>
          ) : availableRooms.length === 0 ? (
            <div className="text-center py-10">
              <BedDouble className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-600 font-medium">Aucune chambre disponible</p>
              <p className="text-gray-400 text-sm mt-1">
                Toutes les chambres de cet établissement sont occupées sur ces dates.
              </p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-3">
                {availableRooms.length} chambre{availableRooms.length > 1 ? 's' : ''} disponible{availableRooms.length > 1 ? 's' : ''}
              </p>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {availableRooms.map(room => (
                  <button
                    key={room.id}
                    onClick={() => setSelectedRoomId(room.id)}
                    disabled={loading || success}
                    className={`w-full text-left p-3 rounded-lg border-2 transition-all ${
                      selectedRoomId === room.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <BedDouble className={`h-4 w-4 flex-shrink-0 ${selectedRoomId === room.id ? 'text-blue-600' : 'text-gray-400'}`} />
                        <div>
                          <p className="font-medium text-gray-900">Chambre {room.numero}</p>
                          {room.bed_type && <p className="text-xs text-gray-500">{room.bed_type}</p>}
                          {room.description && <p className="text-xs text-gray-400 truncate max-w-xs">{room.description}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="font-semibold text-gray-900">
                          {room.prix}€<span className="text-xs font-normal text-gray-500">/nuit</span>
                        </span>
                        <Badge className={
                          room.statut === 'disponible' ? 'bg-green-100 text-green-800 border-0' :
                          room.statut === 'maintenance_disponible' ? 'bg-yellow-100 text-yellow-800 border-0' :
                          'bg-gray-100 text-gray-800 border-0'
                        }>
                          {room.statut === 'disponible' ? 'Disponible' :
                           room.statut === 'maintenance_disponible' ? 'Maintenance (dispo)' :
                           room.statut}
                        </Badge>
                      </div>
                    </div>
                    {room.prix !== reservation.prix && (
                      <p className="text-xs text-amber-600 mt-2 pl-7">
                        ⚠ Prix différent : {room.prix}€/nuit vs {reservation.prix}€/nuit actuellement
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t bg-gray-50 rounded-b-lg">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Annuler
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!selectedRoomId || loading || success || loadingRooms}
            className="flex items-center gap-2"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                Changement en cours…
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4" />
                Confirmer le changement
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
