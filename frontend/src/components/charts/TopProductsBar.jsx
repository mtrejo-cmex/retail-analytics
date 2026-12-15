import React, { useMemo, useCallback, memo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';
import { formatCompact, formatNumber } from '../../utils/formatters';
import { CANON_COLORS } from '../../styles/theme';

const Y_AXIS_TICK_STYLE = {
  fontSize: '10px',
  fill: '#0f172a',
  fontWeight: 'bold',
};

const LABEL_LIST_STYLE = {
  fontSize: '10px',
  fontWeight: 'bold',
  fill: '#0f172a',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  border: `1px solid ${CANON_COLORS.border}`,
  fontSize: '11px',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
};

const TopProductsBar = memo(
  ({
    data = [],
    onSelectDistributor,
    selectedDist,
    metricMode = 'unidades',
    isCurrencyOverride = false,
  }) => {
    const isCurrency = isCurrencyOverride || metricMode === 'monto';

    const chartData = useMemo(() => {
      if (!Array.isArray(data) || data.length === 0) return [];

      const map = {};
      data.forEach((item) => {
        const name =
          item.Short_Name ||
          item.short_name ||
          item.Product ||
          item.product ||
          item.Mercury ||
          item.mercury ||
          item.Category ||
          item.category ||
          item.name ||
          'Otros';

        const valor = isCurrency
          ? Number(
              item.Total_Monto ||
                item.total_monto ||
                item.Monto ||
                item.monto ||
                item.value ||
                0
            )
          : Number(
              item.Total_Ventas ||
                item.total_ventas ||
                item.QTY ||
                item.qty ||
                item.value ||
                item.unidades ||
                0
            );

        map[name] = (map[name] || 0) + valor;
      });

      return Object.entries(map)
        .map(([name, value]) => ({ name, value }))
        .filter((item) => item.value > 0)
        .sort((a, b) => b.value - a.value);
    }, [data, isCurrency]);

    const handleBarClick = useCallback(
      (entryName) => {
        if (!onSelectDistributor) return;
        const isCurrentlySelected =
          (typeof selectedDist === 'string' && selectedDist === entryName) ||
          (Array.isArray(selectedDist) &&
            selectedDist.length === 1 &&
            selectedDist[0] === entryName);

        onSelectDistributor(isCurrentlySelected ? null : entryName);
      },
      [onSelectDistributor, selectedDist]
    );

    if (chartData.length === 0) {
      return <div className="db-chart-empty">Sin datos disponibles</div>;
    }

    return (
      <div style={{ width: '100%', height: '100%', minHeight: '220px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 10, right: 45, left: 10, bottom: 5 }}
          >
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              tick={Y_AXIS_TICK_STYLE}
              width={95}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(value) => [
                isCurrency
                  ? `$${formatNumber(value)} MXN`
                  : `${formatNumber(value)} unidades`,
                isCurrency ? 'Monto Total' : 'Ventas Total',
              ]}
              contentStyle={TOOLTIP_STYLE}
            />
            <Bar dataKey="value" barSize={16} radius={[0, 4, 4, 0]}>
              {chartData.map((entry, index) => {
                let isSelected = true;
                if (Array.isArray(selectedDist)) {
                  isSelected =
                    selectedDist.length === 0 ||
                    selectedDist.includes(entry.name);
                } else if (selectedDist && selectedDist !== 'ALL') {
                  isSelected = selectedDist === entry.name;
                }

                return (
                  <Cell
                    key={`cell-${entry.name}-${index}`}
                    fill={CANON_COLORS.red}
                    fillOpacity={isSelected ? 1 : 0.35}
                    style={{ cursor: 'pointer', outline: 'none' }}
                    onClick={() => handleBarClick(entry.name)}
                  />
                );
              })}
              <LabelList
                dataKey="value"
                position="right"
                formatter={(val) => formatCompact(val, isCurrency)}
                style={LABEL_LIST_STYLE}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }
);

TopProductsBar.displayName = 'TopProductsBar';

export default TopProductsBar;
