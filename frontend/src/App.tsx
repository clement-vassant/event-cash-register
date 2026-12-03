import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireOrganizer } from './auth/RequireOrganizer'
import { NEW_EVENT_PATH } from './auth/session'
import { AdminLayout } from './layout/AdminLayout'
import { AppShell } from './layout/AppShell'
import { EventPage } from './pages/EventPage'
import { LoginPage } from './pages/LoginPage'
import { NewEventPage } from './pages/NewEventPage'
import { NotFoundPage } from './pages/NotFoundPage'

// The router itself lives in main.tsx, so that tests can mount these routes in a MemoryRouter.
export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to={NEW_EVENT_PATH} replace />} />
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
        <Route index element={<Navigate to={NEW_EVENT_PATH} replace />} />
        <Route path="events/new" element={<NewEventPage />} />
        <Route path="events/:eventId" element={<EventPage />} />
      </Route>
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
