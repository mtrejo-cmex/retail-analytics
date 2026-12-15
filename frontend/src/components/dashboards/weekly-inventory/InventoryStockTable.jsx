import React, { memo } from 'react';
import { formatNumber } from '../../../utils/formatters';

export const InventoryStockTable = memo(
  ({ productsTable = [], totalStock = 0 }) => (
    <div className="db-card">
      <div className="db-table-wrap" style={{ maxHeight: '535px' }}>
        <table className="db-table">
          <thead>
            <tr>
              <th>Mercancia</th>
              <th>Product</th>
              <th className="num">Stock ▼</th>
            </tr>
          </thead>
          <tbody>
            {productsTable.map((p, idx) => (
              <tr key={`table-prod-${p.code}-${idx}`}>
                <td>
                  <strong>{p.code}</strong>
                </td>
                <td className="db-td-truncate" title={p.name}>
                  {p.name}
                </td>
                <td className="num">{formatNumber(p.stock)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td />
              <td className="num">{formatNumber(totalStock)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
);

InventoryStockTable.displayName = 'InventoryStockTable';
