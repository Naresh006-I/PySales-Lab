import {
  AnalysisFilters,
  CityMetric,
  CleanSalesRow,
  CleaningConfig,
  CsvDatasetFile,
  DataQualityStats,
  MatplotlibStyle,
  MonthlyMetric,
  ProductMetric,
  RawSalesRow,
} from '../types/sales';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseMonthIndex(orderDate: string): number {
  const trimmed = orderDate.trim();
  // Match MM/DD/YY or MM/DD/YYYY
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (slashMatch) {
    const m = parseInt(slashMatch[1], 10);
    if (m >= 1 && m <= 12) return m;
  }
  // Match YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const m = parseInt(isoMatch[2], 10);
    if (m >= 1 && m <= 12) return m;
  }
  return 1;
}

function parseHour(orderDate: string): number {
  const match = orderDate.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 12;
  const h = parseInt(match[1], 10);
  return h >= 0 && h <= 23 ? h : 12;
}

function parseCityAndState(purchaseAddress: string): { city: string; state: string; cityLabel: string } {
  const parts = purchaseAddress.split(',').map((p) => p.trim());
  if (parts.length >= 3) {
    const city = parts[1];
    const stateZip = parts[2].split(/\s+/);
    const state = stateZip[0] || '';
    return {
      city,
      state,
      cityLabel: state ? `${city} (${state})` : city,
    };
  }
  if (parts.length === 2) {
    return { city: parts[0], state: parts[1], cityLabel: `${parts[0]} (${parts[1]})` };
  }
  return { city: purchaseAddress || 'Unknown', state: '', cityLabel: purchaseAddress || 'Unknown' };
}

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface PipelineResult {
  combinedRawRows: RawSalesRow[];
  filteredRawRows: RawSalesRow[];
  cleanRows: CleanSalesRow[];
  stats: DataQualityStats;
  availableMonths: string[];
  availableCities: string[];
}

export function runPandasPipeline(files: CsvDatasetFile[], config: CleaningConfig): PipelineResult {
  const activeFiles = files.filter((f) => config.selectedFileIds.includes(f.id));
  const combinedRawRows: RawSalesRow[] = activeFiles.flatMap((f) => f.rows);

  const emptyRowsCount = combinedRawRows.filter((r) => r.issueType === 'empty').length;
  const duplicateHeaderRowsCount = combinedRawRows.filter((r) => r.issueType === 'duplicate_header').length;
  const missingNumericCount = combinedRawRows.filter((r) => r.issueType === 'missing_numeric').length;

  // Step 1 & 2: filter raw rows based on cleaning pipeline switches
  let workingRows = combinedRawRows;
  if (config.dropEmptyRows) {
    workingRows = workingRows.filter((r) => r.issueType !== 'empty');
  }
  if (config.removeDuplicateHeaders) {
    workingRows = workingRows.filter((r) => r.issueType !== 'duplicate_header');
  }

  // Compute column medians from valid numeric entries for imputation if needed
  const validQuantities: number[] = [];
  const validPrices: number[] = [];
  for (const r of workingRows) {
    const q = Number(r.quantityOrdered);
    const p = Number(r.priceEach);
    if (!Number.isNaN(q) && q > 0) validQuantities.push(q);
    if (!Number.isNaN(p) && p > 0) validPrices.push(p);
  }
  const medianQty = Math.round(computeMedian(validQuantities)) || 1;
  const medianPrice = Number(computeMedian(validPrices).toFixed(2)) || 14.95;

  const cleanRows: CleanSalesRow[] = [];
  let imputedRowCount = 0;

  for (const r of workingRows) {
    if (r.issueType === 'empty' || r.issueType === 'duplicate_header') {
      continue;
    }

    const rawQty = Number(r.quantityOrdered.trim());
    const rawPrice = Number(r.priceEach.trim());
    const qtyMissing = r.quantityOrdered.trim() === '' || Number.isNaN(rawQty) || rawQty <= 0;
    const priceMissing = r.priceEach.trim() === '' || Number.isNaN(rawPrice) || rawPrice <= 0;

    if ((qtyMissing || priceMissing) && config.missingValueStrategy === 'drop') {
      continue;
    }

    let quantity = rawQty;
    let priceEach = rawPrice;
    let wasImputed = false;

    if (qtyMissing) {
      quantity = config.missingValueStrategy === 'median' ? medianQty : 0;
      wasImputed = true;
    }
    if (priceMissing) {
      priceEach = config.missingValueStrategy === 'median' ? medianPrice : 0;
      wasImputed = true;
    }
    if (wasImputed) imputedRowCount++;

    const monthIndex = config.extractFeatures ? parseMonthIndex(r.orderDate) : 1;
    const monthName = config.extractFeatures ? MONTH_NAMES[monthIndex - 1] ?? 'Unknown' : 'Unparsed';
    const hour = config.extractFeatures ? parseHour(r.orderDate) : 0;
    const loc = config.extractFeatures
      ? parseCityAndState(r.purchaseAddress)
      : { city: 'Unparsed', state: '', cityLabel: 'Unparsed' };

    cleanRows.push({
      id: r.id,
      orderId: r.orderId,
      product: r.product || 'Unknown Product',
      quantity,
      priceEach,
      orderDate: r.orderDate,
      monthIndex,
      monthName,
      hour,
      city: loc.city,
      state: loc.state,
      cityLabel: loc.cityLabel,
      sales: Number((quantity * priceEach).toFixed(2)),
      sourceFile: r.sourceFile,
      wasImputed,
    });
  }

  const totalRevenue = cleanRows.reduce((sum, r) => sum + r.sales, 0);
  const totalUnits = cleanRows.reduce((sum, r) => sum + r.quantity, 0);
  const uniqueProducts = new Set(cleanRows.map((r) => r.product)).size;
  const uniqueCities = new Set(cleanRows.map((r) => r.cityLabel)).size;

  const availableMonths = Array.from(
    new Set(cleanRows.map((r) => r.monthName))
  ).sort((a, b) => MONTH_NAMES.indexOf(a) - MONTH_NAMES.indexOf(b));

  const availableCities = Array.from(new Set(cleanRows.map((r) => r.cityLabel))).sort();

  return {
    combinedRawRows,
    filteredRawRows: workingRows,
    cleanRows,
    stats: {
      totalRawRows: combinedRawRows.length,
      emptyRowsCount,
      duplicateHeaderRowsCount,
      missingNumericCount,
      imputedRowCount,
      cleanRowCount: cleanRows.length,
      totalRevenue,
      totalUnits,
      avgOrderValue: cleanRows.length > 0 ? totalRevenue / cleanRows.length : 0,
      uniqueProducts,
      uniqueCities,
    },
    availableMonths,
    availableCities,
  };
}

export interface AggregatedAnalytics {
  filteredRows: CleanSalesRow[];
  monthly: MonthlyMetric[];
  products: ProductMetric[];
  cities: CityMetric[];
  filteredRevenue: number;
  filteredUnits: number;
  filteredOrders: number;
  bestMonth: MonthlyMetric | null;
  topProductByRevenue: ProductMetric | null;
  topProductByUnits: ProductMetric | null;
  topCity: CityMetric | null;
}

export function computeAggregations(
  cleanRows: CleanSalesRow[],
  filters: AnalysisFilters
): AggregatedAnalytics {
  const filteredRows = cleanRows.filter((r) => {
    if (filters.month !== 'ALL' && r.monthName !== filters.month) return false;
    if (filters.city !== 'ALL' && r.cityLabel !== filters.city) return false;
    return true;
  });

  // Monthly aggregation
  const monthMap = new Map<number, { monthName: string; revenue: number; units: number; orders: number }>();
  for (const r of filteredRows) {
    const prev = monthMap.get(r.monthIndex) ?? {
      monthName: r.monthName,
      revenue: 0,
      units: 0,
      orders: 0,
    };
    prev.revenue += r.sales;
    prev.units += r.quantity;
    prev.orders += 1;
    monthMap.set(r.monthIndex, prev);
  }

  const sortedMonths = Array.from(monthMap.entries()).sort((a, b) => a[0] - b[0]);
  const monthly: MonthlyMetric[] = sortedMonths.map(([monthIndex, val], idx) => {
    const prevRev = idx > 0 ? sortedMonths[idx - 1][1].revenue : null;
    const momDeltaPct =
      prevRev && prevRev > 0 ? ((val.revenue - prevRev) / prevRev) * 100 : null;
    return {
      monthIndex,
      monthName: val.monthName,
      revenue: Number(val.revenue.toFixed(2)),
      units: val.units,
      orders: val.orders,
      momDeltaPct,
    };
  });

  // Product aggregation
  const prodMap = new Map<string, { units: number; revenue: number; priceSum: number; orders: number }>();
  for (const r of filteredRows) {
    const prev = prodMap.get(r.product) ?? { units: 0, revenue: 0, priceSum: 0, orders: 0 };
    prev.units += r.quantity;
    prev.revenue += r.sales;
    prev.priceSum += r.priceEach;
    prev.orders += 1;
    prodMap.set(r.product, prev);
  }

  const productsAll: ProductMetric[] = Array.from(prodMap.entries()).map(([product, val]) => ({
    product,
    units: val.units,
    revenue: Number(val.revenue.toFixed(2)),
    avgPrice: val.orders > 0 ? Number((val.priceSum / val.orders).toFixed(2)) : 0,
    orders: val.orders,
  }));

  const products = [...productsAll].sort((a, b) =>
    filters.metricMode === 'revenue' ? b.revenue - a.revenue : b.units - a.units
  );

  // City aggregation
  const cityMap = new Map<string, { revenue: number; units: number; orders: number }>();
  for (const r of filteredRows) {
    const prev = cityMap.get(r.cityLabel) ?? { revenue: 0, units: 0, orders: 0 };
    prev.revenue += r.sales;
    prev.units += r.quantity;
    prev.orders += 1;
    cityMap.set(r.cityLabel, prev);
  }

  const filteredRevenue = filteredRows.reduce((s, r) => s + r.sales, 0);
  const filteredUnits = filteredRows.reduce((s, r) => s + r.quantity, 0);

  const cities: CityMetric[] = Array.from(cityMap.entries())
    .map(([cityLabel, val]) => ({
      cityLabel,
      revenue: Number(val.revenue.toFixed(2)),
      units: val.units,
      orders: val.orders,
      sharePct: filteredRevenue > 0 ? (val.revenue / filteredRevenue) * 100 : 0,
      avgOrderValue: val.orders > 0 ? val.revenue / val.orders : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const bestMonth = monthly.length > 0 ? [...monthly].sort((a, b) => b.revenue - a.revenue)[0] : null;
  const topProductByRevenue =
    productsAll.length > 0 ? [...productsAll].sort((a, b) => b.revenue - a.revenue)[0] : null;
  const topProductByUnits =
    productsAll.length > 0 ? [...productsAll].sort((a, b) => b.units - a.units)[0] : null;
  const topCity = cities.length > 0 ? cities[0] : null;

  return {
    filteredRows,
    monthly,
    products,
    cities,
    filteredRevenue,
    filteredUnits,
    filteredOrders: filteredRows.length,
    bestMonth,
    topProductByRevenue,
    topProductByUnits,
    topCity,
  };
}

export function generateCleaningPythonCode(files: CsvDatasetFile[], config: CleaningConfig): string {
  const selectedNames = files
    .filter((f) => config.selectedFileIds.includes(f.id))
    .map((f) => `"${f.name}"`);

  const lines: string[] = [
    'import pandas as pd',
    'import numpy as np',
    '',
    '# 1. Combine multiple monthly CSV files into one DataFrame',
    `csv_files = [${selectedNames.join(', ')}]`,
    'all_months_data = pd.concat([pd.read_csv(f) for f in csv_files], ignore_index=True)',
  ];

  if (config.dropEmptyRows) {
    lines.push('', '# 2. Drop completely empty rows (all NaN)');
    lines.push('all_data = all_months_data.dropna(how="all").copy()');
  } else {
    lines.push('', 'all_data = all_months_data.copy()');
  }

  if (config.removeDuplicateHeaders) {
    lines.push('', '# 3. Remove repeated header rows from merged CSVs');
    lines.push('all_data = all_data[all_data["Order Date"].str[:2] != "Or"]');
  }

  lines.push('', '# 4. Convert numeric columns & handle missing values');
  lines.push('all_data["Quantity Ordered"] = pd.to_numeric(all_data["Quantity Ordered"], errors="coerce")');
  lines.push('all_data["Price Each"] = pd.to_numeric(all_data["Price Each"], errors="coerce")');

  if (config.missingValueStrategy === 'drop') {
    lines.push('all_data = all_data.dropna(subset=["Quantity Ordered", "Price Each"])');
  } else if (config.missingValueStrategy === 'median') {
    lines.push('all_data["Quantity Ordered"] = all_data["Quantity Ordered"].fillna(np.nanmedian(all_data["Quantity Ordered"]))');
    lines.push('all_data["Price Each"] = all_data["Price Each"].fillna(np.nanmedian(all_data["Price Each"]))');
  } else {
    lines.push('all_data[["Quantity Ordered", "Price Each"]] = all_data[["Quantity Ordered", "Price Each"]].fillna(0)');
  }

  if (config.extractFeatures) {
    lines.push('', '# 5. Feature engineering: Month, City, and Sales total');
    lines.push('all_data["Month"] = pd.to_datetime(all_data["Order Date"], format="mixed").dt.month');
    lines.push('all_data["Sales"] = all_data["Quantity Ordered"] * all_data["Price Each"]');
    lines.push('');
    lines.push('def get_city_state(address):');
    lines.push('    parts = address.split(",")');
    lines.push('    return f"{parts[1].strip()} ({parts[2].strip().split(\' \')[0]})"');
    lines.push('');
    lines.push('all_data["City"] = all_data["Purchase Address"].apply(get_city_state)');
  }

  lines.push('', 'print(all_data.info())');
  lines.push('all_data.head()');

  return lines.join('\n');
}

export function generateChartPythonCode(
  chartType: 'monthly' | 'products' | 'city',
  style: MatplotlibStyle,
  filters: AnalysisFilters
): string {
  const styleLine =
    style === 'default'
      ? '# Using default Matplotlib style'
      : style === 'seaborn-whitegrid'
        ? 'plt.style.use("seaborn-v0_8-whitegrid")'
        : `plt.style.use("${style}")`;

  const filterBlock: string[] = [];
  if (filters.month !== 'ALL') {
    filterBlock.push(`df = all_data[all_data["Month Name"] == "${filters.month}"]`);
  } else if (filters.city !== 'ALL') {
    filterBlock.push(`df = all_data[all_data["City"] == "${filters.city}"]`);
  } else {
    filterBlock.push('df = all_data');
  }

  if (chartType === 'monthly') {
    return [
      'import matplotlib.pyplot as plt',
      styleLine,
      '',
      ...filterBlock,
      'monthly_sales = df.groupby("Month")["Sales"].sum()',
      '',
      'fig, ax = plt.subplots(figsize=(9, 4.5))',
      'ax.bar(monthly_sales.index, monthly_sales.values, color="#2563EB", width=0.58)',
      'ax.set_title("Monthly Sales Revenue (USD)", fontsize=13, fontweight="bold")',
      'ax.set_xlabel("Month")',
      'ax.set_ylabel("Sales in USD ($)")',
      'ax.yaxis.set_major_formatter(lambda x, pos: f"${x:,.0f}")',
      'plt.tight_layout()',
      'plt.show()',
    ].join('\n');
  }

  if (chartType === 'products') {
    const sortCol = filters.metricMode === 'revenue' ? 'Sales' : 'Quantity Ordered';
    return [
      'import matplotlib.pyplot as plt',
      styleLine,
      '',
      ...filterBlock,
      `prod_summary = df.groupby("Product").agg({"Quantity Ordered": "sum", "Sales": "sum", "Price Each": "mean"})`,
      `top_products = prod_summary.sort_values("${sortCol}", ascending=False).head(${filters.topNProducts})`,
      '',
      'fig, ax1 = plt.subplots(figsize=(10, 5))',
      'ax2 = ax1.twinx()',
      `ax1.bar(top_products.index, top_products["${sortCol}"], color="#1F77B4", alpha=0.88)`,
      'ax2.plot(top_products.index, top_products["Price Each"], color="#D97706", marker="o", linewidth=2)',
      '',
      `ax1.set_title("Top ${filters.topNProducts} Products (${sortCol} vs Unit Price)", fontsize=13, fontweight="bold")`,
      `ax1.set_ylabel("${sortCol}", color="#1F77B4")`,
      'ax2.set_ylabel("Average Unit Price ($)", color="#D97706")',
      'ax1.tick_params(axis="x", rotation=40)',
      'plt.tight_layout()',
      'plt.show()',
    ].join('\n');
  }

  return [
    'import matplotlib.pyplot as plt',
    styleLine,
    '',
    ...filterBlock,
    'city_sales = df.groupby("City")["Sales"].sum().sort_values(ascending=True)',
    '',
    'fig, ax = plt.subplots(figsize=(9, 4.8))',
    'ax.barh(city_sales.index, city_sales.values, color="#059669", height=0.62)',
    'ax.set_title("Total Sales Revenue by City", fontsize=13, fontweight="bold")',
    'ax.set_xlabel("Sales in USD ($)")',
    'ax.xaxis.set_major_formatter(lambda x, pos: f"${x:,.0f}")',
    'plt.tight_layout()',
    'plt.show()',
  ].join('\n');
}

export function buildColabNotebookJson(
  files: CsvDatasetFile[],
  config: CleaningConfig,
  style: MatplotlibStyle,
  filters: AnalysisFilters,
  analytics: AggregatedAnalytics
): string {
  const makeMarkdownCell = (source: string) => ({
    cell_type: 'markdown',
    metadata: {},
    source: source.split('\n').map((l, i, arr) => (i < arr.length - 1 ? `${l}\n` : l)),
  });

  const makeCodeCell = (source: string) => ({
    cell_type: 'code',
    execution_count: null,
    metadata: {},
    outputs: [],
    source: source.split('\n').map((l, i, arr) => (i < arr.length - 1 ? `${l}\n` : l)),
  });

  const cleaningCode = generateCleaningPythonCode(files, config);
  const monthlyCode = generateChartPythonCode('monthly', style, filters);
  const productCode = generateChartPythonCode('products', style, filters);
  const cityCode = generateChartPythonCode('city', style, filters);

  const insightsMarkdown = [
    '## Key Business Insights',
    '',
    analytics.bestMonth
      ? `- **Peak Sales Month:** ${analytics.bestMonth.monthName} ($${analytics.bestMonth.revenue.toLocaleString()})`
      : '- **Peak Sales Month:** N/A',
    analytics.topProductByRevenue
      ? `- **Highest Revenue Product:** ${analytics.topProductByRevenue.product} ($${analytics.topProductByRevenue.revenue.toLocaleString()})`
      : '- **Highest Revenue Product:** N/A',
    analytics.topProductByUnits
      ? `- **Most Units Sold:** ${analytics.topProductByUnits.product} (${analytics.topProductByUnits.units.toLocaleString()} units)`
      : '- **Most Units Sold:** N/A',
    analytics.topCity
      ? `- **Top Performing City:** ${analytics.topCity.cityLabel} (${analytics.topCity.sharePct.toFixed(1)}% of total revenue)`
      : '- **Top Performing City:** N/A',
  ].join('\n');

  const notebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: {
        name: 'Week_2_Sales_Data_Analysis.ipynb',
        provenance: [],
      },
      kernelspec: {
        display_name: 'Python 3',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.10.12',
      },
    },
    cells: [
      makeMarkdownCell(
        '# Week 2 — Sales Data Analysis Using Python\n\nAnalyze real-world multi-month CSV sales data using **Pandas**, **NumPy**, and **Matplotlib** in Google Colab.'
      ),
      makeMarkdownCell('### 1. Import Libraries, Combine CSV Files & Clean Data'),
      makeCodeCell(cleaningCode),
      makeMarkdownCell('### 2. Monthly Sales Trend Analysis'),
      makeCodeCell(monthlyCode),
      makeMarkdownCell('### 3. Top-Selling Products & Price Overlay'),
      makeCodeCell(productCode),
      makeMarkdownCell('### 4. Sales Performance by City'),
      makeCodeCell(cityCode),
      makeMarkdownCell(insightsMarkdown),
    ],
  };

  return JSON.stringify(notebook, null, 2);
}
