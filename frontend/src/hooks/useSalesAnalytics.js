import { useMemo } from 'react';
import { NONE_FILTER_TOKEN } from '../services/dashboardService';
import { MESES } from '../constants/dates';

const HW_KEYS = new Set([
  'INKJET HW',
  'LASER HW',
  'LFP HW',
  'PHOTO/VIDEO HW',
  'SCANNER HW',
]);

const isConsumable = (catUpper) =>
  catUpper.includes('SUPPLY') ||
  catUpper.includes('CONSUMABLE') ||
  catUpper.includes('TINTA') ||
  catUpper.includes('TONER');

const parseQuarterValue = (item) => {
  const rawQ = item.Quarter ?? item.quarter ?? item.Trimestre ?? item.trimestre;
  if (rawQ !== undefined && rawQ !== null) {
    const strQ = String(rawQ).trim().toUpperCase();
    if (strQ.includes('1')) return 'Q1';
    if (strQ.includes('2')) return 'Q2';
    if (strQ.includes('3')) return 'Q3';
    if (strQ.includes('4')) return 'Q4';
  }
  const mes = Number(item.Mes || item.mes);
  if (mes >= 1 && mes <= 3) return 'Q1';
  if (mes >= 4 && mes <= 6) return 'Q2';
  if (mes >= 7 && mes <= 9) return 'Q3';
  if (mes >= 10 && mes <= 12) return 'Q4';
  return null;
};

export function useSalesAnalytics(rawData = [], filters = {}) {
  const metricMode = filters.metricMode || 'unidades';
  const isCurrency = metricMode === 'monto';
  const selectedCategory = filters.selectedCategory || null;

  const filterOptions = useMemo(() => {
    const distsSet = new Set();
    const aniosSet = new Set();

    rawData.forEach((i) => {
      const dist = i.Short_Name || i.short_name;
      const anio = String(i.Anio || i.anio || '');
      if (dist) distsSet.add(dist);
      if (anio) aniosSet.add(anio);
    });

    return {
      dists: [...distsSet].map((d) => ({ id: d, nombre: d })),
      anios: [...aniosSet]
        .sort((a, b) => Number(b) - Number(a))
        .map((a) => ({ id: a, nombre: a })),
    };
  }, [rawData]);

  const rawDataFiltrada = useMemo(() => {
    const sets = {
      anios: new Set(filters.selectedAnios || []),
      meses: new Set(filters.selectedMeses || []),
      quarters: new Set(filters.selectedQuarters || []),
      dists: new Set(filters.selectedDists || []),
    };

    const matches = (selectedArr, set, value) => {
      if (selectedArr?.includes(NONE_FILTER_TOKEN)) return false;
      return set.size === 0 || set.has(value);
    };

    const targetCategory = selectedCategory
      ? selectedCategory.trim().toUpperCase()
      : null;

    return rawData.filter((i) => {
      const anioVal = String(i.Anio || i.anio);
      const mesVal = Number(i.Mes || i.mes);
      const qVal = parseQuarterValue(i);
      const distVal = i.Short_Name || i.short_name;

      if (
        !matches(filters.selectedAnios, sets.anios, anioVal) ||
        !matches(filters.selectedMeses, sets.meses, mesVal) ||
        !matches(filters.selectedQuarters, sets.quarters, qVal) ||
        !matches(filters.selectedDists, sets.dists, distVal)
      ) {
        return false;
      }

      if (targetCategory) {
        const catVal = (i.Categoria_General || i.categoria_general || '')
          .trim()
          .toUpperCase();
        const divVal = (i.Division || i.division || '').trim().toUpperCase();
        const categoryVal = (i.Category || i.category || '')
          .trim()
          .toUpperCase();

        if (
          catVal !== targetCategory &&
          divVal !== targetCategory &&
          categoryVal !== targetCategory
        ) {
          return false;
        }
      }

      return true;
    });
  }, [rawData, filters, selectedCategory]);

  return useMemo(() => {
    const aniosUnicos = [
      ...new Set(rawDataFiltrada.map((i) => String(i.Anio || i.anio))),
    ].sort((a, b) => Number(a) - Number(b));

    const anioActual = aniosUnicos[aniosUnicos.length - 1];
    const anioAnterior = anioActual ? String(Number(anioActual) - 1) : null;

    const mapaMeses = MESES.reduce((acc, m) => {
      acc[m.id] = { mes: m.id, monthName: m.nombre, v2025: null, v2026: null };
      return acc;
    }, {});

    const resumenDist = {};
    const categoryMap = {};
    const divisionMap = {};
    const consumiblesMap = {};
    const hwMap = {};

    let ventasActuales = 0;
    let ventasAnteriores = 0;

    rawDataFiltrada.forEach((item) => {
      const valor = isCurrency
        ? Number(item.Total_Monto || item.total_monto || 0)
        : Number(item.Total_Ventas || item.total_ventas || 0);

      const anioStr = String(item.Anio || item.anio);
      const anioNum = Number(anioStr);
      const numMes = Number(item.Mes || item.mes);
      const dist = item.Short_Name || item.short_name || 'Otros';
      const catBar = (
        item.Categoria_General ||
        item.categoria_general ||
        item.Category ||
        item.category ||
        'Sin Categoría'
      ).trim();
      const divVal = (item.Division || item.division || 'SIN DIVISION').trim();
      const catDonut = (
        item.Categoria_General ||
        item.categoria_general ||
        'SIN CATEGORIA'
      ).trim();
      const catUpper = catDonut.toUpperCase();

      // 1. KPIs YoY
      if (anioStr === anioActual) ventasActuales += valor;
      if (anioStr === anioAnterior) ventasAnteriores += valor;

      // 2. Tendencia mensual
      if (mapaMeses[numMes]) {
        if (anioNum === 2025) {
          mapaMeses[numMes].v2025 = (mapaMeses[numMes].v2025 || 0) + valor;
        }
        if (anioNum === 2026) {
          mapaMeses[numMes].v2026 = (mapaMeses[numMes].v2026 || 0) + valor;
        }
      }

      // 3. Tabla por distribuidor
      if (!resumenDist[dist]) {
        resumenDist[dist] = { share: dist, v2025: 0, v2026: 0 };
      }
      if (anioNum === 2025) resumenDist[dist].v2025 += valor;
      if (anioNum === 2026) resumenDist[dist].v2026 += valor;

      // 4. Barra de categorías
      categoryMap[catBar] = (categoryMap[catBar] || 0) + valor;

      // 5. Donas
      if (divVal && divVal.toUpperCase() !== 'SIN DIVISION') {
        divisionMap[divVal] = (divisionMap[divVal] || 0) + valor;
      }
      if (isConsumable(catUpper)) {
        consumiblesMap[catDonut] = (consumiblesMap[catDonut] || 0) + valor;
      } else if (HW_KEYS.has(catUpper)) {
        hwMap[catDonut] = (hwMap[catDonut] || 0) + valor;
      }
    });

    const variacion = ventasActuales - ventasAnteriores;
    const calcPct =
      ventasAnteriores > 0 ? (variacion / ventasAnteriores) * 100 : 0;

    const datosTendenciaComparativa = Object.values(mapaMeses)
      .map((m) => ({
        ...m,
        v2025: m.v2025 === null ? undefined : m.v2025,
        v2026: m.v2026 === null ? undefined : m.v2026,
      }))
      .sort((a, b) => a.mes - b.mes);

    const datosResumenDistribuidores = Object.values(resumenDist)
      .map((row) => {
        const varPct =
          row.v2025 > 0 ? ((row.v2026 - row.v2025) / row.v2025) * 100 : 0;
        return {
          ...row,
          var: Number.isFinite(varPct) ? Number(varPct.toFixed(1)) : 0,
        };
      })
      .sort((a, b) => b.v2026 - a.v2026);

    const datosCategoriaBar = Object.entries(categoryMap)
      .map(([name, value]) => ({ category: name, value }))
      .sort((a, b) => b.value - a.value);

    const formatDonut = (map) =>
      Object.entries(map).map(([name, value]) => ({ category: name, value }));

    return {
      metricMode,
      isCurrency,
      selectedCategory,
      filterOptions,
      kpis: {
        ventasActuales,
        ventasAnteriores,
        variacion,
        varPct: Number.isFinite(calcPct) ? calcPct.toFixed(1) : '0.0',
      },
      datosTendenciaComparativa,
      datosResumenDistribuidores,
      datosCategoriaBar,
      datosDonas: {
        division: formatDonut(divisionMap),
        consumables: formatDonut(consumiblesMap),
        hardware: formatDonut(hwMap),
      },
    };
  }, [
    rawDataFiltrada,
    filterOptions,
    metricMode,
    isCurrency,
    selectedCategory,
  ]);
}
