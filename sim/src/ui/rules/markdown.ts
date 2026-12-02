// Reader for the rules text (docs/rules/prototype-rules.md; DEC-89). Handles only the subset that file
// uses: front matter, headings, paragraphs, bullet and numbered lists, pipe tables, block quotes,
// **bold**, *italic* and (n.n) section references. Pure functions, no DOM, no Node API.

export type Inline =
  | { readonly t: "text"; readonly text: string }
  | { readonly t: "b" | "i"; readonly text: string }
  | { readonly t: "ref"; readonly num: string };

export type Block =
  | { readonly kind: "heading"; readonly level: number; readonly num: string | null; readonly id: string; readonly text: string }
  | { readonly kind: "para"; readonly id: string | null; readonly text: string }
  | { readonly kind: "list"; readonly ordered: boolean; readonly items: readonly string[] }
  | { readonly kind: "table"; readonly head: readonly string[]; readonly rows: readonly (readonly string[])[] }
  | { readonly kind: "quote"; readonly text: string };

export interface GlossaryTerm {
  readonly term: string;
  readonly text: string;
  /** Rule section that defines the term, from the last (n.n) in the definition; null when missing. */
  readonly section: string | null;
}

export interface Section {
  readonly num: string;
  readonly title: string;
  readonly id: string;
  readonly level: number;
}

/** Anchor id of a rule section: `3.3.1` gives `rule-3-3-1`. */
export const ruleId = (num: string): string => `rule-${num.replaceAll(".", "-")}`;

const NUMBERED = /^(\d+(?:\.\d+)*)\s+(.*)$/;
const LEAD_IN = /^\*\*(\d+\.\d+\.\d+)\s/;
const TERM = /^\*\*([^*]+?):\*\*\s+(.*)$/;
const LAST_REF = /\((\d+(?:\.\d+)+)\)[^()]*$/;

/** Cells of one table row; pipes at the ends are not cells. */
const cells = (line: string): string[] => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isRule = (line: string): boolean => /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?$/.test(line.trim());

export function parseRules(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  if (lines[0]?.trim() === "---") {
    i = lines.findIndex((line, n) => n > 0 && line.trim() === "---") + 1;
  }
  const out: Block[] = [];
  const special = (line: string): boolean => /^(#{1,4}\s|>|\||- |\d+\.\s)/.test(line);
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (line.trim() === "") { i += 1; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h !== null) {
      const text = (h[2] ?? "").trim();
      const n = NUMBERED.exec(text);
      out.push({ kind: "heading", level: (h[1] ?? "#").length, num: n?.[1] ?? null, id: n === null ? `rules-${text.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : ruleId(n[1] ?? ""), text: n === null ? text : (n[2] ?? "") });
      i += 1;
    } else if (line.startsWith("|") && isRule(lines[i + 1] ?? "")) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith("|")) { rows.push(cells(lines[i] ?? "")); i += 1; }
      out.push({ kind: "table", head, rows });
    } else if (line.startsWith(">")) {
      const parts: string[] = [];
      while (i < lines.length && (lines[i] ?? "").startsWith(">")) { parts.push((lines[i] ?? "").replace(/^>\s?/, "")); i += 1; }
      out.push({ kind: "quote", text: parts.join(" ") });
    } else if (/^(- |\d+\.\s)/.test(line)) {
      const ordered = /^\d/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^(- |\d+\.\s)/.test(lines[i] ?? "")) { items.push((lines[i] ?? "").replace(/^(- |\d+\.\s+)/, "")); i += 1; }
      out.push({ kind: "list", ordered, items });
    } else {
      const parts: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim() !== "" && (parts.length === 0 || !special(lines[i] ?? ""))) { parts.push((lines[i] ?? "").trim()); i += 1; }
      const text = parts.join(" ");
      const lead = LEAD_IN.exec(text);
      out.push({ kind: "para", id: lead === null ? null : ruleId(lead[1] ?? ""), text });
    }
  }
  return out;
}

/** Every numbered section and sub-section, in document order. */
export function sections(blocks: readonly Block[]): Section[] {
  return blocks.flatMap((b) => (b.kind === "heading" && b.num !== null ? [{ num: b.num, title: b.text, id: b.id, level: b.level }] : []));
}

/** Numbers of every link target: sections and numbered lead-in paragraphs such as 3.6.1. */
export function anchors(blocks: readonly Block[]): Set<string> {
  const out = new Set(sections(blocks).map((x) => x.num));
  for (const b of blocks) if (b.kind === "para" && b.id !== null) out.add(b.id.slice("rule-".length).replaceAll("-", "."));
  return out;
}

/** Terms of rule 9.0 Key Terms: one `**Term:** definition (n.n).` paragraph each. */
export function glossary(blocks: readonly Block[]): GlossaryTerm[] {
  const start = blocks.findIndex((b) => b.kind === "heading" && b.num === "9.0");
  if (start === -1) return [];
  const out: GlossaryTerm[] = [];
  for (const b of blocks.slice(start + 1)) {
    if (b.kind === "heading" && b.level === 1) break;
    if (b.kind !== "para") continue;
    const m = TERM.exec(b.text);
    if (m !== null) out.push({ term: m[1] ?? "", text: m[2] ?? "", section: LAST_REF.exec(m[2] ?? "")?.[1] ?? null });
  }
  return out;
}

/** Plain text of an inline string, as a reader sees it (used by search). */
export const plain = (text: string): string => text.replace(/\*\*|\*/g, "");

/** Split one string into bold, italic, section references and plain text. */
export function inline(text: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|\((\d+(?:\.\d+)+)\)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ t: "text", text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: "b", text: m[1] });
    else if (m[2] !== undefined) out.push({ t: "i", text: m[2] });
    else out.push({ t: "ref", num: m[3] ?? "" });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: "text", text: text.slice(last) });
  return out;
}

/** Text of every block, for search; each entry keeps the section it sits in. */
export function searchIndex(blocks: readonly Block[]): { readonly section: string | null; readonly id: string | null; readonly text: string }[] {
  const out: { section: string | null; id: string | null; text: string }[] = [];
  let section: string | null = null;
  for (const b of blocks) {
    if (b.kind === "heading") { section = b.num; out.push({ section, id: b.id, text: `${b.num ?? ""} ${b.text}`.trim() }); continue; }
    const text = b.kind === "list" ? b.items.join(" ") : b.kind === "table" ? [...b.head, ...b.rows.flat()].join(" ") : b.text;
    out.push({ section, id: b.kind === "para" ? b.id : null, text: plain(text) });
  }
  return out;
}
