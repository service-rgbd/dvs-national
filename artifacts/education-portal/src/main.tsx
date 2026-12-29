import { createRoot } from 'react-dom/client';
import { setBaseUrl } from '@workspace/api-client-react';

import App from './App';
import { ErrorBoundary } from '@/components/error-boundary';
import { portalSurface } from '@/config/agents-portal';

import './index.css';
import './styles/dashboard-desktop.css';
import './styles/control-states.css';
import './styles/pwa-responsive.css';

const DEFAULT_PUBLIC_API_ORIGIN = 'https://api-dvs.voyagesdecouvertes-menaet.ci';
const apiOrigin = import.meta.env.VITE_API_ORIGIN?.trim();
if (apiOrigin) {
  setBaseUrl(apiOrigin.replace(/\/+$/, ''));
} else if (
  import.meta.env.PROD &&
  (portalSurface === 'discover' || portalSurface === 'public')
) {
  // Le proxy Pages de la vitrine n’expose pas encore /api/drena ni l’inscription.
  // L’origine API est déjà autorisée par CORS pour ce domaine public.
  setBaseUrl(DEFAULT_PUBLIC_API_ORIGIN);
}

createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
  },
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
