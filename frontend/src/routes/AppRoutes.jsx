import React, { lazy, Component } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';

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

const SalesBaseDashboard = lazyWithRetry(
  () => import('../pages/SalesDashboard')
);
const PhotoshopDashboard = lazyWithRetry(
  () => import('../pages/PhotoshopDashboard')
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

export default function AppRoutes({ enableRouterWrapper = true }) {
  const routesContent = (
    <ChunkErrorBoundary>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Navigate to="sales-base" replace />} />
          <Route path="sales-base" element={<SalesBaseDashboard />} />
          <Route path="photoshop" element={<PhotoshopDashboard />} />
          <Route
            path="inventory-monthly"
            element={<InventoryMonthlyDashboard />}
          />
          <Route path="sales-detail" element={<SalesDetailDashboard />} />
          <Route path="weekly-sellout" element={<WeeklySellOutDashboard />} />
          <Route
            path="weekly-inventory"
            element={<WeeklyInventoryDashboard />}
          />
          <Route path="store-level" element={<StoreLevelDashboard />} />
          <Route path="executive" element={<ExecutiveDashboard />} />
          <Route path="reports" element={<ReportsDashboard />} />
          <Route path="*" element={<Navigate to="sales-base" replace />} />
        </Route>
      </Routes>
    </ChunkErrorBoundary>
  );

  if (!enableRouterWrapper) {
    return routesContent;
  }

  return (
    <BrowserRouter basename="/retail-analytics">{routesContent}</BrowserRouter>
  );
}
