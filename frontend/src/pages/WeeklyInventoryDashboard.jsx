import React, { useState, useEffect, useCallback } from 'react';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { InventoryDonutCard } from '../components/dashboards/weekly-inventory/InventoryDonutCard';
import { InventoryChartsColumn } from '../components/dashboards/weekly-inventory/InventoryChartsColumn';
import { InventoryStockTable } from '../components/dashboards/weekly-inventory/InventoryStockTable';
import { useCookieState } from '../hooks/useCookieState';
import { useWeeklyInventoryAnalytics } from '../hooks/useWeeklyInventoryAnalytics';
import {
  dashboardService,
  hasEmptyFilterSelection,
} from '../services/dashboardService';
import { MESES, QUARTERS } from '../constants/dates';
import { formatCompact, formatNumber } from '../utils/formatters';

const DEFAULT_WEEKLY_INVENTORY_FILTERS = {
  selectedDists: [],
  selectedAnios: [],
  selectedQuarters: [],
  selectedMeses: [],
  selectedWeeks: [],
  selectedProducts: [],
};

const EMPTY_INVENTORY_DATA = {
  kpis: {
    totalLatestStock: 0,
    avgWeeklyStock: 0,
    stockCoverageWeeks: '0.0',
    activeMercuryCount: 0,
    topDistributor: 'N/A',
    topDistributorPct: 0,
  },
  weeklyChart: [],
  categoryChart: [],
  hwPie: [],
  supplyPie: [],
  productsTable: [],
};

export default function WeeklyInventoryDashboard() {
  const [dashboardData, setDashboardData] = useState({
    options: { distribuidores: [], anios: [], weeks: [], products: [] },
    ...EMPTY_INVENTORY_DATA,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters, resetFilters] = useCookieState(
    'weekly_inventory_filters_v1',
    DEFAULT_WEEKLY_INVENTORY_FILTERS,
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

  const loadData = useCallback(
    (signal) => {
      const isNoneSelected = hasEmptyFilterSelection([
        filters.selectedDists,
        filters.selectedAnios,
        filters.selectedQuarters,
        filters.selectedMeses,
        filters.selectedWeeks,
        filters.selectedProducts,
      ]);

      if (isNoneSelected) {
        setDashboardData((prev) => ({ ...prev, ...EMPTY_INVENTORY_DATA }));
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      dashboardService
        .getWeeklyInventory(filters, signal)
        .then((response) => {
          if (!response || signal?.aborted) return;
          setDashboardData({
            options: {
              distribuidores: response?.options?.distribuidores ?? [],
              anios: response?.options?.anios ?? [],
              weeks: response?.options?.weeks ?? [],
              products: response?.options?.products ?? [],
            },
            kpis: {
              totalLatestStock: response?.kpis?.totalLatestStock ?? 0,
              avgWeeklyStock: response?.kpis?.avgWeeklyStock ?? 0,
              stockCoverageWeeks: response?.kpis?.stockCoverageWeeks ?? '0.0',
              activeMercuryCount: response?.kpis?.activeMercuryCount ?? 0,
              topDistributor: response?.kpis?.topDistributor ?? 'N/A',
              topDistributorPct: response?.kpis?.topDistributorPct ?? 0,
            },
            weeklyChart: response?.weeklyChart ?? [],
            categoryChart: response?.categoryChart ?? [],
            hwPie: response?.hwPie ?? [],
            supplyPie: response?.supplyPie ?? [],
            productsTable: response?.productsTable ?? [],
          });
          setLoading(false);
        })
        .catch((err) => {
          if (signal?.aborted) return;
          setError(err.message || 'Error desconocido.');
          setLoading(false);
        });
    },
    [filters]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const { aniosAMostrar, hwSeries, supplySeries, totalTableStock } =
    useWeeklyInventoryAnalytics(dashboardData, filters);

  const { options, kpis, weeklyChart, categoryChart, productsTable } =
    dashboardData;

  if (loading && weeklyChart.length === 0) {
    return (
      <div className="db-state-box">🔄 Cargando Inventario Semanal...</div>
    );
  }

  if (error) {
    return (
      <div className="db-state-box error">
        <p>⚠️ Error al cargar el Dashboard: {error}</p>
        <button
          type="button"
          className="db-btn-primary"
          onClick={() => loadData()}
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="db-container">
      <header className="db-header">
        <h1 className="db-title">Inventory (Weekly)</h1>

        <div className="db-filters">
          <MultiSelectDropdown
            label="Distributor"
            options={options.distribuidores}
            selectedValues={filters.selectedDists || []}
            onChange={(val) => updateFilter('selectedDists', val)}
          />
          <MultiSelectDropdown
            label="Year"
            options={options.anios}
            selectedValues={filters.selectedAnios || []}
            onChange={(val) => updateFilter('selectedAnios', val)}
          />
          <MultiSelectDropdown
            label="Quarter"
            options={QUARTERS}
            selectedValues={filters.selectedQuarters || []}
            onChange={(val) => updateFilter('selectedQuarters', val)}
          />
          <MultiSelectDropdown
            label="Month"
            options={MESES}
            selectedValues={filters.selectedMeses || []}
            onChange={(val) => updateFilter('selectedMeses', val)}
          />
          <MultiSelectDropdown
            label="Week"
            options={options.weeks}
            selectedValues={filters.selectedWeeks || []}
            onChange={(val) => updateFilter('selectedWeeks', val)}
          />
          <MultiSelectDropdown
            label="Mercury"
            options={options.products}
            selectedValues={filters.selectedProducts || []}
            onChange={(val) => updateFilter('selectedProducts', val)}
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

      <div className="db-kpi-grid" style={{ opacity: loading ? 0.65 : 1 }}>
        <div className="db-kpi-card" data-accent="slate">
          <span className="db-kpi-label">TOTAL STOCK (LATEST)</span>
          <div className="db-kpi-value">
            {formatNumber(kpis.totalLatestStock)}
          </div>
        </div>

        <div className="db-kpi-card" data-accent="info">
          <span className="db-kpi-label">WEEKLY AVG STOCK</span>
          <div className="db-kpi-value">
            {formatCompact(kpis.avgWeeklyStock)}
          </div>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">INVENTORY COVERAGE</span>
          <div className="db-kpi-value">
            {kpis.stockCoverageWeeks} <span className="db-kpi-unit">Wks</span>
          </div>
        </div>

        <div className="db-kpi-card" data-accent="canon">
          <span className="db-kpi-label">ACTIVE MERCURY</span>
          <div className="db-kpi-value">
            {kpis.activeMercuryCount}{' '}
            <span className="db-kpi-unit">
              ({kpis.topDistributor}: {kpis.topDistributorPct}%)
            </span>
          </div>
        </div>
      </div>

      <div className="db-grid-3" style={{ opacity: loading ? 0.65 : 1 }}>
        <InventoryChartsColumn
          weeklyChart={weeklyChart}
          categoryChart={categoryChart}
          aniosAMostrar={aniosAMostrar}
        />

        <div className="db-col-stack">
          <InventoryDonutCard
            title="INVENTORY HW"
            items={hwSeries.colored}
            total={hwSeries.total}
          />
          <InventoryDonutCard
            title="INVENTORY CONSUMABLES"
            items={supplySeries.colored}
            total={supplySeries.total}
          />
        </div>

        <InventoryStockTable
          productsTable={productsTable}
          totalStock={totalTableStock}
        />
      </div>
    </div>
  );
}
