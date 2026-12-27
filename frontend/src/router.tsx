import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { Role } from "./types/api";
import { useAuth } from "./lib/auth";
import { Logo } from "./components/layout/Logo";
import { AppShell } from "./components/layout/AppShell";

type PageComponent = ComponentType;

/* ------------------------------------------------------------------ */
/* Code-split pages: every route loads its own chunk on demand.        */
/* ------------------------------------------------------------------ */

/* public */
const LandingPage = lazy(() =>
  import("./pages/LandingPage").then((m) => ({ default: m.LandingPage })),
);
const NotFoundPage = lazy(() =>
  import("./pages/NotFoundPage").then((m) => ({ default: m.NotFoundPage })),
);
const LoginPage = lazy(() =>
  import("./pages/auth/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("./pages/auth/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const VerifyEmailPage = lazy(() =>
  import("./pages/auth/VerifyEmailPage").then((m) => ({ default: m.VerifyEmailPage })),
);
const ForgotPasswordPage = lazy(() =>
  import("./pages/auth/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import("./pages/auth/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage })),
);

/* shared */
const NotificationsPage = lazy(() =>
  import("./pages/shared/NotificationsPage").then((m) => ({ default: m.NotificationsPage })),
);
const ProfilePage = lazy(() =>
  import("./pages/shared/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);

/* patient */
const PatientDashboardPage = lazy(() =>
  import("./pages/patient/PatientDashboardPage").then((m) => ({ default: m.PatientDashboardPage })),
);
const FindDoctorsPage = lazy(() =>
  import("./pages/patient/FindDoctorsPage").then((m) => ({ default: m.FindDoctorsPage })),
);
const DoctorDetailPage = lazy(() =>
  import("./pages/patient/DoctorDetailPage").then((m) => ({ default: m.DoctorDetailPage })),
);
const PatientAppointmentsPage = lazy(() =>
  import("./pages/patient/PatientAppointmentsPage").then((m) => ({
    default: m.PatientAppointmentsPage,
  })),
);
const RecordsPage = lazy(() =>
  import("./pages/patient/RecordsPage").then((m) => ({ default: m.RecordsPage })),
);
const PatientPrescriptionsPage = lazy(() =>
  import("./pages/patient/PatientPrescriptionsPage").then((m) => ({
    default: m.PatientPrescriptionsPage,
  })),
);
const TestBookingsPage = lazy(() =>
  import("./pages/patient/TestBookingsPage").then((m) => ({ default: m.TestBookingsPage })),
);
const CentersPage = lazy(() =>
  import("./pages/patient/CentersPage").then((m) => ({ default: m.CentersPage })),
);
const CenterDetailPage = lazy(() =>
  import("./pages/patient/CenterDetailPage").then((m) => ({ default: m.CenterDetailPage })),
);
const PatientAccessRequestsPage = lazy(() =>
  import("./pages/patient/AccessRequestsPage").then((m) => ({
    default: m.PatientAccessRequestsPage,
  })),
);

/* doctor */
const DoctorDashboardPage = lazy(() =>
  import("./pages/doctor/DoctorDashboardPage").then((m) => ({ default: m.DoctorDashboardPage })),
);
const PatientsPage = lazy(() =>
  import("./pages/doctor/PatientsPage").then((m) => ({ default: m.PatientsPage })),
);
const PatientDetailPage = lazy(() =>
  import("./pages/doctor/PatientDetailPage").then((m) => ({ default: m.PatientDetailPage })),
);
const DoctorAppointmentsPage = lazy(() =>
  import("./pages/doctor/DoctorAppointmentsPage").then((m) => ({
    default: m.DoctorAppointmentsPage,
  })),
);
const AvailabilityPage = lazy(() =>
  import("./pages/doctor/AvailabilityPage").then((m) => ({ default: m.AvailabilityPage })),
);
const DoctorPrescriptionsPage = lazy(() =>
  import("./pages/doctor/DoctorPrescriptionsPage").then((m) => ({
    default: m.DoctorPrescriptionsPage,
  })),
);
const DoctorAccessRequestsPage = lazy(() =>
  import("./pages/doctor/DoctorAccessRequestsPage").then((m) => ({
    default: m.DoctorAccessRequestsPage,
  })),
);

/* center */
const CenterDashboardPage = lazy(() =>
  import("./pages/center/CenterDashboardPage").then((m) => ({ default: m.CenterDashboardPage })),
);
const CatalogPage = lazy(() =>
  import("./pages/center/CatalogPage").then((m) => ({ default: m.CatalogPage })),
);
const SlotsPage = lazy(() =>
  import("./pages/center/SlotsPage").then((m) => ({ default: m.SlotsPage })),
);
const BookingsPage = lazy(() =>
  import("./pages/center/BookingsPage").then((m) => ({ default: m.BookingsPage })),
);
const CenterAnalyticsPage = lazy(() =>
  import("./pages/center/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })),
);

/* admin */
const AdminDashboardPage = lazy(() =>
  import("./pages/admin/AdminDashboardPage").then((m) => ({ default: m.AdminDashboardPage })),
);
const UsersPage = lazy(() =>
  import("./pages/admin/UsersPage").then((m) => ({ default: m.UsersPage })),
);
const VerificationsPage = lazy(() =>
  import("./pages/admin/VerificationsPage").then((m) => ({ default: m.VerificationsPage })),
);
const AdminAnalyticsPage = lazy(() =>
  import("./pages/admin/AdminAnalyticsPage").then((m) => ({ default: m.AdminAnalyticsPage })),
);
const AuditLogsPage = lazy(() =>
  import("./pages/admin/AuditLogsPage").then((m) => ({ default: m.AuditLogsPage })),
);
const SettingsPage = lazy(() =>
  import("./pages/admin/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);

/* ------------------------------------------------------------------ */
/* Guards                                                             */
/* ------------------------------------------------------------------ */

/** Full-screen splash shown while the auth session is being restored. */
function BootSplash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
      <Logo />
      <p className="text-sm text-muted-foreground">Restoring your session…</p>
    </div>
  );
}

/** Blocks the app tree until the session is known; sends guests to /login. */
function RequireAuth({ children }: { children: ReactNode }) {
  const { user, restoring } = useAuth();
  const location = useLocation();

  if (restoring) return <BootSplash />;

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return <>{children}</>;
}

/** Denies access to users whose role is not in the allowed list. */
function RoleGuard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/app/dashboard" replace />;
  }
  return <>{children}</>;
}

/**
 * Renders the role-specific page for the current user; users without a page
 * for the current path are redirected to their dashboard.
 */
function RoleView({ pages }: { pages: Partial<Record<Role, PageComponent>> }) {
  const { user } = useAuth();
  const Page = user ? pages[user.role] : undefined;
  if (!Page) return <Navigate to="/app/dashboard" replace />;
  return <Page />;
}

/* ------------------------------------------------------------------ */
/* Routes                                                             */
/* ------------------------------------------------------------------ */

export function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <Logo />
        </div>
      }
    >
      <Routes>
        {/* public */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* authenticated app */}
        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />

          {/* shared across roles */}
          <Route
            path="dashboard"
            element={
              <RoleView
                pages={{
                  PATIENT: PatientDashboardPage,
                  DOCTOR: DoctorDashboardPage,
                  CENTER: CenterDashboardPage,
                  ADMIN: AdminDashboardPage,
                }}
              />
            }
          />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />

          {/* patient */}
          <Route
            path="find-doctors"
            element={
              <RoleGuard roles={["PATIENT"]}>
                <FindDoctorsPage />
              </RoleGuard>
            }
          />
          <Route
            path="doctors/:id"
            element={
              <RoleGuard roles={["PATIENT"]}>
                <DoctorDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="appointments"
            element={
              <RoleView
                pages={{ PATIENT: PatientAppointmentsPage, DOCTOR: DoctorAppointmentsPage }}
              />
            }
          />
          <Route
            path="records"
            element={
              <RoleGuard roles={["PATIENT"]}>
                <RecordsPage />
              </RoleGuard>
            }
          />
          <Route
            path="prescriptions"
            element={
              <RoleView
                pages={{ PATIENT: PatientPrescriptionsPage, DOCTOR: DoctorPrescriptionsPage }}
              />
            }
          />
          <Route
            path="test-bookings"
            element={
              <RoleGuard roles={["PATIENT"]}>
                <TestBookingsPage />
              </RoleGuard>
            }
          />
          <Route
            path="centers"
            element={
              <RoleGuard roles={["PATIENT"]}>
                <CentersPage />
              </RoleGuard>
            }
          />
          <Route
            path="centers/:id"
            element={
              <RoleGuard roles={["PATIENT"]}>
                <CenterDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="access-requests"
            element={
              <RoleView
                pages={{
                  PATIENT: PatientAccessRequestsPage,
                  DOCTOR: DoctorAccessRequestsPage,
                }}
              />
            }
          />

          {/* doctor */}
          <Route
            path="patients"
            element={
              <RoleGuard roles={["DOCTOR"]}>
                <PatientsPage />
              </RoleGuard>
            }
          />
          <Route
            path="patients/:id"
            element={
              <RoleGuard roles={["DOCTOR"]}>
                <PatientDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="availability"
            element={
              <RoleGuard roles={["DOCTOR"]}>
                <AvailabilityPage />
              </RoleGuard>
            }
          />

          {/* center */}
          <Route
            path="catalog"
            element={
              <RoleGuard roles={["CENTER"]}>
                <CatalogPage />
              </RoleGuard>
            }
          />
          <Route
            path="slots"
            element={
              <RoleGuard roles={["CENTER"]}>
                <SlotsPage />
              </RoleGuard>
            }
          />
          <Route
            path="bookings"
            element={
              <RoleGuard roles={["CENTER"]}>
                <BookingsPage />
              </RoleGuard>
            }
          />
          <Route path="analytics" element={<RoleView pages={{ CENTER: CenterAnalyticsPage, ADMIN: AdminAnalyticsPage }} />} />

          {/* admin */}
          <Route
            path="users"
            element={
              <RoleGuard roles={["ADMIN"]}>
                <UsersPage />
              </RoleGuard>
            }
          />
          <Route
            path="verifications"
            element={
              <RoleGuard roles={["ADMIN"]}>
                <VerificationsPage />
              </RoleGuard>
            }
          />
          <Route
            path="audit-logs"
            element={
              <RoleGuard roles={["ADMIN"]}>
                <AuditLogsPage />
              </RoleGuard>
            }
          />
          <Route
            path="settings"
            element={
              <RoleGuard roles={["ADMIN"]}>
                <SettingsPage />
              </RoleGuard>
            }
          />
        </Route>

        {/* catch-all (unknown paths, including inside /app) */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
