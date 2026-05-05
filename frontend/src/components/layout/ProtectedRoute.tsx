import { Navigate, Outlet } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { Loader2 } from 'lucide-react';

export const ProtectedRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [sidebarWidth, setSidebarWidth] = useState(240);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f19]">
        <Loader2 className="h-8 w-8 text-violet-400 animate-spin" />
        <span className="ml-3 text-slate-400 font-medium">Validating Session...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex min-h-screen bg-light-cyan text-text-primary">
      <Sidebar onWidthChange={setSidebarWidth} />
      <main className="flex-1 relative transition-all duration-300" style={{ marginLeft: sidebarWidth }}>
        <div className="scanline pointer-events-none" />
        <Topbar />
        <div className="p-10 max-w-7xl mx-auto">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
};

