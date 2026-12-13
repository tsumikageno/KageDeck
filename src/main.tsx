import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {AppErrorBoundary} from './components/AppErrorBoundary';
import {OfflineStatus} from './components/OfflineStatus';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Nook could not find its root element.');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
    <OfflineStatus />
  </StrictMode>
);
