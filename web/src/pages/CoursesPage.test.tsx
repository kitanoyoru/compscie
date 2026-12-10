import { render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../App'
import { demoCourse, stubTutorApi } from '../test/tutor-api'

vi.mock('../data/content', () => ({ loadNote: vi.fn(), loadSolutions: vi.fn(), loadNoteHeadings: vi.fn(async () => []) }))

beforeEach(() => {
  localStorage.clear()
})

describe('Courses', () => {
  beforeEach(() => {
    window.location.hash = '#/courses'
  })

  it('lists each course with progress and its next step', async () => {
    stubTutorApi({ courses: [demoCourse(), { ...demoCourse(), topic: 'go', title: 'Go', modules: [] }] })
    render(<App />)

    const card = await screen.findByRole('article', { name: 'Demo' })

    expect(screen.getByRole('heading', { level: 1, name: 'Courses' })).toBeInTheDocument()
    expect(card).toHaveTextContent('Explain how a sorted key lets a reader skip data.')
    expect(card).toHaveTextContent('0 of 2 modules')
    expect(card).toHaveTextContent('Lesson "Second lesson": core session.')
    expect(within(card).getByRole('link', { name: 'Demo' })).toHaveAttribute('href', '#/courses/demo')
    expect(within(card).getByRole('link', { name: 'Open the Demo course' })).toHaveAttribute('href', '#/courses/demo')
    expect(within(card).getByRole('list', { name: 'Modules of Demo' })).toHaveTextContent('First module: In progress')
    expect(screen.getByRole('article', { name: 'Go' })).toHaveTextContent('0 of 0 modules')
  })

  it('counts complete and placed-out modules as done', async () => {
    const course = demoCourse()

    stubTutorApi({
      courses: [{ ...course, modules: [{ ...course.modules[0]!, status: 'placed-out' }, { ...course.modules[1]!, status: 'complete' }] }],
    })
    render(<App />)

    expect(await screen.findByRole('article', { name: 'Demo' })).toHaveTextContent('2 of 2 modules')
  })

  it('says how a course starts when there is none', async () => {
    stubTutorApi()
    render(<App />)

    expect(await screen.findByText('No courses yet')).toBeInTheDocument()
    expect(screen.getByText('./tutor course init')).toBeInTheDocument()
  })

  it('shows the start notice when the API is unavailable', async () => {
    render(<App />)

    await waitFor(() =>
      expect(screen.getByRole('main')).toHaveTextContent('Courses need the local platform. Start it with make platform.'),
    )
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })

  it('is in the navigation', async () => {
    render(<App />)

    expect(within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('link', { name: 'Courses' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })
})

describe('one course', () => {
  beforeEach(() => {
    window.location.hash = '#/courses/demo'
  })

  it('shows modules, lesson status and note links', async () => {
    stubTutorApi({ courses: [demoCourse()] })
    render(<App />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Demo' })).toBeInTheDocument()
    expect(screen.getByText('Lesson "Second lesson": core session.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Courses', current: false })).toHaveAttribute('href', '#/courses')

    const first = screen.getByRole('region', { name: 'First module' })

    expect(first).toHaveTextContent('In progress')
    expect(first).toHaveTextContent('Predict what a query reads.')
    expect(first).toHaveTextContent('A measured comparison of two designs.')
    expect(within(first).getByRole('group', { name: 'Module exam' })).toHaveTextContent('Lab exam: not yetMock interview: not yet')

    const lessons = within(first).getByRole('list', { name: 'Lessons of First module' })
    const [closed, planned] = within(lessons).getAllByRole('listitem')

    expect(within(closed!).getByRole('link', { name: 'First lesson' })).toHaveAttribute('href', '#/notes/demo/l1')
    expect(closed).toHaveTextContent('A sorted key lets a reader skip blocks.')
    expect(closed).toHaveTextContent('Closed')
    expect(within(planned!).queryByRole('link')).not.toBeInTheDocument()
    expect(planned).toHaveTextContent('Second lesson')
    expect(planned).toHaveTextContent('Planned')

    const reading = within(first).getByRole('list', { name: 'Reading for First module' })

    expect(within(reading).getByRole('link', { name: 'Alpha' })).toHaveAttribute('href', '#/notes/demo/alpha')
    expect(reading).toHaveTextContent('labs/README.md')

    const second = screen.getByRole('region', { name: 'Second module' })

    expect(second).toHaveTextContent('Planned')
    expect(second).toHaveTextContent('No lessons yet.')
    expect(within(second).queryByRole('list', { name: /Reading/ })).not.toBeInTheDocument()
  })

  it('marks passed exam parts, and shows no exam for a module the learner placed out of', async () => {
    const course = demoCourse()

    stubTutorApi({
      courses: [
        {
          ...course,
          modules: [
            { ...course.modules[0]!, status: 'awaiting-exam', examLab: true },
            { ...course.modules[1]!, status: 'placed-out' },
          ],
        },
      ],
    })
    render(<App />)

    const first = await screen.findByRole('region', { name: 'First module' })

    expect(first).toHaveTextContent('Awaiting exam')
    expect(within(first).getByRole('group', { name: 'Module exam' })).toHaveTextContent('Lab exam: passedMock interview: not yet')

    const second = screen.getByRole('region', { name: 'Second module' })

    expect(second).toHaveTextContent('Placed out')
    expect(within(second).queryByRole('group', { name: 'Module exam' })).not.toBeInTheDocument()
  })

  it('an unknown topic is not found', async () => {
    stubTutorApi({ courses: [demoCourse()] })
    window.location.hash = '#/courses/nope'
    render(<App />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
  })

  it('shows the start notice when the API is unavailable', async () => {
    render(<App />)

    await waitFor(() =>
      expect(screen.getByRole('main')).toHaveTextContent('Courses need the local platform. Start it with make platform.'),
    )
    expect(screen.queryByRole('heading', { level: 1, name: 'Page not found' })).not.toBeInTheDocument()
  })
})

describe('Knowledge Map', () => {
  it('links a topic to its course when it has one', async () => {
    stubTutorApi({ courses: [{ ...demoCourse(), topic: 'go', title: 'Go' }] })
    window.location.hash = '#/map'
    render(<App />)

    expect(await screen.findByRole('link', { name: 'Go course' })).toHaveAttribute('href', '#/courses/go')
    expect(screen.queryByRole('link', { name: 'ClickHouse course' })).not.toBeInTheDocument()
  })
})
