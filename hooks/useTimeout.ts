import { useEffect, useRef, useCallback } from 'react'

/**
 * Custom hook that wraps setTimeout with automatic cleanup on unmount.
 * Returns a tuple of [start, clear] functions.
 *
 * @param callback - Function to call after the delay
 * @param delay - Delay in milliseconds
 * @returns [start, clear] - start() begins the timeout, clear() cancels it
 */
export function useTimeout(callback: () => void, delay: number): [() => void, () => void] {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const callbackRef = useRef(callback)

  // Keep callback ref up to date
  callbackRef.current = callback

  const clear = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  const start = useCallback(() => {
    clear()
    timeoutRef.current = setTimeout(() => {
      callbackRef.current()
      timeoutRef.current = null
    }, delay)
  }, [delay, clear])

  // Cleanup on unmount
  useEffect(() => {
    return clear
  }, [clear])

  return [start, clear]
}
