import { useEffect, useRef } from 'react'

/**
 * Custom hook that wraps setInterval with automatic cleanup on unmount.
 * The interval runs while the component is mounted and the delay is not null.
 *
 * @param callback - Function to call on each interval tick
 * @param delay - Interval in milliseconds, or null to pause
 */
export function useInterval(callback: () => void, delay: number | null): void {
  const callbackRef = useRef(callback)

  // Keep callback ref up to date
  callbackRef.current = callback

  useEffect(() => {
    if (delay === null) return

    const id = setInterval(() => {
      callbackRef.current()
    }, delay)

    return () => clearInterval(id)
  }, [delay])
}
