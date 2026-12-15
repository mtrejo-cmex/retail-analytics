import { useMemo } from 'react';
import { NONE_FILTER_TOKEN } from '../services/dashboardService';

const COLORS_HW = ['#0088FE', '#DD6B20', '#00C49F', '#A0AEC0', '#805AD5'];
const COLORS_SUPPLY = ['#CC0000', '#1A202C', '#4A5568', '#D69E2E'];

const buildColoredSeries = (items = [], palette = []) => {
  let total = 0;
  const colored = items.map((item, idx) => {
    const val = Number(item.value || 0);
    total += val;
    return {
      ...item,
      value: val,
      fill: palette[idx % palette.length],
    };
  });
  return { colored, total };
};

export function useWeeklyInventoryAnalytics(dashboardData, filters) {
  const { options, hwPie, supplyPie, productsTable } = dashboardData;

  const aniosAMostrar = useMemo(() => {
    const selected = filters.selectedAnios || [];
    if (selected.length > 0) {
      return selected.filter((a) => a !== NONE_FILTER_TOKEN);
    }
    return (options?.anios || []).map((a) => a.id);
  }, [filters.selectedAnios, options?.anios]);

  const hwSeries = useMemo(() => buildColoredSeries(hwPie, COLORS_HW), [hwPie]);

  const supplySeries = useMemo(
    () => buildColoredSeries(supplyPie, COLORS_SUPPLY),
    [supplyPie]
  );

  const totalTableStock = useMemo(
    () =>
      (productsTable || []).reduce((acc, p) => acc + Number(p.stock || 0), 0),
    [productsTable]
  );

  return {
    aniosAMostrar,
    hwSeries,
    supplySeries,
    totalTableStock,
  };
}
