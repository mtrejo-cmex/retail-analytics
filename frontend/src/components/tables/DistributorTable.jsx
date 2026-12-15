import React, { useMemo, memo } from 'react';
import { formatNumber } from '../../utils/formatters';

const formatValue = (num, isCurrency = false) => {
  if (num === null || num === undefined || Number.isNaN(Number(num)))
    return '-';
  const formatted = formatNumber(Math.round(Number(num)));
  return isCurrency ? `$${formatted}` : formatted;
};

const formatPct = (val) => {
  const num = Number(val);
  if (Number.isNaN(num)) return '0.0%';
  return `${num.toFixed(1)}%`;
};

const DistributorTable = memo(({ data = [], isCurrency = false }) => {
  const { total2025, total2026, totalVar } = useMemo(() => {
    const sum2025 = data.reduce((acc, r) => acc + (Number(r?.v2025) || 0), 0);
    const sum2026 = data.reduce((acc, r) => acc + (Number(r?.v2026) || 0), 0);
    const calcVar =
      sum2025 !== 0 ? ((sum2026 - sum2025) / Math.abs(sum2025)) * 100 : 0;

    return {
      total2025: sum2025,
      total2026: sum2026,
      totalVar: calcVar,
    };
  }, [data]);

  return (
    <table className="db-table canon-header">
      <thead>
        <tr>
          <th>Share ▲</th>
          <th className="num">2025</th>
          <th className="num">2026</th>
          <th className="num">Var %</th>
        </tr>
      </thead>
      <tbody>
        {data.length > 0 ? (
          data.map((row, index) => {
            const val2025 = Number(row?.v2025) || 0;
            const val2026 = Number(row?.v2026) || 0;
            const variation =
              row?.var !== undefined && row?.var !== null
                ? Number(row.var)
                : val2025 !== 0
                  ? ((val2026 - val2025) / Math.abs(val2025)) * 100
                  : 0;

            return (
              <tr key={row?.share || row?.id || index}>
                <td>
                  <strong>{row?.share || 'N/A'}</strong>
                </td>
                <td className="num">{formatValue(val2025, isCurrency)}</td>
                <td className="num">
                  <strong>{formatValue(val2026, isCurrency)}</strong>
                </td>
                <td
                  className={`num ${variation < 0 ? 'db-var-neg' : 'db-var-pos'}`}
                >
                  {formatPct(variation)}
                </td>
              </tr>
            );
          })
        ) : (
          <tr>
            <td
              colSpan={4}
              style={{
                padding: '16px',
                textAlign: 'center',
                color: 'var(--canon-text-secondary)',
              }}
            >
              No hay datos de distribuidores disponibles.
            </td>
          </tr>
        )}
      </tbody>
      <tfoot>
        <tr>
          <td>Total</td>
          <td className="num">{formatValue(total2025, isCurrency)}</td>
          <td className="num">{formatValue(total2026, isCurrency)}</td>
          <td className={`num ${totalVar < 0 ? 'db-var-neg' : 'db-var-pos'}`}>
            {formatPct(totalVar)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
});

DistributorTable.displayName = 'DistributorTable';

export default DistributorTable;
