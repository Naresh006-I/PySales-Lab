export interface RawSalesRow {
  id: string;
  orderId: string;
  product: string;
  quantityOrdered: string;
  priceEach: string;
  orderDate: string;
  purchaseAddress: string;
  sourceFile: string;
  rowIndex: number;
  issueType: 'valid' | 'empty' | 'duplicate_header' | 'missing_numeric';
}

export interface CleanSalesRow {
  id: string;
  orderId: string;
  product: string;
  quantity: number;
  priceEach: number;
  orderDate: string;
  monthIndex: number; // 1-12
  monthName: string;
  hour: number;
  city: string;
  state: string;
  cityLabel: string; // e.g., "San Francisco (CA)"
  sales: number;
  sourceFile: string;
  wasImputed: boolean;
}

export interface CsvDatasetFile {
  id: string;
  name: string;
  monthLabel: string;
  rawCsv: string;
  rows: RawSalesRow[];
  isCustom?: boolean;
}

export type MissingValueStrategy = 'drop' | 'median' | 'zero';

export interface CleaningConfig {
  selectedFileIds: string[];
  dropEmptyRows: boolean;
  removeDuplicateHeaders: boolean;
  missingValueStrategy: MissingValueStrategy;
  extractFeatures: boolean;
}

export interface DataQualityStats {
  totalRawRows: number;
  emptyRowsCount: number;
  duplicateHeaderRowsCount: number;
  missingNumericCount: number;
  imputedRowCount: number;
  cleanRowCount: number;
  totalRevenue: number;
  totalUnits: number;
  avgOrderValue: number;
  uniqueProducts: number;
  uniqueCities: number;
}

export interface MonthlyMetric {
  monthIndex: number;
  monthName: string;
  revenue: number;
  units: number;
  orders: number;
  momDeltaPct: number | null;
}

export interface ProductMetric {
  product: string;
  units: number;
  revenue: number;
  avgPrice: number;
  orders: number;
}

export interface CityMetric {
  cityLabel: string;
  revenue: number;
  units: number;
  orders: number;
  sharePct: number;
  avgOrderValue: number;
}

export type MatplotlibStyle = 'default' | 'ggplot' | 'seaborn-whitegrid' | 'bmh';

export interface AnalysisFilters {
  month: string; // 'ALL' or monthName
  city: string;  // 'ALL' or cityLabel
  metricMode: 'revenue' | 'units';
  topNProducts: number;
}
