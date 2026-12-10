import { useEffect, useRef, useState, type JSX, type PropsWithChildren } from 'react'
import { NavLink } from 'react-router'

import { repositorySnapshot } from '../data/generated/repository'
import { REPOSITORY_URL } from '../data/links'
import { formatDay } from '../lib/format'
import { isModalOpen } from '../lib/keyboard'
import { APP_SCOPE } from '../lib/scope'
import { quizQueue } from '../domain/quiz'
import { dueProblems } from '../domain/review-schedule'
import { useLearningState } from '../state/learning-state'
import { useTheme } from '../state/theme'
import { useTutor } from '../state/tutor-state'
import { Icon, type IconName } from './Icon'
import { CommandPalette } from './CommandPalette'
import { RouteFocus } from './RouteEffects'
import { SettingsDialog } from './SettingsDialog'
import { ExternalLink } from './ui'

const NAVIGATION: readonly { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Today', icon: 'target', end: true },
  { to: '/review', label: 'Review', icon: 'cards' },
  { to: '/courses', label: 'Courses', icon: 'book' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
  { to: '/map', label: 'Knowledge Map', icon: 'map' },
  { to: '/leetcode', label: 'LeetCode', icon: 'code' },
]

function ThemeToggle(): JSX.Element {
  const { effective: theme, system, toggle } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = `Switch to ${next} theme`

  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      onClick={toggle}
      aria-label={label}
      title={next === system ? `${label} (follows system)` : label}
    >
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
    </button>
  )
}

const IS_APPLE = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function focusMain(): void {
  document.getElementById('app-main')?.focus()
}

export function AppShell({ children }: PropsWithChildren): JSX.Element {
  const { sessions } = useLearningState()
  const { reviews } = useTutor()
  const now = new Date()
  // Due problems and due note questions; new questions are not "due", so the badge can reach zero.
  const dueCount =
    dueProblems(repositorySnapshot.problems, sessions, now).length + quizQueue(repositorySnapshot, reviews, now).due.length
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsButton = useRef<HTMLButtonElement>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const paletteOpener = useRef<HTMLElement | null>(null)

  function openPalette(): void {
    paletteOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPaletteOpen(true)
  }

  // ⌘K / Ctrl+K from anywhere, unless another dialog has the keyboard or text is being composed.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (
        event.key.toLowerCase() !== 'k' ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        event.repeat ||
        isModalOpen()
      ) {
        return
      }

      event.preventDefault()
      openPalette()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="shell">
      <RouteFocus />
      <button type="button" className="skip-link" onClick={focusMain}>
        Skip to content
      </button>
      <header className="app-header" aria-label="Compscie learning workspace">
        <div className="app-header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="32" height="32">
                <rect width="32" height="32" rx="9" className="brand-mark-bg" />
                <path d="M13 10.5 8 16l5 5.5M19 10.5l5 5.5-5 5.5" className="brand-mark-glyph" />
              </svg>
            </span>
            <span className="brand-text">
              <span className="brand-name">Compscie</span>
              <span className="brand-tagline">Learning workspace</span>
            </span>
          </div>
          {APP_SCOPE === 'full' && (
            <nav className="app-nav" aria-label="Primary">
              {NAVIGATION.map((item) => {
                const badge = item.to === '/review' && dueCount > 0 ? dueCount : undefined

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    aria-label={badge === undefined ? undefined : `${item.label}, ${badge} due`}
                  >
                    <Icon name={item.icon} size={16} />
                    <span className="nav-label">{item.label}</span>
                    {badge !== undefined && (
                      <span className="nav-badge" aria-hidden="true">
                        {badge}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </nav>
          )}
          <div className="header-actions">
            <button
              type="button"
              className="search-button"
              onClick={openPalette}
              aria-haspopup="dialog"
              aria-keyshortcuts="Meta+K Control+K"
            >
              <Icon name="search" size={16} />
              <span className="search-button-label">Search</span>
              <kbd aria-hidden="true">{IS_APPLE ? '⌘K' : 'Ctrl K'}</kbd>
            </button>
            <ThemeToggle />
            <button
              ref={settingsButton}
              type="button"
              className="icon-button theme-toggle"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
              title="Settings"
              aria-haspopup="dialog"
            >
              <Icon name="settings" size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="app-main" id="app-main" tabIndex={-1}>
        {children}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <p>
            Snapshot {formatDay(repositorySnapshot.generatedAt.slice(0, 10))}
            <span className="meta-dot">
              {APP_SCOPE === 'full' ? 'Tasks and LeetCode sessions stay in this browser' : 'Personal data stays in this browser'}
            </span>
          </p>
          <div className="app-footer-actions">
            <ExternalLink href={REPOSITORY_URL} className="text-link">
              Repository
            </ExternalLink>
          </div>
        </div>
      </footer>
      <CommandPalette
        open={paletteOpen}
        onClose={() => {
          setPaletteOpen(false)
          // Back where the user was; a navigation moves focus to the new page's title afterwards.
          if (paletteOpener.current?.isConnected === true) {
            paletteOpener.current.focus()
          }
        }}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsDialog
        open={settingsOpen}
        onClose={() => {
          setSettingsOpen(false)
          settingsButton.current?.focus()
        }}
      />
    </div>
  )
}
