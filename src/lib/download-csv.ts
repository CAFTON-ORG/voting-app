import { toCsv } from "@/lib/csv";

/**
 * Saves rows as a CSV file from the browser, for exporting what is selected in a list. Cells that could run as a
 * spreadsheet formula are defused by `toCsv`. Only call this from an event handler.
 */
export function downloadCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(header, rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
