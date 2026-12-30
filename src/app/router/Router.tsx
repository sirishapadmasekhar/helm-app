
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthProvider'
import { LoginPage, BlockedScreen } from '@/features/auth/LoginPage'
import { AppShell } from '@/app/layouts/AppShell'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ComingSoon } from '@/features/dashboard/ComingSoon'
import { CompanyGoalsPage } from '@/features/company-goals/CompanyGoalsPage'
import { NAV, navFor } from '@/components/navigation/nav'
import DepartmentsPage from '@/features/departments/DepartmentsPage'
import MarketingContentBucketBoardsPage from '@/features/marketing/MarketingContentBucketBoardsPage'
import { OtomatiksCalendarPage } from '@/features/calendar/OtomatiksCalendarPage'
import MyGoalsPage from '@/features/goals/MyGoalsPage'
import TasksPage from '@/features/tasks/TasksPage'
import MilestonesPage from '@/features/milestones/MilestonesPage'
import ReportsPage from '@/features/reports/ReportsPage'

export function Router() {
  const { status, profile } = useAuth()

  if (status === 'loading') {
    return (
      <div className="grid h-full place-items-center text-sm text-muted" role="status">
        Loading…
      </div>
    )
  }

  if (status === 'signed_out') return <LoginPage />

  if (status === 'unauthorised' || status === 'error') {
    return <BlockedScreen kind={status} />
  }

  const allowed = navFor(profile!.role).map(n => n.to)

  const canAccess = (path: string) =>
    allowed.includes(path) || path === '/'

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />

          <Route
            path="company-goals"
            element={
              canAccess('/company-goals')
                ? <CompanyGoalsPage />
                : <Navigate to="/" replace />
            }
          />

          <Route
            path="departments"
            element={
              canAccess('/departments')
                ? <DepartmentsPage />
                : <Navigate to="/" replace />
            }
          />

          <Route
            path="Otomatiks-calendar"
            element={<OtomatiksCalendarPage />}
          />

          <Route
            path="marketing/content-buckets"
            element={
              canAccess('/marketing/content-buckets')
                ? <MarketingContentBucketBoardsPage />
                : <Navigate to="/" replace />
            }
          />

          <Route
            path="my-goals"
            element={
              canAccess('/my-goals')
                ? <MyGoalsPage />
                : <Navigate to="/" replace />
            }
          />

          <Route
            path="tasks"
            element={
              canAccess('/tasks')
                ? <TasksPage />
                : <Navigate to="/" replace />
            }
          />

          <Route
            path="reports"
            element={
              canAccess('/reports')
                ? <ReportsPage />
                : <Navigate to="/" replace />
            }
          />

          <Route
            path="milestones"
            element={
              canAccess('/milestones')
                ? <MilestonesPage />
                : <Navigate to="/" replace />
            }
          />

          {NAV.filter(n =>
            ![
              '/',
              '/company-goals',
              '/departments',
              '/Otomatiks-calendar',
              '/marketing/content-buckets',
              '/my-goals',
              '/tasks',
              '/milestones',
            ].includes(n.to),
          ).map(n => (
            <Route
              key={n.to}
              path={n.to.replace(/^\//, '')}
              element={
                canAccess(n.to)
                  ? <ComingSoon />
                  : <Navigate to="/" replace />
              }
            />
          ))}

          <Route path="*" element={<ComingSoon />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
