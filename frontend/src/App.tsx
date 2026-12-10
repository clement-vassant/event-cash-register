import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireOrganizer } from './auth/RequireOrganizer'
import { MY_EVENTS_PATH } from './auth/session'
import { AdminLayout } from './layout/AdminLayout'
import { AppShell } from './layout/AppShell'
import { EventPage } from './pages/EventPage'
import { EventReportPage } from './pages/EventReportPage'
import { LoginPage } from './pages/LoginPage'
import { MyEventsPage } from './pages/MyEventsPage'
import { NewEventPage } from './pages/NewEventPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { VolunteerCashRegisterPage } from './pages/VolunteerCashRegisterPage'
import { VolunteerScope } from './theme/VolunteerScope'

// The router itself lives in main.tsx, so that tests can mount these routes in a MemoryRouter.
export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={MY_EVENTS_PATH} replace />} />
      <Route
        path="/admin/login"
        element={
          <AppShell>
            <LoginPage />
          </AppShell>
        }
      />
      <Route
        path="/admin"
        element={
          <RequireOrganizer>
            <AdminLayout />
          </RequireOrganizer>
        }
      >
        <Route index element={<Navigate to={MY_EVENTS_PATH} replace />} />
        <Route path="events" element={<MyEventsPage />} />
        <Route path="events/new" element={<NewEventPage />} />
        <Route path="events/:eventId" element={<EventPage />} />
        <Route path="events/:eventId/report" element={<EventReportPage />} />
      </Route>
      <Route
        path="/caisse/:eventId"
        element={
          <VolunteerScope>
            <AppShell>
              <VolunteerCashRegisterPage />
            </AppShell>
          </VolunteerScope>
        }
      />
      <Route
        path="*"
        element={
          <AppShell>
            <NotFoundPage />
          </AppShell>
        }
      />
    </Routes>
  )
}
