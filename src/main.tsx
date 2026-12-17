import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { App } from './App';

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  window.__vicevaultInstallPrompt = event as BeforeInstallPromptEvent;
  window.dispatchEvent(new Event('vicevault-install-ready'));
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
