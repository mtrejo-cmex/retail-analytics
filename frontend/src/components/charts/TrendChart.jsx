import React, { useMemo, memo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { formatCompact, formatNumber } from '../../utils/formatters';
import { CANON_COLORS } from '../../styles/theme';

const PALETTE = [
  CANON_COLORS.slate, // Slate/Dark para Sell In / año anterior
  CANON_COLORS.red, // Canon Red para Sell Out / año actual
  CANON_COLORS.info, // Azul para Inventory / Stock
  CANON_COLORS.success, // Verde
  CANON_COLORS.warning, // Ámbar
];

const EXCLUDED_KEYS = new Set([
  'monthName',
  'month_name',
  'month',
  'Month',
  'mes',
  'Mes',
  'mesNum',
  'mes_num',
  'monthNum',
  'month_num',
  'id',
  'week',
  'Week',
  'quarter',
  'Quarter',
  'inventory',
  'stock',
]);

const AXIS_TICK_STYLE = {
  fontSize: '11px',
  fill: CANON_COLORS.slateMuted,
};

const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff',
  borderRadius: '8px',
  border: `1px solid ${CANON_COLORS.border}`,
  fontSize: '12px',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
};

const TrendChart = memo(
  ({ data = [], isCurrency = false, metricMode = 'unidades' }) => {
    const showCurrency = isCurrency || metricMode === 'monto';

    const seriesKeys = useMemo(() => {
      if (!Array.isArray(data) || data.length === 0) return [];
      const keys = new Set();
      data.forEach((item) => {
        Object.keys(item).forEach((key) => {
          if (!EXCLUDED_KEYS.has(key)) keys.add(key);
        });
      });
      return Array.from(keys).sort();
    }, [data]);

    if (!Array.isArray(data) || data.length === 0 || seriesKeys.length === 0) {
      return (
        <div className="db-chart-empty">Sin datos de tendencia disponibles</div>
      );
    }

    return (
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 25, right: 25, left: 0, bottom: 5 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#e2e8f0"
          />
          <XAxis
            dataKey="monthName"
            tickLine={false}
            axisLine={false}
            style={AXIS_TICK_STYLE}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            style={AXIS_TICK_STYLE}
            tickFormatter={(v) => formatCompact(v, showCurrency)}
          />

          <Tooltip
            formatter={(value, name) => [
              showCurrency
                ? `$${formatNumber(value)} MXN`
                : `${formatNumber(value)} unidades`,
              String(name).replace(/^v/, ''),
            ]}
            contentStyle={TOOLTIP_STYLE}
          />

          <Legend
            verticalAlign="top"
            align="left"
            height={36}
            iconType="circle"
            wrapperStyle={{ fontSize: '12px', fontWeight: 'bold' }}
            formatter={(val) => String(val).replace(/^v/, '')}
          />

          {seriesKeys.map((key, idx) => {
            const strokeColor = PALETTE[idx % PALETTE.length];
            const displayName = String(key).replace(/^v/, '');

            return (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                name={displayName}
                stroke={strokeColor}
                strokeWidth={2.5}
                dot={{ r: 4, fill: strokeColor }}
                activeDot={{ r: 6 }}
              >
                <LabelList
                  dataKey={key}
                  position={idx % 2 === 0 ? 'top' : 'bottom'}
                  dy={idx % 2 === 0 ? -8 : 8}
                  formatter={(v) => (v ? formatCompact(v, showCurrency) : '')}
                  style={{
                    fontSize: '9.5px',
                    fill: strokeColor,
                    fontWeight: 'bold',
                  }}
                />
              </Line>
            );
          })}
        </LineChart>
      </ResponsiveContainer>
    );
  }
);

TrendChart.displayName = 'TrendChart';

export default TrendChart;
