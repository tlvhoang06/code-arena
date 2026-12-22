import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './shared/styles/theme.css';
import './shared/styles/editorial.css';
import './shared/styles/ui-blocks.css';

async function bootstrap() {
  if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
    const { initDevMockApi } = await import('./core/dev/devMockApi');
    initDevMockApi();
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

void bootstrap();
