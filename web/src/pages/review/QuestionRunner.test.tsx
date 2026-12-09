import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../../App'
import { expectNoAxeViolations } from '../../test/axe'
import { stubTutorApi } from '../../test/tutor-api'

vi.mock('../../data/content', () => ({ loadNote: vi.fn(), loadSolutions: vi.fn() }))

// One real note carrying three cards: a recall card with a two-line answer, an interview card,
// and a card whose note gives no answer.
vi.mock('../../data/generated/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/generated/repository')>()
  const note = actual.repositorySnapshot.notes[0]!

  return {
    repositorySnapshot: {
      ...actual.repositorySnapshot,
      notes: [
        {
          ...note,
          cards: [
            { kind: 'recall', question: 'What does the key sort?', answer: 'Reference text.\nSecond line.' },
            { kind: 'interview', question: 'When would you change the key?', answer: 'Interview answer.' },
            { kind: 'recall', question: 'What has no answer yet?', answer: '' },
          ],
        },
      ],
    },
  }
})

describe('reference answers on note questions', () => {
  beforeEach(() => {
    localStorage.clear()
    stubTutorApi()
    window.location.hash = '#/review'
  })

  it('reveals the reference answer before grading and hides it again on the next card', async () => {
    const user = userEvent.setup()
    render(<App />)
    const runner = screen.getByRole('region', { name: 'Note questions' })

    expect(await within(runner).findByText('What does the key sort?')).toBeInTheDocument()
    expect(within(runner).getByText(/Reference text\./)).not.toBeVisible()
    expect(within(runner).queryByText('Interview')).not.toBeInTheDocument()

    const reveal = within(runner).getByRole('button', { name: 'Show answer' })

    expect(reveal).toHaveAttribute('aria-expanded', 'false')
    expect(reveal).toHaveAttribute('aria-controls', 'quiz-answer')

    await user.click(reveal)

    const answer = within(runner).getByRole('group', { name: 'Reference answer' })

    expect(answer).toBeVisible()
    expect(answer.querySelector('.quiz-answer-text')?.textContent).toBe('Reference text.\nSecond line.')
    expect(within(runner).getByRole('button', { name: 'Hide answer' })).toHaveAttribute('aria-expanded', 'true')
    await expectNoAxeViolations(runner)

    await user.click(within(runner).getByRole('button', { name: 'Got it' }))

    expect(await within(runner).findByText('When would you change the key?')).toBeInTheDocument()
    expect(within(runner).getByRole('button', { name: 'Show answer' })).toHaveAttribute('aria-expanded', 'false')
    expect(within(runner).getByText('Interview answer.')).not.toBeVisible()
  })

  it('labels interview cards and omits the button when there is no answer', async () => {
    const user = userEvent.setup()
    render(<App />)
    const runner = screen.getByRole('region', { name: 'Note questions' })

    await user.click(await within(runner).findByRole('button', { name: 'Got it' }))

    expect(await within(runner).findByText('Interview', { selector: '.badge' })).toBeInTheDocument()

    await user.click(within(runner).getByRole('button', { name: 'Shaky' }))

    expect(await within(runner).findByText('What has no answer yet?')).toBeInTheDocument()
    expect(within(runner).queryByRole('button', { name: 'Show answer' })).not.toBeInTheDocument()
    expect(within(runner).queryByRole('group', { name: 'Reference answer' })).not.toBeInTheDocument()
    expect(within(runner).getByRole('button', { name: 'Show note' })).toBeInTheDocument()
  })

  it('hides the answer again when it is toggled off', async () => {
    const user = userEvent.setup()
    render(<App />)
    const runner = screen.getByRole('region', { name: 'Note questions' })

    await user.click(await within(runner).findByRole('button', { name: 'Show answer' }))
    await user.click(within(runner).getByRole('button', { name: 'Hide answer' }))

    expect(within(runner).getByText(/Reference text\./)).not.toBeVisible()
  })
})
