import React, { useState, useEffect, useCallback } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LabelList,
  Legend,
  ReferenceLine,
} from 'recharts';
import TopProductsBar from '../components/charts/TopProductsBar';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { useCookieState } from '../hooks/useCookieState';
import { useSellOutAnalytics } from '../hooks/useSellOutAnalytics';
import { dashboardService } from '../services/dashboardService';
import { MESES, QUARTERS } from '../constants/dates';
import { formatCompact, formatNumber } from '../utils/formatters';
import { CANON_COLORS } from '../styles/theme';

const DEFAULT_PHOTOSHOP_SELLOUT_FILTERS = {
  selectedAnios: [],
  selectedQuarters: [],
  selectedMeses: [],
  selectedDists: [],
  selectedCDCs: [],
  selectedProducts: [],
};

export default function PhotoshopSellOutDashboard() {
  const [rawData, setRawData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filters, setFilters, resetFilters] = useCookieState(
    'photoshop_sell_out_analytics_filters_v1',
    DEFAULT_PHOTOSHOP_SELLOUT_FILTERS,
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
      .getPhotoshopSellOut(signal)
      .then((arrData) => {
        if (!arrData || signal?.aborted) return;
        setRawData(arrData);
        setLoading(false);
      })
      .catch((err) => {
        if (signal?.aborted) return;
        setError(
          err.message || 'Error al cargar Photoshop Sell Out Dashboard.'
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
    filterOptions,
    kpiMetrics,
    chartSellOutVsStock,
    chartSellOutAmountVsQty,
    avgAmount,
    chartCategoryData,
    tableProductsComp,
    totalProducts,
    tableCDCComp,
    totalCDC,
  } = useSellOutAnalytics(rawData, filters);

  if (loading) {
    return (
      <div className="db-state-box">
        🔄 Cargando Photoshop Sell Out Analytics...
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

  return (
    <div className="db-container">
      <header className="db-header">
        <h1 className="db-title">Photoshop — Sell Out Analytics</h1>

        <div className="db-filters">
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
          <MultiSelectDropdown
            label="CDC"
            options={filterOptions.cdcs}
            selectedValues={filters.selectedCDCs || []}
            onChange={(val) => updateFilter('selectedCDCs', val)}
          />
          <MultiSelectDropdown
            label="Producto"
            options={filterOptions.products}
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
          <div className="db-kpi-value">
            {formatCompact(kpiMetrics.actualStock)}
          </div>
        </div>

        <div className="db-kpi-card" data-accent="slate">
          <span className="db-kpi-label">LAST INVENTORY</span>
          <div className="db-kpi-value">
            {formatCompact(kpiMetrics.lastStock)}
          </div>
        </div>

        <div className="db-kpi-card" data-accent="info">
          <span className="db-kpi-label">
            INVENTORY COVERAGE (MONTHS - U3M)
          </span>
          <div className="db-kpi-value">{kpiMetrics.stockCoverage}</div>
        </div>

        <div className="db-kpi-card" data-accent="success">
          <span className="db-kpi-label">SELL OUT</span>
          <div className="db-kpi-value">
            {formatCompact(kpiMetrics.sellOutTotal)}
          </div>
        </div>
      </div>

      <div className="db-grid-2">
        <div className="db-card">
          <h3 className="db-card-title">Sell Out QTY vs Inventory QTY</h3>
          <div className="db-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartSellOutVsStock}
                margin={{ top: 30, right: 25, left: 0, bottom: 10 }}
              >
                <XAxis dataKey="monthName" tick={{ fontSize: 10 }} />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 10 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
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

                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="sellOut"
                  name="Sell Out"
                  stroke={CANON_COLORS.red}
                  strokeWidth={2}
                  dot={{ r: 4, fill: CANON_COLORS.red }}
                >
                  <LabelList
                    dataKey="sellOut"
                    position="top"
                    dy={-8}
                    formatter={(v) => (v > 0 ? formatCompact(v) : '')}
                    style={{
                      fontSize: '9px',
                      fill: CANON_COLORS.red,
                      fontWeight: 'bold',
                    }}
                  />
                </Line>

                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="inventory"
                  name="Inventory"
                  stroke={CANON_COLORS.slate}
                  strokeWidth={2}
                  dot={{ r: 4, fill: CANON_COLORS.slate }}
                >
                  <LabelList
                    dataKey="inventory"
                    position="bottom"
                    dy={8}
                    formatter={(v) => (v > 0 ? formatCompact(v) : '')}
                    style={{
                      fontSize: '9px',
                      fill: CANON_COLORS.slate,
                      fontWeight: 'bold',
                    }}
                  />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="db-card">
          <h3 className="db-card-title">Sell Out Amount vs Sell Out QTY</h3>
          <div className="db-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartSellOutAmountVsQty}
                margin={{ top: 30, right: 25, left: 0, bottom: 10 }}
              >
                <XAxis dataKey="monthName" tick={{ fontSize: 10 }} />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 10 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(v) => formatCompact(v, true)}
                  tick={{ fontSize: 10 }}
                />
                <Tooltip
                  formatter={(value, name) => [
                    name === 'Sell Out Amount'
                      ? formatCompact(value, true)
                      : formatNumber(value),
                    name,
                  ]}
                />
                <Legend
                  verticalAlign="top"
                  align="left"
                  wrapperStyle={{ fontSize: '11px', top: -10 }}
                />

                <ReferenceLine
                  yAxisId="right"
                  y={avgAmount}
                  stroke={CANON_COLORS.slateMuted}
                  strokeDasharray="3 3"
                />

                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="sellOut"
                  name="Sell Out"
                  stroke={CANON_COLORS.red}
                  strokeWidth={2}
                  dot={{ r: 4, fill: CANON_COLORS.red }}
                >
                  <LabelList
                    dataKey="sellOut"
                    position="top"
                    dy={-8}
                    formatter={(v) => (v > 0 ? formatCompact(v) : '')}
                    style={{
                      fontSize: '9px',
                      fill: CANON_COLORS.red,
                      fontWeight: 'bold',
                    }}
                  />
                </Line>

                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="amount"
                  name="Sell Out Amount"
                  stroke={CANON_COLORS.slate}
                  strokeWidth={2}
                  dot={{ r: 4, fill: CANON_COLORS.slate }}
                >
                  <LabelList
                    dataKey="amount"
                    position="bottom"
                    dy={8}
                    formatter={(v) => (v > 0 ? formatCompact(v, true) : '')}
                    style={{
                      fontSize: '9px',
                      fill: CANON_COLORS.slate,
                      fontWeight: 'bold',
                    }}
                  />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="db-grid-3">
        <div className="db-card">
          <h3 className="db-card-title">Sell Out QTY by Category</h3>
          <div className="db-chart-box sm">
            <TopProductsBar data={chartCategoryData} metricMode="unidades" />
          </div>
        </div>

        <div className="db-card">
          <div className="db-table-wrap">
            <table className="db-table">
              <thead>
                <tr>
                  <th>Mercury</th>
                  <th>Product</th>
                  <th className="num">2025</th>
                  <th className="num">2026</th>
                  <th className="num">Var %</th>
                </tr>
              </thead>
              <tbody>
                {tableProductsComp.map((p, idx) => (
                  <tr key={`prod-${p.code}-${idx}`}>
                    <td>
                      <strong>{p.code}</strong>
                    </td>
                    <td className="db-td-truncate" title={p.name}>
                      {p.name}
                    </td>
                    <td className="num">{formatNumber(p.v2025)}</td>
                    <td className="num">{formatNumber(p.v2026)}</td>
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
                  <td className="num">{formatNumber(totalProducts.v2025)}</td>
                  <td className="num">{formatNumber(totalProducts.v2026)}</td>
                  <td className="num">{totalProducts.varPct}%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="db-card">
          <div className="db-table-wrap">
            <table className="db-table">
              <thead>
                <tr>
                  <th>CDC</th>
                  <th className="num">2025</th>
                  <th className="num">2026</th>
                  <th className="num">Var %</th>
                </tr>
              </thead>
              <tbody>
                {tableCDCComp.map((c, idx) => (
                  <tr key={`cdc-${c.cdc}-${idx}`}>
                    <td>
                      <strong>{c.cdc}</strong>
                    </td>
                    <td className="num">{formatNumber(c.v2025)}</td>
                    <td className="num">{formatNumber(c.v2026)}</td>
                    <td className="num">
                      <strong>{c.varPct}%</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num">{formatNumber(totalCDC.v2025)}</td>
                  <td className="num">{formatNumber(totalCDC.v2026)}</td>
                  <td className="num">{totalCDC.varPct}%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
