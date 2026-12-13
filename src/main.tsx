import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { AppError } from './components/Problems';
import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <AppError>
        <App />
      </AppError>
    </HashRouter>
  </StrictMode>,
);
