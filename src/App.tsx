import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppDataProvider, useAppData } from './app/AppDataProvider';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { Button } from './components/ui/Button';
import { EmptyState } from './components/ui/EmptyState';
import { AppLoading } from './components/ui/Skeleton';

const HomePage = lazy(() =>
  import('./pages/HomePage').then((module) => ({ default: module.HomePage })),
);
const CatalogPage = lazy(() =>
  import('./pages/CatalogPage').then((module) => ({ default: module.CatalogPage })),
);
const VehicleDetailPage = lazy(() =>
  import('./pages/VehicleDetailPage').then((module) => ({ default: module.VehicleDetailPage })),
);
const OwnedVehicleDetailPage = lazy(() =>
  import('./pages/OwnedVehicleDetailPage').then((module) => ({
    default: module.OwnedVehicleDetailPage,
  })),
);
const GaragesPage = lazy(() =>
  import('./pages/GaragesPage').then((module) => ({ default: module.GaragesPage })),
);
const GarageDetailPage = lazy(() =>
  import('./pages/GarageDetailPage').then((module) => ({ default: module.GarageDetailPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
);

function AppStateGate() {
  const { loading, catalogError, storageError, retryCatalog, t } = useAppData();
  if (loading) return <AppLoading />;
  if (storageError)
    return (
      <main className="fatal-error">
        <EmptyState
          icon="hard-drives"
          title={t('storageError')}
          body={t('storageErrorBody')}
          action={<Button onClick={() => window.location.reload()}>{t('retry')}</Button>}
        />
      </main>
    );
  if (catalogError)
    return (
      <main className="fatal-error">
        <EmptyState
          icon="database"
          title={t('catalogError')}
          body={catalogError}
          action={<Button onClick={retryCatalog}>{t('retry')}</Button>}
        />
      </main>
    );
  return (
    <Suspense fallback={<AppLoading />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="catalog" element={<CatalogPage />} />
          <Route path="catalog/:vehicleId" element={<VehicleDetailPage />} />
          <Route path="collection/:ownedVehicleId" element={<OwnedVehicleDetailPage />} />
          <Route path="garages" element={<GaragesPage />} />
          <Route path="garages/:garageId" element={<GarageDetailPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppDataProvider>
          <AppStateGate />
        </AppDataProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
