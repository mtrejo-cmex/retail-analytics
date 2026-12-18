import { useMemo } from 'react';
import { hasEmptyFilterSelection } from '../services/dashboardService';
import { MESES } from '../constants/dates';

function classifyGroup(catGenRaw = '') {
  const val = String(catGenRaw).trim().toUpperCase();
  if (!val || val === 'SIN CATEGORÍA' || val === 'SIN CATEGORIA')
    return 'OTHER';

  // Consumables / Supplies / Accesorios
  if (
    val.includes('SUPPLY') ||
    val.includes('SUPPLIES') ||
    val.includes('CONSUMIB') ||
    val.includes('ACCS') ||
    val.includes('TINTA') ||
    val.includes('TONER') ||
    val.includes('PAPEL')
  ) {
    return 'SUPPLY';
  }

  // Hardware (INKJET HW, LASER HW, LFP HW, PHOTO/VIDEO HW, SCANNER HW, PHOTO PRINTER, CINEMA EOS)
  if (
    val.includes('HW') ||
    val.includes('HARDWARE') ||
    val.includes('PRINTER') ||
    val.includes('CINEMA') ||
    val.includes('SCANNER') ||
    val.includes('CAMERA')
  ) {
    return 'HW';
  }

  return 'OTHER';
}

export function useMonthlyInventoryAnalytics(
  invData = [],
  salesData = [],
  filters = {}
) {
  return useMemo(() => {
    const anios = Array.from(
      new Set(invData.map((r) => String(r.Anio)).filter(Boolean))
    )
      .sort((a, b) => Number(b) - Number(a))
      .map((id) => ({ id, nombre: id }));

    const dists = Array.from(
      new Set(invData.map((r) => r.Short_Name).filter(Boolean))
    )
      .sort()
      .map((id) => ({ id, nombre: id }));

    const products = Array.from(
      new Set(invData.map((r) => r.MDSE_Code).filter(Boolean))
    )
      .sort()
      .map((id) => ({ id, nombre: id }));

    const empty = {
      options: { anios, dists, products },
      kpis: {
        latestStock: 0,
        prevStock: 0,
        momVar: 0,
        avgMonthlyStock: 0,
        coverageMonths: '0.0',
        activeMercury: 0,
      },
      monthlyTrend: [],
      yearsToShow: [],
      categoryChart: [],
      hwDonut: [],
      supplyDonut: [],
      productsTable: [],
      totalTable: { actual: 0, prev: 0 },
    };

    if (
      hasEmptyFilterSelection([
        filters.selectedAnios,
        filters.selectedQuarters,
        filters.selectedMeses,
        filters.selectedDists,
        filters.selectedProducts,
      ])
    ) {
      return empty;
    }

    const matchRow = (r, codeField) => {
      if (
        filters.selectedAnios?.length &&
        !filters.selectedAnios.includes(String(r.Anio))
      )
        return false;
      if (
        filters.selectedQuarters?.length &&
        !filters.selectedQuarters.includes(String(r.Trimestre))
      )
        return false;
      if (
        filters.selectedMeses?.length &&
        !filters.selectedMeses.includes(String(r.Mes))
      )
        return false;
      if (
        filters.selectedDists?.length &&
        !filters.selectedDists.includes(r.Short_Name)
      )
        return false;
      if (
        filters.selectedProducts?.length &&
        !filters.selectedProducts.includes(r[codeField])
      )
        return false;
      return true;
    };

    const filteredInv = invData.filter((r) => matchRow(r, 'MDSE_Code'));
    const filteredSales = salesData.filter((r) =>
      matchRow(r, r.MDSE_Code !== undefined ? 'MDSE_Code' : 'Mercury')
    );

    if (!filteredInv.length) return empty;

    const yearsSet = new Set();
    const monthMap = new Map();
    MESES.forEach((m) => {
      monthMap.set(Number(m.id), {
        mesNum: Number(m.id),
        monthName: m.nombre.slice(0, 3),
      });
    });

    const periodTotals = new Map();
    filteredInv.forEach((r) => {
      const y = String(r.Anio);
      const m = Number(r.Mes);
      const stk = Number(r.Stock_Actual || 0);
      yearsSet.add(y);

      const mObj = monthMap.get(m);
      if (mObj) mObj[y] = (mObj[y] || 0) + stk;

      const pKey = `${y}-${String(m).padStart(2, '0')}`;
      periodTotals.set(pKey, (periodTotals.get(pKey) || 0) + stk);
    });

    const yearsToShow = Array.from(yearsSet).sort();
    const monthlyTrend = Array.from(monthMap.values()).sort(
      (a, b) => a.mesNum - b.mesNum
    );

    const sortedPeriods = Array.from(periodTotals.keys()).sort();
    const latestPeriod = sortedPeriods[sortedPeriods.length - 1];
    const [latestYear, latestMonth] = latestPeriod.split('-').map(Number);

    const latestRows = filteredInv.filter(
      (r) => Number(r.Anio) === latestYear && Number(r.Mes) === latestMonth
    );

    const latestStock = latestRows.reduce(
      (acc, r) => acc + Number(r.Stock_Actual || 0),
      0
    );
    const prevStock = latestRows.reduce(
      (acc, r) => acc + Number(r.Stock_Mes_Anterior || 0),
      0
    );
    const momVar = latestStock - prevStock;

    const numPeriods = periodTotals.size || 1;
    const totalAllPeriods = Array.from(periodTotals.values()).reduce(
      (a, b) => a + b,
      0
    );
    const avgMonthlyStock = Math.round(totalAllPeriods / numPeriods);

    const totalSalesQty = filteredSales.reduce(
      (acc, r) => acc + Number(r.Total_Ventas || 0),
      0
    );
    const avgMonthlySales = totalSalesQty / numPeriods;
    const coverageMonths =
      avgMonthlySales > 0 ? (latestStock / avgMonthlySales).toFixed(1) : '0.0';

    const catMap = new Map();
    const hwMap = new Map();
    const supplyMap = new Map();
    const prodMap = new Map();

    latestRows.forEach((r) => {
      const stk = Number(r.Stock_Actual || 0);
      const prev = Number(r.Stock_Mes_Anterior || 0);
      const cat = r.Category || 'Sin Categoría';
      const catGen = r.Categoria_General || 'Sin Categoría';
      const group = classifyGroup(catGen);

      catMap.set(cat, (catMap.get(cat) || 0) + stk);

      // Agrupa por Categoria_General dentro de cada dona (ej. INKJET HW, LASER HW / INKJET SUPPLY, LASER SUPPLY)
      if (group === 'HW') {
        hwMap.set(catGen, (hwMap.get(catGen) || 0) + stk);
      } else if (group === 'SUPPLY') {
        supplyMap.set(catGen, (supplyMap.get(catGen) || 0) + stk);
      }

      const code = r.MDSE_Code || 'Sin Código';
      if (!prodMap.has(code)) {
        prodMap.set(code, {
          code,
          name: r.Nom_Mercancia || 'Sin Nombre',
          actual: 0,
          prev: 0,
        });
      }
      const p = prodMap.get(code);
      p.actual += stk;
      p.prev += prev;
    });

    const toSortedList = (map) =>
      Array.from(map.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value);

    const productsTable = Array.from(prodMap.values())
      .map((p) => ({
        ...p,
        varPct:
          p.prev > 0
            ? (((p.actual - p.prev) / p.prev) * 100).toFixed(1)
            : '0.0',
      }))
      .sort((a, b) => b.actual - a.actual);

    return {
      options: { anios, dists, products },
      kpis: {
        latestStock,
        prevStock,
        momVar,
        avgMonthlyStock,
        coverageMonths,
        activeMercury: productsTable.length,
      },
      monthlyTrend,
      yearsToShow,
      categoryChart: toSortedList(catMap),
      hwDonut: toSortedList(hwMap),
      supplyDonut: toSortedList(supplyMap),
      productsTable,
      totalTable: { actual: latestStock, prev: prevStock },
    };
  }, [invData, salesData, filters]);
}
