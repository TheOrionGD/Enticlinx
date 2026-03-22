import AppRouter from './src/router';
import { ToastContainer } from './src/components/ui/Toast';
import { useToastStore } from './src/store/toastStore';

export default function App() {
  const { toasts, removeToast } = useToastStore();

  return (
    <>
      <AppRouter />
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </>
  );
}
