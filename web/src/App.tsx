import type { JSX, PropsWithChildren } from 'react'
import { HashRouter, Route, Routes } from 'react-router'

import { AppShell } from './components/AppShell'
import { CoursePage } from './pages/CoursePage'
import { CoursesPage } from './pages/CoursesPage'
import { TodayPage } from './pages/TodayPage'
import { KnowledgeMapPage } from './pages/KnowledgeMapPage'
import { LeetCodePage } from './pages/LeetCodePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotePage } from './pages/NotePage'
import { ProgressPage } from './pages/ProgressPage'
import { ReviewPage } from './pages/ReviewPage'
import { ToastProvider } from './components/Toast'
import { APP_SCOPE } from './lib/scope'
import { LearningProvider } from './state/learning-state'
import { ThemeProvider } from './state/theme'
import { TutorProvider } from './state/tutor-state'

/** The tutor's record comes from the repository on disk, which only the local platform serves. */
function Tutor({ children }: PropsWithChildren): JSX.Element {
  return APP_SCOPE === 'full' ? <TutorProvider>{children}</TutorProvider> : <>{children}</>
}

export function App(): JSX.Element {
  return (
    <HashRouter>
      <ThemeProvider>
        <LearningProvider>
          <ToastProvider>
            <Tutor>
              <AppShell>
                {APP_SCOPE === 'leetcode' ? (
                  // The hosted site: problem solving only, with the workspace as its front page.
                  <Routes>
                    <Route path="/" element={<LeetCodePage />} />
                    <Route path="/leetcode" element={<LeetCodePage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                ) : (
                  <Routes>
                    <Route path="/" element={<TodayPage />} />
                    <Route path="/review" element={<ReviewPage />} />
                    <Route path="/courses" element={<CoursesPage />} />
                    <Route path="/courses/:topic" element={<CoursePage />} />
                    <Route path="/progress" element={<ProgressPage />} />
                    <Route path="/map" element={<KnowledgeMapPage />} />
                    <Route path="/leetcode" element={<LeetCodePage />} />
                    <Route path="/notes/:topic/:slug" element={<NotePage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                )}
              </AppShell>
            </Tutor>
          </ToastProvider>
        </LearningProvider>
      </ThemeProvider>
    </HashRouter>
  )
}
