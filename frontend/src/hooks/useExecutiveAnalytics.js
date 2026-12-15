import { useMemo } from 'react';
import { NONE_FILTER_TOKEN } from '../services/dashboardService';
import { MESES } from '../constants/dates';

const HW_CATEGORIES = new Set([
  'INKJET HW',
  'PHOTO/VIDEO HW',
  'SCANNER HW',
  'LFP HW',
  'LASER HW',
]);

const SUPPLY_CATEGORIES = new Set([
  'INKJET SUPPLY',
  'PHOTO PRINTER SUPPLY',
  'LFP SUPPLY',
  'LASER SUPPLY',
]);

const parseQuarterValue = (item) => {
  const rawQ = item.Trimestre ?? item.trimestre ?? item.Quarter ?? item.quarter;
  if (rawQ !== undefined && rawQ !== null) {
    const numQ = Number(rawQ);
    if (!Number.isNaN(numQ) && numQ >= 1 && numQ <= 4) return `Q${numQ}`;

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

export function useExecutiveAnalytics(data = [], filters = {}) {
  const isAmount = (filters.viewMetric || 'UNITS') === 'AMOUNT';

  const filterOptions = useMemo(() => {
    const mercurySet = new Set();
    const cdcSet = new Set();
    const distsSet = new Set();
    const aniosSet = new Set();

    data.forEach((i) => {
      if (i.Mercury) mercurySet.add(i.Mercury);
      if (i.CDC) cdcSet.add(i.CDC);
      if (i.Short_Name) distsSet.add(i.Short_Name);
      if (i.Anio) aniosSet.add(String(i.Anio));
    });

    return {
      mercury: [...mercurySet].map((p) => ({ id: p, nombre: p })),
      cdc: [...cdcSet].map((c) => ({ id: c, nombre: c })),
      dists: [...distsSet].map((d) => ({ id: d, nombre: d })),
      anios: [...aniosSet]
        .sort((a, b) => Number(b) - Number(a))
        .map((a) => ({ id: a, nombre: a })),
    };
  }, [data]);

  const filteredData = useMemo(() => {
    const sets = {
      mercury: new Set(filters.selectedMercury || []),
      cdc: new Set(filters.selectedCDC || []),
      dists: new Set(filters.selectedDists || []),
      anios: new Set(filters.selectedAnios || []),
      quarters: new Set(filters.selectedQuarters || []),
      meses: new Set(filters.selectedMeses || []),
    };

    const matches = (selectedArr, set, value) => {
      if (selectedArr?.includes(NONE_FILTER_TOKEN)) return false;
      return set.size === 0 || set.has(value);
    };

    return data.filter((i) => {
      const qVal = parseQuarterValue(i);
      return (
        matches(filters.selectedMercury, sets.mercury, i.Mercury) &&
        matches(filters.selectedCDC, sets.cdc, i.CDC) &&
        matches(filters.selectedDists, sets.dists, i.Short_Name) &&
        matches(filters.selectedAnios, sets.anios, String(i.Anio)) &&
        matches(filters.selectedQuarters, sets.quarters, qVal) &&
        matches(filters.selectedMeses, sets.meses, Number(i.Mes))
      );
    });
  }, [data, filters]);

  return useMemo(() => {
    const mapMes = {};
    const mapHW = {};
    const mapSupply = {};

    let totSellIn = 0;
    let totSellOut = 0;
    let totSellOutUnits = 0;
    let totStockUnits = 0;

    const maxMes = filteredData.reduce((max, item) => {
      const mesNum = Number(item.Mes || 0);
      return mesNum > max ? mesNum : max;
    }, 0);

    filteredData.forEach((item) => {
      const mesNum = Number(item.Mes);
      const stockVal = Number(item.Stock_Units || 0);
      const sOutUnits = Number(item.Sell_Out_Units || 0);
      const sOutVal = isAmount ? Number(item.Sell_Out_Amount || 0) : sOutUnits;
      const sInVal = isAmount
        ? Number(item.Sell_In_Amount || 0)
        : Number(item.Sell_In_Units || 0);

      // 1. Tendencia mensual
      if (mesNum) {
        if (!mapMes[mesNum]) {
          const foundMes = MESES.find((m) => m.id === mesNum);
          mapMes[mesNum] = {
            mesNum,
            monthName: foundMes ? foundMes.english : `Mes ${mesNum}`,
            SellIn: 0,
            SellOut: 0,
            Stock: 0,
          };
        }
        mapMes[mesNum].SellIn += sInVal;
        mapMes[mesNum].SellOut += sOutVal;
        mapMes[mesNum].Stock += stockVal;
      }

      // 2. Categorías HW y Supply
      const catUpper = (item.Categoria_General || '').trim().toUpperCase();
      if (HW_CATEGORIES.has(catUpper)) {
        mapHW[item.Categoria_General] =
          (mapHW[item.Categoria_General] || 0) + sInVal;
      } else if (SUPPLY_CATEGORIES.has(catUpper)) {
        mapSupply[item.Categoria_General] =
          (mapSupply[item.Categoria_General] || 0) + sInVal;
      }

      // 3. Acumuladores KPI
      totSellIn += sInVal;
      totSellOut += sOutVal;
      totSellOutUnits += sOutUnits;

      if (mesNum === maxMes) {
        totStockUnits += stockVal;
      }
    });

    const monthlyTrendData = Object.values(mapMes).sort(
      (a, b) => a.mesNum - b.mesNum
    );

    const dataPieHW = Object.entries(mapHW)
      .map(([name, value]) => ({ category: name, value }))
      .sort((a, b) => b.value - a.value);

    const dataPieSupply = Object.entries(mapSupply)
      .map(([name, value]) => ({ category: name, value }))
      .sort((a, b) => b.value - a.value);

    const totalInventarioDisponible =
      totStockUnits + (isAmount ? totSellOut : totSellOutUnits);
    const calcSellThrough =
      totalInventarioDisponible > 0
        ? (totSellOut / totalInventarioDisponible) * 100
        : 0;

    const numMeses = monthlyTrendData.length || 1;
    const avgMonthlySellOutUnits =
      totSellOutUnits > 0 ? totSellOutUnits / numMeses : 0;
    const calcCoverage =
      avgMonthlySellOutUnits > 0 ? totStockUnits / avgMonthlySellOutUnits : 0;

    return {
      isAmount,
      filterOptions,
      monthlyTrendData,
      dataPieHW,
      dataPieSupply,
      kpis: {
        totalSellIn: totSellIn,
        totalSellOut: totSellOut,
        sellThroughRate: Number.isFinite(calcSellThrough)
          ? calcSellThrough.toFixed(1)
          : '0.0',
        stockCoverageMonths: Number.isFinite(calcCoverage)
          ? calcCoverage.toFixed(1)
          : '0.0',
      },
    };
  }, [filteredData, filterOptions, isAmount]);
}
