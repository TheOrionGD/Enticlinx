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
import { useNotifications } from '../hooks/useNotifications';
import { Dashboard } from '../pages/Dashboard';


// Admin Pages
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { Doctors } from '../pages/admin/Doctors';
import { Staff } from '../pages/admin/Staff';
import { Patients } from '../pages/admin/Patients';
import { Rooms } from '../pages/admin/Rooms';
import { Records } from '../pages/admin/Records';
import { Ambulance } from '../pages/admin/Ambulance';
import { UserManagement } from '../pages/admin/UserManagement';
import { SystemMonitoring } from '../pages/admin/SystemMonitoring';
import { AuditLogs } from '../pages/admin/AuditLogs';
import { ReportsAnalytics } from '../pages/admin/ReportsAnalytics';
import { Settings } from '../pages/admin/Settings';

// Nurse Pages
import { NurseDashboard } from '../pages/nurse/NurseDashboard';
import { PatientInfoForm } from '../pages/nurse/PatientInfoForm';

// Doctor Pages
import { DoctorDashboard } from '../pages/doctor/DoctorDashboard';
import { DoctorReviewQueue } from '../pages/doctor/DoctorReviewQueue';
import { EntityReviewPage } from '../pages/doctor/EntityReviewPage';
import { MyNotes } from '../pages/doctor/MyNotes';
import { Profile } from '../pages/doctor/Profile';

// Patient Pages
import { PatientDashboard } from '../pages/patient/PatientDashboard';

// Staff Pages (for auditor)
import { ReviewQueue } from '../pages/staff/ReviewQueue';

import { useAuthStore, getRoleRedirectPath } from '../store/authStore';

const DashboardRedirect = () => {
  const { user } = useAuthStore();
  const path = user ? getRoleRedirectPath(user.role) : '/login';
  return <Navigate to={path} replace />;
};

const Root = () => {
  const { toasts, removeToast } = useToastStore();
  useNotifications();
  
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
            className="w-full py-3 px-4 bg-blue-slate text-white rounded-lg font-medium hover:bg-blue-slate-dark transition-colors"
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
        <p className="text-gray-500 font-medium animate-pulse">Initializing Enticlinx System...</p>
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
              path: '/admin/dashboard',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <AdminDashboard />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/doctors',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <Doctors />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/staff',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <Staff />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/patients',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <Patients />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/rooms',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <Rooms />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/records',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <Records />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/ambulance',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <Ambulance />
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
              path: '/admin/reports',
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
            {
              path: '/admin/users',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <UserManagement />
                </RoleGuard>
              ),
            },
            {
              path: '/admin/logs',
              element: (
                <RoleGuard allowedRoles={[roles.ADMIN || 'admin']}>
                  <AuditLogs />
                </RoleGuard>
              ),
            },
            // ==========================================
            // NURSE ROUTES
            // ==========================================
            {
              path: '/nurse/dashboard',
              element: (
                <RoleGuard allowedRoles={['nurse']}>
                  <NurseDashboard />
                </RoleGuard>
              ),
            },
            {
              path: '/nurse/new-note',
              element: (
                <RoleGuard allowedRoles={['nurse']}>
                  <NewNote />
                </RoleGuard>
              ),
            },
            {
              path: '/nurse/patient-info',
              element: (
                <RoleGuard allowedRoles={['nurse']}>
                  <PatientInfoForm />
                </RoleGuard>
              ),
            },
            {
              path: '/nurse/my-notes',
              element: (
                <RoleGuard allowedRoles={['nurse']}>
                  <MyNotes />
                </RoleGuard>
              ),
            },
            // ==========================================
            // DOCTOR ROUTES
            // ==========================================
            {
              path: '/doctor/dashboard',
              element: (
                <RoleGuard allowedRoles={['doctor']}>
                  <DoctorDashboard />
                </RoleGuard>
              ),
            },
            {
              path: '/doctor/review-queue',
              element: (
                <RoleGuard allowedRoles={['doctor']}>
                  <DoctorReviewQueue />
                </RoleGuard>
              ),
            },
            {
              path: '/doctor/profile',
              element: (
                <RoleGuard allowedRoles={['doctor']}>
                  <Profile />
                </RoleGuard>
              ),
            },
            {
              path: '/doctor/review/:id',
              element: (
                <RoleGuard allowedRoles={['doctor']}>
                  <EntityReviewPage />
                </RoleGuard>
              ),
            },
            // ==========================================
            // AUDITOR ROUTES
            // ==========================================
            {
              path: '/auditor/dashboard',
              element: (
                <RoleGuard allowedRoles={['auditor']}>
                  <Dashboard />
                </RoleGuard>
              ),
            },
            {
              path: '/auditor/audit-queue',
              element: (
                <RoleGuard allowedRoles={['auditor']}>
                  <ReviewQueue />
                </RoleGuard>
              ),
            },
            // ==========================================
            // PATIENT ROUTES
            // ==========================================
            {
              path: '/patient',
              element: (
                <RoleGuard allowedRoles={['patient', 'admin']}>
                  <PatientDashboard />
                </RoleGuard>
              ),
            },
            // ==========================================
            // SHARED & UTILITY
            // ==========================================
            {
              path: '/profile',
              element: <Profile />,
            },
            {
              path: '/notes/:id',
              element: <NoteDetails />,
            },
            {
              path: '/chat',
              element: (
                <RoleGuard allowedRoles={['doctor', 'nurse', 'coder', 'auditor', 'admin']}>
                  <Chat />
                </RoleGuard>
              ),
            },
            {
              path: '/icd-browser',
              element: <ICDBrowser />,
            },
            {
              path: '/dashboard',
              element: <DashboardRedirect />,
            },
            {
              path: '*',
              element: <DashboardRedirect />,
            },
          ],
        },
      ],
    },
  ]);

  return <RouterProvider router={router} />;
}


