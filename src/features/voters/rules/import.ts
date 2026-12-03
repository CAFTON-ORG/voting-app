export interface VoterInput {
  name: string;
  email: string | null;
  group: string;
}

export const MAX_ROWS_PER_IMPORT = 5000;

const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

/** Splits one line of CSV or tab-separated text, keeping commas inside "quotes". */
function cells(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === "," || ch === "\t" || ch === ";")) {
      out.push(current.trim());
      current = "";
    } else current += ch;
  }
  out.push(current.trim());
  return out;
}

/**
 * Reads a pasted voter list, one person per line: "email", "name, email" or "name, email, group". With
 * `needsEmail` false (access codes) a line may be just a name. A heading row is skipped.
 */
export function parseVoters(text: string, needsEmail: boolean): { rows: VoterInput[]; problems: string[] } {
  const rows: VoterInput[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    const parts = cells(line);
    if (index === 0 && /^(name|e-?mail|full ?name)$/i.test(parts[0] ?? "")) continue;
    const emailAt = parts.findIndex((p) => EMAIL.test(p));
    const email = emailAt >= 0 ? parts[emailAt].toLowerCase() : null;
    const others = parts.filter((p, i) => i !== emailAt && p);
    if (needsEmail && !email) {
      problems.push(`Line ${index + 1}: no email address found.`);
      continue;
    }
    if (email) {
      if (seen.has(email)) continue;
      seen.add(email);
    }
    const name = (others[0] ?? "").slice(0, 120);
    if (!email && !name) continue;
    rows.push({ name, email, group: (others[1] ?? "").slice(0, 60) });
  }
  if (rows.length > MAX_ROWS_PER_IMPORT)
    problems.push(`Add at most ${MAX_ROWS_PER_IMPORT.toLocaleString("en-US")} voters at a time.`);
  return { rows, problems };
}
