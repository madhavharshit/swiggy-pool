import type { IncomingMessage, ServerResponse } from 'node:http'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pickup, students, type Profile } from '../catalog.ts'
import { PoolError, PoolStore, validateProfile } from './poolStore.ts'
import { catalog } from './provider.ts'
import type { RequestBody } from '../poolTypes.ts'

export async function poolApi(path?: string) {
  const folder = resolve('.pool-data')
  if (!path) mkdirSync(folder, { recursive: true })
  const store = new PoolStore(
    path ?? resolve(folder, 'campus.sqlite'),
    (await catalog()).restaurants,
  )
  const clients = new Map<ServerResponse, Profile | number>()
  let revision = store.meta().revision
  function send(res: ServerResponse, profile: Profile | number) {
    res.write(
      'data: ' +
        JSON.stringify(
          typeof profile === 'number'
            ? store.activity(profile)
            : store.feed(profile, Date.now()),
        ) +
        '\n\n',
    )
  }
  function broadcast() {
    const next = store.meta().revision
    if (revision === next) return
    revision = next
    for (const [res, profile] of clients) send(res, profile)
  }
  let cycles = 0
  const clock = setInterval(() => {
    if (!clients.size) return
    try {
      store.expire(Date.now())
      broadcast()
      if (++cycles % 15 === 0)
        for (const res of clients.keys()) res.write(': heartbeat\n\n')
    } catch {
      for (const res of clients.keys()) res.end()
    }
  }, 1000)
  clock.unref()
  function close() {
    clearInterval(clock)
    for (const res of clients.keys()) res.end()
    clients.clear()
    store.close()
  }
  async function handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader('Cache-Control', 'no-store')
    const json = (status: number, data: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    try {
      const host = req.headers.host ?? ''
      if (
        !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host) ||
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(
          req.socket.remoteAddress ?? '',
        )
      )
        return json(403, { error: 'Local demo only.' })
      const origin = 'http://' + host
      if (
        (req.headers.origin || req.method === 'POST') &&
        req.headers.origin !== origin
      )
        return json(403, { error: 'Use the local demo tab.' })
      const url = new URL(req.url ?? '/', origin)
      if (
        req.method === 'GET' &&
        ['/events', '/impact'].includes(url.pathname)
      ) {
        let viewer: Profile | number
        const now = Date.now()
        store.expire(now)
        if (url.pathname === '/impact') {
          viewer = Number(url.searchParams.get('campus'))
          store.activity(viewer)
        } else {
          const [student, campus, gate, hostel] = (
            url.searchParams.get('p') ?? ''
          )
            .split(',')
            .map(Number)
          const profile = { student: students[student], campus, gate, hostel }
          validateProfile(profile)
          store.ensure(pickup(profile), now)
          viewer = profile
        }
        broadcast()
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        })
        res.write('retry: 1500\n\n')
        send(res, viewer)
        clients.set(res, viewer)
        res.on('close', () => clients.delete(res))
        return
      }
      if (req.method !== 'POST' || url.pathname !== '/action')
        return json(404, { error: 'Invalid pool route.' })
      let raw = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 300000)
          return json(413, { error: 'Saved menu too large.' })
      }
      const body = JSON.parse(raw) as RequestBody
      if (!body?.action) throw new PoolError('Missing pool action.')
      const id = store.act(body)
      broadcast()
      json(200, { id, feed: store.feed(body.profile, Date.now()) })
    } catch (e) {
      if (res.headersSent) {
        res.end()
        return
      }
      if (e instanceof PoolError) return json(409, { error: e.message })
      if (e instanceof SyntaxError || e instanceof TypeError)
        return json(400, { error: 'Invalid pool request.' })
      json(503, { error: 'Unable to update this pool. Please retry.' })
    }
  }
  return { handle, close }
}
