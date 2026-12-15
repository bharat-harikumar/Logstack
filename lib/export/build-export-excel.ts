export type ExportCell = string | number | boolean | null;
/**
 * One column of a Data download. Without `format` a cell is Text ("@"), so Excel keeps account numbers, phones
 * and codes exactly (leading zeros, every digit; never 4.07E+13). With `format` it is a real number Excel can add up.
 */
export type ExportColumn = {
  header: string; width: number; format?: "0.00" | "0.000" | "0.0000";
  /** PDF only: never split across lines (bill numbers, phones, accounts, IFSC); shrunk to fit instead. */
  keepWhole?: true;
  /** Left unticked in the Choose columns dialog until someone ticks it (2026-12-10). */
  hiddenByDefault?: true;
};

const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

/** Builds the .xlsx for a Data download (2026-12-09: replaces CSV, which Excel opened with accounts mangled). */
export async function buildExportExcel(columns: ExportColumn[], rows: ExportCell[][]): Promise<Blob> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const cell = (v: ExportCell, format: ExportColumn["format"]) => {
    if (v === null || v === "") return null;
    const s = typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);
    // Text cells are never run as formulas, so "=…" names stay literal without the CSV quote prefix.
    return format && PLAIN_NUMBER.test(s) ? { type: Number, value: Number(s), format } : { type: String, value: s, format: "@" };
  };
  return writeXlsxFile([
    columns.map((c) => ({ type: String, value: c.header, fontWeight: "bold" as const })),
    ...rows.map((r) => columns.map((c, i) => cell(r[i] ?? null, c.format))),
  ], { columns: columns.map((c) => ({ width: c.width })), stickyRowsCount: 1 }).toBlob();
}

export function downloadFile(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // revoking at once can cancel the download in Safari/Firefox
}
