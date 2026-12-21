import { useEffect, useRef, useState } from 'react'
import { students, type Profile } from './catalog'
import type { Command, Feed } from './poolTypes'

export function usePools(profile: Profile) {
  const key = [
    students.indexOf(profile.student),
    profile.campus,
    profile.gate,
    profile.hostel,
  ].join(',')
  const [feed, setFeed] = useState<Feed & { key: string }>()
  const [status, setStatus] = useState<'connecting' | 'online' | 'offline'>(
    'connecting',
  )
  const [error, fail] = useState('')
  const [pending, setPending] = useState(false)
  const locked = useRef(false)
  const [retry, refresh] = useState(0)
  const [offset, adjust] = useState(0)
  function accept(next: Feed) {
    setFeed((current) =>
      current?.key === key && current.revision > next.revision
        ? current
        : { ...next, key },
    )
  }
  useEffect(() => {
    setStatus('connecting')
    const source = new EventSource(
      '/api/pools/events?p=' + encodeURIComponent(key),
    )
    source.onmessage = (event) => {
      const next: Feed = JSON.parse(event.data)
      accept(next)
      adjust(next.now - Date.now())
      setStatus('online')
    }
    source.onerror = () => setStatus('offline')
    return () => source.close()
  }, [key, retry])
  const current = feed?.key === key ? feed : undefined
  const online = status === 'online' && !!current
  const busy = !online || pending
  async function send(action: Command, actor = profile) {
    if (locked.current || !online) return
    locked.current = true
    setPending(true)
    fail('')
    try {
      const response = await fetch('/api/pools/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: actor, action, epoch: current.epoch }),
        signal: AbortSignal.timeout(8000),
      })
      const result = await response.json()
      if (!response.ok) {
        fail(result.error || 'Unable to update this pool.')
        return
      }
      if (actor === profile) accept(result.feed)
      return result as { id: string; feed: Feed }
    } catch {
      fail('Connection interrupted. Check the lobby before retrying.')
      refresh((i) => i + 1)
    } finally {
      locked.current = false
      setPending(false)
    }
  }
  return {
    feed: current,
    offset,
    status,
    online,
    busy,
    error,
    send,
    clearError: () => fail(''),
    retry: () => refresh((i) => i + 1),
  }
}
export type PoolConnection = ReturnType<typeof usePools>
