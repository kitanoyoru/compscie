import assert from 'node:assert/strict'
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
