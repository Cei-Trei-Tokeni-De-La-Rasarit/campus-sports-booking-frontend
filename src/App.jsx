import {Navigate, Route, Routes} from 'react-router';

import {RequireAuth} from './auth/RequireAuth.jsx';
import {Header} from './components/Header.jsx';
import {AppFeedbackPage} from './pages/AppFeedbackPage.jsx';
import {BookingPage} from './pages/BookingPage.jsx';
import {CalendarPage} from './pages/CalendarPage.jsx';
import {CatalogPage} from './pages/CatalogPage.jsx';
import {FacilitiesPage} from './pages/FacilitiesPage.jsx';
import {FeedbackReceivedPage} from './pages/FeedbackReceivedPage.jsx';
import {ForgotPasswordPage} from './pages/ForgotPasswordPage.jsx';
import {LoginPage} from './pages/LoginPage.jsx';
import {MaintenancePage} from './pages/MaintenancePage.jsx';
import {MyBookingsPage} from './pages/MyBookingsPage.jsx';
import {NewPasswordPage} from './pages/NewPasswordPage.jsx';
import {NotificationsPage} from './pages/NotificationsPage.jsx';
import {RegulationPage} from './pages/RegulationPage.jsx';
import {UsersPage} from './pages/UsersPage.jsx';
import {WaitlistPage} from './pages/WaitlistPage.jsx';
import {ReschedulePage} from './pages/ReschedulePage.jsx';

// Rolurile care pot administra facilitățile.
const FACILITY_ADMIN_ROLES = ['manager', 'administrator'];
// Doar administratorul vede utilizatorii și le schimbă rolurile.
const USER_ADMIN_ROLES = ['administrator'];

/** Rutele aplicației. */
export function App() {
  return (
    <>
      <Header />
      <Routes>
        {/* Pagina de start este catalogul. */}
        <Route path="/" element={<Navigate to="/catalog" replace />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/autentificare" element={<LoginPage />} />
        <Route path="/resetare-parola" element={<ForgotPasswordPage />} />
        {/* Adresa din linkul trimis pe email de backend (KAN-111). */}
        <Route path="/parola-noua" element={<NewPasswordPage />} />
        <Route
          path="/rezervari"
          element={
            <RequireAuth>
              <MyBookingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/rezervari/:id/reprogramare"
          element={
            <RequireAuth>
              <ReschedulePage />
            </RequireAuth>
          }
        />
        <Route
          path="/feedback-aplicatie"
          element={
            <RequireAuth>
              <AppFeedbackPage />
            </RequireAuth>
          }
        />
        <Route
          path="/notificari"
          element={
            <RequireAuth>
              <NotificationsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/facilitati"
          element={
            <RequireAuth roles={FACILITY_ADMIN_ROLES}>
              <FacilitiesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/facilitati/:id/regulament"
          element={
            <RequireAuth roles={FACILITY_ADMIN_ROLES}>
              <RegulationPage />
            </RequireAuth>
          }
        />
        <Route
          path="/facilitati/:id/mentenanta"
          element={
            <RequireAuth roles={FACILITY_ADMIN_ROLES}>
              <MaintenancePage />
            </RequireAuth>
          }
        />
        <Route
          path="/feedback-primit"
          element={
            <RequireAuth roles={FACILITY_ADMIN_ROLES}>
              <FeedbackReceivedPage />
            </RequireAuth>
          }
        />
        <Route
          path="/utilizatori"
          element={
            <RequireAuth roles={USER_ADMIN_ROLES}>
              <UsersPage />
            </RequireAuth>
          }
        />
        <Route path="/facilitati/:id/calendar" element={<CalendarPage />} />
        <Route
          path="/facilitati/:id/rezervare/:slotId"
          element={
            <RequireAuth>
              <BookingPage />
            </RequireAuth>
          }
        />
        <Route
          path="/facilitati/:id/lista-asteptare/:slotId"
          element={
            <RequireAuth>
              <WaitlistPage />
            </RequireAuth>
          }
        />
      </Routes>
    </>
  );
}
