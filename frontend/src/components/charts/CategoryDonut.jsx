import React, { useMemo, useCallback, memo } from 'react';
import { PieChart, Pie, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { formatCompact, formatNumber } from '../../utils/formatters';

const DONUT_PALETTE = [
  '#CC0000', // Canon Red
  '#1E293B', // Canon Slate
  '#D97706',
  '#2563EB',
  '#4B5563',
  '#059669',
  '#9333EA',
  '#0891B2',
  '#D946EF',
  '#64748B',
];

const TOOLTIP_STYLE = {
  backgroundColor: '#ffffff',
  borderRadius: '6px',
  border: '1px solid #e2e8f0',
  fontSize: '11px',
  boxShadow: '0 2px 4px rgba(15, 23, 42, 0.06)',
};

const CategoryDonut = memo(
  ({
    data = [],
    onSelect,
    selectedCategory,
    totalLabel,
    metricMode = 'unidades',
    isCurrency = false,
  }) => {
    const showCurrency = isCurrency || metricMode === 'monto';

    const { chartData, totalValue } = useMemo(() => {
      if (!Array.isArray(data) || data.length === 0) {
        return { chartData: [], totalValue: 0 };
      }

      const processed = data.map((item) => {
        const categoryName =
          item.name ||
          item.category ||
          item.Category ||
          item.Categoria_General ||
          item.categoria_general ||
          item.Division ||
          item.division ||
          'Sin Categoría';

        const value = showCurrency
          ? Number(item.Total_Monto || item.total_monto || item.value || 0)
          : Number(
              item.Total_Ventas ||
                item.total_ventas ||
                item.value ||
                item.unidades ||
                item.Unidades ||
                0
            );

        return { category: categoryName, value };
      });

      const total = processed.reduce((sum, item) => sum + item.value, 0);

      const sortedData = processed
        .filter((item) => item.value > 0)
        .map((item) => {
          const pct = total > 0 ? (item.value / total) * 100 : 0;
          return {
            ...item,
            pctFormatted:
              pct < 1 && pct > 0 ? 'less than 1%' : `${Math.round(pct)}%`,
          };
        })
        .sort((a, b) => b.value - a.value);

      return { chartData: sortedData, totalValue: total };
    }, [data, showCurrency]);

    const handleCategoryClick = useCallback(
      (catName) => {
        if (!onSelect) return;
        onSelect(selectedCategory === catName ? null : catName);
      },
      [onSelect, selectedCategory]
    );

    if (chartData.length === 0) {
      return <div className="db-chart-empty">Sin datos disponibles</div>;
    }

    const isAnySelected = Boolean(selectedCategory);

    return (
      <div className="db-donut-wrap">
        <div className="db-donut-chart">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip
                formatter={(value, _name, item) => [
                  showCurrency
                    ? `$${formatNumber(value)} MXN (${item?.payload?.pctFormatted ?? '0%'})`
                    : `${formatNumber(value)} unidades (${item?.payload?.pctFormatted ?? '0%'})`,
                  'Categoría',
                ]}
                contentStyle={TOOLTIP_STYLE}
              />

              <Pie
                data={chartData}
                dataKey="value"
                nameKey="category"
                cx="50%"
                cy="50%"
                outerRadius="85%"
                innerRadius="60%"
                paddingAngle={2}
                label={false}
                labelLine={false}
              >
                {chartData.map((entry, index) => {
                  const isSelected = selectedCategory === entry.category;
                  const fillOpacity = isAnySelected
                    ? isSelected
                      ? 1
                      : 0.35
                    : 1;

                  return (
                    <Cell
                      key={`cell-${entry.category}-${index}`}
                      fill={DONUT_PALETTE[index % DONUT_PALETTE.length]}
                      fillOpacity={fillOpacity}
                      stroke={isSelected ? '#0f172a' : 'none'}
                      strokeWidth={isSelected ? 2 : 0}
                      onClick={() => handleCategoryClick(entry.category)}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    />
                  );
                })}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          <div className="db-donut-center">
            <div className="db-donut-total">
              {formatCompact(totalValue, showCurrency)}
            </div>
            {totalLabel && (
              <div className="db-donut-sublabel">{totalLabel}</div>
            )}
          </div>
        </div>

        <div className="db-donut-legend">
          {chartData.map((entry, index) => {
            const isSelected = selectedCategory === entry.category;
            const color = DONUT_PALETTE[index % DONUT_PALETTE.length];
            const itemClass = [
              'db-donut-legend-item',
              isSelected ? 'selected' : '',
              isAnySelected && !isSelected ? 'dimmed' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={`legend-${entry.category}-${index}`}
                onClick={() => handleCategoryClick(entry.category)}
                className={itemClass}
                title={`${entry.category}: ${formatCompact(entry.value, showCurrency)} (${entry.pctFormatted})`}
              >
                <div className="db-donut-legend-left">
                  <span
                    className="db-donut-dot"
                    style={{ backgroundColor: color }}
                  />
                  <span className="db-donut-cat">{entry.category}</span>
                </div>

                <span style={{ fontWeight: 'bold', color, flexShrink: 0 }}>
                  {entry.pctFormatted}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

CategoryDonut.displayName = 'CategoryDonut';

export default CategoryDonut;
