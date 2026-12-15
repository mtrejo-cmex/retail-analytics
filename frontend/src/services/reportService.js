import {
  apiClient,
  buildParams,
  extractErrorMessage,
  handleBlobError,
} from './apiClient';

const REPORTS_PREFIX = '/reports';

const mapCommonFilters = (filters = {}, { useEnglishDateKeys = false } = {}) =>
  buildParams({
    [useEnglishDateKeys ? 'year' : 'anio']: filters.anio,
    mes: filters.mes,
    [useEnglishDateKeys ? 'week' : 'semana']: filters.semana,
    distribuidor: filters.distribuidor,
    categoria: filters.categoria,
  });

export const reportService = {
  getFilterOptions: async (signal) => {
    try {
      const { data } = await apiClient.get(`${REPORTS_PREFIX}/filter-options`, {
        signal,
      });
      return data;
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
    }
  },

  getMatrixSummary: async (filters = {}, signal) => {
    try {
      const params = mapCommonFilters(filters);
      const { data } = await apiClient.get(`${REPORTS_PREFIX}/matrix-summary`, {
        params,
        signal,
      });
      return data;
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
    }
  },

  getSellOutPreview: async (filters = {}, page = 1, limit = 20, signal) => {
    try {
      const params = mapCommonFilters(filters);
      params.append('page', String(page));
      params.append('limit', String(limit));

      const { data } = await apiClient.get(
        `${REPORTS_PREFIX}/sellout-preview`,
        {
          params,
          signal,
        }
      );
      return data;
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
    }
  },

  getWeeklyStorePreview: async (filters = {}, page = 1, limit = 20, signal) => {
    try {
      const params = mapCommonFilters(filters, { useEnglishDateKeys: true });
      params.append('page', String(page));
      params.append('limit', String(limit));

      const { data } = await apiClient.get(
        `${REPORTS_PREFIX}/weekly-store-summary`,
        { params, signal }
      );
      return data;
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
    }
  },

  getWeeklyInventoryPreview: async (
    filters = {},
    page = 1,
    limit = 20,
    signal
  ) => {
    try {
      const params = mapCommonFilters(filters);
      params.append('page', String(page));
      params.append('limit', String(limit));

      const { data } = await apiClient.get(
        `${REPORTS_PREFIX}/inventory-weekly`,
        { params, signal }
      );
      return data;
    } catch (error) {
      const msg = extractErrorMessage(error);
      if (msg) throw new Error(msg);
    }
  },

  downloadSellOutReport: async (filters = {}, format = 'xlsx') => {
    try {
      const params = buildParams({
        format,
        anio: filters.anio,
        mes: filters.mes,
        distribuidor: filters.distribuidor,
        categoria: filters.categoria,
      });
      const { data } = await apiClient.get(
        `${REPORTS_PREFIX}/download-sellout-flexible`,
        { params, responseType: 'blob' }
      );
      return data;
    } catch (error) {
      await handleBlobError(error);
    }
  },

  downloadWeeklyStoreReport: async (filters = {}, format = 'xlsx') => {
    try {
      const params = mapCommonFilters(filters);
      params.append('format', format);

      const { data } = await apiClient.get(
        `${REPORTS_PREFIX}/download-weekly-store-sellout`,
        { params, responseType: 'blob' }
      );
      return data;
    } catch (error) {
      await handleBlobError(error);
    }
  },
};
