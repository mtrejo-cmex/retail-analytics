import React, { memo } from 'react';
import { formatNumber } from '../../../utils/formatters';

export const WeeklyComparisonTable = memo(
  ({ products = [], aniosEnFiltro = [], totals = {} }) => (
    <div className="db-card">
      <div className="db-table-wrap">
        <table className="db-table">
          <thead>
            <tr>
              <th>Mercury</th>
              <th>Product</th>
              {aniosEnFiltro.map((a) => (
                <th key={`th-${a}`} className="num">
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.map((p, idx) => (
              <tr key={`prod-${p.mercury}-${idx}`}>
                <td>
                  <strong>{p.mercury}</strong>
                </td>
                <td className="db-td-truncate" title={p.product}>
                  {p.product}
                </td>
                {aniosEnFiltro.map((a, aIdx) => (
                  <td key={`td-${p.mercury}-${a}`} className="num">
                    {aIdx === 0 ? (
                      <strong>{formatNumber(p[a])}</strong>
                    ) : (
                      formatNumber(p[a])
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td />
              {aniosEnFiltro.map((a) => (
                <td key={`total-${a}`} className="num">
                  {formatNumber(totals[a])}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
);

WeeklyComparisonTable.displayName = 'WeeklyComparisonTable';
