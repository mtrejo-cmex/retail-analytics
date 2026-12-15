import React, { useMemo, memo } from 'react';
import { formatNumber } from '../../../utils/formatters';

export const StoreProductsTable = memo(({ products = [] }) => {
  const totalQty = useMemo(
    () => products.reduce((acc, curr) => acc + Number(curr.qty || 0), 0),
    [products]
  );

  return (
    <div className="db-card">
      <div className="db-table-wrap">
        <table className="db-table">
          <thead>
            <tr>
              <th>Mercury</th>
              <th>Product</th>
              <th className="num">QTY</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p, idx) => (
              <tr key={`${p.mercury}-${idx}`}>
                <td>
                  <strong>{p.mercury}</strong>
                </td>
                <td className="db-td-truncate" title={p.product}>
                  {p.product}
                </td>
                <td className="num">{formatNumber(p.qty)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td />
              <td className="num">{formatNumber(totalQty)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
});

StoreProductsTable.displayName = 'StoreProductsTable';
