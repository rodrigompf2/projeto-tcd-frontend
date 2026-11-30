import { useCallback, useEffect, useRef, useState } from 'react'
import { api, errorCode, friendlyError, purchaseFailure } from '../services/api'
import type { EventStats, LiveEvent, QueueStatus } from '../types/api'
import { useEventSocket } from './useEventSocket'

type Action = 'join' | 'leave' | 'reserve' | 'release' | 'purchase'
type Snapshot = { state: QueueStatus; deadline?: number }

export function useQueue(id: string) {
  const [current, setCurrent] = useState<Snapshot>()
  const [details, setDetails] = useState<LiveEvent>()
  const [stats, setStats] = useState<EventStats>()
  const [error, setError] = useState('')
  const [syncError, setSyncError] = useState('')
  const [detailsError, setDetailsError] = useState('')
  const [busy, setBusy] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [revision, setRevision] = useState(0)
  const locked = useRef(false)
  const mounted = useRef(false)
  const statusVersion = useRef(0)
  const statsVersion = useRef(0)
  const purchaseAttempt = useRef<{ expiresAt: string; key: string } | undefined>(undefined)
  const refresh = () => {
    setError('')
    setSyncError('')
    setRevision(value => value + 1)
  }
  const applyStatus = useCallback((state: QueueStatus) => {
    statusVersion.current++
    setCurrent({
      state,
      deadline: state.status === 'admitted' ? performance.now() + Math.max(0, state.expiresInSeconds) * 1000 : undefined,
    })
  }, [])
  const applyStats = useCallback((value: EventStats) => {
    statsVersion.current++
    setStats(value)
  }, [])
  const subscribed = useEventSocket(id, true, applyStats, applyStatus)
  const lastManualRead = useRef(0)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void api.event(id, controller.signal).then(value => {
      if (!controller.signal.aborted) {
        setDetails(value)
        setDetailsError('')
      }
    }).catch(failure => {
      if (!controller.signal.aborted) setDetailsError(friendlyError(failure))
    })
    return () => controller.abort()
  }, [id, revision])

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    if (subscribed && revision === lastManualRead.current) {
      setSyncing(false)
      setSyncError('')
      return
    }
    async function read(fallbackRead = false) {
      if (!locked.current) {
        lastManualRead.current = revision
        const statusAtRequest = statusVersion.current
        const statsAtRequest = statsVersion.current
        setSyncing(true)
        try {
          const status = api.queue(id, controller.signal).then(state => {
            if (!controller.signal.aborted && statusVersion.current === statusAtRequest) applyStatus(state)
          })
          const event = !fallbackRead ? Promise.resolve() : api.event(id, controller.signal).then(value => {
            if (!controller.signal.aborted && statsVersion.current === statsAtRequest) {
              setDetails(value)
              setDetailsError('')
              applyStats(value)
            }
          })
          const outcomes = await Promise.allSettled([status, event])
          for (const outcome of outcomes) {
            if (outcome.status === 'rejected') throw outcome.reason
          }
          if (!controller.signal.aborted && fallbackRead) setSyncError('')
        } catch (failure) {
          if (!controller.signal.aborted) setSyncError(friendlyError(failure))
        } finally {
          if (!controller.signal.aborted) setSyncing(false)
        }
      }
      if (!subscribed && !controller.signal.aborted) timer = setTimeout(() => void read(true), 4000)
    }
    setSyncing(false)
    void read()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [id, revision, subscribed, applyStatus, applyStats])

  async function act(action: Action, quantity = 1) {
    if (locked.current) return
    const state = current?.state
    if ((action === 'reserve' || action === 'release' || action === 'purchase') && state?.status !== 'admitted') return
    locked.current = true
    setBusy(true)
    setError('')
    statusVersion.current++
    const version = statusVersion.current
    try {
      if (action === 'purchase' && state?.status === 'admitted') {
        if (purchaseAttempt.current?.expiresAt !== state.expiresAt) {
          const bytes = crypto.getRandomValues(new Uint8Array(16))
          purchaseAttempt.current = { expiresAt: state.expiresAt, key: Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('') }
        }
        const { key } = purchaseAttempt.current
        for (let attempt = 0; ; attempt++) {
          try {
            const order = await api.purchase(id, key)
            if (mounted.current) applyStatus(order)
            break
          } catch (failure) {
            const result = purchaseFailure(failure)
            if (result.order) {
              const order = result.order
              if (mounted.current) applyStatus({ status: 'purchased', ...order })
              break
            }
            if (!result.retry || attempt >= 3 || !mounted.current) {
              if (!result.retry) purchaseAttempt.current = undefined
              throw failure
            }
            await new Promise(resolve => setTimeout(resolve, 1000))
            if (!mounted.current) return
          }
        }
      } else if (action === 'join') {
        const joined = await api.join(id)
        if (mounted.current && statusVersion.current === version) applyStatus(joined)
      } else if (action === 'reserve' && state?.status === 'admitted') {
        const reservation = await api.reserve(id, quantity)
        if (mounted.current && statusVersion.current === version) setCurrent({ ...current, state: { ...state, expiresAt: reservation.expiresAt, reservation: { quantity: reservation.quantity } } })
      } else if (action === 'release' && state?.status === 'admitted') {
        await api.release(id)
        if (mounted.current && statusVersion.current === version) setCurrent({ ...current, state: { ...state, reservation: null } })
      } else if (action === 'leave') {
        await api.leave(id)
        if (mounted.current) {
          const beforeRead = statusVersion.current
          const latest = await api.queue(id)
          if (mounted.current && statusVersion.current === beforeRead) applyStatus(latest)
        }
      }
    } catch (failure) {
      if (!mounted.current) return
      setError(friendlyError(failure))
      if (['window_expired', 'not_admitted', 'reservation_required', 'already_purchased'].includes(String(errorCode(failure))) || action === 'purchase') {
        const beforeRead = statusVersion.current
        try {
          const latest = await api.queue(id)
          if (mounted.current && statusVersion.current === beforeRead) applyStatus(latest)
        } catch { /* Mantém o último estado confirmado. */ }
      }
    } finally {
      locked.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const event = details && { ...details, ...stats }
  return { current, event, error: error || detailsError || syncError, busy, syncing, subscribed, refresh, act }
}
function readClock(deadline?: number, nextBatch?: string | null) {
  return {
    remaining: Math.max(0, Math.ceil(((deadline ?? 0) - performance.now()) / 1000)),
    batch: nextBatch ? Math.max(0, Math.ceil((Date.parse(nextBatch) - Date.now()) / 1000)) : 0,
  }
}

export function useClock(deadline?: number, nextBatch?: string | null) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (deadline === undefined && !nextBatch) return
    const timer = setInterval(() => setTick(value => value + 1), 250)
    return () => clearInterval(timer)
  }, [deadline, nextBatch])
  return readClock(deadline, nextBatch)
}
