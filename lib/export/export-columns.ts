import type { ExportCell, ExportColumn } from "./build-export-excel";

/** Which columns a Data download starts with: all but the ones marked hidden by default. */
export const defaultColumnChoice = (columns: ExportColumn[]) => columns.map((c) => !c.hiddenByDefault);

/**
 * The ticks saved on this device ({ header: ticked }). A column the saved choice doesn't know, or a value that
 * isn't true/false, starts at its default; a choice with nothing ticked, or anything unreadable, gives the defaults.
 */
export function choiceFromSaved(columns: ExportColumn[], saved: unknown): boolean[] {
  const defaults = defaultColumnChoice(columns);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return defaults;
  const ticks = saved as Record<string, unknown>;
  const chosen = columns.map((c, i) => (typeof ticks[c.header] === "boolean" ? (ticks[c.header] as boolean) : defaults[i]));
  return chosen.some(Boolean) ? chosen : defaults;
}

/**
 * Only the chosen columns of the header, rows and totals. Totals are worked out on the full rows first; their label
 * moves to the first chosen column when that column holds no total, and is dropped rather than cover a total.
 */
export function pickColumns(columns: ExportColumn[], rows: ExportCell[][], totals: ExportCell[] | undefined, chosen: boolean[]) {
  const keep = <T,>(cells: T[]) => cells.filter((_, i) => chosen[i]);
  let pickedTotals: ExportCell[] | undefined;
  if (totals) {
    pickedTotals = keep(totals.map((v, i) => (i === 0 ? null : v)));
    if (pickedTotals[0] === null) pickedTotals[0] = totals[0];
  }
  return { columns: keep(columns), rows: rows.map(keep), totals: pickedTotals };
}

const storageKey = (download: string) => `logstack-export-columns-${download}`;

/** The columns last chosen for this download on this device (a convenience: blocked or broken storage gives the defaults). */
export function readColumnChoice(download: string, columns: ExportColumn[]) {
  let saved: unknown = null;
  try { saved = JSON.parse(localStorage.getItem(storageKey(download)) ?? "null"); } catch { /* storage blocked or not JSON */ }
  return choiceFromSaved(columns, saved);
}

export function saveColumnChoice(download: string, columns: ExportColumn[], chosen: boolean[]) {
  try { localStorage.setItem(storageKey(download), JSON.stringify(Object.fromEntries(columns.map((c, i) => [c.header, chosen[i]])))); } catch { /* storage may be blocked */ }
}
