import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { accessToken, apiBase, renewSession } from '../services/api'
import type { EventStats, QueueStatus } from '../types/api'

type StatusMessage = QueueStatus & { eventId: string }
type Ack = { ok: true; stats: EventStats; status: QueueStatus | null } | { ok: false; error: string }

export function useEventSocket(id: string, authenticated: boolean, onStats: (stats: EventStats) => void, onStatus?: (status: QueueStatus) => void) {
  const [subscribed, setSubscribed] = useState(false)
  useEffect(() => {
    const base = new URL(apiBase || '/', window.location.origin)
    let token: string | undefined
    let disposed = false
    let renewing = false
    let failedToken: string | undefined
    let subscribeTimer: ReturnType<typeof setTimeout> | undefined
    const socket = io(base.origin + '/queue', {
      path: base.pathname.replace(/\/+$/, '') + '/socket.io',
      autoConnect: false,
      auth: callback => {
        token = authenticated ? accessToken() : undefined
        callback({ token })
      },
    })
    async function reauthenticate() {
      if (!token || renewing || token === failedToken) return
      renewing = true
      const previous = token
      try {
        if (await renewSession(previous) && !disposed) {
          failedToken = accessToken()
          socket.connect()
        }
      } catch { /* O serviço de sessão informa o encerramento. */ }
      finally { renewing = false }
    }
    socket.on('event:stats', (stats: EventStats) => {
      if (stats.eventId === id) onStats(stats)
    })
    socket.on('queue:status', (message: StatusMessage) => {
      if (authenticated && message.eventId === id) onStatus?.(message)
    })
    socket.on('connect', () => {
      failedToken = undefined
      const connection = socket.id
      function subscribe() {
        socket.timeout(5000).emit('queue:subscribe', { eventId: id }, (error: Error | null, ack?: Ack) => {
          if (disposed || !socket.connected || socket.id !== connection) return
          if (error) {
            subscribeTimer = setTimeout(subscribe, 4000)
            return
          }
          if (!ack?.ok) return
          onStats(ack.stats)
          if (authenticated && ack.status) onStatus?.(ack.status)
          setSubscribed(true)
        })
      }
      subscribe()
    })
    socket.on('disconnect', () => {
      clearTimeout(subscribeTimer)
      if (!disposed) setSubscribed(false)
    })
    socket.on('auth:expired', () => void reauthenticate())
    socket.on('connect_error', error => {
      if (['invalid_or_expired_token', 'invalid_token_type'].includes(error.message)) void reauthenticate()
    })
    socket.connect()
    return () => {
      disposed = true
      clearTimeout(subscribeTimer)
      if (socket.connected) socket.emit('queue:unsubscribe', { eventId: id })
      socket.disconnect()
      setSubscribed(false)
    }
  }, [id, authenticated, onStats, onStatus])
  return subscribed
}
