import { useMemo } from 'react';
import { NONE_FILTER_TOKEN } from '../services/dashboardService';

const HW_FAMILIES = new Set([
  'IJP',
  'LFP',
  'LASER',
  'MAXIFY',
  'ILC',
  'DRS',
  'LENS',
]);

const isConsumableCategory = (catGen) =>
  catGen.includes('CONSUMABLE') ||
  catGen.includes('CONSUMIBLE') ||
  catGen.includes('SUPPLY') ||
  catGen.includes('CONS');

const parseQuarterValue = (item) => {
  const rawQ = item.Quarter ?? item.quarter ?? item.Trimestre ?? item.trimestre;
  if (rawQ !== undefined && rawQ !== null) {
    const strQ = String(rawQ).trim().toUpperCase();
    if (strQ.includes('1')) return 'Q1';
    if (strQ.includes('2')) return 'Q2';
    if (strQ.includes('3')) return 'Q3';
    if (strQ.includes('4')) return 'Q4';
  }
  const mes = Number(item.Mes_Num || item.mes_num || item.Mes || item.mes);
  if (mes >= 1 && mes <= 3) return 'Q1';
  if (mes >= 4 && mes <= 6) return 'Q2';
  if (mes >= 7 && mes <= 9) return 'Q3';
  if (mes >= 10 && mes <= 12) return 'Q4';
  return null;
};

export function useWeeklySellOutAnalytics(rawData = [], filters = {}) {
  const filterOptions = useMemo(() => {
    const aniosSet = new Set();
    const semanasSet = new Set();
    const categoriesSet = new Set();
    const distsSet = new Set();

    rawData.forEach((i) => {
      const y = String(i.Year || i.year || '');
      const w = String(i.Week || i.week || '');
      const c = i.Category || i.category;
      const d = i.Short_Name || i.short_name;

      if (y) aniosSet.add(y);
      if (w) semanasSet.add(w);
      if (c) categoriesSet.add(c);
      if (d) distsSet.add(d);
    });

    return {
      anios: [...aniosSet]
        .sort((a, b) => Number(b) - Number(a))
        .map((a) => ({ id: a, nombre: a })),
      semanas: [...semanasSet]
        .sort((a, b) => Number(a) - Number(b))
        .map((s) => ({ id: s, nombre: `Semana ${s}` })),
      categories: [...categoriesSet].map((c) => ({ id: c, nombre: c })),
      dists: [...distsSet].map((d) => ({ id: d, nombre: d })),
    };
  }, [rawData]);

  const aniosEnFiltro = useMemo(() => {
    const selected = filters.selectedAnios || [];
    if (selected.length === 0) {
      return filterOptions.anios.map((a) => a.id);
    }
    return selected
      .filter((a) => a !== NONE_FILTER_TOKEN)
      .sort((a, b) => Number(b) - Number(a));
  }, [filters.selectedAnios, filterOptions.anios]);

  const filteredData = useMemo(() => {
    const sets = {
      anios: new Set(filters.selectedAnios || []),
      meses: new Set(filters.selectedMeses || []),
      quarters: new Set(filters.selectedQuarters || []),
      semanas: new Set(filters.selectedSemanas || []),
      categories: new Set(filters.selectedCategories || []),
      dists: new Set(filters.selectedDists || []),
    };

    const matches = (selectedArr, set, value) => {
      if (selectedArr?.includes(NONE_FILTER_TOKEN)) return false;
      return set.size === 0 || set.has(value);
    };

    return rawData.filter((i) => {
      const anioVal = String(i.Year || i.year);
      const mesVal = Number(i.Mes_Num || i.mes_num || i.Mes || i.mes);
      const qVal = parseQuarterValue(i);
      const semVal = String(i.Week || i.week);
      const catVal = i.Category || i.category;
      const distVal = i.Short_Name || i.short_name;

      return (
        matches(filters.selectedAnios, sets.anios, anioVal) &&
        matches(filters.selectedMeses, sets.meses, mesVal) &&
        matches(filters.selectedQuarters, sets.quarters, qVal) &&
        matches(filters.selectedSemanas, sets.semanas, semVal) &&
        matches(filters.selectedCategories, sets.categories, catVal) &&
        matches(filters.selectedDists, sets.dists, distVal)
      );
    });
  }, [rawData, filters]);

  return useMemo(() => {
    const weeklyMap = {};
    const categoryMap = {};
    const hwMap = {};
    const consMap = {};
    const productMap = {};
    const uniqueSkus = new Set();

    let totalQty = 0;
    let totalHwQty = 0;
    let totalConsQty = 0;

    filteredData.forEach((i) => {
      const qty = Number(i.QTY || i.qty || 0);
      const week = Number(i.Week || i.week);
      const anioVal = String(i.Year || i.year);
      const catName = i.Category || i.Categoria_General || 'Sin Categoría';
      const catGen = String(
        i.Categoria_General || i.categoria_general || ''
      ).toUpperCase();
      const mercury = String(i.Mercury || i.mercury || 'Sin Código').trim();
      const product = i.Product || i.product || mercury;

      totalQty += qty;
      if (qty > 0 && mercury && mercury !== 'Sin Código') {
        uniqueSkus.add(mercury);
      }

      // 1. Serie semanal
      if (week) {
        if (!weeklyMap[week]) {
          const initObj = { week };
          aniosEnFiltro.forEach((a) => {
            initObj[a] = 0;
          });
          weeklyMap[week] = initObj;
        }
        if (weeklyMap[week][anioVal] !== undefined) {
          weeklyMap[week][anioVal] += qty;
        }
      }

      // 2. Categoría general
      categoryMap[catName] = (categoryMap[catName] || 0) + qty;

      // 3. HW vs Consumibles
      if (isConsumableCategory(catGen)) {
        const consCat = i.Category || i.category || 'Otros Consumibles';
        consMap[consCat] = (consMap[consCat] || 0) + qty;
        totalConsQty += qty;
      } else if (
        catGen.includes('HW') ||
        catGen.includes('HARDWARE') ||
        HW_FAMILIES.has(catGen)
      ) {
        const hwCat = i.Category || i.category || 'Otros HW';
        hwMap[hwCat] = (hwMap[hwCat] || 0) + qty;
        totalHwQty += qty;
      }

      // 4. Tabla comparativa por producto
      if (!productMap[mercury]) {
        const initObj = { mercury, product };
        aniosEnFiltro.forEach((a) => {
          initObj[a] = 0;
        });
        productMap[mercury] = initObj;
      }
      if (productMap[mercury][anioVal] !== undefined) {
        productMap[mercury][anioVal] += qty;
      }
    });

    const weeklyChartData = Object.values(weeklyMap).sort(
      (a, b) => a.week - b.week
    );

    const categoryChartData = Object.entries(categoryMap)
      .map(([catName, value]) => ({
        name: catName,
        product: catName,
        category: catName,
        value,
        unidades: value,
        QTY: value,
      }))
      .sort((a, b) => b.value - a.value);

    const hwData = Object.entries(hwMap)
      .map(([category, value]) => ({ category, value }))
      .sort((a, b) => b.value - a.value);

    const consData = Object.entries(consMap)
      .map(([category, value]) => ({ category, value }))
      .sort((a, b) => b.value - a.value);

    const topYear = aniosEnFiltro[0];
    const tableProductsComp = Object.values(productMap)
      .filter((p) => aniosEnFiltro.some((a) => p[a] > 0))
      .sort((a, b) => (b[topYear] || 0) - (a[topYear] || 0));

    const tableTotals = {};
    aniosEnFiltro.forEach((a) => {
      tableTotals[a] = tableProductsComp.reduce(
        (acc, p) => acc + (p[a] || 0),
        0
      );
    });

    let yoyGrowth = 0;
    if (aniosEnFiltro.length >= 2) {
      const vCurr = tableTotals[aniosEnFiltro[0]] || 0;
      const vPrev = tableTotals[aniosEnFiltro[1]] || 0;
      if (vPrev > 0) {
        const calcGrowth = ((vCurr - vPrev) / vPrev) * 100;
        yoyGrowth = Number.isFinite(calcGrowth) ? calcGrowth : 0;
      }
    }

    const grandTotalHWCONS = totalHwQty + totalConsQty;
    const hwShare =
      grandTotalHWCONS > 0
        ? ((totalHwQty / grandTotalHWCONS) * 100).toFixed(0)
        : 0;
    const consShare =
      grandTotalHWCONS > 0
        ? ((totalConsQty / grandTotalHWCONS) * 100).toFixed(0)
        : 0;

    return {
      filterOptions,
      aniosEnFiltro,
      weeklyChartData,
      categoryChartData,
      hwData,
      consData,
      tableProductsComp,
      tableTotals,
      kpis: {
        totalQty,
        activeProducts: uniqueSkus.size,
        yoyGrowth,
        hwShare,
        consShare,
      },
    };
  }, [filteredData, filterOptions, aniosEnFiltro]);
}
