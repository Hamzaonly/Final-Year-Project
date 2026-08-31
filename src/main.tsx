import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.tsx';
import './index.css';

const rootEl = document.getElementById('root');
try {
  createRoot(rootEl!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );
} catch (err) {
  // Log and show a visible error if boot fails before React ErrorBoundary
  // eslint-disable-next-line no-console
  console.error('App failed to mount', err);
  if (rootEl) {
    const errorContainer = document.createElement('div');
    errorContainer.style.cssText = 'padding:20px;color:#b91c1c;background:#fff';
    const title = document.createElement('h2');
    title.textContent = 'App failed to start';
    const details = document.createElement('pre');
    details.style.cssText = 'white-space:pre-wrap;color:#b91c1c';
    details.textContent = String(err);
    const hint = document.createElement('p');
    hint.textContent = 'Check the browser console and terminal for details.';
    errorContainer.append(title, details, hint);
    rootEl.replaceChildren(errorContainer);
  }
}
