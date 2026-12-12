import { useMemo, useState } from 'react';
import { ArrowRight, BarChart3, BookOpen, Database, FileCode2 } from 'lucide-react';
import { ColabNotebookView } from './components/ColabNotebookView';
import { DataCleaningLab } from './components/DataCleaningLab';
import { LearningVideoPlayer } from './components/LearningVideoPlayer';
import { MatplotlibStudio } from './components/MatplotlibStudio';
import { TopBar, WorkspaceSection } from './components/TopBar';
import { DEFAULT_SALES_FILES, parseCsvToRawRows } from './data/sampleDatasets';
import {
  AnalysisFilters,
  CleaningConfig,
  CsvDatasetFile,
  MatplotlibStyle,
} from './types/sales';
import {
  buildColabNotebookJson,
  computeAggregations,
  runPandasPipeline,
} from './utils/pandasEngine';

const DEFAULT_CONFIG: CleaningConfig = {
  selectedFileIds: DEFAULT_SALES_FILES.map((f) => f.id),
  dropEmptyRows: true,
  removeDuplicateHeaders: true,
  missingValueStrategy: 'drop',
  extractFeatures: true,
};

const DEFAULT_FILTERS: AnalysisFilters = {
  month: 'ALL',
  city: 'ALL',
  metricMode: 'revenue',
  topNProducts: 8,
};

export default function App() {
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('overview');
  const [files, setFiles] = useState<CsvDatasetFile[]>(DEFAULT_SALES_FILES);
  const [config, setConfig] = useState<CleaningConfig>(DEFAULT_CONFIG);
  const [filters, setFilters] = useState<AnalysisFilters>(DEFAULT_FILTERS);
  const [plotStyle, setPlotStyle] = useState<MatplotlibStyle>('default');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const pipeline = useMemo(() => runPandasPipeline(files, config), [files, config]);

  const analytics = useMemo(
    () => computeAggregations(pipeline.cleanRows, filters),
    [pipeline.cleanRows, filters]
  );

  const handleUploadCsvFiles = async (fileList: FileList) => {
    const newFiles: CsvDatasetFile[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (!f.name.toLowerCase().endsWith('.csv')) continue;
      const text = await f.text();
      const parsedRows = parseCsvToRawRows(text, f.name);
      if (parsedRows.length > 0) {
        newFiles.push({
          id: `custom-${Date.now()}-${i}`,
          name: f.name,
          monthLabel: 'Uploaded CSV',
          rawCsv: text,
          rows: parsedRows,
          isCustom: true,
        });
      }
    }

    if (newFiles.length > 0) {
      setFiles((prev) => [...prev, ...newFiles]);
      setConfig((prev) => ({
        ...prev,
        selectedFileIds: [...prev.selectedFileIds, ...newFiles.map((nf) => nf.id)],
      }));
      setUploadNotice(`Loaded ${newFiles.length} CSV file${newFiles.length > 1 ? 's' : ''} into Pandas combiner.`);
      window.setTimeout(() => setUploadNotice(null), 4000);
    }
  };

  const handleResetWorkspace = () => {
    setFiles(DEFAULT_SALES_FILES);
    setConfig(DEFAULT_CONFIG);
    setFilters(DEFAULT_FILTERS);
    setPlotStyle('default');
    setUploadNotice('Workspace restored to default 6-month sales dataset.');
    window.setTimeout(() => setUploadNotice(null), 3000);
  };

  const handleExportNotebook = () => {
    const notebookJson = buildColabNotebookJson(files, config, plotStyle, filters, analytics);
    const blob = new Blob([notebookJson], { type: 'application/x-ipynb+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Week_2_Sales_Data_Analysis.ipynb';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleNavigate = (section: WorkspaceSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const defectsHandled =
    (config.dropEmptyRows ? pipeline.stats.emptyRowsCount : 0) +
    (config.removeDuplicateHeaders ? pipeline.stats.duplicateHeaderRowsCount : 0) +
    pipeline.stats.missingNumericCount;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onExportNotebook={handleExportNotebook}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {uploadNotice && (
          <div
            role="status"
            className="px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs font-medium text-blue-900 flex items-center justify-between"
          >
            <span>{uploadNotice}</span>
            <button
              type="button"
              onClick={() => setUploadNotice(null)}
              className="text-blue-700 hover:text-blue-900 font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeSection === 'overview' && (
          <div className="space-y-8">
            {/* Hero Section */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Sales Data Analysis
                </h1>

                <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                  Combine monthly CSV exports, clean missing values and repeated headers with Pandas, compute revenue metrics with NumPy, and plot monthly, product, and city trends with Matplotlib.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleNavigate('cleaning')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Open Data Cleaning Lab</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('visualizations')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Explore Matplotlib Charts</span>
                  </button>
                </div>
              </div>

              {/* Right Focal Summary Panel: Key Objectives */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
                    Key Objectives
                  </h2>
                  <ol className="divide-y divide-slate-100 mt-1">
                    <li className="py-3 flex items-start gap-3">
                      <span className="font-mono text-xs font-semibold text-blue-600 mt-0.5 tabular-nums">
                        01
                      </span>
                      <span className="text-xs text-slate-700 leading-relaxed">
                        Analyze a real-world sales dataset to identify trends, product performance, and business insights.
                      </span>
                    </li>
                    <li className="py-3 flex items-start gap-3">
                      <span className="font-mono text-xs font-semibold text-blue-600 mt-0.5 tabular-nums">
                        02
                      </span>
                      <span className="text-xs text-slate-700 leading-relaxed">
                        Import and clean data with Pandas; handle missing values; combine multiple CSV files when needed.
                      </span>
                    </li>
                    <li className="py-3 flex items-start gap-3">
                      <span className="font-mono text-xs font-semibold text-blue-600 mt-0.5 tabular-nums">
                        03
                      </span>
                      <span className="text-xs text-slate-700 leading-relaxed">
                        Analyze monthly sales, top-selling products, and sales by city; create charts with Matplotlib.
                      </span>
                    </li>
                    <li className="py-3 flex items-start gap-3">
                      <span className="font-mono text-xs font-semibold text-blue-600 mt-0.5 tabular-nums">
                        04
                      </span>
                      <span className="text-xs text-slate-700 leading-relaxed">
                        Tools: Python, Google Colab, Pandas, NumPy, and Matplotlib.
                      </span>
                    </li>
                  </ol>
                </div>
              </div>
            </section>

            {/* Full-Width 4-Column KPI Strip */}
            <section
              aria-label="Dataset summary metrics"
              className="grid grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Cleaned Sales Revenue</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                  ${pipeline.stats.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </div>
                <div className="text-xs text-slate-500 mt-1 tabular-nums">
                  Across {config.selectedFileIds.length} combined CSV files
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Verified Clean Orders</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                  {pipeline.stats.cleanRowCount.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 mt-1 tabular-nums">
                  From {pipeline.stats.totalRawRows.toLocaleString()} raw CSV rows
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Defective Rows Cleaned</div>
                <div className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
                  {defectsHandled.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500 mt-1 tabular-nums">
                  Empty, repeated headers & NaNs
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Top Regional Market</div>
                <div className="text-xl font-bold text-slate-900 mt-1 truncate">
                  {analytics.topCity ? analytics.topCity.cityLabel : 'N/A'}
                </div>
                <div className="text-xs text-slate-500 mt-1 tabular-nums">
                  {analytics.topCity
                    ? `${analytics.topCity.sharePct.toFixed(1)}% of total revenue`
                    : 'Enable feature extraction'}
                </div>
              </div>
            </section>

            {/* Optional Learning Video Walkthrough */}
            <LearningVideoPlayer />

            {/* Workspace Modules Navigation Cards */}
            <section aria-label="Workspace modules" className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <button
                type="button"
                onClick={() => handleNavigate('cleaning')}
                className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center mb-3">
                    <Database className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    1. CSV Combiner & Pandas Cleaning
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Merge monthly CSV files, upload custom CSVs, inspect NaN and duplicate header issues, and toggle imputation strategies.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
                  <span>Inspect DataFrame</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('visualizations')}
                className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center mb-3">
                    <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    2. Matplotlib Analytics Studio
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Explore monthly sales trends, dual-axis product quantity vs. price charts, and regional city breakdowns with PNG export.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
                  <span>Open Charts</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('notebook')}
                className="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div>
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-800 flex items-center justify-center mb-3">
                    <FileCode2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    3. Google Colab Notebook & Quiz
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Run live notebook cells, test your Pandas and Matplotlib knowledge, and export a ready-to-run .ipynb file.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600">
                  <span>Open Notebook</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            </section>
          </div>
        )}

        {activeSection === 'cleaning' && (
          <DataCleaningLab
            files={files}
            config={config}
            onChangeConfig={setConfig}
            onUploadCsvFiles={handleUploadCsvFiles}
            onResetWorkspace={handleResetWorkspace}
            combinedRawRows={pipeline.combinedRawRows}
            cleanRows={pipeline.cleanRows}
            stats={pipeline.stats}
          />
        )}

        {activeSection === 'visualizations' && (
          <MatplotlibStudio
            analytics={analytics}
            availableMonths={pipeline.availableMonths}
            availableCities={pipeline.availableCities}
            filters={filters}
            onChangeFilters={setFilters}
            plotStyle={plotStyle}
            onChangePlotStyle={setPlotStyle}
          />
        )}

        {activeSection === 'notebook' && (
          <ColabNotebookView
            files={files}
            config={config}
            plotStyle={plotStyle}
            filters={filters}
            stats={pipeline.stats}
            analytics={analytics}
            onExportNotebook={handleExportNotebook}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>Sales Data Analysis</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('cleaning')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Data Cleaning
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('visualizations')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Matplotlib Charts
            </button>
            <button
              type="button"
              onClick={handleExportNotebook}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Export .ipynb
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
