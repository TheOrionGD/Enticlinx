import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { useAuthStore } from './src/store/authStore';

// Initialize auth on app start
const initializeApp = () => {
  const { initializeAuth } = useAuthStore.getState();
  initializeAuth();
};

initializeApp();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
