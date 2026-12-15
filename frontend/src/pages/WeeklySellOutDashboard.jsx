import React, { useState, useEffect, useCallback } from 'react';
import TopProductsBar from '../components/charts/TopProductsBar';
import CategoryDonut from '../components/charts/CategoryDonut';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { WeeklyTrendLineChart } from '../components/dashboards/weekly-sellout/WeeklyTrendLineChart';
import { WeeklyComparisonTable } from '../components/dashboards/weekly-sellout/WeeklyComparisonTable';
import { useCookieState } from '../hooks/useCookieState';
import { useWeeklySellOutAnalytics } from '../hooks/useWeeklySellOutAnalytics';
import { dashboardService } from '../services/dashboardService';
import { MESES, QUARTERS } from '../constants/dates';
import { formatCompact, formatNumber } from '../utils/formatters';

const DEFAULT_WEEKLY_SELLOUT_FILTERS = {
  selectedAnios: [],
  selectedMeses: [],
  selectedQuarters: [],
  selectedSemanas: [],
  selectedCategories: [],
  selectedDists: [],
};

export default function WeeklySellOutDashboard() {
  const [rawData, setRawData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters, resetFilters] = useCookieState(
    'weekly_sellout_filters_v1',
    DEFAULT_WEEKLY_SELLOUT_FILTERS,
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

  const loadData = useCallback((signal) => {
    setLoading(true);
    setError(null);

    dashboardService
      .getWeeklySellOut(signal)
      .then((arr) => {
        if (!arr || signal?.aborted) return;
        setRawData(arr);
        setLoading(false);
      })
      .catch((err) => {
        if (signal?.aborted) return;
        setError(err.message || 'Error desconocido.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const {
    filterOptions,
    aniosEnFiltro,
    weeklyChartData,
    categoryChartData,
    hwData,
    consData,
    tableProductsComp,
    tableTotals,
    kpis,
  } = useWeeklySellOutAnalytics(rawData, filters);

  if (loading) {
    return (
      <div className="db-state-box">
        🔄 Cargando Weekly Sell Out Analytics...
      </div>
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
        <h1 className="db-title">Weekly Sell Out Analytics</h1>

        <div className="db-filters">
          <MultiSelectDropdown
            label="Year"
            options={filterOptions.anios}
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
            label="Quarter"
            options={QUARTERS}
            selectedValues={filters.selectedQuarters || []}
            onChange={(val) => updateFilter('selectedQuarters', val)}
          />
          <MultiSelectDropdown
            label="Week"
            options={filterOptions.semanas}
            selectedValues={filters.selectedSemanas || []}
            onChange={(val) => updateFilter('selectedSemanas', val)}
          />
          <MultiSelectDropdown
            label="Category"
            options={filterOptions.categories}
            selectedValues={filters.selectedCategories || []}
            onChange={(val) => updateFilter('selectedCategories', val)}
          />
          <MultiSelectDropdown
            label="Distributor"
            options={filterOptions.dists}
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

      <div className="db-kpi-grid">
        <div className="db-kpi-card" data-accent="canon">
          <span className="db-kpi-label">TOTAL QTY (SELL OUT)</span>
          <div className="db-kpi-value">{formatCompact(kpis.totalQty)}</div>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">SKUs con Venta</span>
          <div className="db-kpi-value">
            {formatNumber(kpis.activeProducts)}
          </div>
        </div>

        <div
          className="db-kpi-card"
          data-accent={kpis.yoyGrowth >= 0 ? 'success' : 'danger'}
        >
          <span className="db-kpi-label">
            {aniosEnFiltro.length >= 2
              ? `YoY (${aniosEnFiltro[0]} vs ${aniosEnFiltro[1]})`
              : 'YoY GROWTH'}
          </span>
          <div className="db-kpi-value">
            {kpis.yoyGrowth >= 0
              ? `+${kpis.yoyGrowth.toFixed(1)}%`
              : `${kpis.yoyGrowth.toFixed(1)}%`}
          </div>
        </div>

        <div className="db-kpi-card" data-accent="warning">
          <span className="db-kpi-label">MIX SHARE (HW / CONS)</span>
          <div className="db-kpi-value">
            {kpis.hwShare}% <span className="db-kpi-unit">HW</span> /{' '}
            {kpis.consShare}% <span className="db-kpi-unit">Cons</span>
          </div>
        </div>
      </div>

      <div className="db-grid-2">
        <WeeklyTrendLineChart
          data={weeklyChartData}
          aniosEnFiltro={aniosEnFiltro}
        />

        <div className="db-card">
          <h3 className="db-card-title">Sell Out by Category</h3>
          <div className="db-chart-box">
            <TopProductsBar data={categoryChartData} metricMode="unidades" />
          </div>
        </div>
      </div>

      <div className="db-grid-3">
        <div className="db-card">
          <h3 className="db-card-title">SELL OUT HW</h3>
          <div className="db-chart-box sm">
            <CategoryDonut
              data={hwData}
              totalLabel="TOTAL HW"
              isCurrency={false}
            />
          </div>
        </div>

        <div className="db-card">
          <h3 className="db-card-title">SELL OUT CONSUMABLES</h3>
          <div className="db-chart-box sm">
            <CategoryDonut
              data={consData}
              totalLabel="TOTAL CONSUMABLES"
              isCurrency={false}
            />
          </div>
        </div>

        <WeeklyComparisonTable
          products={tableProductsComp}
          aniosEnFiltro={aniosEnFiltro}
          totals={tableTotals}
        />
      </div>
    </div>
  );
}
