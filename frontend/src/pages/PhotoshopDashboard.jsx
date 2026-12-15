import React, { useState, useEffect, useCallback } from 'react';
import TrendChart from '../components/charts/TrendChart';
import CategoryDonut from '../components/charts/CategoryDonut';
import TopProductsBar from '../components/charts/TopProductsBar';
import DistributorTable from '../components/tables/DistributorTable';
import Card from '../components/ui/Card';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { useCookieState } from '../hooks/useCookieState';
import { useSalesAnalytics } from '../hooks/useSalesAnalytics';
import { dashboardService } from '../services/dashboardService';
import { MESES, QUARTERS } from '../constants/dates';
import { formatCompact } from '../utils/formatters';

const DEFAULT_PHOTOSHOP_FILTERS = {
  metricMode: 'unidades',
  selectedAnios: ['2026'],
  selectedQuarters: [],
  selectedMeses: [],
  selectedDists: [],
  selectedCategory: null,
};

export default function PhotoshopDashboard() {
  const [rawData, setRawData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters, resetFilters] = useCookieState(
    'photoshop_dashboard_filters_v1',
    DEFAULT_PHOTOSHOP_FILTERS,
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
      .getPhotoshopBase(signal)
      .then((arrayData) => {
        if (!arrayData || signal?.aborted) return;
        setRawData(arrayData);
        setLoading(false);
      })
      .catch((err) => {
        if (signal?.aborted) return;
        setError(err.message || 'Error al cargar Photoshop Dashboard.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const {
    metricMode,
    isCurrency,
    selectedCategory,
    filterOptions,
    kpis,
    datosTendenciaComparativa,
    datosResumenDistribuidores,
    datosCategoriaBar,
    datosDonas,
  } = useSalesAnalytics(rawData, filters);

  const handleToggleCategory = useCallback(
    (catName) => {
      updateFilter('selectedCategory', (prev) =>
        prev === catName ? null : catName
      );
    },
    [updateFilter]
  );

  if (loading) {
    return (
      <div className="db-state-box">🔄 Cargando Photoshop Dashboard...</div>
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
        <h1 className="db-title">
          Photoshop — {isCurrency ? 'Sell Out Amount' : 'Sell Out QTY'}
        </h1>

        <div className="db-filters">
          <div className="db-toggle-group">
            <button
              type="button"
              onClick={() => updateFilter('metricMode', 'unidades')}
              className={`db-toggle-btn ${!isCurrency ? 'active' : ''}`}
            >
              Sell Out QTY
            </button>
            <button
              type="button"
              onClick={() => updateFilter('metricMode', 'monto')}
              className={`db-toggle-btn ${isCurrency ? 'active' : ''}`}
            >
              Amount ($)
            </button>
          </div>

          {selectedCategory && (
            <button
              type="button"
              className="db-badge-active"
              onClick={() => updateFilter('selectedCategory', null)}
              title="Haz clic para quitar filtro"
            >
              <span>Filtro: {selectedCategory}</span>
              <span>✕</span>
            </button>
          )}

          <MultiSelectDropdown
            label="Year"
            options={filterOptions.anios}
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
          <span className="db-kpi-label">
            Sell Out {isCurrency ? '($)' : 'QTY'}
          </span>
          <h2 className="db-kpi-value">
            {formatCompact(kpis.ventasActuales, isCurrency)}
          </h2>
        </div>

        <div className="db-kpi-card" data-accent="slate">
          <span className="db-kpi-label">Sell Out last year</span>
          <h2 className="db-kpi-value">
            {formatCompact(kpis.ventasAnteriores, isCurrency)}
          </h2>
        </div>

        <div className="db-kpi-card" data-accent="info">
          <span className="db-kpi-label">Sell Out Variation</span>
          <h2 className="db-kpi-value">
            {formatCompact(kpis.variacion, isCurrency)}
          </h2>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">Sell Out Var %</span>
          <h2 className="db-kpi-value">{kpis.varPct}%</h2>
        </div>
      </div>

      <section className="db-grid-2">
        <Card
          title={`PHOTOSHOP SALES HISTORY (${isCurrency ? 'MONTO $' : 'UNIDADES'})`}
        >
          <div className="db-chart-box lg">
            <TrendChart
              data={datosTendenciaComparativa}
              isCurrency={isCurrency}
            />
          </div>
        </Card>

        <Card title="PHOTOSHOP SHARE COMPARATIVE">
          <div className="db-table-wrap">
            <DistributorTable
              data={datosResumenDistribuidores}
              isCurrency={isCurrency}
            />
          </div>
        </Card>
      </section>

      <section className="db-grid-3">
        <Card
          title={`Sell Out by Category (${isCurrency ? 'MONTO $' : 'QTY'})`}
        >
          <div className="db-chart-box sm">
            <TopProductsBar
              data={datosCategoriaBar}
              onSelectDistributor={handleToggleCategory}
              selectedDist={selectedCategory}
              metricMode={metricMode}
            />
          </div>
        </Card>

        <Card title="SELL OUT BY DIVISION">
          <div className="db-chart-box sm">
            <CategoryDonut
              data={datosDonas.division}
              totalLabel="TOTAL"
              selectedCategory={selectedCategory}
              onSelect={handleToggleCategory}
              isCurrency={isCurrency}
            />
          </div>
        </Card>

        <Card title="SELL OUT CONSUMABLES">
          <div className="db-chart-box sm">
            <CategoryDonut
              data={datosDonas.consumables}
              totalLabel="CONSUMABLES"
              selectedCategory={selectedCategory}
              onSelect={handleToggleCategory}
              isCurrency={isCurrency}
            />
          </div>
        </Card>

        <Card title="SELL OUT HW">
          <div className="db-chart-box sm">
            <CategoryDonut
              data={datosDonas.hardware}
              totalLabel="HARDWARE"
              selectedCategory={selectedCategory}
              onSelect={handleToggleCategory}
              isCurrency={isCurrency}
            />
          </div>
        </Card>
      </section>
    </div>
  );
}
