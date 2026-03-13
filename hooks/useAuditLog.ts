import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'

// ── Types ──────────────────────────────────────────────
export interface AuditLogEntry {
  id: number
  user_id: string | null
  user_nom: string
  user_prenom: string
  user_role: string
  action: 'create' | 'update' | 'delete'
  module: string
  description: string
  details: string | null
  entity_id: string | null
  entity_label: string | null
  reservation_id: number | null
  reservation_numero: string | null
  created_at: string
}

export interface AuditLogInsert {
  action: 'create' | 'update' | 'delete'
  module: string
  description: string
  details?: string
  entity_id?: string
  entity_label?: string
  reservation_id?: number
  reservation_numero?: string
}

interface AuditLogFilters {
  action?: string
  module?: string
  user_id?: string
  search?: string
  startDate?: string
  endDate?: string
  reservation_id?: string
}

// ── Fetching hook ──────────────────────────────────────
export function useAuditLogs(filters?: AuditLogFilters) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      let query = supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500)

      if (filters?.action && filters.action !== 'all') {
        query = query.eq('action', filters.action)
      }
      if (filters?.module && filters.module !== 'all') {
        query = query.eq('module', filters.module)
      }
      if (filters?.user_id && filters.user_id !== 'all') {
        query = query.eq('user_id', filters.user_id)
      }
      if (filters?.reservation_id && filters.reservation_id !== 'all') {
        query = query.eq('reservation_id', parseInt(filters.reservation_id))
      }
      if (filters?.startDate) {
        query = query.gte('created_at', filters.startDate)
      }
      if (filters?.endDate) {
        // Add 1 day to include the end date fully
        const endDate = new Date(filters.endDate)
        endDate.setDate(endDate.getDate() + 1)
        query = query.lt('created_at', endDate.toISOString())
      }
      if (filters?.search) {
        query = query.or(
          `description.ilike.%${filters.search}%,` +
          `user_nom.ilike.%${filters.search}%,` +
          `user_prenom.ilike.%${filters.search}%,` +
          `entity_label.ilike.%${filters.search}%,` +
          `reservation_numero.ilike.%${filters.search}%`
        )
      }

      const { data, error: fetchError } = await query

      if (fetchError) {
        throw fetchError
      }

      setLogs(data || [])
    } catch (err: any) {
      console.error('Error fetching audit logs:', err)
      setError(err.message || 'Erreur lors du chargement de l\'historique')
    } finally {
      setLoading(false)
    }
  }, [filters?.action, filters?.module, filters?.user_id, filters?.search, filters?.startDate, filters?.endDate, filters?.reservation_id])

  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  return { logs, loading, error, refresh: fetchLogs }
}

// ── Logging function (callable from anywhere) ──────────
export async function logAuditEvent(entry: AuditLogInsert): Promise<void> {
  try {
    // Get current user info from auth
    const { data: { user } } = await supabase.auth.getUser()

    let userNom = ''
    let userPrenom = ''
    let userRole = ''
    let userId: string | null = null

    if (user) {
      userId = user.id
      // Try to get profile info
      const { data: profile } = await supabase
        .from('profiles')
        .select('nom, prenom, is_owner')
        .eq('id', user.id)
        .single()

      if (profile) {
        userNom = profile.nom || ''
        userPrenom = profile.prenom || ''
        userRole = profile.is_owner ? 'admin' : 'utilisateur'
      } else {
        // Fallback: use user metadata
        userNom = user.user_metadata?.nom || user.email?.split('@')[0] || 'Inconnu'
        userPrenom = user.user_metadata?.prenom || ''
        userRole = 'utilisateur'
      }
    } else {
      // No auth user (local dev without auth)
      userNom = 'Système'
      userPrenom = ''
      userRole = 'system'
    }

    const { error } = await supabase
      .from('audit_logs')
      .insert({
        user_id: userId,
        user_nom: userNom,
        user_prenom: userPrenom,
        user_role: userRole,
        action: entry.action,
        module: entry.module,
        description: entry.description,
        details: entry.details || null,
        entity_id: entry.entity_id || null,
        entity_label: entry.entity_label || null,
        reservation_id: entry.reservation_id || null,
        reservation_numero: entry.reservation_numero || null,
      })

    if (error) {
      console.error('Error logging audit event:', error)
    }
  } catch (err) {
    // Never let audit logging break the main flow
    console.error('Audit log error (non-blocking):', err)
  }
}
