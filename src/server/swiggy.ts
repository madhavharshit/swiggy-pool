import {
  parseFoodResult,
  FoodReadError,
  requestFor,
  type Action,
} from './food.ts'
import { randomBytes, createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const host = 'https://mcp.swiggy.com'
const random = () => randomBytes(32).toString('base64url')

async function post(path: string, fields: Record<string, unknown>) {
  const response = await fetch(host + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error('Swiggy returned HTTP ' + response.status)
  return response.json()
}

async function withFood<T>(token: string, run: (client: Client) => Promise<T>) {
  const client = new Client({ name: 'swiggy-pool-local', version: '0.1.0' })
  const transport = new StreamableHTTPClientTransport(new URL(host + '/food'), {
    requestInit: {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'error',
    },
  })
  try {
    await client.connect(transport, { timeout: 15000 })
    return await run(client)
  } finally {
    await client.close()
  }
}
export async function listFoodTools(token: string) {
  return withFood(token, async (client) => {
    const names: string[] = []
    let cursor: string | undefined
    do {
      const page = await client.listTools({ cursor }, { timeout: 15000 })
      names.push(...page.tools.map((t) => t.name))
      cursor = page.nextCursor
    } while (cursor)
    return names.sort()
  })
}
type Pending = {
  state: string
  verifier: string
  clientId: string
  callback: string
}
type Session = {
  expires: number
  pending?: Pending
  access?: string
  tools?: string[]
  error?: string
}

// Local developer connection, independent of simulated student identities.
export function swiggyRoutes(
  send = post,
  discover = listFoodTools,
  sessions = new Map<string, Session>(),
) {
  const clients = new Map<string, string>()
  return async function handle(req: IncomingMessage, res: ServerResponse) {
    const port = req.socket.localPort
    const origin = 'http://localhost:' + port
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    const deny = () => {
      res.writeHead(403)
      res.end('Use the local Swiggy Pool connection page.')
    }
    if (
      req.headers.host !== 'localhost:' + port ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(
        req.socket.remoteAddress ?? '',
      )
    )
      return deny()
    const url = new URL(req.url ?? '/', origin)
    const id =
      req.headers.cookie?.match(/(?:^|; *)pool_mcp=([\w-]+)/)?.[1] ?? ''
    for (const [key, entry] of sessions)
      if (entry.expires <= Date.now()) sessions.delete(key)
    const session = sessions.get(id)
    const redirect = (location = '/swiggy') => {
      res.writeHead(303, { Location: location })
      res.end()
    }
    const cookie = (value: string) =>
      res.setHeader(
        'Set-Cookie',
        'pool_mcp=' +
          value +
          '; HttpOnly; SameSite=Lax; Path=/api/swiggy; Max-Age=' +
          (value ? 3600 : 0),
      )
    if (req.method === 'GET' && url.pathname === '/status') {
      if (req.headers.origin && req.headers.origin !== origin) return deny()
      res.setHeader('Content-Type', 'application/json')
      return res.end(
        JSON.stringify({
          connected: !!session?.tools,
          tools: session?.tools ?? [],
          error: session?.error,
        }),
      )
    }
    if (req.method === 'GET' && url.pathname === '/callback') {
      const pending = session?.pending
      if (
        !session ||
        !pending ||
        url.searchParams.get('state') !== pending.state
      )
        return redirect('/swiggy?invalid=1')
      delete session.pending
      const code = url.searchParams.get('code')
      if (!code || url.searchParams.has('error')) {
        session.error = 'Sign-in was cancelled or declined.'
        return redirect()
      }
      try {
        const result = await send('/auth/token', {
          grant_type: 'authorization_code',
          code,
          code_verifier: pending.verifier,
          client_id: pending.clientId,
          redirect_uri: pending.callback,
        })
        if (typeof result.access_token !== 'string' || !result.access_token)
          throw new Error()
        const lifetime = Number(result.expires_in ?? 3600)
        if (!Number.isFinite(lifetime) || lifetime <= 0) throw new Error()
        session.expires = Date.now() + 1000 * Math.min(lifetime, 3600)
        session.tools = await discover(result.access_token)
        session.access = result.access_token
      } catch {
        session.error =
          'Could not verify the Food connection. Sign in again to retry.'
      }
      return redirect()
    }
    if (req.method !== 'POST' || req.headers.origin !== origin) return deny()
    if (url.pathname.startsWith('/read/')) {
      res.setHeader('Content-Type', 'application/json')
      function fail(status: number, reason?: string) {
        res.statusCode = status
        res.end(JSON.stringify({ reason }))
      }
      if (!session?.access || !session.tools) return fail(401)
      const action = url.pathname.slice(6) as Action
      let raw = '',
        input,
        request
      try {
        for await (const part of req) {
          raw += part
          if (raw.length > 1500) return fail(400)
        }
        input = JSON.parse(raw)
        request = requestFor(action, input)
      } catch {
        return fail(400)
      }
      if (!session.tools.includes(request.name)) return fail(403)
      try {
        const result = await withFood(session.access, (c) =>
          c.callTool(request, undefined, { timeout: 20000 }),
        )
        const safe = parseFoodResult(action, result, input)
        if (!sessions.has(id) || session.expires <= Date.now()) return fail(401)
        res.end(JSON.stringify(safe))
      } catch (error) {
        if (error instanceof FoodReadError) return fail(502, error.reason)
        const status = (error as { code?: number })?.code
        return fail(
          status === 401 ? 401 : 502,
          status === 429 ? 'limit' : 'unavailable',
        )
      }
      return
    }
    if (url.pathname === '/disconnect') {
      sessions.delete(id)
      cookie('')
      return redirect()
    }
    if (url.pathname !== '/connect') return deny()
    sessions.delete(id)
    const key = random()
    const entry: Session = { expires: Date.now() + 10 * 60 * 1000 }
    sessions.set(key, entry)
    cookie(key)
    try {
      const callback = origin + '/api/swiggy/callback'
      let clientId = clients.get(callback)
      if (!clientId) {
        const registration = await send('/auth/register', {
          client_name: 'Swiggy Pool Local Demo',
          redirect_uris: [callback],
          grant_types: ['authorization_code'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
          scope: 'mcp:tools',
        })
        if (
          typeof registration.client_id !== 'string' ||
          !registration.client_id
        )
          throw new Error()
        clientId = String(registration.client_id)
        clients.set(callback, clientId)
      }
      const verifier = random(),
        state = random()
      entry.pending = { verifier, state, clientId, callback }
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: callback,
        scope: 'mcp:tools',
        state,
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256')
          .update(verifier)
          .digest('base64url'),
      })
      return redirect(host + '/auth/authorize?' + params)
    } catch {
      entry.error =
        'Swiggy client registration failed. Check your network and retry.'
      return redirect()
    }
  }
}

// Vite reimports config modules on edits. Keep the same process-local sessions
// until their original expiry, disconnect, or process exit. Never write to disk.
export function localSwiggyRoutes() {
  const processState = globalThis as typeof globalThis & {
    swiggyPoolSessions?: Map<string, Session>
  }
  return swiggyRoutes(
    post,
    listFoodTools,
    (processState.swiggyPoolSessions ??= new Map()),
  )
}
