import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initSupabaseClient } from '@/src/services/supabaseClient';
import './index.css';

async function bootstrap() {
  await initSupabaseClient();
  const { default: App } = await import('./App.tsx');

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
