import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { useProjectStore } from './store/useProjectStore';
import { useUiStore } from './store/useUiStore';

// acesso para depuração/testes automatizados
(window as unknown as Record<string, unknown>).__planta = { project: useProjectStore, ui: useUiStore };

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
