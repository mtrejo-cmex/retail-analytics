import React, { memo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { formatCompact, formatNumber } from '../../../utils/formatters';
import { CANON_COLORS } from '../../../styles/theme';

export const InventoryChartsColumn = memo(
  ({ weeklyChart = [], categoryChart = [], aniosAMostrar = [] }) => (
    <div className="db-col-stack">
      <div className="db-card">
        <h3 className="db-card-title">Inventory (Weekly)</h3>
        <div className="db-chart-box sm">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={weeklyChart}
              margin={{ top: 20, right: 12, left: 0, bottom: 5 }}
            >
              <XAxis dataKey="semana" tick={{ fontSize: 10 }} />
              <YAxis tickFormatter={formatCompact} tick={{ fontSize: 10 }} />
              <Tooltip
                formatter={(val, name) => [
                  formatNumber(val),
                  String(name).replace('Inv_', ''),
                ]}
                labelFormatter={(l) => `Semana ${l}`}
              />
              {aniosAMostrar.map((anio, idx) => (
                <Bar
                  key={`bar-${anio}`}
                  dataKey={`Inv_${anio}`}
                  name={`Inv_${anio}`}
                  fill={idx % 2 === 0 ? CANON_COLORS.slate : CANON_COLORS.red}
                  radius={[2, 2, 0, 0]}
                >
                  <LabelList
                    dataKey={`Inv_${anio}`}
                    position="top"
                    formatter={formatCompact}
                    style={{ fontSize: '9px', fontWeight: 'bold' }}
                  />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="db-card">
        <h3 className="db-card-title">Inventory by Category</h3>
        <div className="db-chart-box sm">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryChart}
              layout="vertical"
              margin={{ top: 5, right: 35, left: 10, bottom: 5 }}
            >
              <XAxis
                type="number"
                tickFormatter={formatCompact}
                tick={{ fontSize: 9 }}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 9 }}
                width={110}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip formatter={(value) => [formatNumber(value), 'Stock']} />
              <Bar
                dataKey="value"
                fill={CANON_COLORS.red}
                barSize={11}
                radius={[0, 4, 4, 0]}
              >
                <LabelList
                  dataKey="value"
                  position="right"
                  formatter={formatCompact}
                  style={{ fontSize: '9px', fontWeight: 'bold' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
);

InventoryChartsColumn.displayName = 'InventoryChartsColumn';
