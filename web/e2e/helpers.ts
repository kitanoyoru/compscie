// Shared by the two browser suites: `hosted.spec.ts` (the built LeetCode-only site) and
// `local.spec.ts` (the local platform on the dev server).
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'

import { expect, type Page } from '@playwright/test'

const AXE_PATH = createRequire(import.meta.url).resolve('axe-core')
const STORAGE_KEY = 'compscie.learning-platform.v1'

/**
 * The repository the local suite's dev server serves through the tutor API: a temporary copy of
 * the notes with a small fixed record, built by `scripts/tutor/e2e-root.ts` before the server starts.
 */
export const LOCAL_ROOT = path.join(os.tmpdir(), 'compscie-e2e-root')

/** The instant every page's clock is pinned to. The local dev server's API uses the same one. */
export const NOW = '2026-11-19T18:00:00Z'

const SEEDED_STATE = {
  version: 1,
  tasks: [
    { id: 'task-open', title: 'Read the Go scheduler notes', topicId: 'go', estimatedMinutes: 30, status: 'open', createdAt: '2026-11-16T09:00:00.000Z' },
    { id: 'task-deferred', title: 'Review ClickHouse merge trees', topicId: 'clickhouse', estimatedMinutes: 45, status: 'deferred', createdAt: '2026-11-17T09:00:00.000Z' },
    { id: 'task-completed', title: 'Finish the Go channels lab', topicId: 'go', estimatedMinutes: 20, status: 'completed', createdAt: '2026-11-18T09:00:00.000Z', completedAt: '2026-11-19T10:00:00.000Z' },
  ],
  sessions: [
    { problemId: 1, startedAt: '2026-11-18T12:00:00.000Z', endedAt: '2026-11-18T12:40:00.000Z', outcome: 'needs-review', reflection: 'Missed the edge case with empty input.' },
    { problemId: 2, startedAt: '2026-11-19T12:00:00.000Z', endedAt: '2026-11-19T12:25:00.000Z', outcome: 'success' },
  ],
}

/** Covered by the flattened per-stop tests below. */
export const GRADIENT_CARD: ContrastOptions = { ignoreIncompleteWithin: ['.next-action'] }

export type Scheme = 'light' | 'dark'

export interface NavigateOptions {
  readonly scheme?: Scheme
  /** Stored theme preference; when omitted the app follows the emulated OS scheme. */
  readonly theme?: Scheme
  readonly seeded?: boolean
  readonly width?: number
}

/** Single entry point for every test: pins clock, color scheme, storage and viewport. */
export async function navigate(page: Page, route: string, options: NavigateOptions = {}): Promise<void> {
  const { scheme = 'light', theme, seeded = false, width } = options
  if (width !== undefined) await page.setViewportSize({ width, height: 800 })
  await page.emulateMedia({ colorScheme: scheme })
  await page.clock.install({ time: new Date(NOW) })
  if (theme) await page.addInitScript((value) => localStorage.setItem('compscie.theme', value), theme)
  if (seeded) {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key as string, value as string),
      [STORAGE_KEY, JSON.stringify(SEEDED_STATE)],
    )
  }
  await page.goto(`/compscie/${route}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/**
 * axe reports nodes it cannot measure as `incomplete`, which would otherwise pass silently,
 * so any unmeasurable contrast result fails the test unless it lies within `ignoreIncompleteWithin`
 * (stable selectors only, never generated ids). The only user is the gradient card, whose two
 * gradient stops are measured separately by flattening it.
 */
export interface ContrastOptions {
  readonly ignoreIncompleteWithin?: readonly string[]
  /** Measure this part of the page only (a selector); the default is the whole document. */
  readonly within?: string
}

export async function expectNoContrastIssues(page: Page, { ignoreIncompleteWithin = [], within }: ContrastOptions = {}): Promise<void> {
  // select.input draws only a small chevron image at its right edge (the text sits on a solid
  // background-color), but axe treats any background-image as unmeasurable. Drop the chevron so
  // the select's text is actually measured; the chevron is a non-text graphic.
  await page.addStyleTag({ content: 'select.input { background-image: none !important; }' })
  await page.addScriptTag({ path: AXE_PATH })
  const { violations, incomplete, measured } = await page.evaluate(async ({ ignore, scope }) => {
    type Rule = { nodes: Array<{ target: unknown[]; element?: Element; any: Array<{ data: unknown; message: string }> }> }
    type Results = { violations: Rule[]; incomplete: Rule[]; passes: Rule[] }
    const axe = (window as unknown as { axe: { run: (ctx: Document | Element, opts: object) => Promise<Results> } }).axe
    const context = scope === null ? document : document.querySelector(scope)

    if (context === null) {
      throw new Error(`Nothing matches ${scope}`)
    }

    const results = await axe.run(context, { runOnly: { type: 'rule', values: ['color-contrast'] }, elementRef: true })
    const flatten = (rules: Rule[], skipIgnored: boolean) =>
      rules.flatMap((rule) =>
        rule.nodes
          .filter((node) => !(skipIgnored && ignore.some((selector) => node.element?.closest(selector))))
          .map((node) => ({
            target: node.target.join(' '),
            message: node.any.map((check) => check.message).join(' | '),
            data: node.any.map((check) => check.data),
          })),
      )
    return {
      violations: flatten(results.violations, false),
      incomplete: flatten(results.incomplete, true),
      measured: results.passes.reduce((sum, rule) => sum + rule.nodes.length, 0),
    }
  }, { ignore: [...ignoreIncompleteWithin], scope: within ?? null })

  // A scoped check that measured nothing would pass without having looked at anything.
  expect(measured + violations.length, 'no text was measured').toBeGreaterThan(0)
  expect(violations, `contrast violations:\n${JSON.stringify(violations, null, 2)}`).toEqual([])
  expect(incomplete, `unmeasurable (incomplete) contrast results:\n${JSON.stringify(incomplete, null, 2)}`).toEqual([])
}


/** How far the page is wider than the window; zero or less means no horizontal scroll. */
export function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

/** Asserts a dialog sits inside a window of the given width. */
export async function expectWithinWidth(page: Page, name: string, width: number): Promise<void> {
  const box = await page.getByRole('dialog', { name }).boundingBox()

  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(width)
}
