import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { ApplicationPage } from './application-page';
import { ApplicationsPage } from './applications-page';
import { CategoriesPage } from './categories-page';
import { DisputePage } from './dispute-page';
import { DisputesPage } from './disputes-page';
import { FeatureFlagsPage } from './feature-flags-page';
import './index.css';
import { MetricsPage } from './metrics-page';
import { ReviewsPage } from './reviews-page';
import { Shell } from './shell';
import { VendorsPage } from './vendors-page';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const router = createBrowserRouter([
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <ApplicationsPage /> },
      { path: 'applications/:vendorId', element: <ApplicationPage /> },
      { path: 'disputes', element: <DisputesPage /> },
      { path: 'disputes/:id', element: <DisputePage /> },
      { path: 'reviews', element: <ReviewsPage /> },
      { path: 'vendors', element: <VendorsPage /> },
      { path: 'metrics', element: <MetricsPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'feature-flags', element: <FeatureFlagsPage /> },
    ],
  },
]);

const root = document.getElementById('root');
if (!root) throw new Error('Missing root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
