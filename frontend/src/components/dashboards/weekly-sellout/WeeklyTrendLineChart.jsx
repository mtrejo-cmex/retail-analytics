import React, { memo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { formatCompact, formatNumber } from '../../../utils/formatters';
import { YEAR_PALETTE } from '../../../styles/theme';

export const WeeklyTrendLineChart = memo(
  ({ data = [], aniosEnFiltro = [] }) => (
    <div className="db-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
        }}
      >
        <h3 className="db-card-title" style={{ margin: 0 }}>
          Sell Out by Week and Year
        </h3>
        <div
          style={{
            display: 'flex',
            gap: '10px',
            alignItems: 'center',
            fontSize: '11px',
          }}
        >
          <span>Year:</span>
          {aniosEnFiltro.map((a, idx) => (
            <span
              key={a}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: YEAR_PALETTE[idx % YEAR_PALETTE.length],
                }}
              />
              {a}
            </span>
          ))}
        </div>
      </div>

      <div className="db-chart-box">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 24, right: 20, left: 0, bottom: 8 }}
          >
            <XAxis dataKey="week" tick={{ fontSize: 10 }} />
            <YAxis
              tickFormatter={(v) => formatCompact(v)}
              tick={{ fontSize: 10 }}
            />
            <Tooltip
              formatter={(value, name) => [
                value ? formatNumber(value) : 0,
                `${name} QTY`,
              ]}
            />

            {aniosEnFiltro.map((year, idx) => {
              const strokeColor = YEAR_PALETTE[idx % YEAR_PALETTE.length];
              return (
                <Line
                  key={year}
                  type="monotone"
                  dataKey={year}
                  name={year}
                  stroke={strokeColor}
                  strokeWidth={2}
                  dot={{ r: 3, fill: strokeColor }}
                >
                  <LabelList
                    dataKey={year}
                    position={idx % 2 === 0 ? 'top' : 'bottom'}
                    dy={idx % 2 === 0 ? -8 : 8}
                    formatter={(v) => (v > 0 ? formatCompact(v) : '')}
                    style={{
                      fontSize: '9px',
                      fontWeight: 'bold',
                      fill: strokeColor,
                    }}
                  />
                </Line>
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
);

WeeklyTrendLineChart.displayName = 'WeeklyTrendLineChart';
