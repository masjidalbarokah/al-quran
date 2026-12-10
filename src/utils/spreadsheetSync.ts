export interface SheetDonorEntry {
  rowNumber: number;
  name: string;
  amount: number;
}

export interface SheetNeedOption {
  id: string;
  order: number;
  title: string;
  targetAmount: number;
  collectedAmount: number;
  donors: SheetDonorEntry[];
  colIndex: number;
  nextWriteRowNumber: number;
}

export interface ParsedSpreadsheetData {
  mainTitle: string;
  subTitle: string;
  options: SheetNeedOption[];
}

export interface SpreadsheetTabInfo {
  sheetId: number;
  title: string;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  tabs: SpreadsheetTabInfo[];
}

export const DEFAULT_SPREADSHEET_CSV = `Kebutuhan Terkini,,,,,,,,,
Pembangunan Masjid Al-Barkah ,,,,,,,,,
Semen  Rp 8400000,,Pasir Rp 9100000,,Batu Split Rp 5775000,,Bondek Rp 23100000,,Lain-Lain Rp 15000000,
Nama Donatur,Nominal,Nama Donatur,Nominal,Nama Donatur,Nominal,Nama Donatur,Nominal,Nama Donatur,Nominal
Assalamah,1020000,,,Sunandi,2000000,,,,`;

export function parseCsvToGrid(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== '')) {
    rows.push(row);
  }

  return rows;
}

function parseNumericAmount(raw: string): number {
  if (!raw) return 0;
  const digitsOnly = raw.replace(/[^\d]/g, '');
  const num = Number(digitsOnly);
  return Number.isFinite(num) ? num : 0;
}

function parseCategoryHeaderCell(raw: string, fallbackIndex: number): { title: string; targetAmount: number } {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (!clean) {
    return { title: `Kebutuhan ${fallbackIndex + 1}`, targetAmount: 0 };
  }

  // Match pattern like "Semen Rp 8400000" or "Batu Split Rp 5.775.000"
  const rpMatch = /^(.*?)(?:\s*(?:Rp\.?)\s*([\d.,]+))$/i.exec(clean);
  if (rpMatch) {
    const title = rpMatch[1].trim() || `Kebutuhan ${fallbackIndex + 1}`;
    const targetAmount = parseNumericAmount(rpMatch[2]);
    return { title, targetAmount };
  }

  // Fallback: trailing number
  const numMatch = /^(.*?)\s+([\d.,]{4,})$/.exec(clean);
  if (numMatch) {
    return {
      title: numMatch[1].trim() || `Kebutuhan ${fallbackIndex + 1}`,
      targetAmount: parseNumericAmount(numMatch[2]),
    };
  }

  return { title: clean, targetAmount: 0 };
}

export function parseSpreadsheetGrid(grid: string[][]): ParsedSpreadsheetData {
  const safeGrid = grid.map((r) => r.map((c) => String(c ?? '').trim()));

  // Find the "Nama Donatur" header row
  let donorHeaderRowIdx = safeGrid.findIndex((r) =>
    r.some((c) => c.toLowerCase().includes('nama donatur'))
  );
  if (donorHeaderRowIdx === -1) {
    donorHeaderRowIdx = Math.min(3, Math.max(0, safeGrid.length - 1));
  }

  const categoryRowIdx = Math.max(0, donorHeaderRowIdx - 1);
  const categoryRow = safeGrid[categoryRowIdx] || [];
  const donorHeaderRow = safeGrid[donorHeaderRowIdx] || [];

  // Identify column pairs for up to 5 options in exact spreadsheet order
  const colPairs: number[] = [];
  for (let c = 0; c < Math.max(categoryRow.length, donorHeaderRow.length); c++) {
    const headerVal = (donorHeaderRow[c] || '').toLowerCase();
    if (headerVal.includes('nama donatur')) {
      colPairs.push(c);
    }
  }

  // Fallback to even indices (0, 2, 4, 6, 8) if header labels differ
  if (colPairs.length === 0) {
    for (let c = 0; c < categoryRow.length; c += 2) {
      if (categoryRow[c]) colPairs.push(c);
    }
  }

  const orderedCols = colPairs.slice(0, 5);

  const options: SheetNeedOption[] = orderedCols.map((colIdx, order) => {
    const rawCat = categoryRow[colIdx] || '';
    const { title, targetAmount } = parseCategoryHeaderCell(rawCat, order);

    const donors: SheetDonorEntry[] = [];
    let lastFilledRowNumber = donorHeaderRowIdx + 1; // 1-based row of header

    for (let r = donorHeaderRowIdx + 1; r < safeGrid.length; r++) {
      const row = safeGrid[r] || [];
      const donorName = (row[colIdx] || '').trim();
      const rawNominal = (row[colIdx + 1] || '').trim();
      const amount = parseNumericAmount(rawNominal);

      if (!donorName && amount === 0) continue;
      if (donorName.toLowerCase().startsWith('total')) continue;

      const rowNumber = r + 1;
      lastFilledRowNumber = Math.max(lastFilledRowNumber, rowNumber);
      donors.push({
        rowNumber,
        name: donorName || 'Hamba Allah',
        amount,
      });
    }

    const collectedAmount = donors.reduce((sum, d) => sum + d.amount, 0);
    const idSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    return {
      id: `${order + 1}-${idSlug || 'pos'}`,
      order: order + 1,
      title,
      targetAmount,
      collectedAmount,
      donors,
      colIndex: colIdx,
      nextWriteRowNumber: Math.max(donorHeaderRowIdx + 2, lastFilledRowNumber + 1),
    };
  });

  const mainTitle =
    safeGrid[0]?.find((c) => c.length > 0) || 'Kebutuhan Terkini';
  const subTitle =
    safeGrid[1]?.find((c) => c.length > 0) || 'Pembangunan Masjid Al-Barokah';

  return {
    mainTitle,
    subTitle,
    options,
  };
}

export function extractSpreadsheetRef(input: string): {
  spreadsheetId: string;
  gid: string;
} | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  const gidMatch = /[?#&]gid=(\d+)/.exec(trimmed);

  if (urlMatch) {
    return {
      spreadsheetId: urlMatch[1],
      gid: gidMatch ? gidMatch[1] : '0',
    };
  }

  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) {
    return { spreadsheetId: trimmed, gid: '0' };
  }

  return null;
}

export function columnIndexToLetter(index: number): string {
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export async function fetchSpreadsheetMeta(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties(sheetId,title)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(
      errPayload?.error?.message || `Gagal membuka spreadsheet (status ${res.status}).`
    );
  }

  const data = (await res.json()) as {
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const tabs: SpreadsheetTabInfo[] = (data.sheets || [])
    .map((s) => ({
      sheetId: Number(s.properties?.sheetId ?? 0),
      title: String(s.properties?.title || 'Sheet1'),
    }))
    .filter((t) => t.title.length > 0);

  return {
    spreadsheetId,
    title: data.properties?.title || 'Spreadsheet Masjid Al-Barokah',
    tabs,
  };
}

export async function fetchSpreadsheetGridOAuth(
  spreadsheetId: string,
  tabTitle: string,
  accessToken: string
): Promise<ParsedSpreadsheetData> {
  const safeTab = `'${tabTitle.replace(/'/g, "''")}'!A1:Z200`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(safeTab)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(
      errPayload?.error?.message || `Gagal membaca isi tab "${tabTitle}".`
    );
  }

  const data = (await res.json()) as { values?: string[][] };
  return parseSpreadsheetGrid(data.values || []);
}

export async function appendDonorToSpreadsheetOAuth(params: {
  spreadsheetId: string;
  tabTitle: string;
  option: SheetNeedOption;
  donorName: string;
  amount: number;
  accessToken: string;
}): Promise<string> {
  const { spreadsheetId, tabTitle, option, donorName, amount, accessToken } = params;
  const startCol = columnIndexToLetter(option.colIndex);
  const endCol = columnIndexToLetter(option.colIndex + 1);
  const rowNum = option.nextWriteRowNumber;
  const cellRange = `'${tabTitle.replace(/'/g, "''")}'!${startCol}${rowNum}:${endCol}${rowNum}`;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(cellRange)}?valueInputOption=USER_ENTERED`;

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      range: cellRange,
      majorDimension: 'ROWS',
      values: [[donorName, amount]],
    }),
  });

  if (!res.ok) {
    const errPayload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new Error(
      errPayload?.error?.message || `Gagal menulis data ke sel ${cellRange}.`
    );
  }

  return cellRange;
}

export async function fetchPublicSpreadsheetCsv(
  spreadsheetId: string,
  gid = '0'
): Promise<ParsedSpreadsheetData> {
  const res = await fetch(
    `/api/sheets/public-csv?spreadsheetId=${encodeURIComponent(spreadsheetId)}&gid=${encodeURIComponent(gid)}`
  );
  const data = (await res.json()) as { csvText?: string; error?: string };
  if (!res.ok || !data.csvText) {
    throw new Error(data.error || 'Gagal membaca spreadsheet publik.');
  }
  const grid = parseCsvToGrid(data.csvText);
  return parseSpreadsheetGrid(grid);
}
