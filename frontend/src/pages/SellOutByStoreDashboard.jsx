import React, { useState, useEffect, useCallback } from 'react';
import CategoryDonut from '../components/charts/CategoryDonut';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { StoreSalesBarChart } from '../components/dashboards/sellout-store/StoreSalesBarChart';
import { StoreProductsTable } from '../components/dashboards/sellout-store/StoreProductsTable';
import { useCookieState } from '../hooks/useCookieState';
import {
  dashboardService,
  hasEmptyFilterSelection,
} from '../services/dashboardService';
import { MESES } from '../constants/dates';
import { formatCompact, formatNumber } from '../utils/formatters';

const DEFAULT_STORE_FILTERS = {
  selectedAnios: [],
  selectedMeses: [],
  selectedSemanas: [],
  selectedDists: [],
  selectedStore: null,
};

const EMPTY_DATA = {
  kpis: { totalQty: 0, totalMonto: 0, activeStores: 0, avgSalesPerStore: '0' },
  stores: [],
  products: [],
  categories: [],
};

export default function SellOutByStoreDashboard() {
  const [dashboardData, setDashboardData] = useState({
    options: { anios: [], semanas: [], distribuidores: [] },
    ...EMPTY_DATA,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters, resetFilters] = useCookieState(
    'sell_out_by_store_filters_v2',
    DEFAULT_STORE_FILTERS,
    30
  );

  const updateFilter = useCallback(
    (key, value) => {
      setFilters((prev) => ({
        ...prev,
        [key]: typeof value === 'function' ? value(prev[key]) : value,
      }));
    },
    [setFilters]
  );

  useEffect(() => {
    const isNoneSelected = hasEmptyFilterSelection([
      filters.selectedAnios,
      filters.selectedMeses,
      filters.selectedSemanas,
      filters.selectedDists,
    ]);

    if (isNoneSelected) {
      setDashboardData((prev) => ({ ...prev, ...EMPTY_DATA }));
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    dashboardService
      .getSellOutByStore(filters, controller.signal)
      .then((response) => {
        if (!response || controller.signal.aborted) return;
        setDashboardData({
          options: {
            anios: response?.options?.anios ?? [],
            semanas: response?.options?.semanas ?? [],
            distribuidores: response?.options?.distribuidores ?? [],
          },
          kpis: {
            totalQty: response?.kpis?.totalQty ?? 0,
            totalMonto: response?.kpis?.totalMonto ?? 0,
            activeStores: response?.kpis?.activeStores ?? 0,
            avgSalesPerStore: response?.kpis?.avgSalesPerStore ?? '0',
          },
          stores: response?.stores ?? [],
          products: response?.products ?? [],
          categories: response?.categories ?? [],
        });
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err.message);
        setLoading(false);
      });

    return () => controller.abort();
  }, [filters]);

  const { options, kpis, stores, products, categories } = dashboardData;

  if (loading && stores.length === 0) {
    return (
      <div className="db-state-box">🔄 Cargando Sell Out por Tienda...</div>
    );
  }

  return (
    <div className="db-container">
      <header className="db-header">
        <h1 className="db-title">Sell Out by Store Analytics</h1>

        <div className="db-filters">
          <MultiSelectDropdown
            label="Year"
            options={options.anios}
            selectedValues={filters.selectedAnios || []}
            onChange={(val) => updateFilter('selectedAnios', val)}
          />
          <MultiSelectDropdown
            label="Month"
            options={MESES}
            selectedValues={filters.selectedMeses || []}
            onChange={(val) => updateFilter('selectedMeses', val)}
          />
          <MultiSelectDropdown
            label="Week"
            options={options.semanas}
            selectedValues={filters.selectedSemanas || []}
            onChange={(val) => updateFilter('selectedSemanas', val)}
          />
          <MultiSelectDropdown
            label="Distributor"
            options={options.distribuidores}
            selectedValues={filters.selectedDists || []}
            onChange={(val) => updateFilter('selectedDists', val)}
          />

          <button
            type="button"
            onClick={resetFilters}
            className="db-btn-reset"
            title="Restablecer todos los filtros"
          >
            🧹 Limpiar Filtros
          </button>
        </div>
      </header>

      {error && (
        <div className="db-alert-error">
          <span>⚠️ {error}</span>
        </div>
      )}

      <div className="db-kpi-grid" style={{ opacity: loading ? 0.65 : 1 }}>
        <div className="db-kpi-card" data-accent="canon">
          <span className="db-kpi-label">TOTAL QTY (SELL OUT)</span>
          <div className="db-kpi-value">{formatCompact(kpis.totalQty)}</div>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">SKUs con Venta</span>
          <div className="db-kpi-value">{formatNumber(products.length)}</div>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">TIENDAS ACTIVAS</span>
          <div className="db-kpi-value">{formatNumber(kpis.activeStores)}</div>
        </div>

        <div className="db-kpi-card" data-accent="warning">
          <span className="db-kpi-label">VENTA PROM. POR TIENDA</span>
          <div className="db-kpi-value">
            {kpis.avgSalesPerStore} <span className="db-kpi-unit">uds</span>
          </div>
        </div>
      </div>

      <div className="db-grid-2" style={{ opacity: loading ? 0.65 : 1 }}>
        <StoreSalesBarChart
          stores={stores}
          selectedStore={filters.selectedStore || null}
          onSelectStore={(val) => updateFilter('selectedStore', val)}
        />

        <div className="db-col-stack">
          <StoreProductsTable products={products} />

          <div className="db-card">
            <h3 className="db-card-title">Sell Out by Category</h3>
            <div className="db-chart-box sm">
              <CategoryDonut
                data={categories}
                totalLabel="CATEGORIES"
                selectedCategory={null}
                onSelect={() => {}}
                isCurrency={false}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
