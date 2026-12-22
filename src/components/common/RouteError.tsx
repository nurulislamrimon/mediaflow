import { TriangleAlert } from 'lucide-react'
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

/** Route-level error boundary: keeps the sidebar usable when a page throws. */
export function RouteError() {
  const error = useRouteError()
  const navigate = useNavigate()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'An unexpected error occurred.'

  return (
    <EmptyState
      icon={TriangleAlert}
      title="This page ran into a problem"
      description={message}
      action={
        <Button variant="primary" onClick={() => navigate('/')}>
          Back to Home
        </Button>
      }
    />
  )
}
