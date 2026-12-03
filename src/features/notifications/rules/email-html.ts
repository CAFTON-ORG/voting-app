/**
 * The look of every email, in one place. Emails are written as plain text (see emails.ts), and this turns that same text
 * into a clean HTML version: a header with the organization's name, the facts in a small table, the one link that
 * matters as a button, and a quiet footer. Resend sends both parts, so a client that blocks HTML still shows the text.
 *
 * Built with tables and inline styles, the only thing every mail app (Gmail, Outlook, Apple Mail) renders alike. No images,
 * no scripts, no tracking. Pure and dependency-free, so it is tested like any other rule.
 */

export interface EmailBrand {
  /** Shown under the logo and in the footer. For a customer's email this is the business; for an account email, the product. */
  name: string;
  /** The business's logo, as a full https address. Without one, its initials are drawn in the brand colour. */
  logoUrl?: string | null;
  /** The brand colour (hex) of the button, the card's top edge and the initials. */
  accent?: string;
  /** How to reach the business, shown quietly at the bottom. */
  contact?: { address?: string | null; phone?: string | null; email?: string | null; website?: string | null };
  /** Whether to sign off with "Voting by Cafton". Plans that remove the branding turn it off. */
  poweredBy?: boolean;
}

const DEFAULT_ACCENT = "#047857";

export const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Only a plain hex colour is allowed in a style attribute; anything else falls back to the default. */
const safeColour = (value: string | undefined) => (value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : DEFAULT_ACCENT);

/** A link is only ever http(s), and only the characters of a normal address are kept. */
const safeUrl = (value: string) => (/^https?:\/\/[^\s<>"']+$/.test(value) ? value : null);

const FACT_LINE = /^(What|When|Where|Who|Your reference): (.+)$/;
const LABELLED_LINK = /^(.*?):\s*(https?:\/\/[^\s]+)$/;

/** The short words on the button, from the sentence that introduces the link. */
function buttonLabel(sentence: string): string {
  const s = sentence.toLowerCase();
  if (s.includes("calendar")) return "Add to calendar";
  if (s.includes("review")) return "Leave a review";
  if (s.includes("accept")) return "Accept invitation";
  if (s.includes("free times") || s.includes("book")) return "See free times";
  if (s.includes("change") || s.includes("cancel")) return "Change or cancel";
  if (s.includes("reset") || s.includes("password")) return "Reset password";
  return "Open";
}

type Block =
  | { kind: "text"; lines: string[] }
  | { kind: "facts"; rows: [string, string][] }
  | { kind: "button"; label: string; url: string };

/** Splits the text into what it is made of: sentences, a table of facts, and links that become buttons. */
export function parseEmailText(text: string): Block[] {
  const blocks: Block[] = [];
  for (const paragraph of text.split(/\n{2,}/)) {
    const lines = paragraph
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    if (lines.every((l) => FACT_LINE.test(l))) {
      blocks.push({
        kind: "facts",
        rows: lines.map((l) => {
          const match = FACT_LINE.exec(l)!;
          return [match[1], match[2]];
        }),
      });
      continue;
    }

    // Lines keep their order: words before a link, the link as a button, words after it.
    let run: string[] = [];
    const flush = () => {
      if (run.length > 0) blocks.push({ kind: "text", lines: run });
      run = [];
    };
    for (const line of lines) {
      const match = LABELLED_LINK.exec(line);
      const url = match ? safeUrl(match[2]) : null;
      if (match && url) {
        flush();
        blocks.push({ kind: "button", label: buttonLabel(match[1]), url });
      } else run.push(line);
    }
    flush();
  }
  return blocks;
}

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function renderBlock(block: Block, accent: string, primary: boolean): string {
  switch (block.kind) {
    case "text":
      return `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#1f2937;">${block.lines
        .map(escapeHtml)
        .join("<br>")}</p>`;
    case "facts":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;border:1px solid #e5e7eb;border-radius:12px;background:#f9fafb;"><tbody>${block.rows
        .map(
          ([label, value], index) =>
            `<tr><td style="padding:10px 16px;${index > 0 ? "border-top:1px solid #e5e7eb;" : ""}width:110px;font-size:12px;letter-spacing:.02em;color:#6b7280;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:10px 16px;${index > 0 ? "border-top:1px solid #e5e7eb;" : ""}font-size:15px;line-height:1.5;color:#111827;font-weight:600;">${escapeHtml(value)}</td></tr>`,
        )
        .join("")}</tbody></table>`;
    case "button":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 20px;"><tbody><tr><td style="border-radius:10px;${primary ? `background:${accent};` : "border:1px solid #d1d5db;background:#ffffff;"}"><a href="${escapeHtml(block.url)}" style="display:inline-block;padding:12px 22px;font-size:15px;font-weight:600;text-decoration:none;color:${primary ? "#ffffff" : "#111827"};border-radius:10px;">${escapeHtml(block.label)}</a></td></tr></tbody></table>`;
  }
}

/**
 * The HTML version of an email. `preheader` is the grey line some apps show beside the subject; by default it is the
 * first sentence.
 */
export function renderHtmlEmail(input: {
  brand: EmailBrand;
  subject: string;
  body: string;
  /** Extra line in the footer, such as why this email was sent. */
  footnote?: string;
}): string {
  const accent = safeColour(input.brand.accent);
  const blocks = parseEmailText(input.body);
  let primaryUsed = false;
  const content = blocks
    .map((block) => {
      const primary = block.kind === "button" && !primaryUsed;
      if (block.kind === "button") primaryUsed = true;
      return renderBlock(block, accent, primary);
    })
    .join("");
  const firstText = blocks.find((b) => b.kind === "text");
  const preheader = firstText && firstText.kind === "text" ? firstText.lines.join(" ").slice(0, 110) : "";

  const brand = input.brand;
  const initials =
    brand.name
      .split(/\s+/)
      .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "•";
  const logo = brand.logoUrl && safeUrl(brand.logoUrl);
  const mark = logo
    ? `<img src="${escapeHtml(logo)}" alt="${escapeHtml(brand.name)}" width="56" height="56" style="display:block;width:56px;height:56px;border-radius:28px;object-fit:cover;border:1px solid #e5e7eb;background:#ffffff;">`
    : `<div style="width:56px;height:56px;border-radius:28px;background:${accent};color:#ffffff;font-size:20px;font-weight:700;line-height:56px;text-align:center;">${escapeHtml(initials)}</div>`;
  const contact = brand.contact ?? {};
  const website =
    contact.website && safeUrl(contact.website.startsWith("http") ? contact.website : `https://${contact.website}`);
  const contactLines = [
    contact.address ? escapeHtml(contact.address) : "",
    [contact.phone ? escapeHtml(contact.phone) : "", contact.email ? escapeHtml(contact.email) : ""]
      .filter(Boolean)
      .join(" · "),
    website
      ? `<a href="${escapeHtml(website)}" style="color:#6b7280;text-decoration:underline;">${escapeHtml(website.replace(/^https?:\/\//, ""))}</a>`
      : "",
  ].filter(Boolean);

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(input.subject)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:${FONT};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;"><tbody><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;"><tbody>
<tr><td align="center" style="padding:0 0 20px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tbody><tr><td align="center">${mark}</td></tr>
<tr><td align="center" style="padding-top:10px;font-size:16px;font-weight:700;color:#111827;letter-spacing:-.01em;">${escapeHtml(brand.name)}</td></tr></tbody></table>
</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e5e7eb;border-top:3px solid ${accent};border-radius:16px;padding:28px 28px 12px;">${content}</td></tr>
<tr><td align="center" style="padding:20px 8px 0;font-size:12px;line-height:1.7;color:#6b7280;">
${input.footnote ? `${escapeHtml(input.footnote)}<br>` : ""}${contactLines.join("<br>")}${contactLines.length ? "<br>" : ""}${brand.poweredBy === false ? "" : `Voting by Cafton. `}If this was not meant for you, you can ignore it.</td></tr>
</tbody></table>
</td></tr></tbody></table>
</body></html>`;
}
