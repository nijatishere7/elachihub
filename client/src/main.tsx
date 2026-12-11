import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { FeedbackProvider } from './context/FeedbackContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { listenForErrors } from './services/errorReport';

if (import.meta.env.PROD) listenForErrors();

// iOS 16px-dən kiçik sahəyə toxunanda səhifəni böyüdür. maximum-scale bunu söndürür; iOS barmaqla böyütməyə yenə icazə verir.
// Yalnız iOS-da: Android-də maximum-scale barmaqla böyütməni bağlayır, ora toxunmuruq.
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (isIOS) {
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (viewport && !viewport.content.includes('maximum-scale')) viewport.content += ', maximum-scale=1';
}

// Yalnız production-da: dev serverdə keş köhnə kodu göstərməsin
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <FeedbackProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </FeedbackProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
