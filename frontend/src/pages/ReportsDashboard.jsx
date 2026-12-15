import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from 'react';
import { MultiSelectDropdown } from '../components/filters/MultiSelectDropdown';
import { reportService } from '../services/reportService';
import { triggerFileDownload } from '../services/apiClient';
import { NONE_FILTER_TOKEN } from '../services/dashboardService';

const REPORT_LABELS = {
  matrix: {
    tab: '📈 Resumen Global',
    filterTitle: 'Matriz Resumen Global',
    previewTitle: () => 'Vista Previa — Matriz Resumen Global',
  },
  sellout: {
    tab: '📊 Sell-Out Mensual',
    filterTitle: 'Sell-Out Mensual',
    previewTitle: (page) =>
      `Vista Previa — Detalle Sell-Out Mensual (Página ${page})`,
  },
  weekly_store: {
    tab: '🏪 Ventas Semanales (Tienda)',
    filterTitle: 'Ventas Semanales por Tienda',
    previewTitle: (page) =>
      `Vista Previa — Detalle Ventas Semanales (Página ${page})`,
  },
  inventory_weekly: {
    tab: '📦 Inventario Semanal (Tienda)',
    filterTitle: 'Inventario Semanal por Tienda',
    previewTitle: (page) =>
      `Vista Previa — Inventario Semanal por Tienda (Página ${page})`,
  },
};

const normalizeOptions = (list = []) =>
  list.map((opt) =>
    typeof opt === 'object' && opt !== null
      ? { id: opt.id, nombre: opt.nombre ?? opt.name ?? String(opt.id) }
      : { id: opt, nombre: String(opt) }
  );

const formatCellValue = (value, colName = '') => {
  if (value === null || value === undefined || value === '') return '-';
  const colLower = colName.toLowerCase();

  if (typeof value === 'number') {
    if (
      colLower.includes('growth') ||
      colLower.includes('pct') ||
      colLower.includes('porcentaje')
    ) {
      const pct = Math.round(value * 100);
      return `${pct > 0 ? '+' : ''}${pct}%`;
    }
    if (
      colLower.includes('amount') ||
      colLower.includes('monto') ||
      colLower.includes('price') ||
      colLower.includes('precio')
    ) {
      return `$${value.toLocaleString('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    }
    return value.toLocaleString('es-MX');
  }
  return String(value);
};

export default function ReportsDashboard() {
  const [selectedReport, setSelectedReport] = useState('matrix');
  const [rawOptions, setRawOptions] = useState({
    years: [],
    months: [],
    weeks: [],
    distributors: [],
    categories: [],
  });
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [tableData, setTableData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [filters, setFilters] = useState({
    anio: [],
    mes: [],
    semana: [],
    distribuidor: [],
    categoria: [],
    format: 'xlsx',
  });

  const previewAbortRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    reportService
      .getFilterOptions(controller.signal)
      .then((data) => {
        if (data && !controller.signal.aborted) {
          setRawOptions(data);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setErrorMessage(
            err?.message || 'Error al cargar catálogos de filtros'
          );
        }
      });

    return () => controller.abort();
  }, []);

  const options = useMemo(
    () => ({
      years: normalizeOptions(rawOptions.years),
      months: normalizeOptions(rawOptions.months),
      weeks: (rawOptions.weeks || []).map((w) => ({
        id: typeof w === 'object' && w !== null ? w.id : w,
        nombre: `Semana ${typeof w === 'object' && w !== null ? (w.name ?? w.id) : w}`,
      })),
      distributors: normalizeOptions(rawOptions.distributors),
      categories: normalizeOptions(rawOptions.categories),
    }),
    [rawOptions]
  );

  const buildActiveFilters = useCallback(() => {
    const extractCleanValues = (arr = []) =>
      arr
        .map((item) =>
          typeof item === 'object' && item !== null ? item.id : item
        )
        .filter(
          (val) =>
            val !== null &&
            val !== undefined &&
            val !== NONE_FILTER_TOKEN &&
            String(val).trim() !== ''
        );

    const toIntArray = (arr) =>
      extractCleanValues(arr)
        .map((v) => parseInt(v, 10))
        .filter((v) => !Number.isNaN(v));

    const cleanAnio = toIntArray(filters.anio);
    const cleanMes = toIntArray(filters.mes);
    const cleanSemana = toIntArray(filters.semana);
    const cleanDistribuidor = extractCleanValues(filters.distribuidor);
    const cleanCategoria = extractCleanValues(filters.categoria);

    return {
      ...(cleanAnio.length > 0 && { anio: cleanAnio }),
      ...(cleanMes.length > 0 && { mes: cleanMes }),
      ...(cleanSemana.length > 0 && { semana: cleanSemana }),
      ...(cleanDistribuidor.length > 0 && { distribuidor: cleanDistribuidor }),
      ...(cleanCategoria.length > 0 && { categoria: cleanCategoria }),
    };
  }, [filters]);

  const fetchPreviewData = useCallback(
    async (
      reportType = selectedReport,
      activeFilters = buildActiveFilters(),
      page = currentPage,
      limit = pageSize
    ) => {
      if (previewAbortRef.current) {
        previewAbortRef.current.abort();
      }
      const controller = new AbortController();
      previewAbortRef.current = controller;

      setLoadingPreview(true);
      setErrorMessage('');
      setTableData([]);

      try {
        let data;
        if (reportType === 'matrix') {
          data = await reportService.getMatrixSummary(
            activeFilters,
            controller.signal
          );
        } else if (reportType === 'sellout') {
          data = await reportService.getSellOutPreview(
            activeFilters,
            page,
            limit,
            controller.signal
          );
        } else if (reportType === 'weekly_store') {
          data = await reportService.getWeeklyStorePreview(
            activeFilters,
            page,
            limit,
            controller.signal
          );
        } else if (reportType === 'inventory_weekly') {
          data = await reportService.getWeeklyInventoryPreview(
            activeFilters,
            page,
            limit,
            controller.signal
          );
        }

        if (!controller.signal.aborted) {
          setTableData(Array.isArray(data) ? data : []);
          setLoadingPreview(false);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setErrorMessage(
            err?.message || 'Error al consultar datos de la vista previa'
          );
          setTableData([]);
          setLoadingPreview(false);
        }
      }
    },
    [selectedReport, buildActiveFilters, currentPage, pageSize]
  );

  const handleFetchPreview = () => {
    setCurrentPage(1);
    fetchPreviewData(selectedReport, buildActiveFilters(), 1, pageSize);
  };

  const handleTabChange = (reportType) => {
    if (previewAbortRef.current) {
      previewAbortRef.current.abort();
    }
    setSelectedReport(reportType);
    setTableData([]);
    setErrorMessage('');
    setCurrentPage(1);
  };

  const handlePageSizeChange = (newSize) => {
    setPageSize(newSize);
    setCurrentPage(1);
    fetchPreviewData(selectedReport, buildActiveFilters(), 1, newSize);
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1) return;
    setCurrentPage(newPage);
    fetchPreviewData(selectedReport, buildActiveFilters(), newPage, pageSize);
  };

  const downloadMatrixCSV = () => {
    if (!tableData || tableData.length === 0) return;
    const keys = Object.keys(tableData[0]);
    const csvRows = [keys.join(',')];

    tableData.forEach((row) => {
      const values = keys.map((k) => {
        const val = row[k] === null || row[k] === undefined ? '' : row[k];
        return `"${String(val).replace(/"/g, '""')}"`;
      });
      csvRows.push(values.join(','));
    });

    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const today = new Date().toISOString().slice(0, 10);
    triggerFileDownload(blob, `Matriz_Resumen_SellOut_${today}.csv`);
  };

  const handleDownload = async () => {
    if (selectedReport === 'matrix') {
      downloadMatrixCSV();
      return;
    }

    setDownloading(true);
    setErrorMessage('');
    const today = new Date().toISOString().slice(0, 10);

    try {
      const activeFilters = buildActiveFilters();
      let blob;
      let defaultFileName = '';

      if (selectedReport === 'sellout') {
        blob = await reportService.downloadSellOutReport(
          activeFilters,
          filters.format
        );
        defaultFileName = `Reporte_SellOut_Retail_${today}.${filters.format}`;
      } else if (selectedReport === 'weekly_store') {
        blob = await reportService.downloadWeeklyStoreReport(
          activeFilters,
          filters.format
        );
        defaultFileName = `Reporte_Ventas_Semanal_Tienda_${today}.${filters.format}`;
      } else if (selectedReport === 'inventory_weekly') {
        if (typeof reportService.downloadWeeklyInventoryReport === 'function') {
          blob = await reportService.downloadWeeklyInventoryReport(
            activeFilters,
            filters.format
          );
        }

        if (!blob) {
          downloadMatrixCSV();
          return;
        }
        defaultFileName = `Reporte_Inventario_Semanal_${today}.${filters.format}`;
      }

      if (blob) {
        triggerFileDownload(blob, defaultFileName);
      }
    } catch (err) {
      setErrorMessage(err?.message || 'Error durante la descarga del reporte');
    } finally {
      setDownloading(false);
    }
  };

  const tableColumns = tableData.length > 0 ? Object.keys(tableData[0]) : [];
  const activeReportMeta =
    REPORT_LABELS[selectedReport] || REPORT_LABELS.matrix;

  return (
    <div className="db-container">
      <header className="db-header">
        <div>
          <h1 className="db-title">Centro de Exportación y Consultas</h1>
          <p
            style={{
              margin: '4px 0 0',
              fontSize: '12px',
              color: 'var(--canon-text-secondary)',
            }}
          >
            Selecciona el reporte deseado, aplica filtros múltiples y visualiza
            o descarga el archivo consolidado.
          </p>
        </div>
      </header>

      <div className="db-tabs">
        {Object.entries(REPORT_LABELS).map(([key, meta]) => (
          <button
            key={key}
            type="button"
            onClick={() => handleTabChange(key)}
            className={`db-tab ${selectedReport === key ? 'active' : ''}`}
          >
            {meta.tab}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="db-alert-error">
          <span>⚠️ {errorMessage}</span>
          <button
            type="button"
            className="db-btn-reset"
            onClick={() => setErrorMessage('')}
          >
            ✕
          </button>
        </div>
      )}

      <div className="db-card" style={{ marginBottom: '14px' }}>
        <h3 className="db-card-title">
          Filtros — {activeReportMeta.filterTitle}
        </h3>
        <div className="db-filters">
          <MultiSelectDropdown
            label="Año"
            options={options.years}
            selectedValues={filters.anio}
            onChange={(newVals) =>
              setFilters((prev) => ({ ...prev, anio: newVals }))
            }
          />
          <MultiSelectDropdown
            label="Mes"
            options={options.months}
            selectedValues={filters.mes}
            onChange={(newVals) =>
              setFilters((prev) => ({ ...prev, mes: newVals }))
            }
          />
          {(selectedReport === 'matrix' ||
            selectedReport === 'weekly_store' ||
            selectedReport === 'inventory_weekly') && (
            <MultiSelectDropdown
              label="Semana"
              options={options.weeks}
              selectedValues={filters.semana}
              onChange={(newVals) =>
                setFilters((prev) => ({ ...prev, semana: newVals }))
              }
            />
          )}
          <MultiSelectDropdown
            label="Distribuidor"
            options={options.distributors}
            selectedValues={filters.distribuidor}
            onChange={(newVals) =>
              setFilters((prev) => ({ ...prev, distribuidor: newVals }))
            }
          />
          <MultiSelectDropdown
            label="Categoría"
            options={options.categories}
            selectedValues={filters.categoria}
            onChange={(newVals) =>
              setFilters((prev) => ({ ...prev, categoria: newVals }))
            }
          />

          <button
            type="button"
            onClick={handleFetchPreview}
            disabled={loadingPreview}
            className="db-btn-primary"
          >
            🔍 Consultar
          </button>
        </div>
      </div>

      <div className="db-card" style={{ padding: 0 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-light)',
          }}
        >
          <h2 className="db-card-title" style={{ margin: 0 }}>
            {activeReportMeta.previewTitle(currentPage)}
          </h2>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {selectedReport !== 'matrix' && (
              <div className="db-toggle-group">
                {['xlsx', 'csv'].map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() =>
                      setFilters((prev) => ({ ...prev, format: fmt }))
                    }
                    className={`db-toggle-btn ${filters.format === fmt ? 'active' : ''}`}
                  >
                    .{fmt}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className={
                selectedReport === 'matrix'
                  ? 'db-btn-primary'
                  : 'db-btn-success'
              }
            >
              {downloading
                ? '⏳ Exportando...'
                : selectedReport === 'matrix'
                  ? '⬇️ Exportar CSV'
                  : `⬇️ Exportar ${filters.format.toUpperCase()}`}
            </button>
          </div>
        </div>

        <div
          className="db-table-wrap"
          style={{ maxHeight: '460px', border: 'none' }}
        >
          <table className="db-table">
            <thead>
              <tr>
                {tableColumns.length > 0 ? (
                  tableColumns.map((colKey) => (
                    <th key={colKey}>
                      {colKey.replace(/_/g, ' ').toUpperCase()}
                    </th>
                  ))
                ) : (
                  <th>Información</th>
                )}
              </tr>
            </thead>
            <tbody>
              {loadingPreview ? (
                <tr>
                  <td
                    colSpan={tableColumns.length || 1}
                    style={{
                      padding: '40px',
                      textAlign: 'center',
                      fontWeight: 'bold',
                      color: 'var(--canon-red)',
                    }}
                  >
                    🔄 Cargando datos del reporte... Por favor espere.
                  </td>
                </tr>
              ) : tableData.length === 0 ? (
                <tr>
                  <td
                    colSpan={tableColumns.length || 1}
                    style={{
                      padding: '32px',
                      textAlign: 'center',
                      color: 'var(--canon-text-secondary)',
                    }}
                  >
                    No hay datos para mostrar. Aplica filtros y haz clic en{' '}
                    <b>Consultar</b> para visualizar la información.
                  </td>
                </tr>
              ) : (
                tableData.map((row, rowIdx) => {
                  const firstVal = String(
                    Object.values(row)[0] || ''
                  ).toUpperCase();
                  const isTotalRow =
                    firstVal === 'TOTAL' || firstVal.includes('TOTAL');
                  const rowKey =
                    row.ID_Tienda ||
                    row.Customer ||
                    row.Distribuidor ||
                    `row-${rowIdx}`;

                  return (
                    <tr
                      key={`${rowKey}-${rowIdx}`}
                      style={isTotalRow ? { fontWeight: 800 } : undefined}
                    >
                      {tableColumns.map((colKey) => (
                        <td key={colKey}>
                          {formatCellValue(row[colKey], colKey)}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedReport !== 'matrix' && tableData.length > 0 && (
        <div className="db-pagination">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '12px',
              color: 'var(--canon-text-secondary)',
            }}
          >
            <span>Registros por página:</span>
            <select
              value={pageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              style={{
                padding: '4px 8px',
                borderRadius: '4px',
                border: '1px solid var(--border-strong)',
              }}
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              className="db-btn-reset"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1 || loadingPreview}
            >
              ◀ Anterior
            </button>

            <span style={{ fontSize: '12px', fontWeight: 700 }}>
              Página {currentPage}
            </span>

            <button
              type="button"
              className="db-btn-reset"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={tableData.length < pageSize || loadingPreview}
            >
              Siguiente ▶
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
