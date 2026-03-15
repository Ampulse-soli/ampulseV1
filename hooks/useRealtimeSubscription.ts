import { useEffect, useRef, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
} from '@supabase/supabase-js'

// Re-export the payload type for consumers
export type { RealtimePostgresChangesPayload }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecord = { [key: string]: any }

interface UseRealtimeSubscriptionOptions {
  /** Unique channel name for this subscription */
  channelName: string
  /** Database table to listen to */
  table: string
  /** Schema (defaults to 'public') */
  schema?: string
  /** Event type to listen for (defaults to '*') */
  event?: '*' | 'INSERT' | 'UPDATE' | 'DELETE'
  /** Optional Postgres filter expression (e.g., "hotel_id=eq.5") */
  filter?: string
  /** Callback invoked on each matching change */
  onchange: (payload: RealtimePostgresChangesPayload<AnyRecord>) => void
  /** Whether the subscription is enabled (defaults to true) */
  enabled?: boolean
}

// Backoff configuration
const INITIAL_BACKOFF_MS = 1_000
const MAX_BACKOFF_MS = 30_000
const MAX_RETRIES = 10

/**
 * Wrapper hook around Supabase Realtime `postgres_changes` subscriptions.
 *
 * Features:
 * - Automatic reconnection with exponential backoff (1 s -> 30 s cap)
 * - Max retry limit (10 attempts) to avoid infinite loops
 * - Retry counter resets on successful reconnection
 * - Proper cleanup on unmount (even during a pending reconnection)
 */
export function useRealtimeSubscription(
  options: UseRealtimeSubscriptionOptions
): void {
  const {
    channelName,
    table,
    schema = 'public',
    event = '*',
    filter,
    onchange,
    enabled = true,
  } = options

  // Keep the latest callback in a ref so reconnections always call the
  // most-recent version without needing to tear down the channel.
  const callbackRef = useRef(onchange)
  callbackRef.current = onchange

  // Track whether the component is still mounted so we don't reconnect
  // after unmount.
  const mountedRef = useRef(true)

  // Store the active channel so the cleanup can always reach it.
  const channelRef = useRef<RealtimeChannel | null>(null)

  // Reconnection bookkeeping
  const retryCountRef = useRef(0)
  const backoffRef = useRef(INITIAL_BACKOFF_MS)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  // ---- core subscribe function (called initially & on reconnect) ----
  const subscribe = useCallback(() => {
    // Guard: component unmounted or retries exhausted
    if (!mountedRef.current) return
    if (retryCountRef.current >= MAX_RETRIES) {
      console.warn(
        `[useRealtimeSubscription] Max retries (${MAX_RETRIES}) reached for channel "${channelName}". Giving up.`
      )
      return
    }

    // Remove any lingering previous channel
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    // Build change filter options matching the Supabase RealtimePostgresChangesFilter type
    const changeFilter = {
      event: '*' as const,
      schema,
      table,
      ...(filter ? { filter } : {}),
    }

    const channel = supabase
      .channel(channelName)
      .on<AnyRecord>(
        'postgres_changes',
        changeFilter,
        (payload: RealtimePostgresChangesPayload<AnyRecord>) => {
          callbackRef.current(payload)
        }
      )
      .subscribe((status, err) => {
        if (!mountedRef.current) return

        if (status === 'SUBSCRIBED') {
          // Successful (re)connection - reset backoff
          retryCountRef.current = 0
          backoffRef.current = INITIAL_BACKOFF_MS
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(
            `[useRealtimeSubscription] Channel "${channelName}" ${status}` +
              (err ? `: ${String(err)}` : '') +
              `. Retry ${retryCountRef.current + 1}/${MAX_RETRIES} in ${backoffRef.current}ms`
          )

          retryCountRef.current += 1

          // Schedule reconnection with exponential backoff
          clearTimer()
          timerRef.current = setTimeout(() => {
            if (mountedRef.current) {
              subscribe()
            }
          }, backoffRef.current)

          // Double the backoff for the next attempt, capped at MAX_BACKOFF_MS
          backoffRef.current = Math.min(backoffRef.current * 2, MAX_BACKOFF_MS)
        }
      })

    channelRef.current = channel
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelName, table, schema, event, filter, clearTimer])

  useEffect(() => {
    mountedRef.current = true

    if (!enabled) return

    subscribe()

    return () => {
      mountedRef.current = false
      clearTimer()

      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, subscribe])
}
