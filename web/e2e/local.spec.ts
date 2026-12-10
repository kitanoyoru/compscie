// The local platform (`make platform`): every page, served by the dev server with the tutor
// API. The API reads a temporary copy of the notes with a small fixed record (see
// `scripts/tutor/e2e-root.ts`); nothing here changes that record, so tests run in parallel.
// The one flow that writes is in `local-write.spec.ts`, which runs after this file.
import { expect, test, type Locator, type Page } from '@playwright/test'

import { GRADIENT_CARD, expectNoContrastIssues, expectWithinWidth, horizontalOverflow, navigate, type NavigateOptions } from './helpers'

interface Route {
  readonly hash: string
  /** Something the page shows only once the tutor's record has loaded; absent for pages that do not use it. */
  readonly loaded?: (page: Page) => Locator
}

const ROUTES: readonly Route[] = [
  { hash: '#/', loaded: (page) => page.getByRole('region', { name: 'Tutor proposal' }) },
  { hash: '#/review', loaded: (page) => page.getByRole('button', { name: 'Got it' }) },
  { hash: '#/courses', loaded: (page) => page.getByRole('article', { name: 'ClickHouse' }) },
  { hash: '#/courses/clickhouse', loaded: (page) => page.getByRole('list', { name: 'Modules of ClickHouse' }) },
  { hash: '#/progress', loaded: (page) => page.getByRole('region', { name: 'Weak spots' }) },
  { hash: '#/map', loaded: (page) => page.getByRole('link', { name: 'ClickHouse course' }) },
  { hash: '#/leetcode' },
  { hash: '#/notes/go/channels' },
]

async function open(page: Page, route: Route, options: NavigateOptions = {}): Promise<void> {
  await navigate(page, route.hash, options)

  if (route.loaded !== undefined) {
    await expect(route.loaded(page)).toBeVisible()
  }
}

const route = (hash: string): Route => ROUTES.find((candidate) => candidate.hash === hash)!

for (const width of [360, 390, 1280]) {
  for (const current of ROUTES) {
    test(`${current.hash} fits ${width}px without horizontal scroll`, async ({ page }) => {
      await open(page, current, { width })
      const overflow = await horizontalOverflow(page)
      expect(overflow, `${current.hash} at ${width}px overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(0)
    })
  }
}

for (const scheme of ['light', 'dark'] as const) {
  for (const current of ROUTES) {
    test(`${current.hash} has no contrast issues (${scheme}, system preference)`, async ({ page }) => {
      await open(page, current, { scheme })
      const root = await page.evaluate(() => ({
        colorScheme: getComputedStyle(document.documentElement).colorScheme,
        dataTheme: document.documentElement.getAttribute('data-theme'),
      }))
      expect(root.dataTheme).toBeNull()
      expect(root.colorScheme).toContain(scheme)
      await expectNoContrastIssues(page, GRADIENT_CARD)
    })

    test(`${current.hash} has no contrast issues (${scheme}, stored theme, seeded state)`, async ({ page }) => {
      // The OS preference is the opposite, so the stored key must win.
      await open(page, current, { scheme: scheme === 'dark' ? 'light' : 'dark', theme: scheme, seeded: true })
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
      await expectNoContrastIssues(page, GRADIENT_CARD)
    })
  }

  // The next-action card paints linear-gradient(accent-soft, surface). axe cannot sample a
  // gradient, so measure both stops flattened in turn; the interpolation lies between them.
  for (const stop of ['--accent-soft', '--surface'] as const) {
    test(`home next-action card has no contrast issues on ${stop} (${scheme})`, async ({ page }) => {
      await open(page, route('#/'), { scheme, seeded: true })
      await page.addStyleTag({ content: `.next-action { background: var(${stop}) !important; }` })
      await expect(page.locator('.next-action')).toBeVisible()
      await expectNoContrastIssues(page)
    })
  }

  test(`home has no contrast issues with a toast visible (${scheme})`, async ({ page }) => {
    await open(page, route('#/'), { scheme, seeded: true })
    await page.getByRole('button', { name: /^Complete Read the Go scheduler notes/ }).click()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    // The toast floats over the page, and text under it cannot be measured, so this measures the
    // toast itself. The page without a toast is measured by the route tests above.
    await expectNoContrastIssues(page, { within: '.toast-region' })
  })

  test(`a rendered note with tables and code has no contrast issues (${scheme})`, async ({ page }) => {
    await navigate(page, '#/notes/go/channels', { scheme })
    await expect(page.locator('.prose .table-scroll').first()).toBeVisible()
    await expect(page.locator('.prose .code-block pre').first()).toBeVisible()
    await expectNoContrastIssues(page)
  })

  test(`a note question with its answer and note open has no contrast issues (${scheme})`, async ({ page }) => {
    await open(page, route('#/review'), { scheme })
    await page.getByRole('button', { name: 'Show answer' }).click()
    await expect(page.getByRole('group', { name: 'Reference answer' })).toBeVisible()
    await page.getByRole('button', { name: 'Show note' }).click()
    await expect(page.locator('.quiz-note .prose h2').first()).toBeVisible()
    await expectNoContrastIssues(page)
  })

  test(`every solution tab of Two Sum has no contrast issues (${scheme})`, async ({ page }) => {
    await navigate(page, '#/leetcode?problem=1', { scheme })
    await page.getByRole('button', { name: 'Show my solution' }).click()
    const tabs = page.getByRole('tablist', { name: 'Solutions' }).getByRole('tab')
    await expect(tabs.first()).toBeVisible()

    const count = await tabs.count()
    expect(count).toBeGreaterThan(1)
    for (let index = 0; index < count; index += 1) {
      await tabs.nth(index).click()
      await expect(page.locator('.code-block pre')).toBeVisible()
      await expectNoContrastIssues(page)
    }
  })

  test(`command palette fits 360px and has no contrast issues (${scheme})`, async ({ page }) => {
    await open(page, route('#/'), { scheme, width: 360 })
    await page.keyboard.press('ControlOrMeta+k')
    const dialog = page.getByRole('dialog', { name: 'Search' })
    await expect(dialog).toBeVisible()
    await page.getByRole('combobox', { name: 'Search the workspace' }).fill('chan')
    await expect(dialog.getByRole('option').first()).toBeVisible()
    await expectWithinWidth(page, 'Search', 360)
    await expectNoContrastIssues(page, GRADIENT_CARD)
  })

  test(`settings dialog fits 360px and has no contrast issues (${scheme})`, async ({ page }) => {
    await open(page, route('#/'), { scheme, seeded: true, width: 360 })
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
    await expectWithinWidth(page, 'Settings', 360)
    await expectNoContrastIssues(page, GRADIENT_CARD)
  })
}

test('a rendered note fits 360px: tables and code scroll inside their own boxes', async ({ page }) => {
  await navigate(page, '#/notes/clickhouse/partitioning', { width: 360 })
  await expect(page.locator('.prose .table-scroll').first()).toBeVisible()
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
})

for (const current of ROUTES) {
  test(`${current.hash} opens the command palette with the keyboard`, async ({ page }) => {
    await navigate(page, current.hash)
    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Search the workspace' })).toBeFocused()
  })
}

// Each width sits at an edge of a header layout: icons only, labels on a row of their own, one
// compact row without the brand text, one row with everything. How wide the labels are depends on
// the system font, so each edge is also checked with a wide one: the fallback font of a Linux
// machine needs about a tenth more room than the macOS font.
const WIDE_FONT = '* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }'

for (const font of ['system', 'wide'] as const) {
  for (const width of [360, 831, 832, 1023, 1024, 1279, 1280, 1440]) {
    test(`the header and its six navigation items fit ${width}px (${font} font)`, async ({ page }) => {
      await open(page, route('#/'), { seeded: true, width })

      if (font === 'wide') {
        await page.addStyleTag({ content: WIDE_FONT })
      }

      const nav = page.getByRole('navigation', { name: 'Primary' })

      await expect(nav.getByRole('link')).toHaveCount(6)
      await expect(nav.getByRole('link', { name: 'Knowledge Map' })).toBeVisible()

      const overflow = await page.evaluate(() => {
        const element = document.querySelector<HTMLElement>('.app-nav')!
        const inner = document.querySelector<HTMLElement>('.app-header-inner')!
        const last = element.querySelector<HTMLElement>('a:last-child')!
        const actions = document.querySelector<HTMLElement>('.header-actions')!

        return {
          page: document.documentElement.scrollWidth - window.innerWidth,
          nav: element.scrollWidth - element.clientWidth,
          lastLink: Math.round(last.getBoundingClientRect().right - element.getBoundingClientRect().right),
          // The buttons on the right must stay inside the header's padding box.
          actions: Math.round(actions.getBoundingClientRect().right - (inner.getBoundingClientRect().right - parseFloat(getComputedStyle(inner).paddingRight))),
          // Nothing in the header may wrap onto a second line of text.
          wrapped: Array.from(document.querySelectorAll<HTMLElement>('.app-nav a, .brand-name, .brand-tagline, .search-button')).filter(
            (item) => item.getBoundingClientRect().height > 44,
          ).length,
        }
      })

      expect(overflow.page).toBeLessThanOrEqual(0)
      expect(overflow.nav).toBeLessThanOrEqual(0)
      expect(overflow.lastLink).toBeLessThanOrEqual(0)
      expect(overflow.actions).toBeLessThanOrEqual(0)
      expect(overflow.wrapped).toBe(0)
    })
  }
}

test('the record of the temporary repository reaches every view', async ({ page }) => {
  // Today: the proposal and the due count come from the API. Two cards are due on the pinned day:
  // the shaky answer of two days before, and the card of the weak spot.
  await open(page, route('#/'))
  await expect(page.getByRole('region', { name: 'Tutor proposal' })).toContainText('Open an agent in this repository and say: continue')
  await expect(page.getByRole('link', { name: 'Review, 2 due' })).toBeVisible()

  const nav = page.getByRole('navigation', { name: 'Primary' })

  await nav.getByRole('link', { name: /^Review/ }).click()
  await expect(page.getByRole('region', { name: 'Note questions' })).toContainText('2 questions due')

  await nav.getByRole('link', { name: 'Courses' }).click()
  await expect(page.getByRole('article', { name: 'ClickHouse' })).toContainText(/\d+ of \d+ modules/)
  await page.getByRole('link', { name: 'Open the ClickHouse course' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'ClickHouse' })).toBeVisible()
  // The one lesson the record closes, linked to its note.
  await expect(page.locator('.lesson-list .badge[data-status="good"]')).toHaveCount(1)

  await nav.getByRole('link', { name: 'Progress' }).click()
  const weak = page.getByRole('region', { name: 'Weak spots' })

  await expect(weak).toContainText('Browser suite: explained the mechanism, but not when it stops applying.')
  await expect(weak).toContainText('Shaky card')
  await expect(page.getByRole('region', { name: 'Open questions' })).toContainText('Browser suite: what changes when the data no longer fits in memory?')

  const sessions = page.getByRole('list', { name: 'Sessions, newest first' }).getByRole('listitem')

  await expect(sessions).toHaveCount(2)
  await expect(sessions.first()).toContainText('Nov 18')
  await expect(sessions.first()).toContainText('Claude Code')
  await expect(sessions.nth(1)).toContainText('Warm-up 1/3')
  await expect(sessions.nth(1)).toContainText('Hand-off Browser suite: start with the weak spot, then the next planned lesson.')
})

test('knowledge-map concept rows contain their content at 360px', async ({ page }) => {
  await navigate(page, '#/map', { width: 360 })

  // Each li is a fixed 36px row. Content overflows if the button's rendered box or
  // scroll height exceeds the row's, so check both the li and its descendants.
  const rows = page.locator('.fan-concepts li')
  expect(await rows.count()).toBeGreaterThan(0)
  const overflowing = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('.fan-concepts li')).flatMap((li) => {
      const row = li.getBoundingClientRect()
      const control = li.querySelector<HTMLElement>('button, a')
      const box = control?.getBoundingClientRect()
      const problems: string[] = []
      if (li.scrollHeight > li.clientHeight + 1) problems.push(`li scrollHeight ${li.scrollHeight} > ${li.clientHeight}`)
      if (control && control.scrollHeight > control.clientHeight + 1) problems.push(`control scrollHeight ${control.scrollHeight} > ${control.clientHeight}`)
      if (box && (box.top < row.top - 1 || box.bottom > row.bottom + 1)) problems.push(`control box ${box.height} outside row ${row.height}`)
      return problems.length ? [`${(li.textContent ?? '').trim()}: ${problems.join('; ')}`] : []
    }),
  )
  expect(overflowing).toEqual([])
})
