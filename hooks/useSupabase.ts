import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase, supabaseAdmin, CLIENT_TYPES } from '@/lib/supabase'
import { useAuth } from './useAuth'
import { logAuditEvent } from './useAuditLog'
import { useRealtimeSubscription } from './useRealtimeSubscription'
import type {
  Hotel,
  Room,
  Usager,
  OperateurSocial,
  Reservation,
  ConventionPrix,
  ProcessusReservation,
  Conversation,
  Message,
  DocumentTemplate,
  Document,
  Notification,
  Client,
  ClientCategory,
  ClientWithDetails,
  ClientSearchResult,
  ClientStatistics,
  Referent,
  ConventionTarifaire,
  Equipment,
  EquipmentInsert,
  EquipmentUpdate,
  HotelEquipment,
  HotelEquipmentInsert,
  HotelEquipmentUpdate,
  Inserts,
  Updates,
  RoomInsert,
  RoomUpdate,
  RoomCategory,
  RoomCategoryInsert,
  RoomCategoryUpdate,
  MaintenanceTask,
  MaintenanceTaskInsert,
  MaintenanceTaskUpdate,
  MaintenanceTaskWithRelations,
  IndividuRow,
  IndividuInsert,
  IndividuUpdate,
  IndividuWithExtras,
  IndividuStats
} from '@/lib/supabase'

// Types for API responses
interface ApiResponse<T> {
  data: T | null
  error: string | null
  success: boolean
}

interface ApiListResponse<T> {
  data: T[] | null
  error: string | null
  success: boolean
  count?: number
}

// Hook options interface
interface HookOptions {
  enableRealTime?: boolean
  autoRefresh?: boolean
  refreshInterval?: number
}

// Equipment filters
interface EquipmentFilters {
  categorie?: 'connectivity' | 'services' | 'wellness' | 'accessibility' | 'security' | 'recreation' | 'general'
  est_premium?: boolean
  est_actif?: boolean
}


// Hook pour les établissements (hôtels) avec support multi-tenant
export const useEstablishments = (options?: HookOptions) => {
  const [establishments, setEstablishments] = useState<Hotel[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { user } = useAuth()

  const { enableRealTime = true, autoRefresh = false, refreshInterval = 30000 } = options || {}

  const fetchEstablishments = async () => {
    try {
      setLoading(true)
      setError(null)

      if (!user) {
        setEstablishments([])
        return
      }

      const { data, error } = await supabase
        .from('hotels')
        .select('*')
        .eq('user_owner_id', user.id)
        .order('nom')

      if (error) throw error
      setEstablishments(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des établissements')
    } finally {
      setLoading(false)
    }
  }

  const createEstablishment = async (establishment: Omit<Hotel, 'id' | 'created_at' | 'updated_at' | 'user_owner_id'>): Promise<ApiResponse<Hotel>> => {
    try {
      if (!user) {
        return { data: null, error: 'Utilisateur non authentifié', success: false }
      }

      setError(null)
      const establishmentData = {
        ...establishment,
        user_owner_id: user.id,
        statut: establishment.statut || 'ACTIF',
        chambres_total: establishment.chambres_total || 0,
        chambres_occupees: establishment.chambres_occupees || 0,
        taux_occupation: establishment.taux_occupation || 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('hotels')
        .insert(establishmentData)
        .select()
        .single()

      if (error) throw error
      setEstablishments(prev => [...prev, data])
      logAuditEvent({
        action: 'create',
        module: 'hotel',
        description: `Création de l'établissement "${data.nom}"`,
        entity_id: String(data.id),
        entity_label: data.nom,
      })
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création de l\'établissement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateEstablishment = async (id: number, updates: Partial<Hotel>): Promise<ApiResponse<Hotel>> => {
    try {
      setError(null)
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('hotels')
        .update(updateData)
        .eq('id', id)
        .eq('user_owner_id', user?.id) // Ensure user can only update their own establishments
        .select()
        .single()

      if (error) throw error
      setEstablishments(prev => prev.map(hotel => hotel.id === id ? data : hotel))
      logAuditEvent({
        action: 'update',
        module: 'hotel',
        description: `Modification de l'établissement "${data.nom}"`,
        details: `Champs modifiés : ${Object.keys(updates).filter(k => k !== 'updated_at').join(', ')}`,
        entity_id: String(data.id),
        entity_label: data.nom,
      })
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l\'établissement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteEstablishment = async (id: number, hardDelete = false): Promise<ApiResponse<boolean>> => {
    try {
      setError(null)

      if (hardDelete) {
        const { error } = await supabase
          .from('hotels')
          .delete()
          .eq('id', id)
          .eq('user_owner_id', user?.id)

        if (error) throw error
        setEstablishments(prev => prev.filter(hotel => hotel.id !== id))
        logAuditEvent({
          action: 'delete',
          module: 'hotel',
          description: `Suppression définitive de l'établissement #${id}`,
          entity_id: String(id),
        })
      } else {
        const { data, error } = await supabase
          .from('hotels')
          .update({ statut: 'INACTIF', updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('user_owner_id', user?.id)
          .select()
          .single()

        if (error) throw error
        setEstablishments(prev => prev.map(hotel => hotel.id === id ? data : hotel))
        logAuditEvent({
          action: 'delete',
          module: 'hotel',
          description: `Désactivation de l'établissement "${data.nom}"`,
          entity_id: String(data.id),
          entity_label: data.nom,
        })
      }

      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de l\'établissement'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  // Real-time subscription with automatic reconnection
  useRealtimeSubscription({
    channelName: `hotels-${user?.id ?? 'none'}`,
    table: 'hotels',
    filter: user ? `user_owner_id=eq.${user.id}` : undefined,
    enabled: enableRealTime && !!user,
    onchange: useCallback((payload) => {
      // Real-time establishment update

      switch (payload.eventType) {
        case 'INSERT':
          setEstablishments(prev => {
            if (!prev.some(e => e.id === (payload.new as Hotel).id)) {
              return [...prev, payload.new as Hotel].sort((a, b) => a.nom.localeCompare(b.nom))
            }
            return prev
          })
          break
        case 'UPDATE':
          setEstablishments(prev => prev.map(establishment =>
            establishment.id === (payload.new as Hotel).id ? payload.new as Hotel : establishment
          ))
          break
        case 'DELETE':
          setEstablishments(prev => prev.filter(establishment => establishment.id !== (payload.old as Hotel).id))
          break
      }
    }, []),
  })

  const fetchEstablishmentsRef = useRef(fetchEstablishments)
  fetchEstablishmentsRef.current = fetchEstablishments

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return

    const interval = setInterval(() => fetchEstablishmentsRef.current(), refreshInterval)
    return () => clearInterval(interval)
  }, [autoRefresh, refreshInterval])

  // Initial fetch with cancellation guard
  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        setError(null)

        if (!user) {
          setEstablishments([])
          return
        }

        const { data, error: fetchErr } = await supabase
          .from('hotels')
          .select('*')
          .eq('user_owner_id', user.id)
          .order('nom')

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setEstablishments(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des établissements')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [user])

  return { 
    establishments, 
    loading, 
    error, 
    fetchEstablishments, 
    createEstablishment, 
    updateEstablishment, 
    deleteEstablishment
  }
}

// Backward compatibility alias
export const useHotels = useEstablishments

// Hook pour récupérer TOUS les hôtels (pour la recherche de disponibilité)
export const useAllHotels = () => {
  const [hotels, setHotels] = useState<Hotel[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAllHotels = async () => {
    try {
      setLoading(true)
      setError(null)

      // Récupère TOUS les hôtels, pas seulement ceux de l'utilisateur
      const { data, error } = await supabase
        .from('hotels')
        .select('*')
        .order('nom')

      if (error) throw error
      
      setHotels(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des hôtels')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        setError(null)

        const { data, error: fetchErr } = await supabase
          .from('hotels')
          .select('*')
          .order('nom')

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setHotels(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des hôtels')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [])

  return { 
    hotels, 
    loading, 
    error, 
    refetch: fetchAllHotels 
  }
}

// Hook pour les réservations
export const useReservations = () => {
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchReservations = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('reservations')
        .select(`
          *,
          clients:usager_id (nom, prenom, telephone, email),
          hotels:hotel_id (nom, adresse, ville),
          rooms:chambre_id (numero, bed_type)
        `)
        .order('date_arrivee', { ascending: false })

      if (error) throw error
      setReservations(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des réservations')
    } finally {
      setLoading(false)
    }
  }

  const createReservation = async (reservation: Omit<Reservation, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data, error } = await supabase
        .from('reservations')
        .insert(reservation)
        .select(`
          *,
          clients:usager_id (nom, prenom),
          hotels:hotel_id (nom, adresse),
          rooms:chambre_id (numero, bed_type)
        `)
        .single()

      if (error) throw error
      setReservations(prev => [data, ...prev])
      logAuditEvent({
        action: 'create',
        module: 'reservation',
        description: `Création de la réservation ${data.numero || '#' + data.id}`,
        entity_id: String(data.id),
        entity_label: data.numero || `RES-${data.id}`,
        reservation_id: data.id,
        reservation_numero: data.numero,
      })
      return data
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création de la réservation')
      throw err
    }
  }

  const updateReservation = async (id: number, updates: Partial<Reservation>) => {
    try {
      const { data, error } = await supabase
        .from('reservations')
        .update(updates)
        .eq('id', id)
        .select(`
          *,
          clients:usager_id (nom, prenom),
          hotels:hotel_id (nom, adresse),
          rooms:chambre_id (numero, bed_type)
        `)
        .single()

      if (error) throw error
      setReservations(prev => prev.map(res => res.id === id ? data : res))
      const changedFields = Object.keys(updates).filter(k => k !== 'updated_at')
      const statusChange = updates.statut ? ` → statut: ${updates.statut}` : ''
      logAuditEvent({
        action: 'update',
        module: 'reservation',
        description: `Modification de la réservation ${data.numero || '#' + data.id}${statusChange}`,
        details: `Champs modifiés : ${changedFields.join(', ')}`,
        entity_id: String(data.id),
        entity_label: data.numero || `RES-${data.id}`,
        reservation_id: data.id,
        reservation_numero: data.numero,
      })
      return data
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la réservation')
      throw err
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        const { data, error: fetchErr } = await supabase
          .from('reservations')
          .select(`
            *,
            clients:usager_id (nom, prenom, telephone, email),
            hotels:hotel_id (nom, adresse, ville),
            rooms:chambre_id (numero, bed_type)
          `)
          .order('date_arrivee', { ascending: false })

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setReservations(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des réservations')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [])

  return { reservations, loading, error, fetchReservations, createReservation, updateReservation }
}

// Hook pour les chambres avec support API complet et multi-tenancy
export const useRooms = (hotelId?: number, options?: {
  enableRealTime?: boolean
  autoRefresh?: boolean
  filters?: {
    statut?: 'disponible' | 'occupee' | 'maintenance'
    type?: string
    floor?: number
  }
}) => {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const { user } = useAuth()

  const { enableRealTime = true, autoRefresh = false, filters } = options || {}

  const fetchRooms = async (showRefreshing = false) => {
    try {
      if (showRefreshing) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setError(null)

      if (!hotelId) {
        setRooms([])
        return
      }

      // Verify user owns the hotel
      if (user) {
        const { data: hotelData, error: hotelError } = await supabase
          .from('hotels')
          .select('id')
          .eq('id', hotelId)
          .eq('user_owner_id', user.id)
          .single()

        if (hotelError || !hotelData) {
          throw new Error('Accès non autorisé à cet hôtel')
        }
      }

      let query = supabase
        .from('rooms')
        .select('*')
        .eq('hotel_id', hotelId)
        .order('numero')

      // Apply filters
      if (filters?.statut) {
        query = query.eq('statut', filters.statut)
      }
      if (filters?.type) {
        query = query.eq('type', filters.type)
      }
      if (filters?.floor !== undefined) {
        query = query.eq('floor', filters.floor)
      }

      const { data, error } = await query

      if (error) throw error
      setRooms(data || [])
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors du chargement des chambres'
      setError(errorMessage)
      console.error('Error fetching rooms:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const createRoom = async (room: RoomInsert): Promise<ApiResponse<Room>> => {
    try {
      if (!hotelId) {
        return { data: null, error: 'ID d\'hôtel requis', success: false }
      }

      // Verify user owns the hotel
      if (user) {
        const { data: hotelData, error: hotelError } = await supabase
          .from('hotels')
          .select('id')
          .eq('id', hotelId)
          .eq('user_owner_id', user.id)
          .single()

        if (hotelError || !hotelData) {
          return { data: null, error: 'Accès non autorisé à cet hôtel', success: false }
        }
      }

      setError(null)
      
      const roomData = {
        ...room,
        hotel_id: hotelId,
        statut: room.statut || 'disponible',
        equipment_ids: room.equipment_ids || [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('rooms')
        .insert(roomData)
        .select()
        .single()

      if (error) throw error

      // Update local state optimistically
      setRooms(prev => {
        const newRooms = [...prev, data]
        return newRooms.sort((a, b) => a.numero.localeCompare(b.numero))
      })

      logAuditEvent({
        action: 'create',
        module: 'chambre',
        description: `Ajout de la chambre "${data.numero}"`,
        entity_id: String(data.id),
        entity_label: data.numero,
      })

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création de la chambre'
      setError(errorMessage)
      console.error('Error creating room:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateRoom = async (id: number, updates: RoomUpdate): Promise<ApiResponse<Room>> => {
    try {
      if (!hotelId) {
        return { data: null, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)
      
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('rooms')
        .update(updateData)
        .eq('id', id)
        .eq('hotel_id', hotelId) // Ensure room belongs to the specified hotel
        .select()
        .single()

      if (error) throw error

      // Update local state optimistically
      setRooms(prev => prev.map(room => room.id === id ? data : room))

      logAuditEvent({
        action: 'update',
        module: 'chambre',
        description: `Modification de la chambre "${data.numero}"`,
        details: `Champs modifiés : ${Object.keys(updates).filter(k => k !== 'updated_at').join(', ')}`,
        entity_id: String(data.id),
        entity_label: data.numero,
      })

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la chambre'
      setError(errorMessage)
      console.error('Error updating room:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteRoom = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      if (!hotelId) {
        return { data: false, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)
      
      // Check for active reservations first
      const { data: reservations, error: checkError } = await supabase
        .from('reservations')
        .select('id')
        .eq('chambre_id', id)
        .in('statut', ['confirmed', 'pending'])
        .limit(1)

      if (checkError) {
        console.warn('Could not check reservations before deletion:', checkError)
      } else if (reservations && reservations.length > 0) {
        throw new Error('Impossible de supprimer une chambre avec des réservations actives')
      }

      const { error } = await supabase
        .from('rooms')
        .delete()
        .eq('id', id)
        .eq('hotel_id', hotelId) // Ensure room belongs to the specified hotel

      if (error) throw error

      // Update local state optimistically
      setRooms(prev => prev.filter(room => room.id !== id))

      logAuditEvent({
        action: 'delete',
        module: 'chambre',
        description: `Suppression de la chambre #${id}`,
        entity_id: String(id),
      })

      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de la chambre'
      setError(errorMessage)
      console.error('Error deleting room:', err)
      return { data: false, error: errorMessage, success: false }
    }
  }

  const updateRoomStatus = async (id: number, status: 'disponible' | 'occupee' | 'maintenance' | 'maintenance_disponible' | 'maintenance_occupee' | 'maintenance_hors_usage'): Promise<ApiResponse<Room>> => {
    try {
      if (!hotelId) {
        return { data: null, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)
      const updateData: Partial<Room> = {
        statut: status,
        updated_at: new Date().toISOString()
      }

      // If room becomes available, update last_cleaned
      if (status === 'disponible') {
        updateData.last_cleaned = new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('rooms')
        .update(updateData)
        .eq('id', id)
        .eq('hotel_id', hotelId) // Ensure room belongs to the specified hotel
        .select()
        .single()

      if (error) throw error

      // Update local state optimistically
      setRooms(prev => prev.map(room => room.id === id ? data : room))

      logAuditEvent({
        action: 'update',
        module: 'chambre',
        description: `Changement de statut de la chambre "${data.numero}" → ${status}`,
        entity_id: String(data.id),
        entity_label: data.numero,
      })

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour du statut'
      setError(errorMessage)
      console.error('Error updating room status:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const checkRoomAvailability = async (roomId: number, dates: { dateArrivee: string, dateDepart: string }) => {
    try {
      setError(null)
      
      // Check if room exists and is not in maintenance
      const room = rooms.find(r => r.id === roomId)
      if (!room) {
        return { available: false, reason: 'Chambre non trouvée', success: false }
      }

      if (room.statut === 'maintenance') {
        return { available: false, reason: 'Chambre en maintenance', success: true }
      }

      // Use the new database function for accurate availability checking
      const { data: availability, error } = await supabase
        .rpc('check_room_availability', {
          p_room_id: roomId,
          p_check_in: dates.dateArrivee,
          p_check_out: dates.dateDepart
        })

      if (error) throw error

      const isAvailable = availability === true
      
      return {
        available: isAvailable,
        reason: !isAvailable ? 'Chambre non disponible pour ces dates' : undefined,
        success: true
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la vérification de disponibilité'
      setError(errorMessage)
      console.error('Error checking room availability:', err)
      return { available: false, reason: errorMessage, success: false }
    }
  }

  const getRoomById = (id: number): Room | undefined => {
    return rooms.find(room => room.id === id)
  }

  const getRoomsByCategory = (categoryId: number): Room[] => {
    return rooms.filter(room => room.category_id === categoryId)
  }

  const getAvailableRooms = async (dates?: { dateArrivee: string, dateDepart: string }): Promise<Room[]> => {
    if (!dates) {
      // If no dates provided, return rooms that are not in maintenance
      return rooms.filter(room => room.statut !== 'maintenance')
    }
    
    // Check availability using the new database function
    const availableRooms: Room[] = []
    for (const room of rooms) {
      const availability = await checkRoomAvailability(room.id, dates)
      if (availability.available) {
        availableRooms.push(room)
      }
    }
    return availableRooms
  }

  const getRoomStatistics = () => {
    const total = rooms.length
    const available = rooms.filter(r => r.statut === 'disponible').length
    const occupied = rooms.filter(r => r.statut === 'occupee').length
    const maintenance = rooms.filter(r => r.statut === 'maintenance').length
    const occupancyRate = total > 0 ? (occupied / total) * 100 : 0

    const roomsByCategory: Record<string, number> = {}
    rooms.forEach(room => {
      if (room.category_id) {
        const categoryName = `Category ${room.category_id}`
        roomsByCategory[categoryName] = (roomsByCategory[categoryName] || 0) + 1
      }
    })

    return {
      total,
      available,
      occupied,
      maintenance,
      occupancyRate: Math.round(occupancyRate * 100) / 100,
      roomsByCategory
    }
  }

  const getRoomEquipmentDetails = async (roomId: number) => {
    try {
      const room = rooms.find(r => r.id === roomId)
      if (!room || !room.equipment_ids || room.equipment_ids.length === 0) {
        return []
      }

      const { data, error } = await supabaseAdmin
        .from('hotel_equipment')
        .select('*')
        .in('id', room.equipment_ids)
        .eq('est_actif', true)
        .order('categorie')
        .order('ordre_affichage')
        .order('nom')

      if (error) throw error
      return data || []
    } catch (err) {
      console.error('Error fetching room equipment details:', err)
      return []
    }
  }

  // Real-time subscription setup with automatic reconnection
  useRealtimeSubscription({
    channelName: `rooms-${hotelId ?? 'none'}`,
    table: 'rooms',
    filter: hotelId ? `hotel_id=eq.${hotelId}` : undefined,
    enabled: enableRealTime && !!hotelId,
    onchange: useCallback((payload) => {
      // Real-time room update

      switch (payload.eventType) {
        case 'INSERT':
          setRooms(prev => {
            if (!prev.some(r => r.id === (payload.new as Room).id)) {
              const newRooms = [...prev, payload.new as Room]
              return newRooms.sort((a, b) => a.numero.localeCompare(b.numero))
            }
            return prev
          })
          break
        case 'UPDATE':
          setRooms(prev => prev.map(room =>
            room.id === (payload.new as Room).id ? payload.new as Room : room
          ))
          break
        case 'DELETE':
          setRooms(prev => prev.filter(room => room.id !== (payload.old as Room).id))
          break
      }
    }, []),
  })

  // Keep a ref to fetchRooms so the interval always calls the latest version
  const fetchRoomsRef = useRef(fetchRooms)
  fetchRoomsRef.current = fetchRooms

  // Auto-refresh setup
  useEffect(() => {
    if (!autoRefresh) return

    const interval = setInterval(() => {
      fetchRoomsRef.current(true)
    }, 30000) // Refresh every 30 seconds

    return () => clearInterval(interval)
  }, [autoRefresh])

  // Initial fetch with cancellation guard
  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        setError(null)

        if (!hotelId) {
          setRooms([])
          return
        }

        if (user) {
          const { data: hotelData, error: hotelError } = await supabase
            .from('hotels')
            .select('id')
            .eq('id', hotelId)
            .eq('user_owner_id', user.id)
            .single()

          if (isCancelled) return
          if (hotelError || !hotelData) {
            throw new Error('Accès non autorisé à cet hôtel')
          }
        }

        let query = supabase
          .from('rooms')
          .select('*')
          .eq('hotel_id', hotelId)
          .order('numero')

        if (filters?.statut) {
          query = query.eq('statut', filters.statut)
        }
        if (filters?.type) {
          query = query.eq('type', filters.type)
        }
        if (filters?.floor !== undefined) {
          query = query.eq('floor', filters.floor)
        }

        const { data, error: fetchErr } = await query

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setRooms(data || [])
      } catch (err) {
        if (!isCancelled) {
          const errorMessage = err instanceof Error ? err.message : 'Erreur lors du chargement des chambres'
          setError(errorMessage)
          console.error('Error fetching rooms:', err)
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotelId, filters])

  return { 
    rooms, 
    loading, 
    error, 
    refreshing,
    fetchRooms: () => fetchRooms(true), 
    createRoom, 
    updateRoom, 
    deleteRoom,
    updateRoomStatus,
    checkRoomAvailability,
    getRoomById,
    getRoomsByCategory,
    getAvailableRooms,
    getRoomStatistics,
    getRoomEquipmentDetails
  }
}

// Hook pour les usagers
export const useUsagers = () => {
  const [usagers, setUsagers] = useState<Usager[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUsagers = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('usagers')
        .select('*')
        .order('nom')

      if (error) throw error
      setUsagers(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des usagers')
    } finally {
      setLoading(false)
    }
  }

  const createUsager = async (usager: Omit<Usager, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const { data, error } = await supabase
        .from('usagers')
        .insert(usager)
        .select()
        .single()

      if (error) throw error
      setUsagers(prev => [...prev, data])
      logAuditEvent({
        action: 'create',
        module: 'usager',
        description: `Ajout de l'usager "${data.nom} ${data.prenom}"`,
        entity_id: String(data.id),
        entity_label: `${data.nom} ${data.prenom}`,
      })
      return data
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création de l\'usager')
      throw err
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        const { data, error: fetchErr } = await supabase
          .from('usagers')
          .select('*')
          .order('nom')

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setUsagers(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des usagers')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [])

  return { usagers, loading, error, fetchUsagers, createUsager }
}

// Hook pour les opérateurs sociaux
export const useOperateursSociaux = () => {
  const [operateurs, setOperateurs] = useState<OperateurSocial[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchOperateurs = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('operateurs_sociaux')
        .select('*')
        .order('nom')

      if (error) throw error
      setOperateurs(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des opérateurs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        const { data, error: fetchErr } = await supabase
          .from('operateurs_sociaux')
          .select('*')
          .order('nom')

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setOperateurs(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des opérateurs')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [])

  return { operateurs, loading, error, fetchOperateurs }
}

// Hook pour les templates de documents
export const useDocumentTemplates = () => {
  const [templates, setTemplates] = useState<DocumentTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchTemplates = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('document_templates')
        .select('*')
        .eq('statut', 'actif')
        .order('nom')

      if (error) throw error
      setTemplates(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des templates')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        const { data, error: fetchErr } = await supabase
          .from('document_templates')
          .select('*')
          .eq('statut', 'actif')
          .order('nom')

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setTemplates(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des templates')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [])

  return { templates, loading, error, fetchTemplates }
}

// Hook pour les notifications
export const useNotifications = (userId?: string) => {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchNotifications = async () => {
    try {
      setLoading(true)
      let query = supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false })

      if (userId) {
        query = query.eq('user_id', userId)
      }

      const { data, error } = await query

      if (error) throw error
      setNotifications(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des notifications')
    } finally {
      setLoading(false)
    }
  }

  const markAsRead = async (id: number) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ lu: true })
        .eq('id', id)

      if (error) throw error
      setNotifications(prev => prev.map(notif => 
        notif.id === id ? { ...notif, lu: true } : notif
      ))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la notification')
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        let query = supabase
          .from('notifications')
          .select('*')
          .order('created_at', { ascending: false })

        if (userId) {
          query = query.eq('user_id', userId)
        }

        const { data, error: fetchErr } = await query

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setNotifications(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des notifications')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [userId])

  return { notifications, loading, error, fetchNotifications, markAsRead }
}

// Hook pour les statistiques du tableau de bord
export const useDashboardStats = () => {
  const [stats, setStats] = useState({
    totalHotels: 0,
    activeHotels: 0,
    totalChambres: 0,
    chambresOccupees: 0,
    tauxOccupationMoyen: 0,
    reservationsActives: 0,
    revenusMensuel: 0,
    totalOperateurs: 0,
    operateursActifs: 0
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStats = async () => {
    try {
      setLoading(true)
      
      // Récupérer les statistiques des hôtels
      const { data: hotels, error: hotelsError } = await supabase
        .from('hotels')
        .select('chambres_total, chambres_occupees, taux_occupation, statut')

      if (hotelsError) throw hotelsError

      // Récupérer les réservations actives
      const { data: reservations, error: reservationsError } = await supabase
        .from('reservations')
        .select('prix, duree, statut')
        .in('statut', ['confirmed', 'pending'])

      if (reservationsError) throw reservationsError

      // Récupérer les opérateurs
      const { data: operateurs, error: operateursError } = await supabase
        .from('operateurs_sociaux')
        .select('statut')

      if (operateursError) throw operateursError

      // Calculer les statistiques
      const totalHotels = hotels?.length || 0
      const activeHotels = hotels?.filter(h => h.statut === 'ACTIF').length || 0
      const totalChambres = hotels?.reduce((sum, h) => sum + h.chambres_total, 0) || 0
      const chambresOccupees = hotels?.reduce((sum, h) => sum + h.chambres_occupees, 0) || 0
      const tauxOccupationMoyen = hotels?.length ? 
        Math.round(hotels.reduce((sum, h) => sum + h.taux_occupation, 0) / hotels.length) : 0
      const reservationsActives = reservations?.length || 0
      const revenusMensuel = reservations?.reduce((sum, r) => sum + (r.prix * r.duree), 0) || 0
      const totalOperateurs = operateurs?.length || 0
      const operateursActifs = operateurs?.filter(o => o.statut === 'actif').length || 0

      setStats({
        totalHotels,
        activeHotels,
        totalChambres,
        chambresOccupees,
        tauxOccupationMoyen,
        reservationsActives,
        revenusMensuel,
        totalOperateurs,
        operateursActifs
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des statistiques')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)

        const [hotelsRes, reservationsRes, operateursRes] = await Promise.all([
          supabase.from('hotels').select('chambres_total, chambres_occupees, taux_occupation, statut'),
          supabase.from('reservations').select('prix, duree, statut').in('statut', ['confirmed', 'pending']),
          supabase.from('operateurs_sociaux').select('statut')
        ])

        if (isCancelled) return

        if (hotelsRes.error) throw hotelsRes.error
        if (reservationsRes.error) throw reservationsRes.error
        if (operateursRes.error) throw operateursRes.error

        const hotels = hotelsRes.data || []
        const reservations = reservationsRes.data || []
        const operateurs = operateursRes.data || []

        const totalHotels = hotels.length
        const activeHotels = hotels.filter(h => h.statut === 'ACTIF').length
        const totalChambres = hotels.reduce((sum, h) => sum + h.chambres_total, 0)
        const chambresOccupees = hotels.reduce((sum, h) => sum + h.chambres_occupees, 0)
        const tauxOccupationMoyen = hotels.length ?
          Math.round(hotels.reduce((sum, h) => sum + h.taux_occupation, 0) / hotels.length) : 0
        const reservationsActives = reservations.length
        const revenusMensuel = reservations.reduce((sum, r) => sum + (r.prix * r.duree), 0)
        const totalOperateurs = operateurs.length
        const operateursActifs = operateurs.filter(o => o.statut === 'actif').length

        setStats({
          totalHotels,
          activeHotels,
          totalChambres,
          chambresOccupees,
          tauxOccupationMoyen,
          reservationsActives,
          revenusMensuel,
          totalOperateurs,
          operateursActifs
        })
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des statistiques')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [])

  return { stats, loading, error, fetchStats }
}

// DEPRECATED: Hook pour les équipements (ancien système global)
// Utiliser useHotelEquipmentCRUD à la place
/*
export const useEquipments = (filters?: EquipmentFilters, options?: HookOptions) => {
  const [equipments, setEquipments] = useState<Equipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { enableRealTime = false, autoRefresh = false, refreshInterval = 30000 } = options || {}

  const fetchEquipments = async () => {
    try {
      setLoading(true)
      setError(null)

      let query = supabase
        .from('equipments')
        .select('*')

      // Apply filters
      if (filters?.categorie) {
        query = query.eq('categorie', filters.categorie)
      }
      if (filters?.est_premium !== undefined) {
        query = query.eq('est_premium', filters.est_premium)
      }
      if (filters?.est_actif !== undefined) {
        query = query.eq('est_actif', filters.est_actif)
      }

      query = query.order('categorie').order('ordre_affichage').order('nom')

      const { data, error } = await query

      if (error) throw error
      setEquipments(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des équipements')
    } finally {
      setLoading(false)
    }
  }

  const createEquipment = async (equipment: EquipmentInsert): Promise<ApiResponse<Equipment>> => {
    try {
      setError(null)
      const equipmentData = {
        ...equipment,
        est_actif: equipment.est_actif ?? true,
        ordre_affichage: equipment.ordre_affichage ?? 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('equipments')
        .insert(equipmentData)
        .select()
        .single()

      if (error) throw error
      setEquipments(prev => [...prev, data].sort((a, b) => 
        a.categorie.localeCompare(b.categorie) || a.ordre_affichage - b.ordre_affichage || a.nom.localeCompare(b.nom)
      ))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création de l\'équipement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateEquipment = async (id: number, updates: EquipmentUpdate): Promise<ApiResponse<Equipment>> => {
    try {
      setError(null)
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('equipments')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      setEquipments(prev => prev.map(equipment => equipment.id === id ? data : equipment))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l\'équipement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteEquipment = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      setError(null)


      const { error } = await supabase
        .from('equipments')
        .delete()
        .eq('id', id)

      if (error) throw error
      setEquipments(prev => prev.filter(equipment => equipment.id !== id))
      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de l\'équipement'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  // Real-time subscription with automatic reconnection
  useRealtimeSubscription({
    channelName: 'equipments',
    table: 'equipments',
    enabled: enableRealTime,
    onchange: useCallback((payload) => {
      // Real-time equipment update

      switch (payload.eventType) {
        case 'INSERT':
          setEquipments(prev => {
            if (!prev.some(e => e.id === (payload.new as Equipment).id)) {
              const newEquipments = [...prev, payload.new as Equipment]
              return newEquipments.sort((a, b) =>
                a.categorie.localeCompare(b.categorie) || a.ordre_affichage - b.ordre_affichage || a.nom.localeCompare(b.nom)
              )
            }
            return prev
          })
          break
        case 'UPDATE':
          setEquipments(prev => prev.map(equipment =>
            equipment.id === (payload.new as Equipment).id ? payload.new as Equipment : equipment
          ))
          break
        case 'DELETE':
          setEquipments(prev => prev.filter(equipment => equipment.id !== (payload.old as Equipment).id))
          break
      }
    }, []),
  })

  const fetchEquipmentsRef = useRef(fetchEquipments)
  fetchEquipmentsRef.current = fetchEquipments

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return

    const interval = setInterval(() => fetchEquipmentsRef.current(), refreshInterval)
    return () => clearInterval(interval)
  }, [autoRefresh, refreshInterval])

  // Initial fetch
  useEffect(() => {
    fetchEquipments()
  }, [filters?.categorie, filters?.est_premium, filters?.est_actif])

  return { 
    equipments, 
    loading, 
    error, 
    fetchEquipments, 
    createEquipment, 
    updateEquipment, 
    deleteEquipment
  }
}
*/

// Hook pour les clients
export const useClients = (options?: HookOptions) => {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { enableRealTime = false, autoRefresh = false, refreshInterval = 30000 } = options || {}

  const fetchClients = async () => {
    try {
      setLoading(true)
      setError(null)

      const { data, error } = await supabaseAdmin
        .from('clients')
        .select('*')
        .order('nom')

      if (error) throw error
      setClients(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des clients')
    } finally {
      setLoading(false)
    }
  }

  const createClient = async (client: Omit<Client, 'id' | 'created_at' | 'updated_at'>): Promise<ApiResponse<Client>> => {
    try {
      setError(null)
      const clientData = {
        ...client,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabaseAdmin
        .from('clients')
        .insert(clientData)
        .select()
        .single()

      if (error) throw error
      setClients(prev => [...prev, data].sort((a, b) => a.nom.localeCompare(b.nom)))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création du client'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateClient = async (id: number, updates: Partial<Client>): Promise<ApiResponse<Client>> => {
    try {
      setError(null)
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabaseAdmin
        .from('clients')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      setClients(prev => prev.map(client => client.id === id ? data : client))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour du client'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteClient = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      setError(null)

      // Check for active reservations first
      const { data: reservations, error: checkError } = await supabase
        .from('reservations')
        .select('id')
        .eq('usager_id', id) // Assuming clients are linked as usagers in reservations
        .in('statut', ['confirmed', 'pending'])
        .limit(1)

      if (checkError) {
        console.warn('Could not check reservations before deletion:', checkError)
      } else if (reservations && reservations.length > 0) {
        throw new Error('Impossible de supprimer un client avec des réservations actives')
      }

      const { error } = await supabaseAdmin
        .from('clients')
        .delete()
        .eq('id', id)

      if (error) throw error
      setClients(prev => prev.filter(client => client.id !== id))
      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression du client'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  const getClientById = (id: number): Client | undefined => {
    return clients.find(client => client.id === id)
  }

  const searchClients = async (searchTerm?: string, typeId?: number, statut?: string): Promise<ApiResponse<ClientSearchResult[]>> => {
    try {
      setError(null)
      
      const { data, error } = await supabaseAdmin
        .rpc('search_simple_clients', {
          p_search_term: searchTerm || '',
          p_client_type: typeId ? (typeId === 1 ? 'Particulier' : typeId === 2 ? 'Entreprise' : 'Association') : null,
          p_statut: statut || null,
          p_limit: 100
        })

      if (error) throw error
      return { data: data || [], error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la recherche des clients'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const getClientWithDetails = async (id: number): Promise<ApiResponse<ClientWithDetails>> => {
    try {
      setError(null)
      
      const { data, error } = await supabaseAdmin
        .from('clients')
        .select(`
          *,
          type:client_types(*),
          referents(*),
          conventions:conventions_tarifaires(*)
        `)
        .eq('id', id)
        .single()

      if (error) throw error
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors du chargement des détails du client'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const getClientStatistics = async (): Promise<ApiResponse<ClientStatistics>> => {
    try {
      setError(null)
      
      const { data, error } = await supabaseAdmin
        .rpc('get_simple_client_statistics')

      if (error) throw error
      return { data: data?.[0] || null, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors du chargement des statistiques'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const getClientTypes = async (): Promise<ApiResponse<Array<{id: number, nom: string}>>> => {
    try {
      setError(null)
      
      // Return static client types for backward compatibility
      const types = CLIENT_TYPES.map((type, index) => ({
        id: index + 1,
        nom: type
      }));
      
      return { data: types, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors du chargement des types de clients'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const getBasicClientStatistics = () => {
    const total = clients.length
    const activeClients = clients.filter(c => c.statut === 'actif').length
    const thisMonth = new Date()
    thisMonth.setDate(1)
    thisMonth.setHours(0, 0, 0, 0)
    const nouveauxCeMois = clients.filter(c => new Date(c.created_at) >= thisMonth).length

    return {
      total_clients: total,
      clients_actifs: activeClients,
      nouveaux_ce_mois: nouveauxCeMois
    }
  }

  // Real-time subscription with automatic reconnection
  useRealtimeSubscription({
    channelName: 'clients',
    table: 'clients',
    enabled: enableRealTime,
    onchange: useCallback((payload) => {
      // Real-time client update

      switch (payload.eventType) {
        case 'INSERT':
          setClients(prev => {
            if (!prev.some(c => c.id === (payload.new as Client).id)) {
              const newClients = [...prev, payload.new as Client]
              return newClients.sort((a, b) => a.nom.localeCompare(b.nom))
            }
            return prev
          })
          break
        case 'UPDATE':
          setClients(prev => prev.map(client =>
            client.id === (payload.new as Client).id ? payload.new as Client : client
          ))
          break
        case 'DELETE':
          setClients(prev => prev.filter(client => client.id !== (payload.old as Client).id))
          break
      }
    }, []),
  })

  // Keep a ref to fetchClients so the interval always calls the latest version
  const fetchClientsRef = useRef(fetchClients)
  fetchClientsRef.current = fetchClients

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return

    const interval = setInterval(() => fetchClientsRef.current(), refreshInterval)
    return () => clearInterval(interval)
  }, [autoRefresh, refreshInterval])

  // Initial fetch with cancellation guard
  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      try {
        setLoading(true)
        setError(null)

        const { data, error: fetchErr } = await supabaseAdmin
          .from('clients')
          .select('*')
          .order('nom')

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setClients(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des clients')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [])

  return { 
    clients, 
    loading, 
    error, 
    fetchClients, 
    createClient, 
    updateClient, 
    deleteClient,
    getClientById,
    searchClients,
    getClientWithDetails,
    getClientStatistics,
    getClientTypes,
    getBasicClientStatistics
  }
}

// Hook pour les référents
export const useReferents = (clientId?: number) => {
  const [referents, setReferents] = useState<Referent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchReferents = async () => {
    if (!clientId) {
      setReferents([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)

      const { data, error } = await supabase
        .from('referents')
        .select('*')
        .eq('client_id', clientId)
        .order('nom')

      if (error) throw error
      setReferents(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des référents')
    } finally {
      setLoading(false)
    }
  }

  const createReferent = async (referent: Omit<Referent, 'id' | 'created_at' | 'updated_at'>): Promise<ApiResponse<Referent>> => {
    try {
      setError(null)
      const referentData = {
        ...referent,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('referents')
        .insert(referentData)
        .select()
        .single()

      if (error) throw error
      setReferents(prev => [...prev, data].sort((a, b) => a.nom.localeCompare(b.nom)))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création du référent'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateReferent = async (id: number, updates: Partial<Referent>): Promise<ApiResponse<Referent>> => {
    try {
      setError(null)
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('referents')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      setReferents(prev => prev.map(ref => ref.id === id ? data : ref))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour du référent'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteReferent = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      setError(null)
      
      const { error } = await supabase
        .from('referents')
        .delete()
        .eq('id', id)

      if (error) throw error
      setReferents(prev => prev.filter(ref => ref.id !== id))
      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression du référent'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      if (!clientId) {
        setReferents([])
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError(null)

        const { data, error: fetchErr } = await supabase
          .from('referents')
          .select('*')
          .eq('client_id', clientId)
          .order('nom')

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setReferents(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des référents')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [clientId])

  return {
    referents,
    loading,
    error,
    fetchReferents,
    createReferent,
    updateReferent,
    deleteReferent
  }
}

// Hook pour les conventions tarifaires
export const useConventions = (clientId?: number) => {
  const [conventions, setConventions] = useState<ConventionTarifaire[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchConventions = async () => {
    if (!clientId) {
      setConventions([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      setError(null)

      const { data, error } = await supabase
        .from('conventions_tarifaires')
        .select('*')
        .eq('client_id', clientId)
        .order('date_debut', { ascending: false })

      if (error) throw error
      setConventions(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des conventions')
    } finally {
      setLoading(false)
    }
  }

  const createConvention = async (convention: Omit<ConventionTarifaire, 'id' | 'created_at' | 'updated_at'>): Promise<ApiResponse<ConventionTarifaire>> => {
    try {
      setError(null)
      const conventionData = {
        ...convention,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('conventions_tarifaires')
        .insert(conventionData)
        .select()
        .single()

      if (error) throw error
      setConventions(prev => [data, ...prev])
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création de la convention'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateConvention = async (id: number, updates: Partial<ConventionTarifaire>): Promise<ApiResponse<ConventionTarifaire>> => {
    try {
      setError(null)
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('conventions_tarifaires')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      setConventions(prev => prev.map(conv => conv.id === id ? data : conv))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la convention'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteConvention = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      setError(null)
      
      const { error } = await supabase
        .from('conventions_tarifaires')
        .delete()
        .eq('id', id)

      if (error) throw error
      setConventions(prev => prev.filter(conv => conv.id !== id))
      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de la convention'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      if (!clientId) {
        setConventions([])
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError(null)

        const { data, error: fetchErr } = await supabase
          .from('conventions_tarifaires')
          .select('*')
          .eq('client_id', clientId)
          .order('date_debut', { ascending: false })

        if (isCancelled) return
        if (fetchErr) throw fetchErr
        setConventions(data || [])
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Erreur lors du chargement des conventions')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { isCancelled = true }
  }, [clientId])

  return {
    conventions,
    loading,
    error,
    fetchConventions,
    createConvention,
    updateConvention,
    deleteConvention
  }
}

// DEPRECATED: Hook pour les équipements d'hôtel (ancien système equipment_assignments)
// Utiliser useHotelEquipmentCRUD à la place
/*
export const useHotelEquipments = (hotelId?: number, options?: HookOptions) => {
  const [equipments, setEquipments] = useState<EquipmentWithHotelInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { enableRealTime = false, autoRefresh = false, refreshInterval = 30000 } = options || {}

  const fetchHotelEquipments = async () => {
    try {
      if (!hotelId) {
        setEquipments([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      // Get only equipments that are assigned to this hotel from equipment_assignments
      const { data, error } = await supabase
        .from('equipment_assignments')
        .select(`
          id,
          est_disponible,
          est_gratuit,
          prix_supplement,
          description_specifique,
          conditions_usage,
          equipment:equipments(*)
        `)
        .eq('hotel_id', hotelId)
        .is('room_id', null)
        .eq('est_disponible', true)
        .order('equipment_id')

      if (error) throw error

      // Transform the data to include hotel availability info
      const transformedData: EquipmentWithHotelInfo[] = (data || [])
        .filter(assignment => assignment.equipment && assignment.equipment.est_actif) // Only include assignments with valid, active equipment
        .map(assignment => ({
          ...assignment.equipment!,
          is_available_in_hotel: true, // Since we're only getting assigned equipments
          is_free: assignment.est_gratuit ?? true,
          supplement_price: assignment.prix_supplement ?? null,
          equipment_assignment: assignment
        }))

      setEquipments(transformedData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des équipements de l\'hôtel')
    } finally {
      setLoading(false)
    }
  }

  const addEquipmentToHotel = async (equipmentId: number, equipmentData?: Partial<EquipmentAssignmentInsert>): Promise<ApiResponse<EquipmentAssignment>> => {
    try {
      if (!hotelId) {
        return { data: null, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)

      const insertData: EquipmentAssignmentInsert = {
        hotel_id: hotelId,
        equipment_id: equipmentId,
        room_id: null, // Hotel-level equipment
        est_disponible: equipmentData?.est_disponible ?? true,
        est_gratuit: equipmentData?.est_gratuit ?? true,
        prix_supplement: equipmentData?.prix_supplement ?? null,
        description_specifique: equipmentData?.description_specifique ?? null,
        conditions_usage: equipmentData?.conditions_usage ?? null,
        notes_internes: equipmentData?.notes_internes ?? null,
        ...equipmentData
      }

      const { data, error } = await supabase
        .from('equipment_assignments')
        .insert(insertData)
        .select()
        .single()

      if (error) throw error

      // Refresh the equipments list
      await fetchHotelEquipments()

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de l\'ajout de l\'équipement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const removeEquipmentFromHotel = async (equipmentId: number): Promise<ApiResponse<boolean>> => {
    try {
      if (!hotelId) {
        return { data: false, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)

      const { error } = await supabase
        .from('equipment_assignments')
        .delete()
        .eq('hotel_id', hotelId)
        .eq('equipment_id', equipmentId)
        .is('room_id', null) // Only hotel-level equipment

      if (error) throw error

      // Refresh the equipments list
      await fetchHotelEquipments()

      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de l\'équipement'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  const updateHotelEquipment = async (equipmentId: number, updates: Partial<EquipmentAssignmentUpdate>): Promise<ApiResponse<EquipmentAssignment>> => {
    try {
      if (!hotelId) {
        return { data: null, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)

      const { data, error } = await supabase
        .from('equipment_assignments')
        .update(updates)
        .eq('hotel_id', hotelId)
        .eq('equipment_id', equipmentId)
        .is('room_id', null) // Only hotel-level equipment
        .select()
        .single()

      if (error) throw error

      // Refresh the equipments list
      await fetchHotelEquipments()

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l\'équipement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  useEffect(() => {
    fetchHotelEquipments()
  }, [hotelId])

  return {
    equipments,
    loading,
    error,
    fetchHotelEquipments,
    addEquipmentToHotel,
    removeEquipmentFromHotel,
    updateHotelEquipment
  }
}

*/

// DEPRECATED: Hook pour les équipements disponibles (ancien système)
// Utiliser useHotelEquipmentCRUD à la place
/*
export const useAvailableRoomEquipments = (hotelId?: number, options?: HookOptions) => {
  const [equipments, setEquipments] = useState<Equipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { enableRealTime = false } = options || {}

  const fetchAvailableEquipments = async () => {
    try {
      if (!hotelId) {
        setEquipments([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      // Get only equipments that are available for this hotel from equipment_assignments
      const { data, error } = await supabase
        .from('equipments')
        .select(`
          *
        `)
        .in('id', 
          supabase
            .from('equipment_assignments')
            .select('equipment_id')
            .eq('hotel_id', hotelId)
            .is('room_id', null)
            .eq('est_disponible', true)
        )
        .eq('est_actif', true)
        .order('categorie, ordre_affichage, nom')

      if (error) throw error
      setEquipments(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des équipements disponibles')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAvailableEquipments()
  }, [hotelId])

  // Real-time subscription with automatic reconnection
  useRealtimeSubscription({
    channelName: `equipment_assignments_${hotelId ?? 'none'}`,
    table: 'equipment_assignments',
    filter: hotelId ? `hotel_id=eq.${hotelId}` : undefined,
    enabled: enableRealTime && !!hotelId,
    onchange: useCallback(() => {
      fetchAvailableEquipments()
    }, []),
  })

  return {
    equipments,
    loading,
    error,
    fetchAvailableEquipments
  }
}

*/

// DEPRECATED: Hook pour les équipements de chambre (ancien système)
// Utiliser useRoomEquipmentIds à la place
/*
export const useRoomEquipments = (hotelId?: number, roomId?: number, options?: HookOptions) => {
  const [equipments, setEquipments] = useState<EquipmentAssignmentWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { enableRealTime = false } = options || {}

  const fetchRoomEquipments = async () => {
    try {
      if (!hotelId || !roomId) {
        setEquipments([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      // Get room equipments with equipment details
      const { data, error } = await supabase
        .from('equipment_assignments')
        .select(`
          *,
          equipment:equipments(*)
        `)
        .eq('hotel_id', hotelId)
        .eq('room_id', roomId)
        .order('equipment.categorie, equipment.ordre_affichage, equipment.nom')

      if (error) throw error
      setEquipments(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des équipements de la chambre')
    } finally {
      setLoading(false)
    }
  }

  const addEquipmentToRoom = async (equipmentId: number, equipmentData?: Partial<EquipmentAssignmentInsert>): Promise<ApiResponse<EquipmentAssignment>> => {
    try {
      if (!hotelId || !roomId) {
        return { data: null, error: 'ID d\'hôtel et de chambre requis', success: false }
      }

      setError(null)

      // First, check if the equipment is available at the hotel level
      const { data: hotelEquipment, error: checkError } = await supabase
        .from('equipment_assignments')
        .select('id')
        .eq('hotel_id', hotelId)
        .eq('equipment_id', equipmentId)
        .is('room_id', null)
        .eq('est_disponible', true)
        .single()

      if (checkError || !hotelEquipment) {
        return { data: null, error: 'Équipement non disponible dans cet hôtel', success: false }
      }

      const insertData: EquipmentAssignmentInsert = {
        hotel_id: hotelId,
        equipment_id: equipmentId,
        room_id: roomId,
        est_disponible: equipmentData?.est_disponible ?? true,
        est_fonctionnel: equipmentData?.est_fonctionnel ?? true,
        date_installation: equipmentData?.date_installation ?? new Date().toISOString(),
        notes: equipmentData?.notes ?? null,
        ...equipmentData
      }

      const { data, error } = await supabase
        .from('equipment_assignments')
        .insert(insertData)
        .select()
        .single()

      if (error) throw error

      // Refresh the equipments list
      await fetchRoomEquipments()

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de l\'ajout de l\'équipement à la chambre'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const removeEquipmentFromRoom = async (equipmentId: number): Promise<ApiResponse<boolean>> => {
    try {
      if (!hotelId || !roomId) {
        return { data: false, error: 'ID d\'hôtel et de chambre requis', success: false }
      }

      setError(null)

      const { error } = await supabase
        .from('equipment_assignments')
        .delete()
        .eq('hotel_id', hotelId)
        .eq('equipment_id', equipmentId)
        .eq('room_id', roomId)

      if (error) throw error

      // Refresh the equipments list
      await fetchRoomEquipments()

      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de l\'équipement de la chambre'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  const updateRoomEquipment = async (equipmentId: number, updates: Partial<EquipmentAssignmentUpdate>): Promise<ApiResponse<EquipmentAssignment>> => {
    try {
      if (!hotelId || !roomId) {
        return { data: null, error: 'ID d\'hôtel et de chambre requis', success: false }
      }

      setError(null)

      const { data, error } = await supabase
        .from('equipment_assignments')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('hotel_id', hotelId)
        .eq('equipment_id', equipmentId)
        .eq('room_id', roomId)
        .select()
        .single()

      if (error) throw error

      // Refresh the equipments list
      await fetchRoomEquipments()

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l\'équipement de la chambre'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  useEffect(() => {
    fetchRoomEquipments()
  }, [hotelId, roomId])

  // Real-time subscription with automatic reconnection
  useRealtimeSubscription({
    channelName: `room_equipment_assignments_${hotelId ?? 'none'}_${roomId ?? 'none'}`,
    table: 'equipment_assignments',
    filter: hotelId && roomId ? `hotel_id=eq.${hotelId}.and.room_id=eq.${roomId}` : undefined,
    enabled: enableRealTime && !!hotelId && !!roomId,
    onchange: useCallback(() => {
      fetchRoomEquipments()
    }, []),
  })

  return {
    equipments,
    loading,
    error,
    fetchRoomEquipments,
    addEquipmentToRoom,
    removeEquipmentFromRoom,
    updateRoomEquipment
  }
}
*/

// ====================================
// Ultra-Simplified Room Equipment Management
// ====================================

// Hook for managing room equipment IDs (using equipment_ids array field)
export const useRoomEquipmentIds = (roomId?: number, hotelId?: number) => {
  const [equipmentIds, setEquipmentIds] = useState<number[]>([])
  const [equipments, setEquipments] = useState<HotelEquipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchRoomEquipments = async () => {
    try {
      if (!roomId) {
        setEquipmentIds([])
        setEquipments([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      // Get room with equipment_ids
      const { data: roomData, error: roomError } = await supabase
        .from('rooms')
        .select('equipment_ids')
        .eq('id', roomId)
        .single()

      if (roomError) throw roomError

      const ids = roomData?.equipment_ids || []
      setEquipmentIds(ids)

      // If there are equipment IDs, fetch their details
      if (ids.length > 0) {
        const { data: equipmentData, error: equipmentError } = await supabase
          .from('hotel_equipment')
          .select('*')
          .in('id', ids)
          .eq('est_actif', true)
          .order('categorie', { ascending: true })
          .order('ordre_affichage', { ascending: true })
          .order('nom', { ascending: true })

        if (equipmentError) throw equipmentError
        setEquipments(equipmentData || [])
      } else {
        setEquipments([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des équipements')
    } finally {
      setLoading(false)
    }
  }

  const setRoomEquipments = async (newEquipmentIds: number[]): Promise<ApiResponse<boolean>> => {
    try {
      if (!roomId) {
        return { data: false, error: 'ID de chambre requis', success: false }
      }

      setError(null)

      // Update room with new equipment IDs
      const { error } = await supabase
        .from('rooms')
        .update({ equipment_ids: newEquipmentIds })
        .eq('id', roomId)

      if (error) throw error

      // Update local state
      setEquipmentIds(newEquipmentIds)
      
      // Refresh equipment details
      await fetchRoomEquipments()

      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour des équipements'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  const addEquipment = async (equipmentId: number): Promise<ApiResponse<boolean>> => {
    if (equipmentIds.includes(equipmentId)) {
      return { data: false, error: 'Équipement déjà présent', success: false }
    }
    
    return setRoomEquipments([...equipmentIds, equipmentId])
  }

  const removeEquipment = async (equipmentId: number): Promise<ApiResponse<boolean>> => {
    return setRoomEquipments(equipmentIds.filter(id => id !== equipmentId))
  }

  useEffect(() => {
    fetchRoomEquipments()
  }, [roomId])

  return {
    equipmentIds,
    equipments,
    loading,
    error,
    setRoomEquipments,
    addEquipment,
    removeEquipment,
    fetchRoomEquipments
  }
}

// ====================================
// Room Categories Management Hook
// ====================================

// Hook for room categories
export const useRoomCategories = (options?: HookOptions) => {
  const [categories, setCategories] = useState<RoomCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { enableRealTime = false } = options || {}

  const fetchCategories = async () => {
    try {
      setLoading(true)
      setError(null)

      const { data, error } = await supabaseAdmin
        .from('room_categories')
        .select('*')
        .order('name')

      if (error) throw error
      setCategories(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des catégories')
    } finally {
      setLoading(false)
    }
  }

  const createCategory = async (category: RoomCategoryInsert): Promise<ApiResponse<RoomCategory>> => {
    try {
      setError(null)
      const categoryData = {
        ...category,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabaseAdmin
        .from('room_categories')
        .insert(categoryData)
        .select()
        .single()

      if (error) throw error
      setCategories(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création de la catégorie'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateCategory = async (id: number, updates: RoomCategoryUpdate): Promise<ApiResponse<RoomCategory>> => {
    try {
      setError(null)
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      const { data, error } = await supabaseAdmin
        .from('room_categories')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error
      setCategories(prev => prev.map(cat => cat.id === id ? data : cat))
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la catégorie'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteCategory = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      setError(null)

      // Check if category is used by any rooms
      const { data: rooms, error: checkError } = await supabaseAdmin
        .from('rooms')
        .select('id')
        .eq('category_id', id)
        .limit(1)

      if (checkError) {
        console.warn('Could not check rooms before deletion:', checkError)
      } else if (rooms && rooms.length > 0) {
        throw new Error('Impossible de supprimer une catégorie utilisée par des chambres')
      }

      const { error } = await supabaseAdmin
        .from('room_categories')
        .delete()
        .eq('id', id)

      if (error) throw error
      setCategories(prev => prev.filter(cat => cat.id !== id))
      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de la catégorie'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [])

  // Real-time subscription with automatic reconnection
  useRealtimeSubscription({
    channelName: 'room_categories',
    table: 'room_categories',
    enabled: enableRealTime,
    onchange: useCallback((payload) => {
      // Real-time room category update

      switch (payload.eventType) {
        case 'INSERT':
          setCategories(prev => {
            if (!prev.some(c => c.id === (payload.new as RoomCategory).id)) {
              const newCategories = [...prev, payload.new as RoomCategory]
              return newCategories.sort((a, b) => a.name.localeCompare(b.name))
            }
            return prev
          })
          break
        case 'UPDATE':
          setCategories(prev => prev.map(category =>
            category.id === (payload.new as RoomCategory).id ? payload.new as RoomCategory : category
          ))
          break
        case 'DELETE':
          setCategories(prev => prev.filter(category => category.id !== (payload.old as RoomCategory).id))
          break
      }
    }, []),
  })

  return {
    categories,
    loading,
    error,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory
  }
}

// ====================================
// Hotel Equipment Management Hooks (Simplified)
// ====================================

// Hook for hotel equipment management (full CRUD)
export const useHotelEquipmentCRUD = (hotelId?: number, options?: HookOptions) => {
  const [equipments, setEquipments] = useState<HotelEquipment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const { enableRealTime = false } = options || {}

  const fetchEquipments = async () => {
    try {
      if (!hotelId) {
        setEquipments([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      const { data, error } = await supabaseAdmin
        .from('hotel_equipment')
        .select('*')
        .eq('hotel_id', hotelId)
        .order('categorie', { ascending: true })
        .order('ordre_affichage', { ascending: true })
        .order('nom', { ascending: true })

      if (error) throw error
      setEquipments(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des équipements')
    } finally {
      setLoading(false)
    }
  }

  const createEquipment = async (equipmentData: Omit<HotelEquipmentInsert, 'hotel_id'>): Promise<ApiResponse<HotelEquipment>> => {
    try {
      if (!hotelId) {
        return { data: null, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)
      const insertData = {
        ...equipmentData,
        hotel_id: hotelId
      }

      const { data, error } = await supabaseAdmin
        .from('hotel_equipment')
        .insert(insertData)
        .select()
        .single()

      if (error) throw error

      setEquipments(prev => [...prev, data].sort((a, b) => 
        a.categorie.localeCompare(b.categorie) || 
        a.ordre_affichage - b.ordre_affichage ||
        a.nom.localeCompare(b.nom)
      ))

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création de l\'équipement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const updateEquipment = async (id: number, updates: HotelEquipmentUpdate): Promise<ApiResponse<HotelEquipment>> => {
    try {
      setError(null)

      const { data, error } = await supabaseAdmin
        .from('hotel_equipment')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error

      setEquipments(prev => 
        prev.map(eq => eq.id === id ? data : eq).sort((a, b) => 
          a.categorie.localeCompare(b.categorie) || 
          a.ordre_affichage - b.ordre_affichage ||
          a.nom.localeCompare(b.nom)
        )
      )

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de l\'équipement'
      setError(errorMessage)
      return { data: null, error: errorMessage, success: false }
    }
  }

  const deleteEquipment = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      setError(null)

      const { error } = await supabaseAdmin
        .from('hotel_equipment')
        .delete()
        .eq('id', id)

      if (error) throw error

      setEquipments(prev => prev.filter(eq => eq.id !== id))
      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de l\'équipement'
      setError(errorMessage)
      return { data: false, error: errorMessage, success: false }
    }
  }

  useEffect(() => {
    fetchEquipments()
  }, [hotelId])

  // Real-time subscription with automatic reconnection
  useRealtimeSubscription({
    channelName: `hotel_equipment_${hotelId ?? 'none'}`,
    table: 'hotel_equipment',
    filter: hotelId ? `hotel_id=eq.${hotelId}` : undefined,
    enabled: enableRealTime && !!hotelId,
    onchange: useCallback(() => {
      fetchEquipments()
    }, []),
  })

  return {
    equipments,
    loading,
    error,
    fetchEquipments,
    createEquipment,
    updateEquipment,
    deleteEquipment
  }
}

// ====================================
// Maintenance Tasks Management Hook
// ====================================

// Hook for maintenance tasks (complete CRUD with multi-tenancy)
export const useMaintenanceTasks = (hotelId?: number, roomId?: number, options?: HookOptions) => {
  const [tasks, setTasks] = useState<MaintenanceTaskWithRelations[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hasOptimisticUpdates, setHasOptimisticUpdates] = useState(false)
  const { user } = useAuth()

  const { enableRealTime = true, autoRefresh = false, refreshInterval = 30000 } = options || {}

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      // In development mode, we allow fetching tasks without authentication
      const isDevelopment = process.env.NODE_ENV === 'development'
      
      if (!user && !isDevelopment) {
        setTasks([])
        return
      }

      // TEMP: Using admin client for development to bypass RLS issues
      const client = isDevelopment ? supabaseAdmin : supabase
      
      let query = client
        .from('maintenance_tasks')
        .select(`
          *,
          room:rooms(numero, bed_type),
          hotel:hotels(nom)
        `)
        .order('created_at', { ascending: false })
      
      // In production, filter by user_owner_id
      // In development, show all tasks or filter by hotel_id only
      if (!isDevelopment && user) {
        query = query.eq('user_owner_id', user.id)
      }

      // Filter by hotel if provided
      if (hotelId) {
        query = query.eq('hotel_id', hotelId)
      }

      // Filter by room if provided
      if (roomId) {
        query = query.eq('room_id', roomId)
      }

      const { data, error } = await query

      if (error) throw error
      
      setTasks(data || [])
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors du chargement des tâches de maintenance'
      console.error('Error fetching maintenance tasks:', err)
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }, [hotelId, roomId, user]) // Removed hasOptimisticUpdates from dependencies

  const createTask = useCallback(async (taskData: Omit<MaintenanceTaskInsert, 'user_owner_id' | 'hotel_id'>): Promise<ApiResponse<MaintenanceTask>> => {
    // Generate temporary negative ID for optimistic update
    const tempId = -Date.now()
    
    // Create optimistic task with placeholder relations
    const optimisticTask: MaintenanceTaskWithRelations = {
      id: tempId,
      ...taskData,
      hotel_id: hotelId!,
      statut: 'en_attente' as const,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      user_owner_id: user?.id || 'temp-user',
      created_by: user?.id || 'temp-user',
      // Add placeholder relations
      room: taskData.room_id ? { numero: 'Loading...', bed_type: 'simple' } : null,
      hotel: { nom: 'Loading...' }
    } as MaintenanceTaskWithRelations
    
    // Set optimistic update flag to prevent fetchTasks from overwriting
    setHasOptimisticUpdates(true)
    
    // Optimistic update - add task immediately
    setTasks(prev => [optimisticTask, ...prev])
    
    try {
      // For development: use fallback user ID if no user is authenticated
      const isDevelopment = process.env.NODE_ENV === 'development'
      const fallbackUserId = 'c8c827c4-419f-409c-a696-e6bf0856984b' // Working test user ID
      
      if (!user && !isDevelopment) {
        // Rollback optimistic update
        setTasks(prev => prev.filter(t => t.id !== tempId))
        setHasOptimisticUpdates(false)
        return { data: null, error: 'Utilisateur non authentifié', success: false }
      }

      if (!hotelId) {
        // Rollback optimistic update
        setTasks(prev => prev.filter(t => t.id !== tempId))
        setHasOptimisticUpdates(false)
        return { data: null, error: 'ID d\'hôtel requis', success: false }
      }

      setError(null)
      
      const userId = user?.id || (isDevelopment ? fallbackUserId : null)
      if (!userId) {
        // Rollback optimistic update
        setTasks(prev => prev.filter(t => t.id !== tempId))
        setHasOptimisticUpdates(false)
        return { data: null, error: 'ID utilisateur requis', success: false }
      }
      
      const insertData: MaintenanceTaskInsert = {
        ...taskData,
        hotel_id: hotelId,
        user_owner_id: userId,
        statut: 'en_attente',
        created_by: userId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }

      // TEMP: Using admin client for development to bypass RLS issues
      const client = process.env.NODE_ENV === 'development' ? supabaseAdmin : supabase
      
      const { data, error } = await client
        .from('maintenance_tasks')
        .insert(insertData)
        .select(`
          *,
          room:rooms(numero, bed_type),
          hotel:hotels(nom)
        `)
        .single()

      if (error) throw error
      
      // Replace optimistic task with real data
      setTasks(prev => prev.map(t => 
        t.id === tempId ? data : t
      ))
      
      // Clear optimistic update flag
      setHasOptimisticUpdates(false)
      
      return { data, error: null, success: true }
    } catch (err) {
      // Rollback optimistic update on error
      setTasks(prev => prev.filter(t => t.id !== tempId))
      
      // Clear optimistic update flag
      setHasOptimisticUpdates(false)
      
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création de la tâche'
      setError(errorMessage)
      console.error('Error creating maintenance task:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }, [user, hotelId])

  const updateTask = useCallback(async (id: number, updates: MaintenanceTaskUpdate): Promise<ApiResponse<MaintenanceTask>> => {
    try {
      // For development: use fallback user ID if no user is authenticated
      const isDevelopment = process.env.NODE_ENV === 'development'
      const fallbackUserId = 'c8c827c4-419f-409c-a696-e6bf0856984b'
      
      if (!user && !isDevelopment) {
        return { data: null, error: 'Utilisateur non authentifié', success: false }
      }

      setError(null)
      
      const userId = user?.id || (isDevelopment ? fallbackUserId : null)
      if (!userId) {
        return { data: null, error: 'ID utilisateur requis', success: false }
      }
      
      const updateData = {
        ...updates,
        updated_at: new Date().toISOString()
      }

      // TEMP: Using admin client for development to bypass RLS issues
      const client = process.env.NODE_ENV === 'development' ? supabaseAdmin : supabase
      
      const { data, error } = await client
        .from('maintenance_tasks')
        .update(updateData)
        .eq('id', id)
        .eq('user_owner_id', userId) // Ensure user can only update their own tasks
        .select(`
          *,
          room:rooms(numero, bed_type),
          hotel:hotels(nom)
        `)
        .single()

      if (error) throw error
      
      // Update local state optimistically
      setTasks(prev => prev.map(task => task.id === id ? data : task))
      
      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour de la tâche'
      setError(errorMessage)
      console.error('Error updating maintenance task:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }, [user])

  const deleteTask = useCallback(async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      // For development: use fallback user ID if no user is authenticated
      const isDevelopment = process.env.NODE_ENV === 'development'
      const fallbackUserId = 'c8c827c4-419f-409c-a696-e6bf0856984b'
      
      if (!user && !isDevelopment) {
        return { data: false, error: 'Utilisateur non authentifié', success: false }
      }

      setError(null)
      
      const userId = user?.id || (isDevelopment ? fallbackUserId : null)
      if (!userId) {
        return { data: false, error: 'ID utilisateur requis', success: false }
      }
      
      // TEMP: Using admin client for development to bypass RLS issues
      const client = process.env.NODE_ENV === 'development' ? supabaseAdmin : supabase
      
      const { error } = await client
        .from('maintenance_tasks')
        .delete()
        .eq('id', id)
        .eq('user_owner_id', userId) // Ensure user can only delete their own tasks

      if (error) throw error
      
      // Update local state optimistically
      setTasks(prev => prev.filter(task => task.id !== id))
      
      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression de la tâche'
      setError(errorMessage)
      console.error('Error deleting maintenance task:', err)
      return { data: false, error: errorMessage, success: false }
    }
  }, [user])

  const completeTask = useCallback(async (id: number): Promise<ApiResponse<MaintenanceTask>> => {
    return updateTask(id, { statut: 'terminee' })
  }, [updateTask])

  const cancelTask = useCallback(async (id: number): Promise<ApiResponse<MaintenanceTask>> => {
    return updateTask(id, { statut: 'annulee' })
  }, [updateTask])

  const startTask = useCallback(async (id: number): Promise<ApiResponse<MaintenanceTask>> => {
    return updateTask(id, { statut: 'en_cours' })
  }, [updateTask])

  const getTaskStatistics = () => {
    const total = tasks.length
    const enAttente = tasks.filter(t => t.statut === 'en_attente').length
    const enCours = tasks.filter(t => t.statut === 'en_cours').length
    const terminees = tasks.filter(t => t.statut === 'terminee').length
    const annulees = tasks.filter(t => t.statut === 'annulee').length
    
    const priorityStats = {
      urgente: tasks.filter(t => t.priorite === 'urgente').length,
      haute: tasks.filter(t => t.priorite === 'haute').length,
      moyenne: tasks.filter(t => t.priorite === 'moyenne').length,
      faible: tasks.filter(t => t.priorite === 'faible').length
    }

    return {
      total,
      enAttente,
      enCours,
      terminees,
      annulees,
      priorityStats
    }
  }

  const getTaskById = (id: number): MaintenanceTask | undefined => {
    return tasks.find(task => task.id === id)
  }

  const getTasksByRoom = (roomId: number): MaintenanceTask[] => {
    return tasks.filter(task => task.room_id === roomId)
  }

  const getTasksByStatus = (status: string): MaintenanceTask[] => {
    return tasks.filter(task => task.statut === status)
  }

  // Real-time subscription with automatic reconnection
  const maintenanceChannelName = hotelId
    ? `maintenance-tasks-${hotelId}`
    : `maintenance-tasks-user-${user?.id ?? 'none'}`

  useRealtimeSubscription({
    channelName: maintenanceChannelName,
    table: 'maintenance_tasks',
    filter: user
      ? (hotelId ? `hotel_id=eq.${hotelId}` : `user_owner_id=eq.${user.id}`)
      : undefined,
    enabled: enableRealTime && !!user,
    onchange: useCallback((payload) => {
      // Real-time maintenance task update

      switch (payload.eventType) {
        case 'INSERT':
          setTasks(prev => {
            const newTask = payload.new as MaintenanceTaskWithRelations
            // Check if task already exists (optimistic or real)
            const existingIndex = prev.findIndex(t =>
              // Match by real ID
              t.id === newTask.id ||
              // Or match optimistic by title (negative ID)
              (t.id < 0 && t.titre === newTask.titre)
            )

            if (existingIndex >= 0) {
              // Don't add duplicate - task already exists (optimistic or real)
              return prev
            }

            // Only add if truly new (not an optimistic update being confirmed)
            return [newTask, ...prev]
          })
          break
        case 'UPDATE':
          setTasks(prev => prev.map(task =>
            task.id === (payload.new as MaintenanceTask).id ? payload.new as MaintenanceTask : task
          ))
          break
        case 'DELETE':
          setTasks(prev => prev.filter(task => task.id !== (payload.old as MaintenanceTask).id))
          break
      }
    }, []),
  })

  // Auto-refresh removed - using real-time subscriptions instead

  // Initial fetch - only on mount and when key params change
  useEffect(() => {
    // Don't fetch if optimistic updates are in progress
    if (!hasOptimisticUpdates) {
      fetchTasks()
    }
  }, [hotelId, roomId, user?.id, hasOptimisticUpdates, fetchTasks]) // Include all dependencies

  // Force refresh event listener removed to prevent overwriting optimistic updates
  // Relying on optimistic updates and real-time WebSocket subscriptions instead

  // Global function pollution removed - using proper event system instead

  return { 
    tasks, 
    loading, 
    error, 
    fetchTasks, 
    createTask, 
    updateTask, 
    deleteTask,
    completeTask,
    cancelTask,
    startTask,
    getTaskStatistics,
    getTaskById,
    getTasksByRoom,
    getTasksByStatus
  }
}

// =============================================
// INDIVIDUS HOOKS
// =============================================

/**
 * Hook pour gérer les individus d'un usager
 */
export function useIndividus(usagerId?: number) {
  const [individus, setIndividus] = useState<IndividuRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const { user } = useAuth()

  // Récupérer les individus d'un usager
  const fetchIndividus = async (targetUsagerId?: number) => {
    if (!targetUsagerId && !usagerId) return

    const id = targetUsagerId || usagerId
    setLoading(true)
    setError(null)

    try {
      const { data, error: fetchError } = await supabase
        .from('individus')
        .select('*')
        .eq('usager_id', id)
        .order('is_chef_famille', { ascending: false })
        .order('created_at', { ascending: true })

      if (fetchError) throw fetchError

      setIndividus(data || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la récupération des individus')
      console.error('Error fetching individus:', err)
    } finally {
      setLoading(false)
    }
  }

  // Créer un nouvel individu
  const createIndividu = async (individuData: IndividuInsert): Promise<ApiResponse<IndividuRow>> => {
    try {
      const { data, error: createError } = await supabase
        .from('individus')
        .insert({
          ...individuData,
          created_by: user?.id,
          updated_by: user?.id
        })
        .select()
        .single()

      if (createError) throw createError

      // Rafraîchir la liste
      if (usagerId || individuData.usager_id) {
        await fetchIndividus(individuData.usager_id)
      }

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création'
      console.error('Error creating individu:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  // Mettre à jour un individu
  const updateIndividu = async (id: number, updates: IndividuUpdate): Promise<ApiResponse<IndividuRow>> => {
    try {
      const { data, error: updateError } = await supabase
        .from('individus')
        .update({
          ...updates,
          updated_by: user?.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select()
        .single()

      if (updateError) throw updateError

      // Rafraîchir la liste
      if (usagerId) {
        await fetchIndividus()
      }

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la mise à jour'
      console.error('Error updating individu:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  // Supprimer un individu
  const deleteIndividu = async (id: number): Promise<ApiResponse<boolean>> => {
    try {
      const { error: deleteError } = await supabase
        .from('individus')
        .delete()
        .eq('id', id)

      if (deleteError) throw deleteError

      // Rafraîchir la liste
      if (usagerId) {
        await fetchIndividus()
      }

      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la suppression'
      console.error('Error deleting individu:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  // Obtenir les statistiques des individus d'un usager
  const getIndividuStats = async (targetUsagerId?: number): Promise<ApiResponse<IndividuStats>> => {
    const id = targetUsagerId || usagerId
    if (!id) return { data: null, error: 'ID usager manquant', success: false }

    try {
      const { data, error: statsError } = await supabase
        .rpc('get_usager_individus_stats', { usager_id_param: id })
        .single()

      if (statsError) throw statsError

      return { data: data as IndividuStats, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la récupération des statistiques'
      console.error('Error getting individu stats:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  // Définir un individu comme chef de famille
  const setChefFamille = async (id: number): Promise<ApiResponse<boolean>> => {
    if (!usagerId) return { data: null, error: 'ID usager manquant', success: false }

    try {
      // D'abord, retirer le statut de chef de famille de tous les autres
      await supabase
        .from('individus')
        .update({ is_chef_famille: false })
        .eq('usager_id', usagerId)

      // Puis définir le nouveau chef de famille
      const { error: updateError } = await supabase
        .from('individus')
        .update({ 
          is_chef_famille: true,
          updated_by: user?.id,
          updated_at: new Date().toISOString()
        })
        .eq('id', id)

      if (updateError) throw updateError

      // Rafraîchir la liste
      await fetchIndividus()

      return { data: true, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la définition du chef de famille'
      console.error('Error setting chef famille:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  // Créer plusieurs individus en batch
  const createIndividusBatch = async (individusList: IndividuInsert[]): Promise<ApiResponse<IndividuRow[]>> => {
    try {
      const individuData = individusList.map(individu => ({
        ...individu,
        created_by: user?.id,
        updated_by: user?.id
      }))

      const { data, error: createError } = await supabase
        .from('individus')
        .insert(individuData)
        .select()

      if (createError) throw createError

      // Rafraîchir la liste si on a un usagerId
      if (usagerId) {
        await fetchIndividus()
      }

      return { data, error: null, success: true }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur lors de la création batch'
      console.error('Error creating individus batch:', err)
      return { data: null, error: errorMessage, success: false }
    }
  }

  // Effect pour charger les données au montage
  useEffect(() => {
    if (usagerId) {
      fetchIndividus()
    }
  }, [usagerId, user])

  return {
    individus,
    loading,
    error,
    fetchIndividus,
    createIndividu,
    updateIndividu,
    deleteIndividu,
    setChefFamille,
    getIndividuStats,
    createIndividusBatch
  }
}

