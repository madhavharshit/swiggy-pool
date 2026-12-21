import { useState, useEffect } from 'react'
import { ArrowRight, ShieldCheck } from 'lucide-react'

type Status = { connected: boolean; tools: string[]; error?: string }
export function Connection() {
  const [status, set] = useState<Status | null>()
  const [waiting, busy] = useState(false)
  function checkStatus() {
    set(undefined)
    fetch('/api/swiggy/status', {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    })
      .then(async (r) => {
        if (!r.ok) throw Error()
        const data = await r.json()
        if (typeof data?.connected !== 'boolean' ||
            !Array.isArray(data.tools) ||
            !data.tools.every((tool: unknown) => typeof tool === 'string') ||
            (data.error != null && typeof data.error !== 'string')) throw Error()
        set(data)
      })
      .catch(() => set(null))
  }
  useEffect(checkStatus, [])
  const connected = status?.connected
  const invalid = new URLSearchParams(location.search).has('invalid')
  return (
    <main className="wrap">
      <section className="narrow">
        <a href="/" className="brand" style={{ textDecoration: 'none' }}>
          <img src="/pin.svg" alt="" />
          Swiggy<span>Pool</span>
        </a>
        <div className="notice">
          <div className="eyebrow">
            <ShieldCheck size={18} /> LOCAL DEVELOPER SETUP
          </div>
          <h2 style={{ marginTop: 12 }}>Swiggy Food MCP</h2>
          {status === null ? (
            <>
              <p role="alert">Couldn’t check your Swiggy connection. You can still use the campus demo.</p>
              <button className="primary full" onClick={checkStatus}>Try again</button>
              <a className="secondary full" href="/">Open campus demo</a>
            </>
          ) : !status ? (
            <p role="status">Checking connection…</p>
          ) : (
            <>
              {invalid && (
                <p className="red">
                  This sign-in has expired or belongs to another browser. Start
                  again here.
                </p>
              )}
              {status.error && (
                <p role="alert" className="red">
                  {status.error}
                </p>
              )}
              {connected ? (
                <>
                  <p className="green">
                    Connected · {status.tools.length} tools discovered
                  </p>
                  <a
                    className="primary full"
                    style={{ textDecoration: 'none' }}
                    href="/live"
                  >
                    Browse live food <ArrowRight />
                  </a>
                  <ul className="toolNames">
                    {status.tools.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <p>
                    Disconnecting clears this local session. It does not revoke
                    access at Swiggy.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Sign in with your Swiggy phone number and OTP on Swiggy’s
                    own page. Review the permissions before approving.
                  </p>
                  <p>
                    Swiggy’s tools permission can include ordering. Setup lists
                    tools. Live food reads location labels, menus, offers and
                    cart details when requested. It cannot change your cart or
                    place orders.
                  </p>
                </>
              )}
              <form
                action={'/api/swiggy/' + (connected ? 'disconnect' : 'connect')}
                method="post"
                onSubmit={() => busy(true)}
              >
                <button className="primary full" disabled={waiting}>
                  {waiting
                    ? 'Please wait…'
                    : connected
                      ? 'Disconnect locally'
                      : 'Connect Swiggy Food'}{' '}
                  <ArrowRight />
                </button>
              </form>
            </>
          )}
        </div>
        <p className="muted">
          Your local session lasts up to one hour or until the server restarts.
          Live food uses your account. Campus pools use demo data.
        </p>
      </section>
    </main>
  )
}
