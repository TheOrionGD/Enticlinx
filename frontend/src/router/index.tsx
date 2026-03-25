import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { Login } from '../pages/Login';
import { NewNote } from '../pages/NewNote';
import { NoteDetails } from '../pages/NoteDetails';
import { ICDBrowser } from '../pages/ICDBrowser';
import { ProtectedRoute } from '../components/layout/ProtectedRoute';
import { RoleGuard } from '../components/layout/RoleGuard';
import { ROLES } from '../config/constants';
import { LandingPage } from '../pages/LandingPage';
import Chat from '../pages/Chat';


// Admin Pages
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { UserManagement } from '../pages/admin/UserManagement';
import { SystemMonitoring } from '../pages/admin/SystemMonitoring';
import { AuditLogs } from '../pages/admin/AuditLogs';
import { ReportsAnalytics } from '../pages/admin/ReportsAnalytics';
import { Settings } from '../pages/admin/Settings';

// Clinician Pages
import { ClinicianDashboard } from '../pages/clinician/ClinicianDashboard';
import { MyNotes } from '../pages/clinician/MyNotes';
import { Profile } from '../pages/clinician/Profile';

// Auditor Pages
import { AuditorDashboard } from '../pages/auditor/AuditorDashboard';
import { ReviewQueue } from '../pages/auditor/ReviewQueue';
import { ExtractionReview } from '../pages/auditor/ExtractionReview';
import { FlaggedCases } from '../pages/auditor/FlaggedCases';
import { AuditReports } from '../pages/auditor/AuditReports';

const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <Login />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      // ==========================================
      // ADMIN ROUTES
      // ==========================================
      {
        path: '/admin',
        element: (
          <RoleGuard allowedRoles={[ROLES.ADMIN]}>
            <AdminDashboard />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/users',
        element: (
          <RoleGuard allowedRoles={[ROLES.ADMIN]}>
            <UserManagement />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/monitoring',
        element: (
          <RoleGuard allowedRoles={[ROLES.ADMIN]}>
            <SystemMonitoring />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/audit',
        element: (
          <RoleGuard allowedRoles={[ROLES.ADMIN]}>
            <AuditLogs />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/analytics',
        element: (
          <RoleGuard allowedRoles={[ROLES.ADMIN]}>
            <ReportsAnalytics />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/settings',
        element: (
          <RoleGuard allowedRoles={[ROLES.ADMIN]}>
            <Settings />
          </RoleGuard>
        ),
      },

      // ==========================================
      // CLINICIAN ROUTES
      // ==========================================
      {
        path: '/clinician',
        element: (
          <RoleGuard allowedRoles={[ROLES.CLINICIAN]}>
            <ClinicianDashboard />
          </RoleGuard>
        ),
      },
      {
        path: '/notes/new',
        element: (
          <RoleGuard allowedRoles={[ROLES.CLINICIAN]}>
            <NewNote />
          </RoleGuard>
        ),
      },
      {
        path: '/clinician/notes',
        element: (
          <RoleGuard allowedRoles={[ROLES.CLINICIAN]}>
            <MyNotes />
          </RoleGuard>
        ),
      },
      {
        path: '/clinician/profile',
        element: (
          <RoleGuard allowedRoles={[ROLES.CLINICIAN]}>
            <Profile />
          </RoleGuard>
        ),
      },
      // Note details should ideally be accessible by clinician viewing it or auditor reviewing it.
      // Keeping it globally protected for now, but in reality could be locked down further.
      {
        path: '/notes/:id',
        element: <NoteDetails />,
      },

      // ==========================================
      // AUDITOR ROUTES
      // ==========================================
      {
        path: '/auditor',
        element: (
          <RoleGuard allowedRoles={[ROLES.AUDITOR]}>
            <AuditorDashboard />
          </RoleGuard>
        ),
      },
      {
        path: '/auditor/queue',
        element: (
          <RoleGuard allowedRoles={[ROLES.AUDITOR]}>
            <ReviewQueue />
          </RoleGuard>
        ),
      },
      {
        path: '/auditor/extraction',
        element: (
          <RoleGuard allowedRoles={[ROLES.AUDITOR]}>
            <ExtractionReview />
          </RoleGuard>
        ),
      },
      {
        path: '/auditor/review/:id',
        element: (
          <RoleGuard allowedRoles={[ROLES.AUDITOR]}>
            <ExtractionReview />
          </RoleGuard>
        ),
      },
      {
        path: '/auditor/flagged',
        element: (
          <RoleGuard allowedRoles={[ROLES.AUDITOR]}>
            <FlaggedCases />
          </RoleGuard>
        ),
      },
      {
        path: '/auditor/reports',
        element: (
          <RoleGuard allowedRoles={[ROLES.AUDITOR]}>
            <AuditReports />
          </RoleGuard>
        ),
      },

      // ==========================================
      // SHARED ROUTES
      // ==========================================
      {
        path: '/chat',
        element: (
          <RoleGuard allowedRoles={[ROLES.CLINICIAN, ROLES.AUDITOR, ROLES.ADMIN]}>
            <Chat />
          </RoleGuard>
        ),
      },
      {
        path: '/icd-browser',
        element: <ICDBrowser />,
      },
      
      // ==========================================
      // LEGACY / REDIRECTS
      // ==========================================
      {
        // Legacy /dashboard path — redirects to role-specific route (handled by login flow mostly)
        path: '/dashboard',
        element: <Navigate to="/" replace />,
      },
      {
        // Legacy admin system
        path: '/admin/system',
        element: <Navigate to="/admin/monitoring" replace />,
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}

