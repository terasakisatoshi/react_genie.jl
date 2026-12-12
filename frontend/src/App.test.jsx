import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import App from './App.jsx'

const stack = { frontend: 'React', backend: 'Julia' }

test('checks the same-origin API and displays the returned stack', async () => {
  const request = vi.fn().mockResolvedValue(Response.json(stack))
  vi.stubGlobal('fetch', request)
  render(<App />)

  fireEvent.click(screen.getByRole('button', { name: 'Check connection' }))
  expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled()
  expect(request).toHaveBeenCalledWith('/api/stack', expect.objectContaining({
    mode: 'same-origin',
    redirect: 'error',
  }))

  await screen.findByText('API connected')
  expect(screen.getByText('React', { exact: true })).toBeVisible()
  expect(screen.getByText('Julia', { exact: true })).toBeVisible()
})

test.each([
  ['unavailable', () => new Response('', { status: 503 })],
  ['HTML', () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })],
  ['invalid', () => Response.json({ frontend: 'React' })],
])('shows a retryable error for an %s response', async (_, makeResponse) => {
  const request = vi.fn()
    .mockResolvedValueOnce(makeResponse())
    .mockResolvedValueOnce(Response.json(stack))
  vi.stubGlobal('fetch', request)
  render(<App />)

  fireEvent.click(screen.getByRole('button', { name: 'Check connection' }))
  expect(await screen.findByText(/could not reach the api/i)).toBeVisible()
  expect(screen.queryByText('React', { exact: true })).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Check connection' }))
  expect(await screen.findByText('API connected')).toBeVisible()
})
