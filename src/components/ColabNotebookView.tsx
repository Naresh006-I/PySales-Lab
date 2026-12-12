import { useEffect, useState } from 'react';
import { Check, Copy, Download, Play, RotateCcw } from 'lucide-react';
import {
  AnalysisFilters,
  CleaningConfig,
  CsvDatasetFile,
  DataQualityStats,
  MatplotlibStyle,
} from '../types/sales';
import {
  AggregatedAnalytics,
  generateChartPythonCode,
  generateCleaningPythonCode,
} from '../utils/pandasEngine';

interface ColabNotebookViewProps {
  files: CsvDatasetFile[];
  config: CleaningConfig;
  plotStyle: MatplotlibStyle;
  filters: AnalysisFilters;
  stats: DataQualityStats;
  analytics: AggregatedAnalytics;
  onExportNotebook: () => void;
}

interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIdx: number;
  explanation: string;
}

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    prompt: 'Which Pandas function combines a list of monthly DataFrames vertically into one DataFrame?',
    options: [
      'pd.concat(df_list, ignore_index=True)',
      'pd.pivot_table(df_list)',
      'df.dropna(how="all")',
    ],
    correctIdx: 0,
    explanation:
      'pd.concat(..., ignore_index=True) stacks DataFrames with matching columns and resets the row index cleanly.',
  },
  {
    id: 'q2',
    prompt: 'After merging CSVs, why does `df["Order Date"].str[:2] != "Or"` prevent errors?',
    options: [
      'It converts strings into NumPy floats automatically',
      'It removes repeated header rows whose Order Date cell equals "Order Date"',
      'It sorts rows alphabetically by city name',
    ],
    correctIdx: 1,
    explanation:
      'Combining multiple CSV exports often embeds extra header rows inside the data; filtering out rows starting with "Or" strips those headers before date parsing.',
  },
  {
    id: 'q3',
    prompt: 'In Matplotlib, why pair `ax1.bar(...)` with `ax2 = ax1.twinx()` on the product chart?',
    options: [
      'To export two separate PNG files at once',
      'To overlay unit price ($) on a second Y-axis with a different scale from unit volume',
      'To replace Pandas groupby aggregations',
    ],
    correctIdx: 1,
    explanation:
      'twinx() creates a shared X-axis with an independent right-hand Y-axis so high-volume low-price items and low-volume high-price items can be compared directly.',
  },
];

const OBJECTIVES = [
  {
    id: 'obj1',
    title: '01. Identify Trends & Business Insights',
    detail: 'Analyze real-world sales data for peak months, product performance, and regional revenue.',
  },
  {
    id: 'obj2',
    title: '02. Import, Combine & Clean with Pandas',
    detail: 'Merge monthly CSVs with pd.concat, remove repeated headers, and handle missing NaN values.',
  },
  {
    id: 'obj3',
    title: '03. Analyze & Plot with Matplotlib',
    detail: 'Build monthly sales, top-selling products, and sales-by-city visualizations.',
  },
  {
    id: 'obj4',
    title: '04. Google Colab Workflow Mastery',
    detail: 'Run and export a reproducible Python notebook using Pandas, NumPy, and Matplotlib.',
  },
];

const STORAGE_KEY_OBJ = 'pysales_week2_objectives_v1';

export function ColabNotebookView({
  files,
  config,
  plotStyle,
  filters,
  stats,
  analytics,
  onExportNotebook,
}: ColabNotebookViewProps) {
  const [executedCells, setExecutedCells] = useState<number[]>([]);
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const [completedObjectives, setCompletedObjectives] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_OBJ);
      return saved ? JSON.parse(saved) : ['obj1', 'obj2'];
    } catch {
      return ['obj1', 'obj2'];
    }
  });

  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_OBJ, JSON.stringify(completedObjectives));
    } catch {
      // Ignore storage errors in restricted modes
    }
  }, [completedObjectives]);

  const cells = [
    {
      id: 1,
      title: 'Cell 1 — Combine CSVs & Clean Data (Pandas + NumPy)',
      code: generateCleaningPythonCode(files, config),
      output: [
        `<class 'pandas.core.frame.DataFrame'>`,
        `RangeIndex: ${stats.cleanRowCount} entries`,
        `Columns: Order ID, Product, Quantity Ordered, Price Each, Order Date, Purchase Address${config.extractFeatures ? ', Month, Sales, City' : ''}`,
        `Removed empty: ${config.dropEmptyRows ? stats.emptyRowsCount : 0} · Removed headers: ${config.removeDuplicateHeaders ? stats.duplicateHeaderRowsCount : 0} · Total Revenue: $${stats.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
      ].join('\n'),
    },
    {
      id: 2,
      title: 'Cell 2 — Monthly Sales Revenue Chart (Matplotlib)',
      code: generateChartPythonCode('monthly', plotStyle, filters),
      output: analytics.monthly
        .map((m) => `${m.monthName.padEnd(10, ' ')} $${m.revenue.toLocaleString().padStart(10, ' ')}  (${m.orders} orders)`)
        .join('\n'),
    },
    {
      id: 3,
      title: 'Cell 3 — Top-Selling Products & Price Overlay (twinx)',
      code: generateChartPythonCode('products', plotStyle, filters),
      output: analytics.products
        .slice(0, 5)
        .map(
          (p) =>
            `${p.product.slice(0, 26).padEnd(28, ' ')} units=${String(p.units).padStart(4, ' ')}  rev=$${p.revenue.toLocaleString()}`
        )
        .join('\n'),
    },
    {
      id: 4,
      title: 'Cell 4 — Sales Revenue by City (Matplotlib)',
      code: generateChartPythonCode('city', plotStyle, filters),
      output: analytics.cities
        .slice(0, 5)
        .map(
          (c) =>
            `${c.cityLabel.padEnd(22, ' ')} $${c.revenue.toLocaleString().padStart(10, ' ')}  (${c.sharePct.toFixed(1)}%)`
        )
        .join('\n'),
    },
  ];

  const handleRunAll = () => {
    if (isRunningAll) return;
    setIsRunningAll(true);
    setExecutedCells([]);
    cells.forEach((cell, idx) => {
      window.setTimeout(() => {
        setExecutedCells((prev) => [...prev, cell.id]);
        if (idx === cells.length - 1) {
          setIsRunningAll(false);
        }
      }, (idx + 1) * 260);
    });
  };

  const handleRunSingle = (cellId: number) => {
    setExecutedCells((prev) => (prev.includes(cellId) ? prev : [...prev, cellId]));
  };

  const handleCopyAll = async () => {
    const script = cells.map((c) => `# ${c.title}\n${c.code}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(script);
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const toggleObjective = (id: string) => {
    setCompletedObjectives((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <section aria-label="Google Colab notebook and learning check" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Objective 4</span>
            <span aria-hidden="true">·</span>
            <span>Google Colab & Python Notebook</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Reproducible Google Colab Notebook
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Execute the full analysis cell-by-cell or export a ready-to-run .ipynb file for Google Colab with your active cleaning and chart settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunAll}
            disabled={isRunningAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isRunningAll ? 'Running Cells...' : 'Run All Cells'}</span>
          </button>
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedAll ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied Script</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy Full Script</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onExportNotebook}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download .ipynb</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Notebook Cells */}
        <div className="lg:col-span-8 space-y-4">
          {cells.map((cell) => {
            const hasRun = executedCells.includes(cell.id);
            return (
              <div
                key={cell.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleRunSingle(cell.id)}
                      aria-label={`Run ${cell.title}`}
                      className="w-7 h-7 rounded-md bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-600 flex items-center justify-center text-slate-700 transition-colors shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                    </button>
                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                      [{hasRun ? cell.id : ' '}]
                    </span>
                    <span className="text-xs font-medium text-slate-800 truncate">
                      {cell.title}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {hasRun ? 'Executed' : 'Ready'}
                  </span>
                </div>

                <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                  <code>{cell.code}</code>
                </pre>

                {hasRun && (
                  <div className="p-4 bg-slate-50 border-t border-slate-200">
                    <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                      Stdout Output
                    </div>
                    <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed tabular-nums">
                      {cell.output || 'No output rows for current filter.'}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right 4 cols: Objectives Checklist & Quick Check */}
        <div className="lg:col-span-4 space-y-6">
          {/* Week 2 Objectives Progress */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                Week 2 Key Objectives
              </h3>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {completedObjectives.length}/{OBJECTIVES.length} done
              </span>
            </div>

            <div className="space-y-3 mt-3">
              {OBJECTIVES.map((obj) => {
                const checked = completedObjectives.includes(obj.id);
                return (
                  <label key={obj.id} className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleObjective(obj.id)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <div className="text-xs">
                      <div
                        className={`font-medium ${
                          checked ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {obj.title}
                      </div>
                      <p className="text-slate-500 mt-0.5 leading-relaxed">
                        {obj.detail}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Interactive Knowledge Check */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                Quick Concept Check
              </h3>
              {Object.keys(quizAnswers).length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuizAnswers({})}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="space-y-5">
              {QUIZ_QUESTIONS.map((q, qIdx) => {
                const selected = quizAnswers[q.id];
                const isAnswered = selected !== undefined;
                const isCorrect = selected === q.correctIdx;

                return (
                  <div key={q.id} className="space-y-2">
                    <p className="text-xs font-medium text-slate-900 leading-relaxed">
                      {qIdx + 1}. {q.prompt}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, oIdx) => {
                        const chosen = selected === oIdx;
                        const rightOpt = oIdx === q.correctIdx;
                        let cls =
                          'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100';
                        if (isAnswered) {
                          if (rightOpt) {
                            cls = 'bg-emerald-50 border-emerald-300 text-emerald-900';
                          } else if (chosen) {
                            cls = 'bg-red-50 border-red-300 text-red-900';
                          }
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                            }
                            className={`w-full text-left px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {isAnswered && (
                      <p
                        className={`text-[11px] leading-relaxed ${
                          isCorrect ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isCorrect ? 'Correct: ' : 'Note: '}
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
