import type { JSX } from 'react'
import { Link } from 'react-router'

import { usePageTitle } from '../components/RouteEffects'
import { PageHeader } from '../components/ui'
import { APP_SCOPE } from '../lib/scope'

export function NotFoundPage(): JSX.Element {
  usePageTitle('Page not found')

  return (
    <div className="page">
      <PageHeader
        eyebrow="404"
        title="Page not found"
        titleId="not-found-heading"
        description="That page does not exist in this workspace."
      />
      <p>
        <Link to="/" className="button">
          {APP_SCOPE === 'full' ? 'Back to Today' : 'Back to LeetCode'}
        </Link>
      </p>
    </div>
  )
}
