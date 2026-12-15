import React, { useMemo, memo } from 'react';
import { formatNumber } from '../../utils/formatters';

const ACCENT_MAP = {
  '#CC0000': 'canon',
  '#2563eb': 'info',
  '#0284c7': 'info',
  '#64748b': 'slate',
  '#1E293B': 'slate',
  '#059669': 'success',
  '#16A34A': 'success',
  '#d97706': 'warning',
  '#dc2626': 'danger',
};

export const KPICard = memo(
  ({ title, value, accent, color, style, className = '', ...rest }) => {
    const resolvedAccent =
      accent || (color ? ACCENT_MAP[color] : undefined) || 'canon';
    const customBorderStyle =
      color && !ACCENT_MAP[color]
        ? { borderLeftColor: color, ...style }
        : style;

    return (
      <div
        className={`db-kpi-card ${className}`.trim()}
        data-accent={resolvedAccent}
        style={customBorderStyle}
        {...rest}
      >
        <span className="db-kpi-label">{title}</span>
        <p className="db-kpi-value">{value}</p>
      </div>
    );
  }
);

KPICard.displayName = 'KPICard';

const KPIPanel = memo(({ data = [], style, className = '' }) => {
  const { totalVentas, totalInventario, ratio } = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) {
      return { totalVentas: 0, totalInventario: 0, ratio: '0.00' };
    }

    let ventas = 0;
    let inventario = 0;

    for (let i = 0; i < data.length; i += 1) {
      const item = data[i];
      if (!item) continue;

      ventas += Number(
        item.Total_Ventas ??
          item.total_ventas ??
          item.QTY ??
          item.qty ??
          item.Cantidad ??
          0
      );

      inventario += Number(
        item.Total_Inventario ??
          item.total_inventario ??
          item.Total_Stock ??
          item.total_stock ??
          item.Stock ??
          0
      );
    }

    const calcRatio = ventas > 0 ? inventario / ventas : 0;

    return {
      totalVentas: ventas,
      totalInventario: inventario,
      ratio: Number.isFinite(calcRatio) ? calcRatio.toFixed(2) : '0.00',
    };
  }, [data]);

  return (
    <div className={`db-kpi-grid ${className}`.trim()} style={style}>
      <KPICard
        title="Ventas Totales (Piezas)"
        value={formatNumber(totalVentas)}
        accent="canon"
      />
      <KPICard
        title="Inventario Actual (Piezas)"
        value={formatNumber(totalInventario)}
        accent="slate"
      />
      <KPICard title="Ratio Stock/Venta" value={ratio} accent="success" />
    </div>
  );
});

KPIPanel.displayName = 'KPIPanel';

export default KPIPanel;
