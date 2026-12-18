import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 60000,
});

export const buildParams = (rawParams = {}) => {
  const params = new URLSearchParams();
  Object.entries(rawParams).forEach(([key, val]) => {
    if (val === null || val === undefined || val === '') return;

    if (Array.isArray(val)) {
      val.forEach((item) => {
        if (item !== null && item !== undefined && item !== '') {
          params.append(key, String(item));
        }
      });
    } else {
      params.append(key, String(val));
    }
  });
  return params;
};

export const extractErrorMessage = (error) => {
  if (axios.isCancel(error) || error?.name === 'CanceledError') {
    return null; // Petición cancelada intencionalmente al cambiar filtros
  }
  if (error?.response?.data) {
    const data = error.response.data;
    if (typeof data === 'string') return data;
    if (data?.detail) {
      return typeof data.detail === 'string'
        ? data.detail
        : JSON.stringify(data.detail);
    }
  }
  return error?.message || 'Error de comunicación con el servidor';
};

export const handleBlobError = async (error) => {
  if (error?.response?.data instanceof Blob) {
    const text = await error.response.data.text();
    let detailMessage = null;
    try {
      const json = JSON.parse(text);
      detailMessage = json?.detail ? String(json.detail) : null;
    } catch {
      detailMessage = null;
    }
    throw new Error(
      detailMessage ||
        'No se encontraron registros para la combinación de filtros seleccionada.'
    );
  }
  throw new Error(extractErrorMessage(error));
};

// Helper de descarga automática en navegador para reutilizar en ReportsDashboard
export const triggerFileDownload = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
