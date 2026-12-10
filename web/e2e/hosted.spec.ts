// The site GitHub Pages serves: the LeetCode workspace only, built with VITE_APP_SCOPE=leetcode.
import { expect, test } from '@playwright/test'

import { GRADIENT_CARD, expectNoContrastIssues, expectWithinWidth, horizontalOverflow, navigate } from './helpers'

const ROUTES = ['#/', '#/leetcode'] as const

for (const width of [360, 390, 1280]) {
  for (const route of ROUTES) {
    test(`${route} fits ${width}px without horizontal scroll`, async ({ page }) => {
      await navigate(page, route, { width })
      const overflow = await horizontalOverflow(page)
      expect(overflow, `${route} at ${width}px overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(0)
    })
  }
}

for (const route of ROUTES) {
  test(`${route} is the LeetCode workspace, with no navigation to other pages`, async ({ page }) => {
    const tutorRequests: string[] = []

    page.on('request', (request) => {
      if (request.url().includes('/api/tutor')) tutorRequests.push(request.url())
    })
    await navigate(page, route, { seeded: true })

    await expect(page.getByRole('heading', { level: 1, name: /LeetCode/ })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Primary' })).toHaveCount(0)
    await expect(page.getByRole('contentinfo')).toContainText('Personal data stays in this browser')
    // The seeded practice session from the day before makes its problem due.
    await expect(page.getByText('Due for review today.')).toBeVisible()
    expect(tutorRequests).toEqual([])
  })

  test(`${route} opens the command palette with the keyboard`, async ({ page }) => {
    await navigate(page, route)
    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Search the workspace' })).toBeFocused()
  })
}

for (const route of ['#/review', '#/map', '#/courses', '#/progress', '#/notes/go/channels']) {
  test(`${route} does not exist on the hosted site`, async ({ page }) => {
    await navigate(page, route)
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to LeetCode' }).click()
    await expect(page.getByRole('heading', { level: 1, name: /LeetCode/ })).toBeVisible()
  })
}

test('the hosted site ships no notes, in the page or as files', async ({ page, request }) => {
  await navigate(page, '#/')
  await page.keyboard.press('ControlOrMeta+k')
  const dialog = page.getByRole('dialog', { name: 'Search' })

  // Pages and note sections are not offered; an empty query lists the two actions only.
  await expect(dialog.getByRole('option')).toHaveCount(2)
  await page.getByRole('combobox', { name: 'Search the workspace' }).fill('channels')
  await expect(dialog.getByRole('option', { name: /, (Note|Topic|Section|Page)$/ })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Search the workspace' }).fill('two sum')
  await expect(dialog.getByRole('option', { name: /Two Sum.*, Problem$/ }).first()).toBeVisible()

  // A built site answers a missing file with 404 or with its own page, never with note JSON.
  const response = await request.get('/compscie/content/notes/go/channels.json')

  expect(response.headers()['content-type'] ?? '').not.toContain('json')
})

for (const scheme of ['light', 'dark'] as const) {
  for (const route of ROUTES) {
    test(`${route} has no contrast issues (${scheme}, system preference)`, async ({ page }) => {
      await navigate(page, route, { scheme })
      const root = await page.evaluate(() => ({
        colorScheme: getComputedStyle(document.documentElement).colorScheme,
        dataTheme: document.documentElement.getAttribute('data-theme'),
      }))
      expect(root.dataTheme).toBeNull()
      expect(root.colorScheme).toContain(scheme)
      await expectNoContrastIssues(page, GRADIENT_CARD)
    })

    test(`${route} has no contrast issues (${scheme}, stored theme, seeded state)`, async ({ page }) => {
      // The OS preference is the opposite, so the stored key must win.
      await navigate(page, route, { scheme: scheme === 'dark' ? 'light' : 'dark', theme: scheme, seeded: true })
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
      await expectNoContrastIssues(page, GRADIENT_CARD)
    })
  }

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
    await navigate(page, '#/', { scheme, width: 360 })
    await page.keyboard.press('ControlOrMeta+k')
    const dialog = page.getByRole('dialog', { name: 'Search' })
    await expect(dialog).toBeVisible()
    await page.getByRole('combobox', { name: 'Search the workspace' }).fill('sum')
    await expect(dialog.getByRole('option').first()).toBeVisible()
    await expectWithinWidth(page, 'Search', 360)
    await expectNoContrastIssues(page, GRADIENT_CARD)
  })

  test(`settings dialog fits 360px and has no contrast issues (${scheme})`, async ({ page }) => {
    await navigate(page, '#/', { scheme, seeded: true, width: 360 })
    await page.getByRole('button', { name: 'Settings' }).click()
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
    await expectWithinWidth(page, 'Settings', 360)
    await expectNoContrastIssues(page, GRADIENT_CARD)
  })
}
