import assert from 'node:assert/strict'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { test } from 'node:test'

import { tempRepo } from './testing.ts'
import { CHANGED_EVENT, tutorPlugin } from './vite-plugin.ts'

/** The part of a Vite dev server the plugin touches. */
function fakeServer(root: string) {
  const mounted: [string, unknown][] = []
  const watched: string[] = []
  const sent: string[] = []
  const listeners: ((event: string, file: string) => void)[] = []

  return {
    mounted,
    watched,
    sent,
    change: (file: string) => listeners.forEach((listener) => listener('change', file)),
    server: {
      config: { base: '/compscie/', root },
      middlewares: { use: (route: string, handler: unknown) => mounted.push([route, handler]) },
      watcher: { add: (target: string) => watched.push(target), on: (_name: string, listener: (event: string, file: string) => void) => listeners.push(listener) },
      ws: { send: (name: string) => sent.push(name) },
    },
  }
}

test('the plugin is dev-only and mounts the API under the base path', async () => {
  const root = tempRepo()
  const plugin = tutorPlugin({ root })
  const fake = fakeServer(path.join(root, 'web'))

  assert.equal(plugin.name, 'compscie-tutor')
  assert.equal(plugin.apply, 'serve')

  await (plugin.configureServer as (server: unknown) => unknown)(fake.server)

  assert.equal(fake.mounted[0]?.[0], '/compscie/api/tutor')
  assert.equal(typeof fake.mounted[0]?.[1], 'function')
  assert.deepEqual(fake.watched, [path.join(root, 'notes')])
})

test('a change to the record or an outline tells the page, and other files do not', async () => {
  const root = tempRepo()
  const fake = fakeServer(path.join(root, 'web'))

  await (tutorPlugin({ root }).configureServer as (server: unknown) => unknown)(fake.server)

  fake.change(path.join(root, 'notes/progress.jsonl'))
  fake.change(path.join(root, 'notes/demo/curriculum/course.json'))
  fake.change(path.join(root, 'notes/demo/curriculum/learning-path.md'))
  fake.change(path.join(root, 'web/src/main.tsx'))

  assert.deepEqual(fake.sent, [CHANGED_EVENT, CHANGED_EVENT])
})

test('without an explicit root the repository is the folder above the Vite root', async () => {
  const root = tempRepo()
  const fake = fakeServer(path.join(root, 'web'))
  const before = process.env.TUTOR_ROOT

  delete process.env.TUTOR_ROOT

  try {
    await (tutorPlugin().configureServer as (server: unknown) => unknown)(fake.server)
  } finally {
    if (before !== undefined) {
      process.env.TUTOR_ROOT = before
    }
  }

  assert.deepEqual(fake.watched, [path.join(root, 'notes')])
})

test('TUTOR_NOW pins the clock of the API, and a value that is not a date is refused', async () => {
  const root = tempRepo()
  const before = process.env.TUTOR_NOW
  const mount = (target: ReturnType<typeof fakeServer>) =>
    (tutorPlugin({ root }).configureServer as (server: unknown) => unknown)(target.server)

  try {
    process.env.TUTOR_NOW = '2026-11-19T18:00:00Z'

    const fake = fakeServer(path.join(root, 'web'))

    await mount(fake)

    const handler = fake.mounted[0]?.[1] as (req: IncomingMessage, res: ServerResponse, next: () => void) => void
    const server = createServer((req, res) => handler(req, res, () => res.end('not found')))

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))

    try {
      const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/reviews`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ card: 'notes/demo/concepts/alpha.md::what-is-alpha', outcome: 'success' }),
      })

      assert.equal(response.status, 200)
      assert.equal(new Date(((await response.json()) as { at: string }).at).toISOString(), '2026-11-19T18:00:00.000Z')
    } finally {
      server.close()
    }

    process.env.TUTOR_NOW = 'next tuesday'
    assert.throws(() => mount(fakeServer(path.join(root, 'web'))), /TUTOR_NOW is not a date: next tuesday/)
  } finally {
    if (before === undefined) {
      delete process.env.TUTOR_NOW
    } else {
      process.env.TUTOR_NOW = before
    }
  }
})
