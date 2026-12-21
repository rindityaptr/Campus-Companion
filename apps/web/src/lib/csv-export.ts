export type CsvCell = string | number | null | undefined;

/** Quote every cell and neutralize spreadsheet formulas, including after whitespace. */
export function createCsv(headers: string[], rows: CsvCell[][]): string {
  const escape = (value: CsvCell) => {
    const text = String(value ?? '');
    const safe = /^\s*[=+@-]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return '\uFEFF' + [headers, ...rows].map(row => row.map(escape).join(',')).join('\r\n');
}

/** Called only from a browser click; the BOM preserves Indonesian text in Excel. */
export function downloadCsv(filename: string, headers: string[], rows: CsvCell[][]): void {
  const url = URL.createObjectURL(new Blob([createCsv(headers, rows)], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
