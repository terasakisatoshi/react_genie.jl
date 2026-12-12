import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import App from './App.jsx'

const stack = { frontend: 'React', backend: 'Julia' }
const checkButton = () => screen.getByRole('button', { name: 'Check connection' })

test('starts with an enabled button and no API result', () => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  render(<App />)

  expect(screen.getByRole('status')).toHaveTextContent('Ready to check')
  expect(screen.getAllByText('—')).toHaveLength(2)
  expect(checkButton()).toBeEnabled()
  expect(request).not.toHaveBeenCalled()
})

test('runs one same-origin request while loading and displays the returned stack', async () => {
  const pending = Promise.withResolvers()
  const request = vi.fn().mockReturnValue(pending.promise)
  vi.stubGlobal('fetch', request)
  render(<App />)

  fireEvent.click(checkButton())
  const busyButton = screen.getByRole('button', { name: 'Checking…' })
  expect(busyButton).toBeDisabled()
  expect(screen.getByRole('status')).toHaveTextContent('Checking the API')
  fireEvent.click(busyButton)
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith('/api/stack', expect.objectContaining({
    headers: { Accept: 'application/json' },
    mode: 'same-origin',
    redirect: 'error',
  }))

  pending.resolve(Response.json(stack, {
    headers: { 'Content-Type': 'Application/JSON; charset=utf-8' },
  }))

  await screen.findByText('API connected')
  expect(screen.getByText('React', { exact: true })).toBeVisible()
  expect(screen.getByText('Julia', { exact: true })).toBeVisible()
  expect(checkButton()).toBeEnabled()
})

test.each([
  ['non-success HTTP status', () => Response.json(stack, { status: 503 })],
  ['wrong media type', () => Response.json(stack, { headers: { 'Content-Type': 'text/html' } })],
  ['missing media type', () => new Response(new TextEncoder().encode(JSON.stringify(stack)))],
  ['malformed JSON', () => new Response('{', { headers: { 'Content-Type': 'application/json' } })],
  ['null JSON', () => Response.json(null)],
  ['missing backend field', () => Response.json({ frontend: 'React' })],
  ['non-string frontend field', () => Response.json({ ...stack, frontend: 42 })],
])('shows an error for a response with %s', async (_, makeResponse) => {
  const request = vi.fn().mockResolvedValue(makeResponse())
  vi.stubGlobal('fetch', request)
  render(<App />)

  fireEvent.click(checkButton())

  expect(await screen.findByText(/could not reach the api/i)).toBeVisible()
  expect(screen.getAllByText('—')).toHaveLength(2)
  expect(checkButton()).toBeEnabled()
})

test('lets the user retry a failed fetch', async () => {
  const request = vi.fn()
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(Response.json(stack))
  vi.stubGlobal('fetch', request)
  render(<App />)

  fireEvent.click(checkButton())
  expect(await screen.findByText(/could not reach the api/i)).toBeVisible()

  fireEvent.click(checkButton())
  await screen.findByText('API connected')
  expect(request).toHaveBeenCalledTimes(2)
  expect(screen.getByText('React', { exact: true })).toBeVisible()
  expect(screen.getByText('Julia', { exact: true })).toBeVisible()
})

test('sets a request deadline and lets the user retry after it expires', async () => {
  const controller = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal)
  const expired = Promise.withResolvers()
  controller.signal.addEventListener('abort', () => expired.reject(controller.signal.reason), { once: true })
  const request = vi.fn()
    .mockReturnValueOnce(expired.promise)
    .mockResolvedValueOnce(Response.json(stack))
  vi.stubGlobal('fetch', request)
  render(<App />)

  fireEvent.click(checkButton())
  expect(timeout).toHaveBeenCalledWith(10_000)
  expect(request).toHaveBeenCalledWith('/api/stack', expect.objectContaining({ signal: controller.signal }))

  controller.abort(new DOMException('The request timed out', 'TimeoutError'))
  expect(await screen.findByText(/could not reach the api/i)).toBeVisible()

  timeout.mockRestore()
  fireEvent.click(checkButton())
  await screen.findByText('API connected')
})

test('clears the previous result during a new check and keeps it cleared after failure', async () => {
  const pending = Promise.withResolvers()
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json(stack))
    .mockReturnValueOnce(pending.promise)
  vi.stubGlobal('fetch', request)
  render(<App />)

  fireEvent.click(checkButton())
  await screen.findByText('API connected')
  expect(screen.getByText('Julia', { exact: true })).toBeVisible()

  fireEvent.click(checkButton())
  expect(screen.getByRole('status')).toHaveTextContent('Checking the API')
  expect(screen.getAllByText('—')).toHaveLength(2)
  pending.reject(new TypeError('Failed to fetch'))

  expect(await screen.findByText(/could not reach the api/i)).toBeVisible()
  expect(screen.getAllByText('—')).toHaveLength(2)
})
