import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { Login } from '../pages/Login';
import { Dashboard } from '../pages/Dashboard';
import { NewNote } from '../pages/NewNote';
import { NoteDetails } from '../pages/NoteDetails';
import { Admin } from '../pages/Admin';
import { ICDBrowser } from '../pages/ICDBrowser';
import { ProtectedRoute } from '../components/layout/ProtectedRoute';
import { RoleGuard } from '../components/layout/RoleGuard';
import { ROLES } from '../config/constants';
import { ClinicianDashboardView } from '../components/dashboard/ClinicianDashboardView';
import { AuditorDashboardView } from '../components/dashboard/AuditorDashboardView';
import { AdminDashboardView } from '../components/dashboard/AdminDashboardView';
import { LandingPage } from '../pages/LandingPage';
import type { RoleDashboardStats } from '../types/api.types';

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
      {
        path: '/dashboard',
        element: <Dashboard />,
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
        path: '/notes/:id',
        element: <NoteDetails />,
      },
      {
        path: '/admin',
        element: (
          <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.AUDITOR]}>
            <Admin />
          </RoleGuard>
        ),
      },
      {
        path: '/clinician',
        element: (
          <RoleGuard allowedRoles={[ROLES.CLINICIAN]}>
            <ClinicianDashboardView stats={{ notes_created: 0, patients_handled: 0, pending_notes: 0, notes_today: 0 } as RoleDashboardStats} />
          </RoleGuard>
        ),
      },
      {
        path: '/auditor',
        element: (
          <RoleGuard allowedRoles={[ROLES.AUDITOR]}>
            <AuditorDashboardView stats={{ pending_reviews: 0, approved: 0, rejected: 0, edited: 0, notes_today: 0 }} />
          </RoleGuard>
        ),
      },
      {
        path: '/icd-browser',
        element: <ICDBrowser />,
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
