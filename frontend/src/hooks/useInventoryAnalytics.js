import { useMemo } from 'react';
import { NONE_FILTER_TOKEN } from '../services/dashboardService';
import { MESES } from '../constants/dates';

const parseNumber = (val) => {
  const num = Number(val);
  return Number.isNaN(num) ? 0 : num;
};

const parseQuarterValue = (item) => {
  const rawQ = item.Quarter ?? item.quarter ?? item.Trimestre ?? item.trimestre;
  if (rawQ !== undefined && rawQ !== null) {
    const strQ = String(rawQ).trim().toUpperCase();
    if (strQ.includes('1')) return 'Q1';
    if (strQ.includes('2')) return 'Q2';
    if (strQ.includes('3')) return 'Q3';
    if (strQ.includes('4')) return 'Q4';
  }
  const mes = parseNumber(item.Mes || item.mes);
  if (mes >= 1 && mes <= 3) return 'Q1';
  if (mes >= 4 && mes <= 6) return 'Q2';
  if (mes >= 7 && mes <= 9) return 'Q3';
  if (mes >= 10 && mes <= 12) return 'Q4';
  return null;
};

export function useInventoryAnalytics(data = [], filters = {}) {
  const filterOptions = useMemo(() => {
    const distsSet = new Set();
    const aniosSet = new Set();

    data.forEach((i) => {
      const dist = i.Short_Name || i.short_name;
      const anio = i.Anio || i.anio;
      if (dist) distsSet.add(dist);
      if (anio) aniosSet.add(String(anio));
    });

    return {
      dists: [...distsSet].map((d) => ({ id: d, nombre: d })),
      anios: [...aniosSet]
        .sort((a, b) => Number(b) - Number(a))
        .map((a) => ({ id: a, nombre: a })),
    };
  }, [data]);

  const filteredData = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return [];

    const sets = {
      dists: new Set(filters.selectedDists || []),
      quarters: new Set(filters.selectedQuarters || []),
      anios: new Set(filters.selectedAnios || []),
      meses: new Set(filters.selectedMeses || []),
    };

    const matches = (selectedArr, set, value) => {
      if (selectedArr?.includes(NONE_FILTER_TOKEN)) return false;
      return set.size === 0 || set.has(value);
    };

    const targetCategory = filters.selectedCategory
      ? filters.selectedCategory.trim().toUpperCase()
      : null;

    return data.filter((i) => {
      const distVal = i.Short_Name || i.short_name;
      const qVal = parseQuarterValue(i);
      const anioVal = String(i.Anio || i.anio);
      const mesVal = parseNumber(i.Mes || i.mes);

      if (
        !matches(filters.selectedDists, sets.dists, distVal) ||
        !matches(filters.selectedQuarters, sets.quarters, qVal) ||
        !matches(filters.selectedAnios, sets.anios, anioVal) ||
        !matches(filters.selectedMeses, sets.meses, mesVal)
      ) {
        return false;
      }

      if (targetCategory) {
        const stVal = (i.Status || i.status || '').trim().toUpperCase();
        const catGenVal = (i.Categoria_General || i.categoria_general || '')
          .trim()
          .toUpperCase();
        const catVal = (i.Category || i.category || '').trim().toUpperCase();

        if (
          stVal !== targetCategory &&
          catGenVal !== targetCategory &&
          catVal !== targetCategory
        ) {
          return false;
        }
      }

      return true;
    });
  }, [data, filters]);

  const dashboardMetrics = useMemo(() => {
    if (filteredData.length === 0) {
      return {
        kpis: { stockActual: 0, stockAnterior: 0, variacion: 0, varPct: '0.0' },
        chartStockData: MESES.map((m) => ({
          mes: m.id,
          monthName: m.nombre,
          stock: null,
        })),
        tableProducts: [],
        statusData: [],
        categoryData: [],
        categoryBarData: [],
      };
    }

    const mapaMeses = MESES.reduce((acc, m) => {
      acc[m.id] = { mes: m.id, monthName: m.nombre, stock: null };
      return acc;
    }, {});

    const mapProducts = {};
    const mapStatus = {};
    const mapCategoryGen = {};
    const mapCategory = {};

    const mesesDetectados = new Set();
    const stockActualPorMes = {};
    const stockAnteriorPorMes = {};

    filteredData.forEach((i) => {
      const numMes = parseNumber(i.Mes || i.mes);
      const st = parseNumber(i.Stock_Actual || i.stock_actual);
      const stAnt = parseNumber(i.Stock_Mes_Anterior || i.stock_mes_anterior);

      mesesDetectados.add(numMes);
      stockActualPorMes[numMes] = (stockActualPorMes[numMes] || 0) + st;
      stockAnteriorPorMes[numMes] = (stockAnteriorPorMes[numMes] || 0) + stAnt;

      if (mapaMeses[numMes]) {
        if (mapaMeses[numMes].stock === null) mapaMeses[numMes].stock = 0;
        mapaMeses[numMes].stock += st;
      }

      const code =
        i.MDSE_Code || i.mdse_code || i.MDSE_CODE || i.Mercury || 'N/A';
      const name =
        i.Nom_Mercancia || i.nom_mercancia || i.NOM_MERCANCIA || 'Sin Nombre';
      if (!mapProducts[code]) mapProducts[code] = { code, name, stock: 0 };
      mapProducts[code].stock += st;

      const stName = i.Status || i.status || 'ACTIVO';
      mapStatus[stName] = (mapStatus[stName] || 0) + st;

      const catGenName =
        i.Categoria_General || i.categoria_general || 'Sin Categoría';
      mapCategoryGen[catGenName] = (mapCategoryGen[catGenName] || 0) + st;

      const catName = i.Category || i.category || 'Sin Categoría';
      mapCategory[catName] = (mapCategory[catName] || 0) + st;
    });

    const mesesSorted = Array.from(mesesDetectados).sort((a, b) => a - b);
    const mesActual = mesesSorted[mesesSorted.length - 1];
    const mesAnterior = mesActual - 1;

    const stockActual = stockActualPorMes[mesActual] || 0;
    const stockAnterior = mesesDetectados.has(mesAnterior)
      ? stockActualPorMes[mesAnterior] || 0
      : stockAnteriorPorMes[mesActual] || 0;

    const variacion = stockActual - stockAnterior;
    const varPct = stockAnterior > 0 ? (variacion / stockAnterior) * 100 : 0;

    return {
      kpis: {
        stockActual,
        stockAnterior,
        variacion,
        varPct: varPct.toFixed(1),
      },
      chartStockData: Object.values(mapaMeses).sort((a, b) => a.mes - b.mes),
      tableProducts: Object.values(mapProducts)
        .filter((p) => p.stock > 0)
        .sort((a, b) => b.stock - a.stock),
      statusData: Object.entries(mapStatus).map(([name, value]) => ({
        category: name,
        value,
      })),
      categoryData: Object.entries(mapCategoryGen).map(([name, value]) => ({
        category: name,
        value,
      })),
      categoryBarData: Object.entries(mapCategory)
        .map(([name, value]) => ({ category: name, value }))
        .sort((a, b) => b.value - a.value),
    };
  }, [filteredData]);

  return { filterOptions, dashboardMetrics };
}
