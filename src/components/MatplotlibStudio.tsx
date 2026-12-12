import { useRef, useState } from 'react';
import { Check, Code2, Copy, Download, RotateCcw } from 'lucide-react';
import { AnalysisFilters, MatplotlibStyle } from '../types/sales';
import { AggregatedAnalytics, generateChartPythonCode } from '../utils/pandasEngine';

interface MatplotlibStudioProps {
  analytics: AggregatedAnalytics;
  availableMonths: string[];
  availableCities: string[];
  filters: AnalysisFilters;
  onChangeFilters: (next: AnalysisFilters) => void;
  plotStyle: MatplotlibStyle;
  onChangePlotStyle: (style: MatplotlibStyle) => void;
}

interface StyleTheme {
  canvasBg: string;
  plotBg: string;
  gridColor: string;
  spineColor: string;
  textColor: string;
  barPrimary: string;
  barSecondary: string;
  lineAccent: string;
  cityBar: string;
}

const MATPLOTLIB_THEMES: Record<MatplotlibStyle, StyleTheme> = {
  default: {
    canvasBg: '#FFFFFF',
    plotBg: '#FFFFFF',
    gridColor: '#E2E8F0',
    spineColor: '#334155',
    textColor: '#0F172A',
    barPrimary: '#1F77B4',
    barSecondary: '#2563EB',
    lineAccent: '#D97706',
    cityBar: '#059669',
  },
  ggplot: {
    canvasBg: '#FFFFFF',
    plotBg: '#EBEBEB',
    gridColor: '#FFFFFF',
    spineColor: '#FFFFFF',
    textColor: '#333333',
    barPrimary: '#E24A33',
    barSecondary: '#348ABD',
    lineAccent: '#7A68A6',
    cityBar: '#348ABD',
  },
  'seaborn-whitegrid': {
    canvasBg: '#FFFFFF',
    plotBg: '#FFFFFF',
    gridColor: '#EAEAF2',
    spineColor: '#CBD5E1',
    textColor: '#1E293B',
    barPrimary: '#4C72B0',
    barSecondary: '#55A868',
    lineAccent: '#C44E52',
    cityBar: '#4C72B0',
  },
  bmh: {
    canvasBg: '#FFFFFF',
    plotBg: '#EEEEEE',
    gridColor: '#CCCCCC',
    spineColor: '#BCBCBC',
    textColor: '#1E293B',
    barPrimary: '#348ABD',
    barSecondary: '#A60628',
    lineAccent: '#7A68A6',
    cityBar: '#467821',
  },
};

function formatCurrency(val: number): string {
  if (val >= 1000) {
    return `$${val.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  }
  return `$${val.toFixed(2)}`;
}

function downloadSvgAsPng(svgEl: SVGSVGElement | null, filename: string) {
  if (!svgEl) return;
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svgEl);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const viewBox = svgEl.viewBox.baseVal;
    const width = (viewBox && viewBox.width) || 720;
    const height = (viewBox && viewBox.height) || 340;
    const scale = 2;

    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

export function MatplotlibStudio({
  analytics,
  availableMonths,
  availableCities,
  filters,
  onChangeFilters,
  plotStyle,
  onChangePlotStyle,
}: MatplotlibStudioProps) {
  const [showGrid, setShowGrid] = useState(true);
  const [showValues, setShowValues] = useState(true);
  const [openCodeChart, setOpenCodeChart] = useState<'monthly' | 'products' | 'city' | null>(null);
  const [copiedChart, setCopiedChart] = useState<string | null>(null);

  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [hoveredProdIdx, setHoveredProdIdx] = useState<number | null>(null);
  const [hoveredCityIdx, setHoveredCityIdx] = useState<number | null>(null);

  const monthlySvgRef = useRef<SVGSVGElement | null>(null);
  const productsSvgRef = useRef<SVGSVGElement | null>(null);
  const citySvgRef = useRef<SVGSVGElement | null>(null);

  const theme = MATPLOTLIB_THEMES[plotStyle];

  const handleCopyChartCode = async (type: 'monthly' | 'products' | 'city') => {
    const code = generateChartPythonCode(type, plotStyle, filters);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedChart(type);
      window.setTimeout(() => setCopiedChart(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const resetFilters = () => {
    onChangeFilters({
      month: 'ALL',
      city: 'ALL',
      metricMode: 'revenue',
      topNProducts: 8,
    });
  };

  // Prepare data slices
  const monthlyData = analytics.monthly;
  const maxMonthRev = Math.max(...monthlyData.map((m) => m.revenue), 1);

  const topProducts = analytics.products.slice(0, filters.topNProducts);
  const maxProdMetric = Math.max(
    ...topProducts.map((p) => (filters.metricMode === 'revenue' ? p.revenue : p.units)),
    1
  );
  const maxProdPrice = Math.max(...topProducts.map((p) => p.avgPrice), 1);

  const cityData = analytics.cities;
  const maxCityRev = Math.max(...cityData.map((c) => c.revenue), 1);

  return (
    <section aria-label="Matplotlib sales analytics studio" className="space-y-6">
      {/* Section Heading */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 flex items-center gap-2">
            <span>Objectives 1 & 3</span>
            <span aria-hidden="true">·</span>
            <span>Matplotlib Chart Studio</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Monthly Sales, Top Products & City Performance
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Slice cleaned sales data by month or city, switch Matplotlib style presets, and export high-resolution PNG charts or Python code.
          </p>
        </div>

        {/* Matplotlib Style & Display Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
            <span>plt.style:</span>
            <select
              value={plotStyle}
              onChange={(e) => onChangePlotStyle(e.target.value as MatplotlibStyle)}
              aria-label="Matplotlib style preset"
              className="font-mono text-xs font-medium text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="default">default</option>
              <option value="ggplot">ggplot</option>
              <option value="seaborn-whitegrid">seaborn-v0_8-whitegrid</option>
              <option value="bmh">bmh</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              showGrid
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Gridlines: {showGrid ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => setShowValues((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              showValues
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Bar Labels: {showValues ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-700">Month</span>
            <select
              value={filters.month}
              onChange={(e) => onChangeFilters({ ...filters, month: e.target.value })}
              className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-700">City</span>
            <select
              value={filters.city}
              onChange={(e) => onChangeFilters({ ...filters, city: e.target.value })}
              className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="ALL">All Cities</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          {(filters.month !== 'ALL' || filters.city !== 'ALL') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
          <span>
            Orders: <strong className="text-slate-900">{analytics.filteredOrders.toLocaleString()}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Units: <strong className="text-slate-900">{analytics.filteredUnits.toLocaleString()}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Revenue:{' '}
            <strong className="text-slate-900">
              ${analytics.filteredRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </strong>
          </span>
        </div>
      </div>

      {/* Chart 1 + Chart 3 Grid (2-column on desktop) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Chart 1: Monthly Sales Revenue */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  1. Monthly Sales Revenue (USD)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  df.groupby(&quot;Month&quot;)[&quot;Sales&quot;].sum()
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setOpenCodeChart(openCodeChart === 'monthly' ? null : 'monthly')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Code</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadSvgAsPng(monthlySvgRef.current, 'monthly_sales_matplotlib.png')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>PNG</span>
                </button>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-lg">
                No sales rows available for the selected filters.
              </div>
            ) : (
              <div className="relative">
                <svg
                  ref={monthlySvgRef}
                  viewBox="0 0 640 310"
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label="Monthly Sales Revenue Matplotlib Bar Chart"
                >
                  <rect width="640" height="310" fill={theme.canvasBg} />
                  {/* Plot area */}
                  <rect
                    x="74"
                    y="28"
                    width="536"
                    height="226"
                    fill={theme.plotBg}
                  />

                  {/* Horizontal gridlines & Y ticks */}
                  {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
                    const y = 254 - t * 212;
                    const val = maxMonthRev * t;
                    return (
                      <g key={idx}>
                        {showGrid && (
                          <line
                            x1="74"
                            y1={y}
                            x2="610"
                            y2={y}
                            stroke={theme.gridColor}
                            strokeWidth="1"
                            strokeDasharray={plotStyle === 'default' ? '3,3' : undefined}
                          />
                        )}
                        <line x1="69" y1={y} x2="74" y2={y} stroke={theme.spineColor} strokeWidth="1" />
                        <text
                          x="64"
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10.5"
                          fontFamily="JetBrains Mono, monospace"
                          fill={theme.textColor}
                        >
                          {formatCurrency(val)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Bars */}
                  {monthlyData.map((m, idx) => {
                    const slotW = 536 / monthlyData.length;
                    const barW = Math.min(54, slotW * 0.58);
                    const x = 74 + idx * slotW + (slotW - barW) / 2;
                    const barH = (m.revenue / maxMonthRev) * 212;
                    const y = 254 - barH;
                    const isHovered = hoveredMonthIdx === idx;
                    return (
                      <g
                        key={m.monthName}
                        onMouseEnter={() => setHoveredMonthIdx(idx)}
                        onMouseLeave={() => setHoveredMonthIdx(null)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          fill={theme.barPrimary}
                          opacity={hoveredMonthIdx === null || isHovered ? 0.92 : 0.45}
                          rx="2"
                        />
                        {showValues && (
                          <text
                            x={x + barW / 2}
                            y={Math.max(y - 6, 16)}
                            textAnchor="middle"
                            fontSize="10"
                            fontFamily="JetBrains Mono, monospace"
                            fontWeight="600"
                            fill={theme.textColor}
                          >
                            {formatCurrency(m.revenue)}
                          </text>
                        )}
                        <text
                          x={x + barW / 2}
                          y="274"
                          textAnchor="middle"
                          fontSize="11"
                          fontFamily="DM Sans, sans-serif"
                          fill={theme.textColor}
                        >
                          {m.monthName.slice(0, 3)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Trend polyline */}
                  {monthlyData.length > 1 && (
                    <polyline
                      fill="none"
                      stroke={theme.lineAccent}
                      strokeWidth="2"
                      points={monthlyData
                        .map((m, idx) => {
                          const slotW = 536 / monthlyData.length;
                          const cx = 74 + idx * slotW + slotW / 2;
                          const cy = 254 - (m.revenue / maxMonthRev) * 212;
                          return `${cx},${cy}`;
                        })
                        .join(' ')}
                    />
                  )}

                  {/* Spines */}
                  <line x1="74" y1="28" x2="74" y2="254" stroke={theme.spineColor} strokeWidth="1.2" />
                  <line x1="74" y1="254" x2="610" y2="254" stroke={theme.spineColor} strokeWidth="1.2" />

                  <text
                    x="342"
                    y="298"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="DM Sans, sans-serif"
                    fill={theme.textColor}
                  >
                    Month (2025)
                  </text>
                </svg>

                {hoveredMonthIdx !== null && monthlyData[hoveredMonthIdx] && (
                  <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs flex items-center justify-between gap-4 font-mono tabular-nums">
                    <span>
                      {monthlyData[hoveredMonthIdx].monthName}:{' '}
                      <strong>${monthlyData[hoveredMonthIdx].revenue.toLocaleString()}</strong>
                    </span>
                    <span className="text-slate-300">
                      {monthlyData[hoveredMonthIdx].orders} orders ·{' '}
                      {monthlyData[hoveredMonthIdx].units} units
                      {monthlyData[hoveredMonthIdx].momDeltaPct !== null &&
                        ` · MoM ${monthlyData[hoveredMonthIdx].momDeltaPct! >= 0 ? '+' : ''}${monthlyData[hoveredMonthIdx].momDeltaPct!.toFixed(1)}%`}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {openCodeChart === 'monthly' && (
            <div className="mt-4 bg-slate-900 rounded-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
                <span className="text-[11px] font-mono text-slate-400">monthly_sales.py</span>
                <button
                  type="button"
                  onClick={() => handleCopyChartCode('monthly')}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                >
                  {copiedChart === 'monthly' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
                <code>{generateChartPythonCode('monthly', plotStyle, filters)}</code>
              </pre>
            </div>
          )}
        </div>

        {/* Chart 3: Sales by City */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  3. Sales Revenue by City
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">
                  df.groupby(&quot;City&quot;)[&quot;Sales&quot;].sum()
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenCodeChart(openCodeChart === 'city' ? null : 'city')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadSvgAsPng(citySvgRef.current, 'city_sales_matplotlib.png')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>PNG</span>
                </button>
              </div>
            </div>

            {cityData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-lg">
                No city sales rows match the active filter.
              </div>
            ) : (
              <div>
                <svg
                  ref={citySvgRef}
                  viewBox="0 0 500 310"
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label="Sales Revenue by City Horizontal Bar Chart"
                >
                  <rect width="500" height="310" fill={theme.canvasBg} />
                  <rect x="132" y="20" width="340" height="240" fill={theme.plotBg} />

                  {/* Vertical gridlines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
                    const x = 132 + t * 305;
                    const val = maxCityRev * t;
                    return (
                      <g key={idx}>
                        {showGrid && (
                          <line
                            x1={x}
                            y1="20"
                            x2={x}
                            y2="260"
                            stroke={theme.gridColor}
                            strokeWidth="1"
                            strokeDasharray={plotStyle === 'default' ? '3,3' : undefined}
                          />
                        )}
                        <text
                          x={x}
                          y="276"
                          textAnchor="middle"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fill={theme.textColor}
                        >
                          {formatCurrency(val)}
                        </text>
                      </g>
                    );
                  })}

                  {cityData.slice(0, 8).map((c, idx) => {
                    const count = Math.min(cityData.length, 8);
                    const slotH = 240 / count;
                    const barH = Math.min(20, slotH * 0.64);
                    const y = 20 + idx * slotH + (slotH - barH) / 2;
                    const barW = (c.revenue / maxCityRev) * 305;
                    const isHovered = hoveredCityIdx === idx;
                    return (
                      <g
                        key={c.cityLabel}
                        onMouseEnter={() => setHoveredCityIdx(idx)}
                        onMouseLeave={() => setHoveredCityIdx(null)}
                        className="cursor-pointer"
                      >
                        <text
                          x="124"
                          y={y + barH / 2 + 3.5}
                          textAnchor="end"
                          fontSize="10.5"
                          fontFamily="DM Sans, sans-serif"
                          fill={theme.textColor}
                        >
                          {c.cityLabel}
                        </text>
                        <rect
                          x="132"
                          y={y}
                          width={barW}
                          height={barH}
                          fill={theme.cityBar}
                          opacity={hoveredCityIdx === null || isHovered ? 0.9 : 0.45}
                          rx="2"
                        />
                        {showValues && (
                          <text
                            x={136 + barW}
                            y={y + barH / 2 + 3.5}
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                            fill={theme.textColor}
                          >
                            {formatCurrency(c.revenue)}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  <line x1="132" y1="20" x2="132" y2="260" stroke={theme.spineColor} strokeWidth="1.2" />
                  <line x1="132" y1="260" x2="472" y2="260" stroke={theme.spineColor} strokeWidth="1.2" />
                  <text
                    x="302"
                    y="298"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="DM Sans, sans-serif"
                    fill={theme.textColor}
                  >
                    Sales Revenue (USD)
                  </text>
                </svg>

                {hoveredCityIdx !== null && cityData[hoveredCityIdx] && (
                  <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs flex items-center justify-between gap-2 font-mono tabular-nums">
                    <span className="truncate">{cityData[hoveredCityIdx].cityLabel}</span>
                    <span className="shrink-0">
                      ${cityData[hoveredCityIdx].revenue.toLocaleString()} (
                      {cityData[hoveredCityIdx].sharePct.toFixed(1)}%)
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {openCodeChart === 'city' && (
            <div className="mt-4 bg-slate-900 rounded-lg overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
                <span className="text-[11px] font-mono text-slate-400">city_sales.py</span>
                <button
                  type="button"
                  onClick={() => handleCopyChartCode('city')}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                >
                  {copiedChart === 'city' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
                <code>{generateChartPythonCode('city', plotStyle, filters)}</code>
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* Chart 2: Full-Width Dual-Axis Top-Selling Products (Bar + Price TwinX Line) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              2. Top-Selling Products & Unit Price Overlay (ax1.twinx)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              Compare volume vs revenue alongside average unit price to uncover price-demand correlation
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, metricMode: 'revenue' })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filters.metricMode === 'revenue'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                By Revenue ($)
              </button>
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, metricMode: 'units' })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filters.metricMode === 'units'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                By Units Sold
              </button>
            </div>

            <select
              value={filters.topNProducts}
              onChange={(e) =>
                onChangeFilters({ ...filters, topNProducts: Number(e.target.value) })
              }
              aria-label="Number of top products"
              className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none cursor-pointer"
            >
              <option value={6}>Top 6</option>
              <option value={8}>Top 8</option>
              <option value={10}>Top 10</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setOpenCodeChart(openCodeChart === 'products' ? null : 'products')
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Code</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadSvgAsPng(productsSvgRef.current, 'top_products_twinx_matplotlib.png')
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>PNG</span>
            </button>
          </div>
        </div>

        {topProducts.length === 0 ? (
          <div className="h-72 flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-lg">
            No product rows match the active filter.
          </div>
        ) : (
          <div>
            <svg
              ref={productsSvgRef}
              viewBox="0 0 980 350"
              className="w-full h-auto select-none"
              role="img"
              aria-label="Top Selling Products Dual Axis Matplotlib Chart"
            >
              <rect width="980" height="350" fill={theme.canvasBg} />
              <rect x="86" y="34" width="808" height="206" fill={theme.plotBg} />

              {/* Legend */}
              <g transform="translate(86, 12)">
                <rect x="0" y="2" width="12" height="10" fill={theme.barSecondary} rx="1.5" />
                <text x="18" y="11" fontSize="11" fontFamily="DM Sans, sans-serif" fill={theme.textColor}>
                  {filters.metricMode === 'revenue' ? 'Total Revenue (USD)' : 'Units Ordered'}
                </text>
                <line x1="160" y1="7" x2="180" y2="7" stroke={theme.lineAccent} strokeWidth="2.5" />
                <circle cx="170" cy="7" r="3" fill={theme.lineAccent} />
                <text x="186" y="11" fontSize="11" fontFamily="DM Sans, sans-serif" fill={theme.textColor}>
                  Avg Unit Price ($ — Right Axis)
                </text>
              </g>

              {/* Left & Right Y Axis ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
                const y = 240 - t * 194;
                const leftVal = maxProdMetric * t;
                const rightVal = maxProdPrice * t;
                return (
                  <g key={idx}>
                    {showGrid && (
                      <line
                        x1="86"
                        y1={y}
                        x2="894"
                        y2={y}
                        stroke={theme.gridColor}
                        strokeWidth="1"
                        strokeDasharray={plotStyle === 'default' ? '3,3' : undefined}
                      />
                    )}
                    <text
                      x="78"
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fill={theme.barSecondary}
                    >
                      {filters.metricMode === 'revenue'
                        ? formatCurrency(leftVal)
                        : Math.round(leftVal).toLocaleString()}
                    </text>
                    <text
                      x="902"
                      y={y + 4}
                      textAnchor="start"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      fill={theme.lineAccent}
                    >
                      ${Math.round(rightVal).toLocaleString()}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {topProducts.map((p, idx) => {
                const slotW = 808 / topProducts.length;
                const barW = Math.min(48, slotW * 0.58);
                const x = 86 + idx * slotW + (slotW - barW) / 2;
                const metricVal = filters.metricMode === 'revenue' ? p.revenue : p.units;
                const barH = (metricVal / maxProdMetric) * 194;
                const y = 240 - barH;
                const isHovered = hoveredProdIdx === idx;
                const shortName =
                  p.product.length > 20 ? `${p.product.slice(0, 18)}…` : p.product;
                return (
                  <g
                    key={p.product}
                    onMouseEnter={() => setHoveredProdIdx(idx)}
                    onMouseLeave={() => setHoveredProdIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      fill={theme.barSecondary}
                      opacity={hoveredProdIdx === null || isHovered ? 0.88 : 0.4}
                      rx="2"
                    />
                    {showValues && (
                      <text
                        x={x + barW / 2}
                        y={Math.max(y - 6, 44)}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="600"
                        fill={theme.textColor}
                      >
                        {filters.metricMode === 'revenue'
                          ? formatCurrency(metricVal)
                          : metricVal.toLocaleString()}
                      </text>
                    )}
                    <text
                      x={x + barW / 2}
                      y="255"
                      textAnchor="end"
                      transform={`rotate(-28 ${x + barW / 2} 255)`}
                      fontSize="10.5"
                      fontFamily="DM Sans, sans-serif"
                      fill={theme.textColor}
                    >
                      {shortName}
                    </text>
                  </g>
                );
              })}

              {/* TwinX Price Line Overlay */}
              {topProducts.length > 1 && (
                <polyline
                  fill="none"
                  stroke={theme.lineAccent}
                  strokeWidth="2.2"
                  points={topProducts
                    .map((p, idx) => {
                      const slotW = 808 / topProducts.length;
                      const cx = 86 + idx * slotW + slotW / 2;
                      const cy = 240 - (p.avgPrice / maxProdPrice) * 194;
                      return `${cx},${cy}`;
                    })
                    .join(' ')}
                />
              )}
              {topProducts.map((p, idx) => {
                const slotW = 808 / topProducts.length;
                const cx = 86 + idx * slotW + slotW / 2;
                const cy = 240 - (p.avgPrice / maxProdPrice) * 194;
                return (
                  <circle
                    key={`pt-${p.product}`}
                    cx={cx}
                    cy={cy}
                    r={hoveredProdIdx === idx ? 5 : 3.5}
                    fill={theme.lineAccent}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                );
              })}

              {/* Spines */}
              <line x1="86" y1="34" x2="86" y2="240" stroke={theme.spineColor} strokeWidth="1.2" />
              <line x1="894" y1="34" x2="894" y2="240" stroke={theme.spineColor} strokeWidth="1.2" />
              <line x1="86" y1="240" x2="894" y2="240" stroke={theme.spineColor} strokeWidth="1.2" />
            </svg>

            {hoveredProdIdx !== null && topProducts[hoveredProdIdx] && (
              <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs flex flex-wrap items-center justify-between gap-4 font-mono tabular-nums">
                <span className="font-sans font-semibold">
                  {topProducts[hoveredProdIdx].product}
                </span>
                <span className="text-slate-200">
                  Revenue: ${topProducts[hoveredProdIdx].revenue.toLocaleString()} · Units:{' '}
                  {topProducts[hoveredProdIdx].units.toLocaleString()} · Unit Price: $
                  {topProducts[hoveredProdIdx].avgPrice.toFixed(2)}
                </span>
              </div>
            )}
          </div>
        )}

        {openCodeChart === 'products' && (
          <div className="mt-4 bg-slate-900 rounded-lg overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-mono text-slate-400">top_products_twinx.py</span>
              <button
                type="button"
                onClick={() => handleCopyChartCode('products')}
                className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
              >
                {copiedChart === 'products' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 text-[11px] font-mono text-slate-200 overflow-x-auto leading-relaxed">
              <code>{generateChartPythonCode('products', plotStyle, filters)}</code>
            </pre>
          </div>
        )}
      </div>

      {/* Business Insights Strip (Claim-to-Proof Adjacency) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Derived Business Insights (Current Selection)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          <div className="pt-2 md:pt-0">
            <div className="text-xs text-slate-500">Peak Revenue Month</div>
            <div className="text-base font-semibold text-slate-900 mt-1 tabular-nums">
              {analytics.bestMonth
                ? `${analytics.bestMonth.monthName} — $${analytics.bestMonth.revenue.toLocaleString()}`
                : 'No data'}
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {analytics.bestMonth
                ? `Generated ${analytics.bestMonth.orders} orders (${analytics.bestMonth.units} units). Seasonal promotions and hardware bundles drove peak volume.`
                : 'Select at least one month to inspect seasonal peaks.'}
            </p>
          </div>

          <div className="pt-3 md:pt-0 md:pl-6">
            <div className="text-xs text-slate-500">Revenue vs. Volume Leaders</div>
            <div className="text-base font-semibold text-slate-900 mt-1 tabular-nums">
              {analytics.topProductByRevenue
                ? `${analytics.topProductByRevenue.product}`
                : 'No data'}
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {analytics.topProductByRevenue && analytics.topProductByUnits
                ? `Highest revenue at $${analytics.topProductByRevenue.revenue.toLocaleString()}, while ${analytics.topProductByUnits.product} led unit volume (${analytics.topProductByUnits.units} units).`
                : 'Adjust filters to compare revenue and unit leaders.'}
            </p>
          </div>

          <div className="pt-3 md:pt-0 md:pl-6">
            <div className="text-xs text-slate-500">Top Regional Market</div>
            <div className="text-base font-semibold text-slate-900 mt-1 tabular-nums">
              {analytics.topCity
                ? `${analytics.topCity.cityLabel} (${analytics.topCity.sharePct.toFixed(1)}% share)`
                : 'No data'}
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {analytics.topCity
                ? `Averaging $${analytics.topCity.avgOrderValue.toFixed(2)} per order across ${analytics.topCity.orders} verified purchases.`
                : 'Select cities to evaluate regional revenue share.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
