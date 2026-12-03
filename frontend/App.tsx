import { useEffect } from 'react';
import AppRouter from './src/router';
import { useConstantsStore } from './src/store/constantsStore';

export default function App() {
  const { fetchConstants } = useConstantsStore();

  useEffect(() => {
    fetchConstants();
  }, [fetchConstants]);

  return (
    <AppRouter />
  );
}
