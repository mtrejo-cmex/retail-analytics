import { apiClient, buildParams, extractErrorMessage } from './apiClient';

export const NONE_FILTER_TOKEN = '__NONE__';

export const hasEmptyFilterSelection = (filterArrays = []) =>
  filterArrays.some(
    (arr) => Array.isArray(arr) && arr.includes(NONE_FILTER_TOKEN)
  );

const extractList = (payload) => {
  if (Array.isArray(payload?.data)) return payload.data;
  return Array.isArray(payload) ? payload : [];
};

const unifyExecutiveDatasets = (invList, salesList, sellInList) => {
  const unifiedMap = new Map();

  const getOrCreateRecord = (item) => {
    const anio = Number(item.Anio || item.anio);
    const mes = Number(item.Mes || item.mes);
    if (!anio || !mes) return null;

    const mercury = String(
      item.MDSE_Code ||
        item.mdse_code ||
        item.Mercury ||
        item.mercury ||
        'Sin Código'
    ).trim();

    const dist = String(
      item.Short_Name || item.short_name || 'Sin Distribuidor'
    ).trim();

    const cdc = String(
      item.CDC || item.cdc || item.Product_CDC || 'Sin CDC'
    ).trim();

    const key = `${anio}-${mes}-${mercury}-${dist}-${cdc}`;
    const catGeneral = item.Categoria_General || item.categoria_general || null;
    const category = item.Category || item.category || null;

    if (!unifiedMap.has(key)) {
      unifiedMap.set(key, {
        Anio: anio,
        Mes: mes,
        Trimestre: item.Trimestre || item.trimestre || null,
        Mercury: mercury,
        Short_Name: dist,
        CDC: cdc,
        Categoria_General: catGeneral || 'OTRO',
        Category: category || 'Sin Categoría',
        Stock_Units: 0,
        Sell_Out_Units: 0,
        Sell_Out_Amount: 0,
        Sell_In_Units: 0,
        Sell_In_Amount: 0,
      });
    } else {
      const rec = unifiedMap.get(key);
      if (rec.Categoria_General === 'OTRO' && catGeneral) {
        rec.Categoria_General = catGeneral;
      }
      if (rec.Category === 'Sin Categoría' && category) {
        rec.Category = category;
      }
    }

    return unifiedMap.get(key);
  };

  invList.forEach((item) => {
    const record = getOrCreateRecord(item);
    if (record) {
      record.Stock_Units += Number(
        item.Stock_Actual ??
          item.stock_actual ??
          item.Stock_Units ??
          item.stock_units ??
          0
      );
    }
  });

  salesList.forEach((item) => {
    const record = getOrCreateRecord(item);
    if (record) {
      record.Sell_Out_Units += Number(
        item.Total_Ventas || item.total_ventas || 0
      );
      record.Sell_Out_Amount += Number(
        item.Total_Monto || item.total_monto || 0
      );
    }
  });

  sellInList.forEach((item) => {
    const record = getOrCreateRecord(item);
    if (record) {
      record.Sell_In_Units +=
        parseInt(String(item.Sell_In_Units ?? item.sell_in_units ?? 0), 10) ||
        0;
      record.Sell_In_Amount +=
        parseFloat(String(item.Sell_In_Amount ?? item.sell_in_amount ?? 0)) ||
        0;
    }
  });

  return Array.from(unifiedMap.values());
};

export const dashboardService = {
  getSalesBase: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-base', { signal });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getSellOut: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-sellout', { signal });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getSellOutByStore: async (filters = {}, signal) => {
    try {
      const params = buildParams({
        years: filters.selectedAnios,
        months: filters.selectedMeses,
        weeks: filters.selectedSemanas,
        dists: filters.selectedDists,
        store: filters.selectedStore,
      });

      const { data } = await apiClient.get('/dashboard-sellout-store', {
        params,
        signal,
      });
      return data;
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getWeeklySellOut: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-weekly-sellout', {
        signal,
      });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getWeeklyInventory: async (filters = {}, signal) => {
    try {
      const params = buildParams({
        dists: filters.selectedDists,
        anios: filters.selectedAnios,
        quarters: filters.selectedQuarters,
        meses: filters.selectedMeses,
        weeks: filters.selectedWeeks,
        products: filters.selectedProducts,
      });

      const { data } = await apiClient.get('/dashboard-inventario-semanal', {
        params,
        signal,
      });
      return data;
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getExecutiveUnifiedData: async (signal) => {
    try {
      const [invRes, salesRes, sellInRes] = await Promise.all([
        apiClient.get('/dashboard-inventario', { signal }),
        apiClient.get('/dashboard-base', { signal }),
        apiClient.get('/dashboard-sellin', { signal }),
      ]);

      return unifyExecutiveDatasets(
        extractList(invRes.data),
        extractList(salesRes.data),
        extractList(sellInRes.data)
      );
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getInventory: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-inventario', { signal });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getPhotoshopBase: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-photoshop-base', {
        signal,
      });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getPhotoshopSellOut: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-photoshop-sellout', {
        signal,
      });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getPhotoshopTendencia: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-photoshop-tendencia', {
        signal,
      });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getPhotoshopTopProductos: async (signal) => {
    try {
      const { data } = await apiClient.get(
        '/dashboard-photoshop-top-productos',
        { signal }
      );
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getPhotoshopSellOutSummary: async (signal) => {
    try {
      const { data } = await apiClient.get(
        '/dashboard-photoshop-sellout-summary',
        { signal }
      );
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },

  getPhotoshopInventory: async (signal) => {
    try {
      const { data } = await apiClient.get('/dashboard-photoshop-inventario', {
        signal,
      });
      return extractList(data);
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
      return null;
    }
  },
};
