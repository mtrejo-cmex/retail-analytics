import React, { useMemo, memo } from 'react';
import { PieChart, Pie, Sector, ResponsiveContainer } from 'recharts';
import { formatCompact } from '../../../utils/formatters';
import { CANON_COLORS } from '../../../styles/theme';

const renderPieSector = (props) => (
  <Sector {...props} fill={props.payload?.fill || props.fill} />
);

export const InventoryDonutCard = memo(({ title, items = [], total = 0 }) => {
  const chartData = useMemo(
    () =>
      items.length > 0
        ? items
        : [{ name: 'Sin datos', value: 1, fill: CANON_COLORS.border }],
    [items]
  );

  return (
    <div className="db-card">
      <h3 className="db-card-title">{title}</h3>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          height: '185px',
        }}
      >
        <div style={{ position: 'relative', width: '165px', height: '165px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                cx="50%"
                cy="50%"
                innerRadius={52}
                outerRadius={72}
                startAngle={90}
                endAngle={-270}
                shape={renderPieSector}
              />
            </PieChart>
          </ResponsiveContainer>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              fontWeight: 800,
              fontSize: '14px',
            }}
          >
            {formatCompact(total)}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            fontSize: '11px',
            overflow: 'hidden',
          }}
        >
          {items.map((entry) => {
            const pct =
              total > 0 ? ((entry.value / total) * 100).toFixed(0) : 0;
            return (
              <div
                key={entry.name}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    flexShrink: 0,
                    backgroundColor: entry.fill,
                  }}
                />
                <span className="db-td-truncate" title={entry.name}>
                  {entry.name} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

InventoryDonutCard.displayName = 'InventoryDonutCard';
