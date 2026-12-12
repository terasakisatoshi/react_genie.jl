import { useState } from 'react'
import './App.css'

export default function App() {
  const [stack, setStack] = useState(null)
  const [status, setStatus] = useState('idle')

  async function checkConnection() {
    setStatus('loading')
    setStack(null)

    try {
      const response = await fetch('/api/stack', {
        headers: { Accept: 'application/json' },
        mode: 'same-origin',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      })
      const mediaType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
      if (!response.ok || mediaType !== 'application/json') {
        throw new Error('Expected a successful JSON response')
      }

      const data = await response.json()
      if (typeof data?.frontend !== 'string' || typeof data?.backend !== 'string') {
        throw new Error('Unexpected stack response')
      }

      setStack(data)
      setStatus('success')
    } catch {
      setStatus('error')
    }
  }

  const statusText = {
    idle: 'Ready to check',
    loading: 'Checking the API…',
    success: 'API connected',
    error: 'Could not reach the API. Start Genie and try again.',
  }[status]

  return (
    <main className="page">
      <header>
        <h1>React + Genie.jl</h1>
        <p>Check that the React frontend can reach the Julia API.</p>
      </header>

      <section className="connection" aria-labelledby="connection-title">
        <div className="connection-heading">
          <h2 id="connection-title">API connection</h2>
          <code>GET /api/stack</code>
        </div>
        <dl>
          <div>
            <dt>Frontend</dt>
            <dd>{stack?.frontend ?? '—'}</dd>
          </div>
          <div>
            <dt>Backend</dt>
            <dd>{stack?.backend ?? '—'}</dd>
          </div>
        </dl>
        <div className="actions">
          <button type="button" disabled={status === 'loading'} onClick={checkConnection}>
            {status === 'loading' ? 'Checking…' : 'Check connection'}
          </button>
          <p className="status" data-state={status} role="status">{statusText}</p>
        </div>
      </section>
    </main>
  )
}
