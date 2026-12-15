import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createQueryClient } from './lib/api';
import { routes } from './routes';
import '@fontsource-variable/plus-jakarta-sans';
import './styles/global.css';

// The server-rendered title is for search engines; each page sets its own <title>,
// and the browser shows the first one in the document, so drop the server's.
document.querySelector('title[data-seo]')?.remove();

const router = createBrowserRouter(routes);
const queryClient = createQueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
