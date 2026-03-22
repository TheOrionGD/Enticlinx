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

import { LandingPage } from '../pages/LandingPage';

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
