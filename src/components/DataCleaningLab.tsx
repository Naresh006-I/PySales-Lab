import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  CleanSalesRow,
  CleaningConfig,
  CsvDatasetFile,
  DataQualityStats,
  MissingValueStrategy,
  RawSalesRow,
} from '../types/sales';
import { generateCleaningPythonCode } from '../utils/pandasEngine';

interface DataCleaningLabProps {
  files: CsvDatasetFile[];
  config: CleaningConfig;
  onChangeConfig: (next: CleaningConfig) => void;
  onUploadCsvFiles: (fileList: FileList) => void;
  onResetWorkspace: () => void;
  combinedRawRows: RawSalesRow[];
  cleanRows: CleanSalesRow[];
  stats: DataQualityStats;
}

type TableViewMode = 'cleaned' | 'issues' | 'raw';

export function DataCleaningLab({
  files,
  config,
  onChangeConfig,
  onUploadCsvFiles,
  onResetWorkspace,
  combinedRawRows,
  cleanRows,
  stats,
}: DataCleaningLabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tableMode, setTableMode] = useState<TableViewMode>('cleaned');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const pythonCode = generateCleaningPythonCode(files, config);

  const toggleFile = (fileId: string) => {
    const exists = config.selectedFileIds.includes(fileId);
    if (exists && config.selectedFileIds.length === 1) return; // keep at least 1 file active
    const nextIds = exists
      ? config.selectedFileIds.filter((id) => id !== fileId)
      : [...config.selectedFileIds, fileId];
    onChangeConfig({ ...config, selectedFileIds: nextIds });
  };

  const selectPreset = (preset: 'all' | 'q1') => {
    const nextIds =
      preset === 'all'
        ? files.map((f) => f.id)
        : files.slice(0, 3).map((f) => f.id);
    onChangeConfig({ ...config, selectedFileIds: nextIds });
  };

  const handleDownloadCsv = (file: CsvDatasetFile) => {
    const blob = new Blob([file.rawCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(pythonCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const issueRows = combinedRawRows.filter((r) => r.issueType !== 'valid');

  const filteredCleanRows = cleanRows
    .filter((r) => {
      if (!q) return true;
      return (
        r.product.toLowerCase().includes(q) ||
        r.cityLabel.toLowerCase().includes(q) ||
        r.orderId.toLowerCase().includes(q) ||
        r.monthName.toLowerCase().includes(q)
      );
    })
    .slice(0, 50);

  const filteredRawRows = (tableMode === 'issues' ? issueRows : combinedRawRows)
    .filter((r) => {
      if (!q) return true;
      return (
        r.product.toLowerCase().includes(q) ||
        r.purchaseAddress.toLowerCase().includes(q) ||
        r.orderId.toLowerCase().includes(q) ||
        r.sourceFile.toLowerCase().includes(q)
      );
    })
    .slice(0, 50);

  const totalDefective =
    stats.emptyRowsCount + stats.duplicateHeaderRowsCount + stats.missingNumericCount;

  return (
    <section aria-label="Pandas data cleaning laboratory" className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Objective 2</span>
            <span aria-hidden="true">·</span>
            <span>Pandas & NumPy Pipeline</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            CSV Merger & Data Cleaning Lab
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Combine multiple monthly CSV files, inspect defective records, and configure how Pandas handles missing values and feature extraction.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadCsvFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload CSV</span>
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: CSV Files + Cleaning Pipeline Controls */}
        <div className="lg:col-span-4 space-y-6">
          {/* Multi-CSV Selector */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                1. Source CSV Files ({config.selectedFileIds.length}/{files.length})
              </h3>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => selectPreset('q1')}
                  className="text-slate-600 hover:text-blue-600 font-medium cursor-pointer whitespace-nowrap"
                >
                  Q1 Only
                </button>
                <span className="text-slate-300" aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={() => selectPreset('all')}
                  className="text-slate-600 hover:text-blue-600 font-medium cursor-pointer whitespace-nowrap"
                >
                  All Files
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              {files.map((file) => {
                const checked = config.selectedFileIds.includes(file.id);
                return (
                  <div
                    key={file.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFile(file.id)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <FileSpreadsheet
                        className="w-4 h-4 text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate font-mono">
                          {file.name}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {file.rows.length} rows · {file.monthLabel}
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDownloadCsv(file)}
                      title={`Download ${file.name}`}
                      aria-label={`Download ${file.name}`}
                      className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pandas Cleaning Steps */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                2. Pandas Cleaning Operations
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Toggle steps to inspect their effect on the DataFrame and generated Python code.
              </p>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.dropEmptyRows}
                onChange={(e) =>
                  onChangeConfig({ ...config, dropEmptyRows: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <div className="text-xs">
                <div className="font-medium text-slate-900">
                  Drop completely empty rows
                </div>
                <div className="text-slate-500 font-mono mt-0.5 tabular-nums">
                  df.dropna(how=&quot;all&quot;) · {stats.emptyRowsCount} detected
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.removeDuplicateHeaders}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    removeDuplicateHeaders: e.target.checked,
                  })
                }
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <div className="text-xs">
                <div className="font-medium text-slate-900">
                  Remove repeated CSV header rows
                </div>
                <div className="text-slate-500 font-mono mt-0.5 tabular-nums">
                  df[df[&quot;Order Date&quot;].str[:2] != &quot;Or&quot;] · {stats.duplicateHeaderRowsCount} detected
                </div>
              </div>
            </label>

            <div className="pt-2 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-900 mb-2">
                Missing Numeric Values ({stats.missingNumericCount} rows)
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'drop', label: 'Drop NaN' },
                    { id: 'median', label: 'Median Fill' },
                    { id: 'zero', label: 'Zero Fill' },
                  ] as { id: MissingValueStrategy; label: string }[]
                ).map((opt) => {
                  const active = config.missingValueStrategy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        onChangeConfig({ ...config, missingValueStrategy: opt.id })
                      }
                      className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-3 pt-2 border-t border-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={config.extractFeatures}
                onChange={(e) =>
                  onChangeConfig({ ...config, extractFeatures: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <div className="text-xs">
                <div className="font-medium text-slate-900">
                  Extract Month, City & Sales columns
                </div>
                <div className="text-slate-500 mt-0.5">
                  Parses Order Date month, City (State), and computes Quantity * Price
                </div>
              </div>
            </label>
          </div>
        </div>

        {/* Right Column: Live DataFrame Inspector & Python Code */}
        <div className="lg:col-span-8 space-y-6">
          {/* DataFrame Preview Panel */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* DataFrame Toolbar */}
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setTableMode('cleaned')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    tableMode === 'cleaned'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cleaned DataFrame ({stats.cleanRowCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTableMode('issues')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    tableMode === 'issues'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Defective Rows ({totalDefective})
                </button>
                <button
                  type="button"
                  onClick={() => setTableMode('raw')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    tableMode === 'raw'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Raw Combined ({stats.totalRawRows})
                </button>
              </div>

              <div className="relative w-full sm:w-56">
                <Filter
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter product, city, ID..."
                  aria-label="Filter table rows"
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            {/* df.info() Summary Strip */}
            <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
              <span>
                shape: ({stats.cleanRowCount}, {config.extractFeatures ? 9 : 6})
              </span>
              <span aria-hidden="true">·</span>
              <span>empty: {stats.emptyRowsCount}</span>
              <span aria-hidden="true">·</span>
              <span>dup_headers: {stats.duplicateHeaderRowsCount}</span>
              <span aria-hidden="true">·</span>
              <span>missing_numeric: {stats.missingNumericCount}</span>
              {stats.imputedRowCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-medium">
                    imputed: {stats.imputedRowCount}
                  </span>
                </>
              )}
            </div>

            {/* Table Viewport */}
            <div className="overflow-x-auto max-h-[380px]">
              {tableMode === 'cleaned' ? (
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4 whitespace-nowrap">Order ID</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Product</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Qty</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Price Each</th>
                      {config.extractFeatures && (
                        <>
                          <th className="py-2.5 px-4 whitespace-nowrap">Month</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">City</th>
                          <th className="py-2.5 px-4 text-right whitespace-nowrap">Sales</th>
                        </>
                      )}
                      <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                    {filteredCleanRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={config.extractFeatures ? 8 : 5}
                          className="py-10 px-4 text-center font-sans text-slate-500"
                        >
                          No matching rows found in the cleaned DataFrame.
                        </td>
                      </tr>
                    ) : (
                      filteredCleanRows.map((row) => (
                        <tr
                          key={row.id}
                          className="hover:bg-slate-50/90 transition-colors"
                        >
                          <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                            {row.orderId}
                          </td>
                          <td className="py-2.5 px-4 font-sans font-medium text-slate-900 whitespace-nowrap">
                            {row.product}
                          </td>
                          <td className="py-2.5 px-4 text-right text-slate-800 whitespace-nowrap">
                            {row.quantity}
                          </td>
                          <td className="py-2.5 px-4 text-right text-slate-700 whitespace-nowrap">
                            ${row.priceEach.toFixed(2)}
                          </td>
                          {config.extractFeatures && (
                            <>
                              <td className="py-2.5 px-4 font-sans text-slate-700 whitespace-nowrap">
                                {row.monthName}
                              </td>
                              <td className="py-2.5 px-4 font-sans text-slate-700 whitespace-nowrap">
                                {row.cityLabel}
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-slate-900 whitespace-nowrap">
                                ${row.sales.toFixed(2)}
                              </td>
                            </>
                          )}
                          <td className="py-2.5 px-4 font-sans whitespace-nowrap">
                            {row.wasImputed ? (
                              <span className="text-amber-700 font-medium">
                                Imputed
                              </span>
                            ) : (
                              <span className="text-emerald-700 font-medium">
                                Clean
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <tr>
                      <th className="py-2.5 px-4 whitespace-nowrap">Source CSV</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Order ID</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Product</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Quantity</th>
                      <th className="py-2.5 px-4 text-right whitespace-nowrap">Price Each</th>
                      <th className="py-2.5 px-4 whitespace-nowrap">Diagnosis</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                    {filteredRawRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 px-4 text-center font-sans text-slate-500"
                        >
                          No rows match your current filter.
                        </td>
                      </tr>
                    ) : (
                      filteredRawRows.map((row) => (
                        <tr
                          key={row.id}
                          className={`hover:bg-slate-50 transition-colors ${
                            row.issueType !== 'valid' ? 'bg-amber-50/40' : ''
                          }`}
                        >
                          <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                            {row.sourceFile}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                            {row.orderId || 'NaN'}
                          </td>
                          <td className="py-2.5 px-4 font-sans text-slate-800 whitespace-nowrap">
                            {row.product || 'NaN'}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {row.quantityOrdered || 'NaN'}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {row.priceEach || 'NaN'}
                          </td>
                          <td className="py-2.5 px-4 font-sans whitespace-nowrap">
                            {row.issueType === 'empty' && (
                              <span className="text-red-700 font-medium">
                                Empty Row
                              </span>
                            )}
                            {row.issueType === 'duplicate_header' && (
                              <span className="text-red-700 font-medium">
                                Repeated Header
                              </span>
                            )}
                            {row.issueType === 'missing_numeric' && (
                              <span className="text-amber-700 font-medium">
                                Missing Numeric (NaN)
                              </span>
                            )}
                            {row.issueType === 'valid' && (
                              <span className="text-emerald-700 font-medium">
                                Valid
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>
            <div className="px-5 py-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
              <span>Showing top 50 rows for responsive inspection</span>
              <span className="font-mono tabular-nums">
                {tableMode === 'cleaned'
                  ? `${cleanRows.length} total clean rows`
                  : tableMode === 'issues'
                    ? `${issueRows.length} defective rows`
                    : `${combinedRawRows.length} total raw rows`}
              </span>
            </div>
          </div>

          {/* Live Synchronized Python Code Block */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden text-slate-100">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="text-xs font-medium text-slate-300">
                Generated Pandas & NumPy Script (Live Sync)
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Python</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono leading-relaxed text-slate-200 overflow-x-auto">
              <code>{pythonCode}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
