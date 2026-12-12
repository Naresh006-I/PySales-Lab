import { CsvDatasetFile, RawSalesRow } from '../types/sales';

interface ProductSpec {
  name: string;
  price: number;
  weight: number;
}

const PRODUCTS: ProductSpec[] = [
  { name: 'USB-C Charging Cable', price: 11.95, weight: 18 },
  { name: 'Lightning Charging Cable', price: 14.95, weight: 16 },
  { name: 'AAA Batteries (4-pack)', price: 2.99, weight: 20 },
  { name: 'AA Batteries (4-pack)', price: 3.84, weight: 19 },
  { name: 'Wired Headphones', price: 11.99, weight: 15 },
  { name: 'Apple AirPods Headphones', price: 150.0, weight: 12 },
  { name: 'Bose SoundSport Headphones', price: 99.99, weight: 10 },
  { name: '27in FHD Monitor', price: 149.99, weight: 7 },
  { name: '27in 4K Gaming Monitor', price: 389.99, weight: 5 },
  { name: 'iPhone', price: 700.0, weight: 6 },
  { name: 'Google Phone', price: 600.0, weight: 4 },
  { name: 'Macbook Pro Laptop', price: 1700.0, weight: 3 },
  { name: 'ThinkPad Laptop', price: 999.99, weight: 3 },
  { name: 'Flatscreen TV', price: 300.0, weight: 4 },
];

const CITIES = [
  { street: '917 1st St', city: 'San Francisco', state: 'CA', zip: '94016', weight: 22 },
  { street: '682 Chestnut St', city: 'Los Angeles', state: 'CA', zip: '90001', weight: 17 },
  { street: '214 Madison Ave', city: 'New York City', state: 'NY', zip: '10001', weight: 16 },
  { street: '451 Pine St', city: 'Boston', state: 'MA', zip: '02215', weight: 12 },
  { street: '830 Elm St', city: 'Dallas', state: 'TX', zip: '75001', weight: 10 },
  { street: '129 Peachtree St', city: 'Atlanta', state: 'GA', zip: '30301', weight: 9 },
  { street: '742 Cedar St', city: 'Seattle', state: 'WA', zip: '98101', weight: 8 },
  { street: '509 Congress Ave', city: 'Austin', state: 'TX', zip: '73301', weight: 6 },
];

const STREET_NAMES = ['Main St', '2nd St', 'Park Ave', 'Lakeview Dr', 'Oak St', 'Maple Ave', 'River Rd', 'West St'];

// Deterministic pseudo-random generator for stable, realistic datasets
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function pickWeighted<T extends { weight: number }>(items: T[], rng: () => number): T {
  const total = items.reduce((acc, item) => acc + item.weight, 0);
  let target = rng() * total;
  for (const item of items) {
    target -= item.weight;
    if (target <= 0) return item;
  }
  return items[items.length - 1];
}

export function classifyRowIssue(
  orderId: string,
  product: string,
  quantityOrdered: string,
  priceEach: string,
  orderDate: string,
  purchaseAddress: string
): RawSalesRow['issueType'] {
  const allEmpty = [orderId, product, quantityOrdered, priceEach, orderDate, purchaseAddress].every(
    (v) => v.trim() === ''
  );
  if (allEmpty) return 'empty';
  if (orderId.trim() === 'Order ID' || orderDate.trim() === 'Order Date') {
    return 'duplicate_header';
  }
  const qty = Number(quantityOrdered.trim());
  const price = Number(priceEach.trim());
  if (
    quantityOrdered.trim() === '' ||
    priceEach.trim() === '' ||
    Number.isNaN(qty) ||
    Number.isNaN(price) ||
    qty <= 0 ||
    price <= 0
  ) {
    return 'missing_numeric';
  }
  return 'valid';
}

export function parseCsvToRawRows(csvText: string, fileName: string): RawSalesRow[] {
  const lines = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  if (lines.length === 0) return [];

  const parseLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  };

  // Detect header row indices
  const headerCols = parseLine(lines[0]).map((h) => h.trim().toLowerCase());
  const findCol = (aliases: string[], fallbackIdx: number) => {
    const idx = headerCols.findIndex((c) => aliases.some((a) => c.includes(a)));
    return idx >= 0 ? idx : fallbackIdx;
  };

  const idxOrderId = findCol(['order id', 'order_id', 'id'], 0);
  const idxProduct = findCol(['product', 'item'], 1);
  const idxQty = findCol(['quantity', 'qty'], 2);
  const idxPrice = findCol(['price', 'unit price'], 3);
  const idxDate = findCol(['date', 'timestamp'], 4);
  const idxAddress = findCol(['address', 'location', 'city'], 5);

  const rows: RawSalesRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    // Preserve blank lines inside CSV (except single trailing newline at EOF)
    if (i === lines.length - 1 && rawLine === '') continue;

    const cols = parseLine(rawLine);
    const orderId = (cols[idxOrderId] ?? '').trim();
    const product = (cols[idxProduct] ?? '').trim();
    const quantityOrdered = (cols[idxQty] ?? '').trim();
    const priceEach = (cols[idxPrice] ?? '').trim();
    const orderDate = (cols[idxDate] ?? '').trim();
    const purchaseAddress = (cols[idxAddress] ?? '').trim();

    rows.push({
      id: `${fileName}-${i}`,
      orderId,
      product,
      quantityOrdered,
      priceEach,
      orderDate,
      purchaseAddress,
      sourceFile: fileName,
      rowIndex: i,
      issueType: classifyRowIssue(orderId, product, quantityOrdered, priceEach, orderDate, purchaseAddress),
    });
  }
  return rows;
}

function buildMonthlyDataset(
  monthNum: number,
  monthName: string,
  fileName: string,
  orderCount: number,
  seed: number,
  baseOrderId: number
): CsvDatasetFile {
  const rng = createRng(seed);
  const header = 'Order ID,Product,Quantity Ordered,Price Each,Order Date,Purchase Address';
  const csvLines: string[] = [header];

  const daysInMonth = monthNum === 2 ? 28 : [4, 6, 9, 11].includes(monthNum) ? 30 : 31;
  const mm = String(monthNum).padStart(2, '0');

  for (let i = 0; i < orderCount; i++) {
    // Deliberately inject realistic dirty rows matching real-world Week 2 Pandas labs
    if (i === 7 || i === 38) {
      csvLines.push(',,,,,');
      continue;
    }
    if (i === 23) {
      csvLines.push('Order ID,Product,Quantity Ordered,Price Each,Order Date,Purchase Address');
      continue;
    }

    const orderId = String(baseOrderId + i);
    const prod = pickWeighted(PRODUCTS, rng);
    const loc = pickWeighted(CITIES, rng);
    const streetNum = 100 + Math.floor(rng() * 880);
    const streetName = STREET_NAMES[Math.floor(rng() * STREET_NAMES.length)];
    const address = `${streetNum} ${streetName}, ${loc.city}, ${loc.state} ${loc.zip}`;

    const day = String(1 + Math.floor(rng() * daysInMonth)).padStart(2, '0');
    // Peak shopping hours around 11am-1pm and 6pm-8pm
    const hourBias = rng() < 0.55 ? 11 + Math.floor(rng() * 3) : 17 + Math.floor(rng() * 4);
    const hour = String(hourBias).padStart(2, '0');
    const minute = String(Math.floor(rng() * 60)).padStart(2, '0');
    const orderDate = `${mm}/${day}/25 ${hour}:${minute}`;

    let qtyStr = String(
      prod.price < 20 ? 1 + Math.floor(rng() * 3.2) : prod.price < 200 ? 1 + (rng() < 0.18 ? 1 : 0) : 1
    );
    let priceStr = prod.price.toFixed(2);

    // Inject missing numeric values (~3-4% of rows)
    if (i === 14 || i === 47) {
      qtyStr = 'NaN';
    } else if (i === 29) {
      priceStr = '';
    }

    csvLines.push(`${orderId},"${prod.name}",${qtyStr},${priceStr},${orderDate},"${address}"`);
  }

  const rawCsv = csvLines.join('\n');
  return {
    id: `sample-${monthNum}`,
    name: fileName,
    monthLabel: monthName,
    rawCsv,
    rows: parseCsvToRawRows(rawCsv, fileName),
    isCustom: false,
  };
}

export const DEFAULT_SALES_FILES: CsvDatasetFile[] = [
  buildMonthlyDataset(1, 'January', 'Sales_January_2025.csv', 62, 10291, 141234),
  buildMonthlyDataset(2, 'February', 'Sales_February_2025.csv', 68, 20483, 150500),
  buildMonthlyDataset(3, 'March', 'Sales_March_2025.csv', 84, 30917, 162100),
  buildMonthlyDataset(4, 'April', 'Sales_April_2025.csv', 76, 41209, 176300),
  buildMonthlyDataset(5, 'May', 'Sales_May_2025.csv', 90, 52881, 189400),
  buildMonthlyDataset(6, 'June', 'Sales_June_2025.csv', 82, 64012, 201800),
];
