// Note search: plain text from markdown, matching and excerpts. Pure functions without imports, so the build,
// the browser script of /search/ and `node --test` share them.

export interface SearchDoc {
  title: string;
  url: string;
  /** "종류 / 테마" as shown to readers. */
  category: string;
  /** YYYY-MM-DD */
  date: string;
  tags: string[];
  description: string;
  /** Key points of a paper review, empty for other notes. */
  tldr: string[];
  /** Plain text, see plainText(). */
  body: string;
}

export interface Excerpt {
  text: string;
  /** [start, end) ranges of `text` that matched. */
  marks: [number, number][];
}

export interface SearchResult {
  doc: SearchDoc;
  score: number;
  excerpt: Excerpt;
}

// Only real element names, so "x<y and y>z" in prose is not taken for a tag.
const TAG = new RegExp(
  '</?(?:a|abbr|aside|b|blockquote|br|caption|cite|code|del|details|div|em|figcaption|figure|h[1-6]|hr|i|iframe|img|' +
    'ins|kbd|li|mark|ol|p|pre|q|s|small|source|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|u|ul|video)' +
    '(?:\\s+(?:[\\w:-]+\\s*=\\s*(?:"[^"]*"|\'[^\']*\'|[^\\s"\'=<>`]+)|open|hidden|controls))*\\s*/?>',
  'gi',
);
// A link or image destination, with one level of parentheses (DOIs have them) and an optional title.
const DEST = String.raw`\((?:[^()\n]|\([^()\n]*\))*\)`;
const LABEL = String.raw`\[((?:[^\[\]]|\[[^\[\]]*\])*)\]`;
const IMAGE = new RegExp('!' + LABEL + DEST, 'g');
const LINK = new RegExp(LABEL + DEST, 'g');

/** Markdown of one stretch outside code fences to readable text. */
function proseText(markdown: string): string {
  // Inline code is set aside first: what is inside it is text, not markup.
  const code: string[] = [];
  const held = markdown.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_, __, inner) => `\0${code.push(inner) - 1}\0`);
  return held
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$(?!\s)((?:\\.|[^$\\\n])+?)(?<!\s)\$(?!\d)/g, (_, math) =>
      math.replace(/\\[A-Za-z]+|\\.|[{}]/g, ' ').replace(/\s+/g, ' ').trim(),
    )
    .replace(IMAGE, ' ')
    .replace(LINK, '$1')
    .replace(/^ {0,3}\[[^\]]+\]:\s+\S.*$/gm, ' ')
    .replace(/<https?:[^>\s]*>/g, ' ')
    .replace(TAG, '')
    .replace(/^[ \t|:-]*-{2,}[ \t|:-]*$/gm, ' ') // table and horizontal rules
    .replace(/^[ \t]*\|.*$/gm, (row) => row.replace(/\|/g, ' '))
    .replace(/^[ \t]*(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+|\d+\.[ \t]+)/gm, '')
    .replace(/(\*\*|__|~~)(?!\s)([^\n]+?)(?<!\s)\1/g, '$2')
    .replace(/\*(?![\s*])([^*\n]+?)(?<![\s*])\*/g, '$1')
    .replace(/\0(\d+)\0/g, (_, i) => code[Number(i)]);
}

export function plainText(markdown: string): string {
  // Splitting on fenced blocks puts their contents at the odd positions; they are kept as written.
  return markdown
    .replace(/\r\n/g, '\n')
    .split(/^[ \t]*(?:```|~~~)[^\n]*\n([\s\S]*?)^[ \t]*(?:```|~~~)[ \t]*$/m)
    .map((part, i) => (i % 2 ? part : proseText(part)))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The form in which text is compared: NFC, lower case, no white space. `from[i]` and `to[i]` say which part of
 * the NFC text the i-th unit came from, so a match can be marked in the text as written.
 */
function fold(text: string) {
  const source = text.normalize('NFC');
  let key = '';
  const from: number[] = [];
  const to: number[] = [];
  let at = 0;
  for (const char of source) {
    const end = at + char.length;
    if (!/\s/.test(char)) {
      const lower = char.toLowerCase();
      key += lower;
      for (let i = 0; i < lower.length; i++) {
        from.push(at);
        to.push(end);
      }
    }
    at = end;
  }
  return { source, key, from, to };
}

type Folded = ReturnType<typeof fold>;

/** Where the terms occur in the source text, sorted, with overlapping ranges merged. */
function rangesOf({ key, from, to }: Folded, terms: string[]): [number, number][] {
  const found: [number, number][] = [];
  for (const term of terms) {
    for (let i = key.indexOf(term); i >= 0; i = key.indexOf(term, i + term.length)) {
      found.push([from[i], to[i + term.length - 1]]);
    }
  }
  found.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of found) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}

const LENGTH = 120;
const LEAD = 40;
/** Whether cutting before `i` would split a surrogate pair. */
const splits = (text: string, i: number) => /[\uDC00-\uDFFF]/.test(text.charAt(i));

function excerptOf(folded: Folded, terms: string[]): Excerpt {
  const { source } = folded;
  const ranges = rangesOf(folded, terms);
  let start = Math.max(0, (ranges[0]?.[0] ?? 0) - LEAD);
  if (splits(source, start)) start++;
  let end = Math.min(source.length, start + LENGTH);
  if (splits(source, end)) end--;
  const head = start > 0 ? '…' : '';
  const text = head + source.slice(start, end) + (end < source.length ? '…' : '');
  const shift = head.length - start;
  const marks = ranges
    .filter(([a]) => a < end)
    .map(([a, b]): [number, number] => [a + shift, Math.min(b, end) + shift]);
  return { text, marks };
}

/** Notes that contain every word of the query, best first. */
export function search(docs: SearchDoc[], query: string): SearchResult[] {
  const terms = query.normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const results: SearchResult[] = [];
  for (const doc of docs) {
    const body = fold(doc.body);
    const description = fold(doc.description);
    const tldr = doc.tldr.map(fold);
    const summaries = [description, ...tldr];
    // Fields are compared one by one, so letters of two fields never join into a match.
    const fields: [number, string[]][] = [
      [8, [fold(doc.title).key]],
      [4, doc.tags.map((tag) => fold(tag).key)],
      [2, summaries.map((s) => s.key)],
      [1, [body.key]],
    ];
    const weights = terms.map((term) => fields.find(([, keys]) => keys.some((k) => k.includes(term)))?.[0] ?? 0);
    if (weights.includes(0)) continue;

    const matches = (folded: Folded) => terms.some((term) => folded.key.includes(term));
    // The body first, then whichever of the description and TL;DR lines matched.
    const source = matches(body) ? body : (summaries.find(matches) ?? (description.key ? description : body));
    results.push({
      doc,
      score: weights.reduce((sum, w) => sum + w, 0),
      excerpt: excerptOf(source, terms),
    });
  }
  return results.sort((a, b) => b.score - a.score || b.doc.date.localeCompare(a.doc.date));
}
