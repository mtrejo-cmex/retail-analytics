import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LabelList,
  Legend,
} from 'recharts';
import TopProductsBar from '../components/charts/TopProductsBar';
import CategoryDonut from '../components/charts/CategoryDonut';
import Card from '../components/ui/Card';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { useCookieState } from '../hooks/useCookieState';
import { useMonthlyInventoryAnalytics } from '../hooks/useMonthlyInventoryAnalytics';
import { dashboardService } from '../services/dashboardService';
import { MESES, QUARTERS } from '../constants/dates';
import { formatCompact, formatNumber } from '../utils/formatters';
import { CANON_COLORS } from '../styles/theme';

const DEFAULT_PHOTOSHOP_INVENTORY_FILTERS = {
  selectedAnios: [],
  selectedQuarters: [],
  selectedMeses: [],
  selectedDists: [],
  selectedProducts: [],
};

export default function PhotoshopInventoryDashboard() {
  const [invData, setInvData] = useState([]);
  const [salesData, setSalesData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters, resetFilters] = useCookieState(
    'photoshop_monthly_inventory_filters_v1',
    DEFAULT_PHOTOSHOP_INVENTORY_FILTERS,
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

    Promise.all([
      dashboardService.getPhotoshopInventory(signal),
      dashboardService.getPhotoshopBase(signal),
    ])
      .then(([invRows, salesRows]) => {
        if (signal?.aborted) return;
        setInvData(Array.isArray(invRows) ? invRows : []);
        setSalesData(Array.isArray(salesRows) ? salesRows : []);
        setLoading(false);
      })
      .catch((err) => {
        if (signal?.aborted) return;
        setError(
          err.message || 'Error al cargar Inventario Mensual Photoshop.'
        );
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const {
    options,
    kpis,
    monthlyTrend,
    yearsToShow,
    categoryChart,
    hwDonut,
    supplyDonut,
    productsTable,
    totalTable,
  } = useMonthlyInventoryAnalytics(invData, salesData, filters);

  if (loading) {
    return (
      <div className="db-state-box">
        🔄 Cargando Inventario Mensual Photoshop...
      </div>
    );
  }

  if (error) {
    return (
      <div className="db-state-box error">
        <p>⚠️ {error}</p>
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

  const barColors = [CANON_COLORS.slate, CANON_COLORS.red, CANON_COLORS.info];

  return (
    <div className="db-container">
      <header className="db-header">
        <h1 className="db-title">Photoshop — Inventory (Monthly)</h1>

        <div className="db-filters">
          <MultiSelectDropdown
            label="Distributor"
            options={options.dists}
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

      <div className="db-kpi-grid">
        <div className="db-kpi-card" data-accent="canon">
          <span className="db-kpi-label">CURRENT INVENTORY</span>
          <div className="db-kpi-value">{formatNumber(kpis.latestStock)}</div>
        </div>

        <div className="db-kpi-card" data-accent="slate">
          <span className="db-kpi-label">LAST MONTH INVENTORY</span>
          <div className="db-kpi-value">
            {formatNumber(kpis.prevStock)}{' '}
            <span className="db-kpi-unit">
              ({kpis.momVar >= 0 ? '+' : ''}
              {formatCompact(kpis.momVar)})
            </span>
          </div>
        </div>

        <div className="db-kpi-card" data-accent="info">
          <span className="db-kpi-label">MONTHLY AVG STOCK</span>
          <div className="db-kpi-value">
            {formatCompact(kpis.avgMonthlyStock)}
          </div>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">INVENTORY COVERAGE</span>
          <div className="db-kpi-value">
            {kpis.coverageMonths} <span className="db-kpi-unit">Months</span>
          </div>
        </div>
      </div>

      <div className="db-grid-2">
        <Card title="MONTHLY INVENTORY HISTORY (UNITS)">
          <div className="db-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyTrend}
                margin={{ top: 25, right: 20, left: 0, bottom: 10 }}
              >
                <XAxis dataKey="monthName" tick={{ fontSize: 10 }} />
                <YAxis
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 10 }}
                />
                <Tooltip
                  formatter={(value, name) => [formatNumber(value), name]}
                />
                <Legend
                  verticalAlign="top"
                  align="left"
                  wrapperStyle={{ fontSize: '11px', top: -10 }}
                />
                {yearsToShow.map((yr, idx) => (
                  <Bar
                    key={yr}
                    dataKey={yr}
                    name={yr}
                    fill={barColors[idx % barColors.length]}
                    radius={[4, 4, 0, 0]}
                  >
                    <LabelList
                      dataKey={yr}
                      position="top"
                      formatter={(v) => (v > 0 ? formatCompact(v) : '')}
                      style={{ fontSize: '9px', fontWeight: 'bold' }}
                    />
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="INVENTORY BY CATEGORY (LATEST MONTH)">
          <div className="db-chart-box">
            <TopProductsBar data={categoryChart} metricMode="unidades" />
          </div>
        </Card>
      </div>

      <div className="db-grid-3">
        <Card title="INVENTORY HW">
          <div className="db-chart-box sm">
            <CategoryDonut data={hwDonut} totalLabel="HW" />
          </div>
        </Card>

        <Card title="INVENTORY CONSUMABLES">
          <div className="db-chart-box sm">
            <CategoryDonut data={supplyDonut} totalLabel="SUPPLIES" />
          </div>
        </Card>

        <Card title={`STOCK BY MERCURY (${kpis.activeMercury} SKUs)`}>
          <div className="db-table-wrap">
            <table className="db-table">
              <thead>
                <tr>
                  <th>Mercury</th>
                  <th>Product</th>
                  <th className="num">Actual</th>
                  <th className="num">Prev</th>
                  <th className="num">Var %</th>
                </tr>
              </thead>
              <tbody>
                {productsTable.map((p) => (
                  <tr key={p.code}>
                    <td>
                      <strong>{p.code}</strong>
                    </td>
                    <td className="db-td-truncate" title={p.name}>
                      {p.name}
                    </td>
                    <td className="num">{formatNumber(p.actual)}</td>
                    <td className="num">{formatNumber(p.prev)}</td>
                    <td className="num">
                      <strong>{p.varPct}%</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td />
                  <td className="num">{formatNumber(totalTable.actual)}</td>
                  <td className="num">{formatNumber(totalTable.prev)}</td>
                  <td className="num">
                    {totalTable.prev > 0
                      ? (
                          ((totalTable.actual - totalTable.prev) /
                            totalTable.prev) *
                          100
                        ).toFixed(1)
                      : '0.0'}
                    %
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
