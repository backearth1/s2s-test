import React, { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';

import { Skeleton } from '@client/src/components/ui/skeleton';

import Layout from './components/Layout';
import ConsolePage from './pages/Console/ConsolePage';
import NotFound from './pages/NotFound/NotFound';

const ActionTestPage = lazy(() => import('@client/src/pages/ActionTest/ActionTestPage'));
const ArchitecturePage = lazy(() => import('@client/src/pages/Architecture/ArchitecturePage'));
const LlmTtsPage = lazy(() => import('@client/src/pages/LlmTts/LlmTtsPage'));
const PersonasPage = lazy(() => import('@client/src/pages/Personas/PersonasPage'));
const SessionsPage = lazy(() => import('@client/src/pages/Sessions/SessionsPage'));
const SettingsPage = lazy(() => import('@client/src/pages/Settings/SettingsPage'));

const PageFallback = () => (
  <div className="mx-auto w-full max-w-[1200px] px-4 py-6 lg:px-6">
    <Skeleton className="h-7 w-40" />
    <Skeleton className="mt-3 h-4 w-72" />
    <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Skeleton className="h-[420px] rounded-lg" />
      <Skeleton className="h-[420px] rounded-lg" />
    </div>
  </div>
);

const page = (element: React.ReactNode) => (
  <React.Suspense fallback={<PageFallback />}>{element}</React.Suspense>
);

const RoutesComponent = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<ConsolePage />} />
        <Route path="llm-tts" element={page(<LlmTtsPage />)} />
        <Route path="action-test" element={page(<ActionTestPage />)} />
        <Route path="personas" element={page(<PersonasPage />)} />
        <Route path="sessions" element={page(<SessionsPage />)} />
        <Route path="architecture" element={page(<ArchitecturePage />)} />
        <Route path="settings" element={page(<SettingsPage />)} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default RoutesComponent;
