import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from './App'
import { repositorySnapshot } from './data/generated/repository'
import { formatDay } from './lib/format'
import { THEME_STORAGE_KEY } from './state/theme'

beforeEach(() => {
  window.location.hash = ''
})

afterEach(() => {
  document.title = ''
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

it('renders the Compscie learning workspace', () => {
  render(<App />)

  expect(screen.getByRole('banner', { name: /compscie/i })).toBeInTheDocument()
})

it('shows the snapshot date as its calendar day in the footer', () => {
  render(<App />)

  const day = repositorySnapshot.generatedAt.slice(0, 10)

  expect(screen.getByRole('contentinfo')).toHaveTextContent(`Snapshot ${formatDay(day)}`)
})

// jsdom has no matchMedia, so the operating system theme reads as light in these tests.
it('stores a theme that differs from the system and forgets one that matches it', async () => {
  const user = userEvent.setup()
  render(<App />)

  expect(screen.getByRole('button', { name: /switch to dark theme/i })).toHaveAttribute(
    'title',
    'Switch to dark theme',
  )
  await user.click(screen.getByRole('button', { name: /switch to dark theme/i }))

  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  expect(screen.getByRole('button', { name: /switch to light theme/i })).toHaveAttribute(
    'title',
    'Switch to light theme (follows system)',
  )

  await user.click(screen.getByRole('button', { name: /switch to light theme/i }))

  expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
})

it('returns to following the system from a stored theme that matches it', async () => {
  localStorage.setItem(THEME_STORAGE_KEY, 'light')
  const user = userEvent.setup()
  render(<App />)

  expect(document.documentElement.dataset.theme).toBe('light')
  await user.click(screen.getByRole('button', { name: /switch to dark theme/i }))
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  await user.click(screen.getByRole('button', { name: /switch to light theme/i }))

  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  expect(document.documentElement.dataset.theme).toBeUndefined()
})

it('names the document after the page and focuses its heading on navigation', async () => {
  const user = userEvent.setup()
  window.location.hash = '#/'
  render(<App />)
  expect(document.title).toBe('Today · Compscie')

  await user.click(screen.getByRole('link', { name: /knowledge map/i }))

  expect(document.title).toBe('Knowledge Map · Compscie')
  expect(screen.getByRole('heading', { level: 1, name: 'Knowledge Map' })).toHaveFocus()

  await user.click(screen.getByRole('link', { name: /^leetcode$/i }))

  expect(document.title).toBe('LeetCode · Compscie')
  expect(screen.getByRole('heading', { level: 1, name: 'LeetCode' })).toHaveFocus()
})

it('does not steal focus on first load', () => {
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

  expect(document.body).toHaveFocus()
})

it('keeps focus in place when only LeetCode filters change', async () => {
  const user = userEvent.setup()
  window.location.hash = '#/leetcode'
  render(<App />)
  const hard = within(screen.getByRole('group', { name: 'Difficulty' })).getByRole('button', { name: /hard/i })

  await user.click(hard)

  expect(hard).toHaveFocus()
})

it('shows a not-found page for unknown routes', () => {
  window.location.hash = '#/nope'
  render(<App />)

  expect(screen.getByRole('heading', { level: 1, name: /page not found/i })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /back to today/i })).toHaveAttribute('href', '#/')
  expect(document.title).toBe('Page not found · Compscie')
})

describe('the LeetCode-only scope of the hosted site', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_APP_SCOPE', 'leetcode')
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('the leetcode scope has only the LeetCode page and no primary navigation', async () => {
    const fetched = vi.fn(async (_input: RequestInfo | URL) => new Response('{}', { status: 404 }))

    vi.stubGlobal('fetch', fetched)

    const { App: ScopedApp } = await import('./App')

    render(<ScopedApp />)

    expect(await screen.findByRole('heading', { level: 1, name: /LeetCode/ })).toBeVisible()
    expect(screen.queryByRole('navigation', { name: 'Primary' })).toBeNull()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Personal data stays in this browser')
    // The hosted site has no tutor API and must not look for one.
    expect(fetched.mock.calls.filter(([url]) => String(url).includes('api/tutor'))).toEqual([])
  })

  it('serves the workspace at /leetcode too, and nothing else', async () => {
    const { App: ScopedApp } = await import('./App')

    window.location.hash = '#/leetcode'
    const first = render(<ScopedApp />)

    expect(screen.getByRole('heading', { level: 1, name: /LeetCode/ })).toBeInTheDocument()
    first.unmount()

    for (const hash of ['#/review', '#/map', '#/courses', '#/progress', '#/notes/go/channels']) {
      window.location.hash = hash
      const view = render(<ScopedApp />)

      expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Back to LeetCode' })).toHaveAttribute('href', '#/')
      view.unmount()
    }
  })

  it('the command palette offers problems and the two actions only', async () => {
    const user = userEvent.setup()
    const { App: ScopedApp } = await import('./App')

    render(<ScopedApp />)
    await user.click(screen.getByRole('button', { name: 'Search' }))

    const palette = screen.getByRole('dialog', { name: 'Search' })

    expect(within(palette).getAllByRole('option').map((option) => option.getAttribute('aria-label'))).toEqual([
      'Switch to dark theme, Action',
      'Open settings, Action',
    ])

    await user.type(within(palette).getByRole('combobox', { name: 'Search the workspace' }), 'two sum')

    const kinds = within(palette)
      .getAllByRole('option')
      .map((option) => option.getAttribute('aria-label')?.split(', ').at(-1))

    expect(kinds.length).toBeGreaterThan(0)
    expect(new Set(kinds)).toEqual(new Set(['Problem']))

    await user.clear(within(palette).getByRole('combobox', { name: 'Search the workspace' }))
    await user.type(within(palette).getByRole('combobox', { name: 'Search the workspace' }), 'channels')

    expect(within(palette).queryAllByRole('option').filter((option) => /, (Note|Topic|Section|Page)$/.test(option.getAttribute('aria-label') ?? ''))).toEqual([])
  })

  it('settings say nothing about note questions', async () => {
    const user = userEvent.setup()
    const { App: ScopedApp } = await import('./App')

    render(<ScopedApp />)
    await user.click(screen.getByRole('button', { name: /^settings$/i }))

    const dialog = screen.getByRole('dialog', { name: /settings/i })

    expect(within(dialog).getByText('0 tasks · 0 practice sessions')).toBeInTheDocument()
    expect(within(dialog).queryByText(/note questions/i)).not.toBeInTheDocument()
  })
})
