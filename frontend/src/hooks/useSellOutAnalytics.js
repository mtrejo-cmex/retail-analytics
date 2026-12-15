import { useMemo } from 'react';
import { NONE_FILTER_TOKEN } from '../services/dashboardService';
import { MESES } from '../constants/dates';

const parseQuarterValue = (item) => {
  const rawQ = item.Trimestre ?? item.trimestre ?? item.Quarter ?? item.quarter;
  if (rawQ !== undefined && rawQ !== null) {
    const numQ = Number(rawQ);
    if (numQ >= 1 && numQ <= 4) return `Q${numQ}`;
  }
  const mes = Number(item.Mes ?? item.mes);
  if (mes >= 1 && mes <= 3) return 'Q1';
  if (mes >= 4 && mes <= 6) return 'Q2';
  if (mes >= 7 && mes <= 9) return 'Q3';
  if (mes >= 10 && mes <= 12) return 'Q4';
  return null;
};

const computeTotalsYoY = (rows = []) => {
  const v2025 = rows.reduce((acc, r) => acc + r.v2025, 0);
  const v2026 = rows.reduce((acc, r) => acc + r.v2026, 0);
  const calcPct = v2025 > 0 ? ((v2026 - v2025) / v2025) * 100 : 0;
  return {
    v2025,
    v2026,
    varPct: Number.isFinite(calcPct) ? calcPct.toFixed(0) : '0',
  };
};

export function useSellOutAnalytics(rawData = [], filters = {}) {
  const filterOptions = useMemo(() => {
    const distsSet = new Set();
    const aniosSet = new Set();
    const cdcsSet = new Set();
    const productsSet = new Set();

    rawData.forEach((i) => {
      const dist = i.Short_Name || i.short_name;
      const anio = String(i.Anio || i.anio || '');
      const cdc = i.CDC || i.cdc;
      const prod = i.Product || i.product || i.Mercury || i.mercury;

      if (dist) distsSet.add(dist);
      if (anio) aniosSet.add(anio);
      if (cdc) cdcsSet.add(cdc);
      if (prod) productsSet.add(prod);
    });

    return {
      dists: [...distsSet].map((d) => ({ id: d, nombre: d })),
      anios: [...aniosSet]
        .sort((a, b) => Number(b) - Number(a))
        .map((a) => ({ id: a, nombre: a })),
      cdcs: [...cdcsSet].map((c) => ({ id: c, nombre: c })),
      products: [...productsSet].map((p) => ({ id: p, nombre: p })),
    };
  }, [rawData]);

  const filterSets = useMemo(
    () => ({
      anios: new Set(filters.selectedAnios || []),
      meses: new Set(filters.selectedMeses || []),
      quarters: new Set(filters.selectedQuarters || []),
      dists: new Set(filters.selectedDists || []),
      cdcs: new Set(filters.selectedCDCs || []),
      products: new Set(filters.selectedProducts || []),
    }),
    [filters]
  );

  const filteredData = useMemo(() => {
    const matches = (selectedArr, set, value) => {
      if (selectedArr?.includes(NONE_FILTER_TOKEN)) return false;
      return set.size === 0 || set.has(value);
    };

    return rawData.filter((i) => {
      const anioVal = String(i.Anio || i.anio);
      const mesVal = Number(i.Mes || i.mes);
      const qVal = parseQuarterValue(i);
      const distVal = i.Short_Name || i.short_name;
      const cdcVal = i.CDC || i.cdc;
      const prodVal = i.Product || i.product || i.Mercury || i.mercury;

      return (
        matches(filters.selectedAnios, filterSets.anios, anioVal) &&
        matches(filters.selectedMeses, filterSets.meses, mesVal) &&
        matches(filters.selectedQuarters, filterSets.quarters, qVal) &&
        matches(filters.selectedDists, filterSets.dists, distVal) &&
        matches(filters.selectedCDCs, filterSets.cdcs, cdcVal) &&
        matches(filters.selectedProducts, filterSets.products, prodVal)
      );
    });
  }, [rawData, filterSets, filters]);

  return useMemo(() => {
    let sellOutTotal = 0;
    const mapaMesesVentas = {};
    const mapaMesesStock = {};

    const mapaSeries = MESES.reduce((acc, m) => {
      acc[m.id] = {
        mes: m.id,
        monthName: m.short,
        sellOut: 0,
        inventory: 0,
        amount: 0,
      };
      return acc;
    }, {});

    const categoryMap = {};
    const productMap = {};
    const cdcMap = {};

    filteredData.forEach((i) => {
      const mes = Number(i.Mes || i.mes);
      const anio = String(i.Anio || i.anio);
      const qty = Number(i.Total_Ventas ?? i.total_ventas ?? 0);
      const stock = Number(i.Total_Stock ?? i.total_stock ?? 0);
      const amt = Number(i.Total_Monto ?? i.total_monto ?? 0);

      // 1. Acumuladores KPI
      sellOutTotal += qty;
      mapaMesesVentas[mes] = (mapaMesesVentas[mes] || 0) + qty;
      mapaMesesStock[mes] = (mapaMesesStock[mes] || 0) + stock;

      // 2. Series mensuales
      if (mapaSeries[mes]) {
        mapaSeries[mes].sellOut += qty;
        mapaSeries[mes].inventory += stock;
        mapaSeries[mes].amount += amt;
      }

      // 3. Barra de categorías
      const rawCat =
        i.Category ??
        i.category ??
        i.Categoria_General ??
        i.categoria_general ??
        'Sin Categoría';
      const catName = String(rawCat).trim() || 'Sin Categoría';
      if (!Number.isNaN(qty) && qty > 0) {
        categoryMap[catName] = (categoryMap[catName] || 0) + qty;
      }

      // 4. Tabla por producto
      const code = i.Mercury || i.mercury || 'Sin Código';
      const name = i.Product || i.product || code;
      if (!productMap[code])
        productMap[code] = { code, name, v2025: 0, v2026: 0 };
      if (anio === '2025') productMap[code].v2025 += qty;
      if (anio === '2026') productMap[code].v2026 += qty;

      // 5. Tabla por CDC
      const cdc = i.CDC || i.cdc || 'Sin CDC';
      if (!cdcMap[cdc]) cdcMap[cdc] = { cdc, v2025: 0, v2026: 0 };
      if (anio === '2025') cdcMap[cdc].v2025 += qty;
      if (anio === '2026') cdcMap[cdc].v2026 += qty;
    });

    // KPIs de stock y cobertura U3M
    const mesesConDatos = Object.keys(mapaMesesStock)
      .map(Number)
      .sort((a, b) => a - b);

    let actualStock = 0;
    let lastStock = 0;
    if (mesesConDatos.length > 0) {
      actualStock =
        mapaMesesStock[mesesConDatos[mesesConDatos.length - 1]] || 0;
      if (mesesConDatos.length > 1) {
        lastStock =
          mapaMesesStock[mesesConDatos[mesesConDatos.length - 2]] || 0;
      }
    }

    const ultimos3Meses = mesesConDatos.slice(-3);
    const sumaVentasU3M = ultimos3Meses.reduce(
      (acc, m) => acc + (mapaMesesVentas[m] || 0),
      0
    );
    const promVentasU3M =
      ultimos3Meses.length > 0 ? sumaVentasU3M / ultimos3Meses.length : 0;
    const calcCoverage = promVentasU3M > 0 ? actualStock / promVentasU3M : 0;

    // Series filtradas por mes activo
    const seriesOrdenadas = Object.values(mapaSeries)
      .filter((m) => filterSets.meses.size === 0 || filterSets.meses.has(m.mes))
      .sort((a, b) => a.mes - b.mes);

    const chartSellOutVsStock = seriesOrdenadas.filter(
      (m) => m.sellOut > 0 || m.inventory > 0
    );

    const chartSellOutAmountVsQty = seriesOrdenadas.filter(
      (m) => m.sellOut > 0 || m.amount > 0
    );

    const avgAmount =
      chartSellOutAmountVsQty.length > 0
        ? chartSellOutAmountVsQty.reduce((acc, c) => acc + c.amount, 0) /
          chartSellOutAmountVsQty.length
        : 0;

    const chartCategoryData = Object.entries(categoryMap)
      .map(([catName, value]) => ({
        name: catName,
        product: catName,
        category: catName,
        label: catName,
        value,
        unidades: value,
        QTY: value,
      }))
      .sort((a, b) => b.value - a.value);

    const formatYoYRows = (rows) =>
      rows
        .filter((r) => r.v2025 > 0 || r.v2026 > 0)
        .map((item) => {
          const calcPct =
            item.v2025 > 0 ? ((item.v2026 - item.v2025) / item.v2025) * 100 : 0;
          return {
            ...item,
            varPct: Number.isFinite(calcPct) ? calcPct.toFixed(0) : '0',
          };
        })
        .sort((a, b) => b.v2026 - a.v2026);

    const tableProductsComp = formatYoYRows(Object.values(productMap));
    const tableCDCComp = formatYoYRows(Object.values(cdcMap));

    return {
      filterOptions,
      kpiMetrics: {
        actualStock,
        lastStock,
        stockCoverage: Number.isFinite(calcCoverage)
          ? calcCoverage.toFixed(1)
          : '0.0',
        sellOutTotal,
      },
      chartSellOutVsStock,
      chartSellOutAmountVsQty,
      avgAmount,
      chartCategoryData,
      tableProductsComp,
      totalProducts: computeTotalsYoY(tableProductsComp),
      tableCDCComp,
      totalCDC: computeTotalsYoY(tableCDCComp),
    };
  }, [filteredData, filterOptions, filterSets.meses]);
}
