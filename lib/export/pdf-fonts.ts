import type { PDFFont } from "pdf-lib";

export type PdfFonts = { regular: Uint8Array; semibold: Uint8Array };

/** Noto Sans regular and semibold, the fonts of every PDF the app makes. */
export async function loadPdfFonts(): Promise<PdfFonts> {
  const bytes = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Couldn't load ${url}`);
    return new Uint8Array(await response.arrayBuffer());
  };
  const [regular, semibold] = await Promise.all([bytes("/fonts/pdf/NotoSans-Regular.ttf"), bytes("/fonts/pdf/NotoSans-SemiBold.ttf")]);
  return { regular, semibold };
}

/** Splits text into lines no wider than `width` (long words are kept whole: account numbers must never break). */
function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > width) { lines.push(line); line = word; } else line = next;
  }
  return line ? [...lines, line] : lines;
}

/** Wraps at spaces and splits a word too wide for `width` by characters (bill header lines, Data download PDF cells). */
export function wrapWithin(value: string, font: PDFFont, size: number, width: number): string[] {
  return value.split(/\r?\n/).flatMap((paragraph) => wrap(paragraph, font, size, width).flatMap((line) => {
    const chunks: string[] = [];
    let chunk = "";
    for (const character of line) {
      if (chunk && font.widthOfTextAtSize(chunk + character, size) > width) { chunks.push(chunk); chunk = ""; }
      chunk += character;
    }
    return [...chunks, chunk];
  }));
}
