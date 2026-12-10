import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { main } from './cli.ts'
import { repoRoot } from './root.ts'

test('TUTOR_ROOT wins', () => {
  assert.equal(repoRoot({ TUTOR_ROOT: '/tmp/x' }), '/tmp/x')
})

test('default root is the repository, whatever the working directory', () => {
  const previous = process.cwd()
  process.chdir('/')

  try {
    assert.ok(existsSync(path.join(repoRoot({}), 'tools/notes.py')))
  } finally {
    process.chdir(previous)
  }
})

test('unknown command exits 2 with usage', async () => {
  const err: string[] = []

  assert.equal(await main(['nope'], { out() {}, err: (text) => err.push(text) }), 2)
  assert.match(err.join(''), /Usage: \.\/tutor/)
})

test('--help prints usage and exits 0', async () => {
  const out: string[] = []

  assert.equal(await main(['--help'], { out: (text) => out.push(text), err() {} }), 0)
  assert.match(out.join(''), /Usage: \.\/tutor/)
})
