import { useEffect } from 'react';
import { shallow } from 'zustand/shallow';
import { useAuthStore } from '../store/authStore';
import { useDashboardStore } from '../store/dashboardStore';
import { useNoteStore } from '../store/noteStore';
import { ROLES } from '../config/constants';
import { Spinner } from '../components/ui/Spinner';
import { AlertCircle } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { AdminDashboardView } from '../components/dashboard/AdminDashboardView';
import { ClinicianDashboardView } from '../components/dashboard/ClinicianDashboardView';
import { AuditorDashboardView } from '../components/dashboard/AuditorDashboardView';
import { useNavigate } from 'react-router-dom';

export const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { stats, isLoading, error, fetchDashboard, clearError } = useDashboardStore(
    state => ({
      stats: state.stats,
      isLoading: state.isLoading,
      error: state.error,
      fetchDashboard: state.fetchDashboard,
      clearError: state.clearError
    }),
    shallow
  );
  const { fetchNotes } = useNoteStore();

  useEffect(() => {
    if (user?.role) {
      fetchDashboard(user.role);
      if (user.role === ROLES.CLINICIAN) {
        fetchNotes();
        navigate('/clinician');
      } else if (user.role === ROLES.AUDITOR) {
        navigate('/auditor');
      }
    }
  }, [user?.role, fetchDashboard]);

  if (isLoading && !stats) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Dashboard Sync Error"
        description={error.message || "Unable to retrieve dashboard statistics."}
        action={
          <Button onClick={() => {
            clearError();
            if (user?.role) fetchDashboard(user.role);
          }}>
            Retry Connection
          </Button>
        }
      />
    );
  }

  const roleToComponent = {
    [ROLES.ADMIN]: <AdminDashboardView stats={stats || {}} />,
    [ROLES.CLINICIAN]: <ClinicianDashboardView stats={stats || {}} />,
    [ROLES.AUDITOR]: <AuditorDashboardView stats={(stats as any) || { pending_reviews: 0, approved: 0, rejected: 0, edited: 0, notes_today: 0 }} />,
  };

  const DashboardComponent = roleToComponent[user?.role as keyof typeof roleToComponent];

  if (!DashboardComponent) {
    return (
      <EmptyState
        title="Access Denied"
        description="Your role does not have access to this dashboard."
      />
    );
  }

  return DashboardComponent;
};
