import { useEffect, useRef, useState } from 'react'

/**
 * Computes remaining seconds from server-authoritative `expiresAt` and `serverNow`,
 * ignoring any drift/tampering on the student's local clock.
 * Keeps `onExpire` in a ref so parent re-renders never reset the 1s interval.
 */
export function useServerTimer({ serverNow, expiresAt, active = true, onExpire }) {
  const skewRef = useRef(0)
  const firedRef = useRef(false)
  const onExpireRef = useRef(onExpire)
  onExpireRef.current = onExpire

  const [secondsLeft, setSecondsLeft] = useState(() => {
    if (!expiresAt || !serverNow) return null
    return Math.max(0, Math.floor((new Date(expiresAt).getTime() - new Date(serverNow).getTime()) / 1000))
  })

  useEffect(() => {
    if (!serverNow || !expiresAt) return
    skewRef.current = new Date(serverNow).getTime() - Date.now()
    firedRef.current = false

    const tick = () => {
      const serverTimeNow = Date.now() + skewRef.current
      const rem = Math.max(0, Math.floor((new Date(expiresAt).getTime() - serverTimeNow) / 1000))
      setSecondsLeft(rem)
      if (rem <= 0 && active && !firedRef.current) {
        firedRef.current = true
        onExpireRef.current?.()
      }
    }

    tick()
    if (!active) return
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [serverNow, expiresAt, active])

  return secondsLeft
}

export function formatCountdown(sec) {
  if (sec == null) return '--:--'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const pad = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}
