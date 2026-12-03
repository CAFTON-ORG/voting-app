/**
 * One CSV cell. Quotes cells that contain commas, quotes or line breaks, and defuses spreadsheet
 * formulas: a customer can type "=HYPERLINK(...)" as their name, and Excel would run it when the owner
 * opens the export, so cells starting with = + - @ (or tab, CR, LF) get a leading apostrophe.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r\n]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows to CSV text with a header row, CRLF line ends and a BOM so Excel reads the peso sign and accents correctly. */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  return "﻿" + [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
