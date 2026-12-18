import React, { lazy, Component } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import { AuthProvider, useAuth } from '../context/AuthContext';
import LoginPage from '../pages/LoginPage';

function getDefaultRoute(user) {
  const channels = user?.channels || [];
  if (channels.includes('retail')) return '/sales-base';
  if (channels.includes('photoshop')) return '/photoshop';
  return null;
}

function ProtectedRoute({ children, channel }) {
  const { user, checking } = useAuth();
  if (checking) {
    return <div className="db-state-box">🔄 Verificando sesión...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (channel && !(user.channels || []).includes(channel)) {
    const fallback = getDefaultRoute(user);
    if (!fallback) {
      return (
        <div className="db-state-box error">
          No tienes canales asignados. Contacta al administrador.
        </div>
      );
    }
    return <Navigate to={fallback} replace />;
  }

  return children;
}

function HomeRedirect() {
  const { user } = useAuth();
  const fallback = getDefaultRoute(user);
  if (!fallback) {
    return (
      <div className="db-state-box error">
        No tienes canales asignados. Contacta al administrador.
      </div>
    );
  }
  return <Navigate to={fallback} replace />;
}

const lazyWithRetry = (componentImport) =>
  lazy(async () => {
    const storageKey = 'chunk_retry_reloaded';
    const hasAlreadyRetried =
      window.sessionStorage.getItem(storageKey) === 'true';

    try {
      const component = await componentImport();
      window.sessionStorage.removeItem(storageKey);
      return component;
    } catch (error) {
      if (!hasAlreadyRetried) {
        window.sessionStorage.setItem(storageKey, 'true');
        window.location.reload();
        return new Promise(() => {});
      }
      throw error;
    }
  });

class ChunkErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error al cargar el módulo lazy:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="db-state-box error">
          <p style={{ fontWeight: 'bold', fontSize: '16px' }}>
            ⚠️ Error de carga en el módulo
          </p>
          <p style={{ fontSize: '13px', marginBottom: '16px' }}>
            Hubo un problema al descargar esta sección. Es posible que haya una
            nueva versión disponible.
          </p>
          <button
            type="button"
            className="db-btn-primary"
            onClick={() => {
              window.sessionStorage.removeItem('chunk_retry_reloaded');
              window.location.reload();
            }}
          >
            Recargar Página
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const RouteLoadingFallback = () => (
  <div className="db-state-box">🔄 Cargando módulo...</div>
);

// --- Retail ---
const SalesBaseDashboard = lazyWithRetry(
  () => import('../pages/SalesDashboard')
);
const InventoryMonthlyDashboard = lazyWithRetry(
  () => import('../pages/InventoryDashboard')
);
const SalesDetailDashboard = lazyWithRetry(
  () => import('../pages/SellOutDashboard')
);
const WeeklySellOutDashboard = lazyWithRetry(
  () => import('../pages/WeeklySellOutDashboard')
);
const WeeklyInventoryDashboard = lazyWithRetry(
  () => import('../pages/WeeklyInventoryDashboard')
);
const StoreLevelDashboard = lazyWithRetry(
  () => import('../pages/SellOutByStoreDashboard')
);
const ExecutiveDashboard = lazyWithRetry(
  () => import('../pages/InventorySellOutSellInDashboard')
);
const ReportsDashboard = lazyWithRetry(
  () => import('../pages/ReportsDashboard')
);

// --- Photoshop ---
const PhotoshopDashboard = lazyWithRetry(
  () => import('../pages/PhotoshopDashboard')
);
const PhotoshopSellOutDashboard = lazyWithRetry(
  () => import('../pages/PhotoshopSellOutDashboard')
);
const PhotoshopInventoryDashboard = lazyWithRetry(
  () => import('../pages/PhotoshopInventoryDashboard')
);

export default function AppRoutes({ enableRouterWrapper = true }) {
  const routesContent = (
    <AuthProvider>
      <ChunkErrorBoundary>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<HomeRedirect />} />

            {/* Canal Retail */}
            <Route
              path="sales-base"
              element={
                <ProtectedRoute channel="retail">
                  <SalesBaseDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="inventory-monthly"
              element={
                <ProtectedRoute channel="retail">
                  <InventoryMonthlyDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="sales-detail"
              element={
                <ProtectedRoute channel="retail">
                  <SalesDetailDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="weekly-sellout"
              element={
                <ProtectedRoute channel="retail">
                  <WeeklySellOutDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="weekly-inventory"
              element={
                <ProtectedRoute channel="retail">
                  <WeeklyInventoryDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="store-level"
              element={
                <ProtectedRoute channel="retail">
                  <StoreLevelDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="executive"
              element={
                <ProtectedRoute channel="retail">
                  <ExecutiveDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="reports"
              element={
                <ProtectedRoute channel="retail">
                  <ReportsDashboard />
                </ProtectedRoute>
              }
            />

            {/* Canal Photoshop */}
            <Route
              path="photoshop"
              element={
                <ProtectedRoute channel="photoshop">
                  <PhotoshopDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="photoshop-sellout"
              element={
                <ProtectedRoute channel="photoshop">
                  <PhotoshopSellOutDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="photoshop-inventory"
              element={
                <ProtectedRoute channel="photoshop">
                  <PhotoshopInventoryDashboard />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<HomeRedirect />} />
          </Route>
        </Routes>
      </ChunkErrorBoundary>
    </AuthProvider>
  );

  if (!enableRouterWrapper) {
    return routesContent;
  }

  return (
    <BrowserRouter basename="/retail-analytics">{routesContent}</BrowserRouter>
  );
}
