import React, { useState, useMemo, useCallback, memo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LabelList,
  Cell,
} from 'recharts';
import { formatCompact, formatNumber } from '../../../utils/formatters';
import { CANON_COLORS } from '../../../styles/theme';

export const StoreSalesBarChart = memo(
  ({ stores = [], selectedStore, onSelectStore }) => {
    const [showAllStores, setShowAllStores] = useState(false);

    const visibleStores = useMemo(() => {
      if (showAllStores || stores.length <= 100) return stores;
      return stores.slice(0, 100);
    }, [stores, showAllStores]);

    const handleBarClick = useCallback(
      (entry) => {
        const storeName = entry?.name || entry?.payload?.name;
        if (storeName) {
          onSelectStore((prev) => (prev === storeName ? null : storeName));
        }
      },
      [onSelectStore]
    );

    return (
      <div className="db-card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
          }}
        >
          <h3 className="db-card-title" style={{ margin: 0 }}>
            Sell Out by Store{' '}
            {stores.length > 100 && !showAllStores
              ? `(Top 100 de ${stores.length})`
              : `(${stores.length})`}
          </h3>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {stores.length > 100 && (
              <button
                type="button"
                className="db-btn-reset"
                onClick={() => setShowAllStores((prev) => !prev)}
              >
                {showAllStores ? 'Ver Top 100' : `Ver todas (${stores.length})`}
              </button>
            )}

            {selectedStore && (
              <button
                type="button"
                className="db-badge-active"
                onClick={() => onSelectStore(null)}
                title="Quitar filtro de tienda"
              >
                <span>Tienda: {selectedStore}</span>
                <span>✕</span>
              </button>
            )}
          </div>
        </div>

        <div style={{ maxHeight: '540px', overflowY: 'auto' }}>
          <div
            style={{
              height: `${Math.max(visibleStores.length * 24, 420)}px`,
              width: '100%',
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={visibleStores}
                layout="vertical"
                margin={{ left: 110, right: 45, top: 10, bottom: 10 }}
              >
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatCompact(v)}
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
                <Tooltip
                  formatter={(value) => [formatNumber(value), 'Ventas QTY']}
                />
                <Bar
                  dataKey="value"
                  barSize={12}
                  radius={[0, 4, 4, 0]}
                  onClick={handleBarClick}
                  style={{ cursor: 'pointer' }}
                >
                  {visibleStores.map((entry, index) => (
                    <Cell
                      key={`cell-store-${entry.name}-${index}`}
                      fill={
                        selectedStore === null || selectedStore === entry.name
                          ? CANON_COLORS.red
                          : CANON_COLORS.border
                      }
                    />
                  ))}
                  <LabelList
                    dataKey="value"
                    position="right"
                    formatter={(v) => formatCompact(v)}
                    style={{ fontSize: '9px', fontWeight: 'bold' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }
);

StoreSalesBarChart.displayName = 'StoreSalesBarChart';
