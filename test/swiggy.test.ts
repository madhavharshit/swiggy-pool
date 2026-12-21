import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { swiggyRoutes } from '../src/server/swiggy.ts'

const origin = 'http://localhost:5173'
function fixture(tools = ['example']) {
  let exchanges = 0,
    challenge = ''
  const handle = swiggyRoutes(
    async (path, fields) => {
      if (path === '/auth/register') return { client_id: 'test-app' }
      assert.equal(path, '/auth/token')
      assert.equal(
        createHash('sha256')
          .update(String(fields.code_verifier))
          .digest('base64url'),
        challenge,
      )
      assert.equal(fields.redirect_uri, origin + '/api/swiggy/callback')
      exchanges++
      return { access_token: 'fake-secret', expires_in: 60 }
    },
    async (token) => {
      assert.equal(token, 'fake-secret')
      return tools
    },
  )
  async function request(
    url: string,
    cookie = '',
    method = 'GET',
    source = origin,
  ) {
    const headers = new Map<string, string>()
    let status = 200,
      body = ''
    const response = {
      set statusCode(n: number) { status = n },
      setHeader: (k: string, v: string) => headers.set(k, v),
      writeHead: (n: number, h?: { Location: string }) => {
        status = n
        if (h) headers.set('Location', h.Location)
      },
      end: (data: string) => {
        body = data
      },
    }
    await handle(
      {
        async *[Symbol.asyncIterator]() {
          yield Buffer.from('{}')
        },
        url,
        method,
        headers: { host: 'localhost:5173', cookie, origin: source },
        socket: { localPort: 5173, remoteAddress: '127.0.0.1' },
      } as unknown as IncomingMessage,
      response as unknown as ServerResponse,
    )
    return {
      status,
      body,
      location: headers.get('Location'),
      cookie: headers.get('Set-Cookie')?.split(';')[0],
    }
  }
  async function start() {
    const response = await request('/connect', '', 'POST')
    const url = new URL(response.location!)
    assert.equal(url.origin, 'https://mcp.swiggy.com')
    challenge = url.searchParams.get('code_challenge')!
    assert.ok(challenge)
    return {
      cookie: response.cookie,
      callback: '/callback?code=demo&state=' + url.searchParams.get('state'),
    }
  }
  return { request, start, exchanges: () => exchanges }
}
test('OAuth callback is browser-bound, single-use and keeps credentials server-side', async () => {
  const f = fixture()
  const { cookie, callback } = await f.start()
  await f.request(callback)
  await f.request(callback + 'wrong', cookie)
  assert.equal(f.exchanges(), 0)
  await f.request(callback, cookie)
  await f.request(callback, cookie)
  assert.equal(f.exchanges(), 1)
  assert.deepEqual(JSON.parse((await f.request('/status', cookie)).body), {
    connected: true,
    tools: ['example'],
  })
  await f.request('/disconnect', cookie, 'POST')
  assert.equal(
    JSON.parse((await f.request('/status', cookie)).body).connected,
    false,
  )
})
test('reject cross-origin connection and handle cancellation without exchanging a code', async () => {
  const f = fixture()
  assert.equal(
    (await f.request('/connect', '', 'POST', 'https://example.org')).status,
    403,
  )
  const { cookie, callback } = await f.start()
  await f.request(callback.replace('code=demo', 'error=access_denied'), cookie)
  assert.equal(f.exchanges(), 0)
  assert.match((await f.request('/status', cookie)).body, /cancelled/)
})
test('the MCP client sends only discovered read requests and returns filtered results', async (t) => {
  const f = fixture(['get_addresses', 'place_food_order'])
  const { callback, cookie } = await f.start()
  await f.request(callback, cookie)
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    assert.equal(String(url), 'https://mcp.swiggy.com/food')
    assert.equal(
      new Headers(init.headers).get('authorization'),
      'Bearer fake-secret',
    )
    if (init.method === 'GET') return new Response(null, { status: 405 })
    const rpc = JSON.parse(String(init.body))
    if (rpc.method === 'notifications/initialized')
      return new Response(null, { status: 202 })
    const hello = {
      protocolVersion: rpc.params.protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: 'fixture', version: '1.0' },
    }
    if (rpc.method === 'tools/call') calls.push(rpc.params.name)
    const data = {
      addresses: [{ id: 'a', addressTag: 'Home', phoneNumber: 'private' }],
    }
    return Response.json({
      jsonrpc: '2.0',
      id: rpc.id,
      result:
        rpc.method === 'initialize'
          ? hello
          : { structuredContent: { success: true, data }, content: [] },
    })
  })
  assert.equal((await f.request('/read/locations', '', 'POST')).status, 401)
  assert.equal(
    (await f.request('/read/place_food_order', cookie, 'POST')).status,
    400,
  )
  const read = await f.request('/read/locations', cookie, 'POST')
  assert.equal(read.status, 200)
  assert.deepEqual(JSON.parse(read.body), {
    locations: [{ id: 'a', label: 'Home · 1' }],
  })
  assert.deepEqual(calls, ['get_addresses'])
})
