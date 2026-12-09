import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from './App'
import { expectNoAxeViolations } from './test/axe'
import { loadPersonalState } from './state/storage'
import { seedLearningState, seededState } from './test/fixtures'
import { sampleNote } from './test/note-content'
import { sampleSolutions } from './test/solution-content'
import { demoCourse, stubTutorApi } from './test/tutor-api'

vi.mock('./data/content', () => ({
  loadSolutions: async (id: number) => sampleSolutions(id),
  loadNote: async (topic: string, slug: string) => sampleNote(`notes/${topic}/${slug}.md`),
  loadNoteHeadings: async () => [
    { topicSlug: 'go', slug: 'channels', headings: [{ id: 'hchan-struct', text: 'hchan struct' }] },
  ],
}))

describe('seeded state fixture', () => {
  it('loads through the real storage layer', () => {
    localStorage.clear()
    seedLearningState()
    expect(loadPersonalState()).toEqual(seededState())
  })
})

const ROUTES = ['#/', '#/review', '#/map', '#/leetcode', '#/notes/go/channels', '#/nope'] as const

describe.each(ROUTES)('accessibility of %s', (hash) => {
  beforeEach(() => {
    localStorage.clear()
    window.location.hash = hash
  })

  it('has no WCAG A/AA violations with empty state', async () => {
    const { container } = render(<App />)
    await expectNoAxeViolations(container)
  })

  it('has no WCAG A/AA violations with seeded state', async () => {
    seedLearningState()
    const { container } = render(<App />)
    await expectNoAxeViolations(container)
  })
})

// Views of the tutor's record, with the local platform answering.
const TUTOR_ROUTES = ['#/courses', '#/courses/demo'] as const

describe.each(TUTOR_ROUTES)('accessibility of %s', (hash) => {
  beforeEach(() => {
    localStorage.clear()
    window.location.hash = hash
  })

  it('has no WCAG A/AA violations with a record', async () => {
    stubTutorApi({ courses: [demoCourse()] })
    const { container } = render(<App />)

    expect((await screen.findAllByText(/First module/)).length).toBeGreaterThan(0)
    await expectNoAxeViolations(container)
  })

  it('has no WCAG A/AA violations without the local platform', async () => {
    const { container } = render(<App />)

    expect(await screen.findByText(/need the local platform/)).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })
})

describe('accessibility of the inline task editor', () => {
  it('has no WCAG A/AA violations while editing', async () => {
    localStorage.clear()
    window.location.hash = '#/'
    seedLearningState()
    const { container } = render(<App />)

    await userEvent.setup().click(screen.getByRole('button', { name: /edit read the go scheduler notes/i }))
    expect(screen.getByRole('form', { name: /edit read the go scheduler notes/i })).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })
})

describe('accessibility of the knowledge map concept filter', () => {
  it('has no WCAG A/AA violations with a concept selected', async () => {
    localStorage.clear()
    window.location.hash = '#/map'
    const { container } = render(<App />)

    const go = screen.getByRole('article', { name: 'Go' })
    await userEvent.setup().click(within(go).getByRole('button', { name: 'Concurrency' }))
    expect(within(go).getByRole('button', { name: 'Concurrency' })).toHaveAttribute('aria-pressed', 'true')
    await expectNoAxeViolations(container)
  })
})

describe('accessibility of the settings dialog', () => {
  it('has no WCAG A/AA violations while open', async () => {
    localStorage.clear()
    window.location.hash = '#/'
    seedLearningState()
    render(<App />)

    await userEvent.setup().click(screen.getByRole('button', { name: /^settings$/i }))
    expect(screen.getByRole('dialog', { name: /settings/i })).toBeInTheDocument()
    await expectNoAxeViolations(document.body)
  })
})

describe('accessibility of the solution viewer', () => {
  it('has no WCAG A/AA violations with the code open', async () => {
    localStorage.clear()
    window.location.hash = '#/leetcode?problem=1'
    const { container } = render(<App />)

    await userEvent.setup().click(screen.getByRole('button', { name: /show my solution/i }))
    expect(await screen.findByRole('tablist', { name: 'Solutions' })).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })
})

describe('accessibility of a note question with its note open', () => {
  it('has no WCAG A/AA violations', async () => {
    localStorage.clear()
    stubTutorApi()
    window.location.hash = '#/review'
    const { container } = render(<App />)

    await userEvent.setup().click(await screen.findByRole('button', { name: /show note/i }))
    expect(await screen.findByText('A short summary.')).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })
})

describe('accessibility of the command palette', () => {
  it('has no WCAG A/AA violations with results showing', async () => {
    localStorage.clear()
    window.location.hash = '#/'
    render(<App />)
    const user = userEvent.setup()

    await user.keyboard('{Control>}k{/Control}')
    await user.type(screen.getByRole('combobox', { name: 'Search the workspace' }), 'chan')
    expect(screen.getAllByRole('option').length).toBeGreaterThan(0)
    await expectNoAxeViolations(document.body)
  })
})
