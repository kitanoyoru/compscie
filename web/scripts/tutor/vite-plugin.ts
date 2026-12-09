import { spawn } from 'node:child_process'
import path from 'node:path'

import type { Plugin } from 'vite'

import { createTutorApi } from './api.ts'
import { LOG_PATH } from './events.ts'

export interface TutorPluginOptions {
  /** The repository to serve. Defaults to `TUTOR_ROOT`, else the folder above the Vite root. */
  root?: string
}

/** Sent to the open page when the tutor's record changes on disk, so it can fetch the state again. */
export const CHANGED_EVENT = 'tutor:changed'

const BURST_MS = 300

/**
 * Serves the tutor API from the dev server, so `make platform` shows the repository's own
 * learning record and writes reviews back to it. It also keeps the platform's snapshot of the
 * notes fresh while an agent edits them. Dev server only: a build has no API.
 */
export function tutorPlugin(options: TutorPluginOptions = {}): Plugin {
  return {
    name: 'compscie-tutor',
    apply: 'serve',
    configureServer(server) {
      const external = options.root ?? process.env.TUTOR_ROOT
      const root = external ?? path.resolve(server.config.root, '..')
      const notes = path.join(root, 'notes')
      const log = path.join(root, LOG_PATH)

      // A fixed clock for the browser suite, as the command line tool takes it.
      const fixed = process.env.TUTOR_NOW
      const now = fixed === undefined || fixed === '' ? undefined : new Date(fixed)

      if (now !== undefined && Number.isNaN(now.getTime())) {
        throw new Error(`TUTOR_NOW is not a date: ${fixed}`)
      }

      server.middlewares.use(`${server.config.base}api/tutor`, createTutorApi({ root, ...(now !== undefined ? { now: () => new Date(now) } : {}) }))

      let pending: NodeJS.Timeout | undefined
      let running = false
      let again = false

      function regenerate(): void {
        if (running) {
          again = true
          return
        }

        running = true

        const child = spawn(process.execPath, ['scripts/generate-repository-data.mjs'], { cwd: server.config.root, stdio: ['ignore', 'ignore', 'inherit'] })

        child.on('close', () => {
          running = false

          if (again) {
            again = false
            regenerate()
          }
        })
      }

      server.watcher.add(notes)
      server.watcher.on('all', (_event, file) => {
        if (!file.startsWith(`${notes}${path.sep}`)) {
          return
        }

        // The record and the outlines are read live by the API: tell the page, rebuild nothing.
        if (file === log || file.endsWith(`${path.sep}course.json`)) {
          server.ws.send(CHANGED_EVENT, {})
          return
        }

        // Generated pages change with every sync and are not notes. A repository given from
        // outside is not the one the snapshot is built from.
        if (external !== undefined || file.includes(`${path.sep}curriculum${path.sep}`)) {
          return
        }

        clearTimeout(pending)
        pending = setTimeout(regenerate, BURST_MS)
      })
    },
  }
}
