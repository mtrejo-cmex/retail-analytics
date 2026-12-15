import React, { useState, useEffect, useCallback } from 'react';
import TrendChart from '../components/charts/TrendChart';
import CategoryDonut from '../components/charts/CategoryDonut';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { useCookieState } from '../hooks/useCookieState';
import { useExecutiveAnalytics } from '../hooks/useExecutiveAnalytics';
import { dashboardService } from '../services/dashboardService';
import { MESES, QUARTERS } from '../constants/dates';
import { formatCompact } from '../utils/formatters';

const DEFAULT_EXECUTIVE_FILTERS = {
  viewMetric: 'UNITS',
  selectedMercury: [],
  selectedCDC: [],
  selectedDists: [],
  selectedMeses: [],
  selectedQuarters: [],
  selectedAnios: [],
};

export default function InventorySellOutSellInDashboard() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters, resetFilters] = useCookieState(
    'executive_dashboard_filters_v2',
    DEFAULT_EXECUTIVE_FILTERS,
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
      .getExecutiveUnifiedData(signal)
      .then((list) => {
        if (!list || signal?.aborted) return;
        setData(list);
        setLoading(false);
      })
      .catch((err) => {
        if (signal?.aborted) return;
        setError(err.message || 'Error al conectar con la API.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const {
    isAmount,
    filterOptions,
    monthlyTrendData,
    dataPieHW,
    dataPieSupply,
    kpis,
  } = useExecutiveAnalytics(data, filters);

  if (loading) {
    return (
      <div className="db-state-box">
        🔄 Cargando Executive Dashboard (Sell In, Inventory, Sell Out)...
      </div>
    );
  }

  if (error) {
    return (
      <div className="db-state-box error">
        <p>⚠️ Error al cargar datos: {error}</p>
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
        <h1 className="db-title">Inventory, Sell Out and Sell In</h1>

        <div className="db-filters">
          <MultiSelectDropdown
            label="Mercury"
            options={filterOptions.mercury}
            selectedValues={filters.selectedMercury || []}
            onChange={(val) => updateFilter('selectedMercury', val)}
          />
          <MultiSelectDropdown
            label="CDC"
            options={filterOptions.cdc}
            selectedValues={filters.selectedCDC || []}
            onChange={(val) => updateFilter('selectedCDC', val)}
          />
          <MultiSelectDropdown
            label="Distributor"
            options={filterOptions.dists}
            selectedValues={filters.selectedDists || []}
            onChange={(val) => updateFilter('selectedDists', val)}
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
            label="Year"
            options={filterOptions.anios}
            selectedValues={filters.selectedAnios || []}
            onChange={(val) => updateFilter('selectedAnios', val)}
          />

          <div className="db-toggle-group">
            <button
              type="button"
              onClick={() => updateFilter('viewMetric', 'UNITS')}
              className={`db-toggle-btn ${!isAmount ? 'active' : ''}`}
            >
              QTY
            </button>
            <button
              type="button"
              onClick={() => updateFilter('viewMetric', 'AMOUNT')}
              className={`db-toggle-btn ${isAmount ? 'active' : ''}`}
            >
              $ MXN
            </button>
          </div>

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
        <div className="db-kpi-card" data-accent="info">
          <span className="db-kpi-label">SELL-THROUGH RATE</span>
          <div className="db-kpi-value">{kpis.sellThroughRate}%</div>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">INVENTORY COVERAGE</span>
          <div className="db-kpi-value">
            {kpis.stockCoverageMonths}{' '}
            <span className="db-kpi-unit">Months</span>
          </div>
        </div>

        <div className="db-kpi-card" data-accent="canon">
          <span className="db-kpi-label">
            TOTAL SELL-IN ({isAmount ? '$' : 'QTY'})
          </span>
          <div className="db-kpi-value">
            {formatCompact(kpis.totalSellIn, isAmount)}
          </div>
        </div>

        <div className="db-kpi-card" data-accent="warning">
          <span className="db-kpi-label">
            TOTAL SELL-OUT ({isAmount ? '$' : 'QTY'})
          </span>
          <div className="db-kpi-value">
            {formatCompact(kpis.totalSellOut, isAmount)}
          </div>
        </div>
      </div>

      <div className="db-grid-2">
        <div className="db-card">
          <h2 className="db-card-title">
            Inventory, Sell Out and Sell In ({isAmount ? 'Montos' : 'Unidades'})
          </h2>
          <div className="db-chart-box lg">
            <TrendChart data={monthlyTrendData} isCurrency={isAmount} />
          </div>
        </div>

        <div className="db-col-stack">
          <div className="db-card">
            <h3 className="db-card-title">SELL IN HW</h3>
            <div className="db-chart-box sm">
              <CategoryDonut
                data={dataPieHW}
                totalLabel="SELL IN HW"
                isCurrency={isAmount}
              />
            </div>
          </div>

          <div className="db-card">
            <h3 className="db-card-title">SELL IN CONSUMABLES</h3>
            <div className="db-chart-box sm">
              <CategoryDonut
                data={dataPieSupply}
                totalLabel="SELL IN CONS"
                isCurrency={isAmount}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
