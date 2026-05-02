import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { Login } from '../pages/Login';
import { NewNote } from '../pages/NewNote';
import { NoteDetails } from '../pages/NoteDetails';
import { ICDBrowser } from '../pages/ICDBrowser';
import { ProtectedRoute } from '../components/layout/ProtectedRoute';
import { RoleGuard } from '../components/layout/RoleGuard';
import { LandingPage } from '../pages/LandingPage';
import { useConstantsStore } from '../store/constantsStore';
import Chat from '../pages/Chat';
import DocumentationPage from '../pages/DocumentationPage';
import { Outlet } from 'react-router-dom';
import { ToastContainer } from '../components/ui/Toast';
import { useToastStore } from '../store/toastStore';


// Admin Pages
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { UserManagement } from '../pages/admin/UserManagement';
import { SystemMonitoring } from '../pages/admin/SystemMonitoring';
import { AuditLogs } from '../pages/admin/AuditLogs';
import { ReportsAnalytics } from '../pages/admin/ReportsAnalytics';
import { Settings } from '../pages/admin/Settings';

// Clinician Pages
import { ClinicianDashboard } from '../pages/doctor/DoctorDashboard';
import { MyNotes } from '../pages/doctor/MyNotes';
import { Profile } from '../pages/doctor/Profile';

// Auditor Pages
import { AuditorDashboard } from '../pages/staff/StaffDashboard';
import { ReviewQueue } from '../pages/staff/ReviewQueue';
import { ExtractionReview } from '../pages/staff/ExtractionReview';
import { FlaggedCases } from '../pages/staff/FlaggedCases';
import { AuditReports } from '../pages/staff/AuditReports';

// CSER Pages
import { AuditorDashboard as CserDashboard } from '../pages/staff/StaffDashboard';
import { useAuthStore, getRoleRedirectPath } from '../store/authStore';

const DashboardRedirect = () => {
  const { user } = useAuthStore();
  const path = user ? getRoleRedirectPath(user.role) : '/login';
  return <Navigate to={path} replace />;
};

const Root = () => {
  const { toasts, removeToast } = useToastStore();
  return (
    <>
      <Outlet />
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </>
  );
};

export default function AppRouter() {
  const { roles, isLoaded, error } = useConstantsStore();
  const { addToast } = useToastStore();

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gray-50 text-center">
        <div className="max-w-md w-full bg-white p-8 rounded-xl shadow-lg border border-red-100">
          <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">System Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="w-full py-3 px-4 bg-primary text-white rounded-lg font-medium hover:bg-primary-dark transition-colors"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center space-y-4 bg-gray-50">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-gray-500 font-medium animate-pulse">Initializing EntityEase System...</p>
      </div>
    );
  }

  const router = createBrowserRouter([
    {
      element: <Root />,
      children: [
        {
          path: '/',
          element: <LandingPage />,
        },
        {
          path: '/login',
          element: <Login />,
        },
        {
          path: '/documentation',
          element: <DocumentationPage />,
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
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <AdminDashboard />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/users',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <UserManagement />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/monitoring',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <SystemMonitoring />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/audit',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <AuditLogs />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/analytics',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <ReportsAnalytics />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/settings',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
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
                <RoleGuard allowedRoles={[roles.CLINICIAN || roles.DOCTOR || 'doctor']}>
                  <ClinicianDashboard />
                </RoleGuard>
              ),
            },
            {
              path: '/notes/new',
              element: (
                <RoleGuard allowedRoles={[roles.CLINICIAN || roles.DOCTOR || 'doctor']}>
                  <NewNote />
                </RoleGuard>
              ),
            },
            {
              path: '/clinician/notes',
              element: (
                <RoleGuard allowedRoles={[roles.CLINICIAN || roles.DOCTOR || 'doctor']}>
                  <MyNotes />
                </RoleGuard>
              ),
            },
            {
              path: '/clinician/profile',
              element: (
                <RoleGuard allowedRoles={[roles.CLINICIAN || roles.DOCTOR || 'doctor']}>
                  <Profile />
                </RoleGuard>
              ),
            },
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
                <RoleGuard allowedRoles={[roles.AUDITOR || 'auditor']}>
                  <AuditorDashboard />
                </RoleGuard>
              ),
            },
            {
              path: '/auditor/queue',
              element: (
                <RoleGuard allowedRoles={[roles.AUDITOR || 'auditor']}>
                  <ReviewQueue />
                </RoleGuard>
              ),
            },
            {
              path: '/auditor/extraction',
              element: (
                <RoleGuard allowedRoles={[roles.AUDITOR || 'auditor']}>
                  <ExtractionReview />
                </RoleGuard>
              ),
            },
            {
              path: '/auditor/review/:id',
              element: (
                <RoleGuard allowedRoles={[roles.AUDITOR || 'auditor']}>
                  <ExtractionReview />
                </RoleGuard>
              ),
            },
            {
              path: '/auditor/flagged',
              element: (
                <RoleGuard allowedRoles={[roles.AUDITOR || 'auditor']}>
                  <FlaggedCases />
                </RoleGuard>
              ),
            },
            {
              path: '/auditor/reports',
              element: (
                <RoleGuard allowedRoles={[roles.AUDITOR || 'auditor']}>
                  <AuditReports />
                </RoleGuard>
              ),
            },
            // ==========================================
            // CSER ROUTES
            // ==========================================
            {
              path: '/cser',
              element: (
                <RoleGuard allowedRoles={[roles.CSER || roles.STAFF || 'staff']}>
                  <CserDashboard />
                </RoleGuard>
              ),
            },
            // ==========================================
            // SHARED ROUTES
            // ==========================================
            {
              path: '/chat',
              element: (
                <RoleGuard allowedRoles={[roles.CLINICIAN || roles.DOCTOR || 'doctor', roles.AUDITOR || 'auditor', roles.ADMIN || 'admin']}>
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
              path: '/dashboard',
              element: <DashboardRedirect />,
            },
            {
              path: '/admin/system',
              element: <Navigate to="/admin/monitoring" replace />,
            },
            {
              path: '*',
              element: <Navigate to="/" replace />,
            },
          ],
        },
      ],
    },
  ]);

  return <RouterProvider router={router} />;
}

