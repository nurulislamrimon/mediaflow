import { createHashRouter, type RouteObject } from 'react-router'
import { RouteError } from '@/components/common/RouteError'
import { AppShell } from '@/components/layout/AppShell'
import { AnalyzePage } from '@/pages/AnalyzePage'
import { DownloadsPage } from '@/pages/DownloadsPage'
import { HistoryPage } from '@/pages/HistoryPage'
import { HomePage } from '@/pages/HomePage'
import { SettingsPage } from '@/pages/SettingsPage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      {
        // Pathless layout so page errors render inside the shell, not over it.
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'analyze', element: <AnalyzePage /> },
          { path: 'downloads', element: <DownloadsPage /> },
          { path: 'history', element: <HistoryPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', loader: () => { throw new Response(null, { status: 404, statusText: 'Page not found' }) } },
        ],
      },
    ],
  },
]

// Hash routing: the app is served from a custom protocol / file origin with no server rewrites.
export const router = createHashRouter(routes)
