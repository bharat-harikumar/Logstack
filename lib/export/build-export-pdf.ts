import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFPage } from "pdf-lib";
import { wrapWithin, type PdfFonts } from "./pdf-fonts";
import type { ExportCell, ExportColumn } from "./build-export-excel";

/** A Data download as a PDF for the accountant or the bank (2026-12-09): the Excel's rows and columns on A4. */
export type ExportPdf = { title: string; footer: string; orientation: "landscape" | "portrait"; columns: ExportColumn[]; rows: ExportCell[][]; totals?: ExportCell[] };

const PAGE = { landscape: [841.89, 595.28], portrait: [595.28, 841.89] } as const;
const MARGIN = 24;
/** Text size bounds (2026-12-11): as large as the columns' contents allow, up to MAX; below MIN the name columns wrap instead. */
const MAX_SIZE = 10;
const MIN_SIZE = 7;
const LINE_RATIO = 1.23; // baseline to baseline inside a cell, per point of text size
const PAD = 2;
const FIT_SLACK = 0.01; // a column sized to its widest value must not shrink that value over floating-point dust
const TABLE_TOP = 22; // below the page's top margin: room for the title
const TABLE_BOTTOM = MARGIN + 14; // above the footer
const INK = rgb(0, 0, 0);
const INK_2 = rgb(0.2, 0.22, 0.21);
const RULE = rgb(0.55, 0.57, 0.56);
const HEADER_FILL = rgb(0.92, 0.93, 0.925);

/** What one column needs, measured at 1 pt: its widest value or header word (`need`), and for a column that wraps, its widest single word. */
export type ColumnNeed = { need: number; minNeed: number; wraps: boolean };

/**
 * The text size and each column's left and right edge (2026-12-11, client photo of a half-empty Scrap bills page). Text width grows
 * in step with its size, so the size that fills the page is one division: every column gets exactly its contents' width at that
 * size, and space left at MAX_SIZE is shared evenly. When even MIN_SIZE is too wide, fixed columns (numbers, codes, accounts) keep
 * their width and the wrapping columns share the rest, never below their widest word; past that, every column scales down to fit
 * and the cell layout shrinks keep-whole values as before.
 */
export function fitColumns(needs: ColumnNeed[], pageWidth: number) {
  const usable = pageWidth - 2 * MARGIN;
  const room = usable - needs.length * 2 * PAD;
  const total = needs.reduce((n, c) => n + c.need, 0);
  let size = total > 0 ? Math.min(MAX_SIZE, room / total) : MAX_SIZE;
  let widths: number[];
  if (size >= MIN_SIZE) {
    const spare = (room - size * total) / needs.length;
    widths = needs.map((c) => size * c.need + 2 * PAD + spare);
  } else {
    size = MIN_SIZE;
    const fixed = needs.reduce((n, c) => n + (c.wraps ? 0 : size * c.need + 2 * PAD), 0);
    const wrapping = needs.filter((c) => c.wraps);
    const least = wrapping.reduce((n, c) => n + size * c.minNeed + 2 * PAD, 0);
    const spare = usable - fixed - least;
    if (wrapping.length && spare >= 0) {
      const give = wrapping.reduce((n, c) => n + (c.need - c.minNeed), 0);
      widths = needs.map((c) => !c.wraps ? size * c.need + 2 * PAD
        : size * c.minNeed + 2 * PAD + (give > 0 ? (spare * (c.need - c.minNeed)) / give : spare / wrapping.length));
    } else {
      const natural = needs.map((c) => size * (c.wraps ? c.minNeed : c.need) + 2 * PAD);
      const sum = natural.reduce((n, w) => n + w, 0);
      widths = natural.map((w) => (w * usable) / sum);
    }
  }
  let x = MARGIN;
  const edges = widths.map((w) => {
    const left = x;
    x += w;
    return { left, right: x };
  });
  return { size, edges };
}

const cellText = (v: ExportCell) => (v === null ? "" : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v));
const words = (text: string) => text.split(/\s+/).filter(Boolean);

type Cell = { lines: string[]; size: number; alignRight: boolean };

export async function buildExportPdf(input: ExportPdf, fonts: PdfFonts, signal?: AbortSignal): Promise<Blob> {
  signal?.throwIfAborted();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(input.title);
  pdf.setCreator("LogStack");
  const regular = await pdf.embedFont(fonts.regular, { subset: false });
  // Header, rows and totals are all semibold (2026-12-11): regular printed too faint on the counter's printer.
  const semibold = await pdf.embedFont(fonts.semibold, { subset: false });
  const [width, height] = PAGE[input.orientation];
  const labelled = !!input.totals && !input.columns[0].format; // the totals label spans empty columns: it is not measured

  const measured = new Map<string, number>();
  const at1 = (text: string) => {
    let w = measured.get(text);
    if (w === undefined) { w = semibold.widthOfTextAtSize(text, 1); measured.set(text, w); }
    return w;
  };
  const needs: ColumnNeed[] = input.columns.map((c) => {
    const wraps = !c.keepWhole && !c.format;
    const headerWord = Math.max(0, ...words(c.header).map(at1));
    return { need: headerWord, minNeed: headerWord, wraps };
  });
  const measureRow = (values: ExportCell[], skipFirst: boolean) => input.columns.forEach((_, i) => {
    if (skipFirst && i === 0) return;
    const text = cellText(values[i] ?? null);
    if (!text) return;
    const n = needs[i];
    n.need = Math.max(n.need, at1(text));
    if (n.wraps) n.minNeed = Math.max(n.minNeed, ...words(text).map(at1));
  });
  for (let r = 0; r < input.rows.length; r++) {
    if (r && r % 1000 === 0) { await new Promise((resolve) => setTimeout(resolve)); signal?.throwIfAborted(); }
    measureRow(input.rows[r], false);
  }
  if (input.totals) measureRow(input.totals, labelled);

  const { size: SIZE, edges } = fitColumns(needs, width);
  const LINE = SIZE * LINE_RATIO;
  const inner = (i: number) => edges[i].right - edges[i].left - 2 * PAD;

  /** Text, numbers right-aligned; a keep-whole value is shrunk to fit its cell, never split (only when the columns had to scale down). */
  const layout = (values: ExportCell[]): Cell[] => input.columns.map((c, i) => {
    const text = cellText(values[i] ?? null);
    if (!text) return { lines: [], size: SIZE, alignRight: false };
    if (c.keepWhole || c.format) {
      const full = semibold.widthOfTextAtSize(text, SIZE);
      return { lines: [text], size: full > inner(i) + FIT_SLACK ? (SIZE * inner(i)) / full : SIZE, alignRight: !!c.format };
    }
    return { lines: wrapWithin(text, semibold, SIZE, inner(i)), size: SIZE, alignRight: false };
  });
  /** Headers wrap at the body size; only a single word too wide for its column makes that header smaller. */
  const headerLayout = (): Cell[] => input.columns.map((c, i) => {
    const widest = Math.max(...words(c.header).map((word) => semibold.widthOfTextAtSize(word, SIZE)));
    const size = widest > inner(i) + FIT_SLACK ? (SIZE * inner(i)) / widest : SIZE;
    return { lines: wrapWithin(c.header, semibold, size, inner(i)), size, alignRight: !!c.format };
  });
  const rowHeight = (cells: Cell[]) => Math.max(1, ...cells.map((c) => c.lines.length)) * LINE + 2 * PAD;

  let page!: PDFPage;
  let y = 0;
  const header = headerLayout();
  const drawRow = (cells: Cell[], fill?: typeof HEADER_FILL, spans?: { from: number; to: number }) => {
    const h = rowHeight(cells);
    if (fill) page.drawRectangle({ x: MARGIN, y: y - h, width: width - 2 * MARGIN, height: h, color: fill });
    cells.forEach((cell, i) => cell.lines.forEach((text, n) => {
      const baseline = y - PAD - SIZE - n * LINE;
      const right = (spans && i === spans.from ? edges[spans.to].right : edges[i].right) - PAD;
      const x = cell.alignRight ? right - semibold.widthOfTextAtSize(text, cell.size) : edges[i].left + PAD;
      page.drawText(text, { x, y: baseline, size: cell.size, font: semibold, color: INK });
    }));
    // A line at every column edge, so columns read apart (2026-12-10); none inside a spanned label.
    [edges[0].left, ...edges.map((e) => e.right)].forEach((x, i) => {
      if (spans && i > spans.from && i <= spans.to) return;
      page.drawLine({ start: { x, y }, end: { x, y: y - h }, thickness: 0.5, color: RULE });
    });
    y -= h;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: width - MARGIN, y }, thickness: 0.5, color: RULE });
  };
  const newPage = async () => {
    if (page) { await new Promise((resolve) => setTimeout(resolve)); signal?.throwIfAborted(); } // let Stop and the screen in between pages
    page = pdf.addPage([width, height]);
    page.drawText(input.title, { x: MARGIN, y: height - MARGIN - 10, size: 10, font: semibold, color: INK });
    y = height - MARGIN - TABLE_TOP;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: width - MARGIN, y }, thickness: 0.5, color: RULE });
    drawRow(header, HEADER_FILL);
  };
  const ensureRoom = async (h: number) => { if (y - h < TABLE_BOTTOM) await newPage(); };

  await newPage();
  for (const row of input.rows) {
    const cells = layout(row);
    await ensureRoom(rowHeight(cells));
    drawRow(cells);
  }
  if (input.totals) {
    // The label spans every empty column before the first total, so it reads on one line. With the columns chosen
    // (2026-12-10) the first column may hold a total instead: then there is no label.
    const firstValue = input.totals.findIndex((v, i) => i > 0 && v !== null);
    const to = labelled && firstValue > 0 ? firstValue - 1 : 0;
    const cells = layout(input.totals);
    const totalSize = Math.min(...cells.slice(labelled ? 1 : 0).filter((c) => c.lines.length).map((c) => c.size)); // one size for every total, set by the widest
    cells.forEach((c) => { c.size = totalSize; });
    if (labelled) {
      const labelWidth = edges[to].right - edges[0].left - 2 * PAD;
      cells[0] = { lines: wrapWithin(cellText(input.totals[0]), semibold, SIZE, labelWidth), size: SIZE, alignRight: false };
    }
    await ensureRoom(rowHeight(cells) + 2);
    page.drawLine({ start: { x: MARGIN, y }, end: { x: width - MARGIN, y }, thickness: 1, color: INK_2 });
    drawRow(cells, undefined, { from: 0, to });
  }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawText(input.footer, { x: MARGIN, y: MARGIN, size: 7, font: regular, color: INK_2 });
    const number = `Page ${i + 1} of ${pages.length}`;
    p.drawText(number, { x: width - MARGIN - regular.widthOfTextAtSize(number, 7), y: MARGIN, size: 7, font: regular, color: INK_2 });
  });
  signal?.throwIfAborted();
  return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
}
