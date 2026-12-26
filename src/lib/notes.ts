import type { ImageMetadata } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { categoryPath, isLifeTheme, KINDS, kindOf, themesOf } from '../data/categories';
import { SERIES } from '../data/series';
import { SITE } from '../site';

export type Note = CollectionEntry<'notes'>;

/** Published notes, newest first. Drafts are visible only in dev. */
export async function getNotes(): Promise<Note[]> {
  const all = await getCollection('notes', ({ data }) => (import.meta.env.PROD ? !data.draft : true));
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

/**
 * 일상 notes live only in their own section: the home page, the feed and the prev/next links of
 * other notes leave them out.
 */
export function isLife(note: Note): boolean {
  return isLifeTheme(note.data.category);
}

/** Every kind with its notes, and the themes under it with theirs. */
export function buildKinds(notes: Note[]) {
  return KINDS.map((kind) => {
    const inKind = notes.filter((n) => kindOf(n.data) === kind);
    const themes = themesOf(kind).map((theme) => ({
      theme,
      path: categoryPath(kind, theme.name),
      notes: inKind.filter((n) => n.data.category === theme.name),
    }));
    return { kind, path: categoryPath(kind), notes: inKind, themes };
  });
}

/** Same rule the previous site used for tag URLs: lower case, non-letters to hyphens, Korean kept. */
export function tagSlug(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/** YYYY-MM-DD in the site's time zone. */
export function isoDate(date: Date): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: SITE.timeZone }).format(date);
}

/** YYYY.MM.DD, the form shown to readers. */
export function displayDate(date: Date): string {
  return isoDate(date).replaceAll('-', '.');
}

const noteImages = import.meta.glob<{ default: ImageMetadata }>('/src/content/notes/**/*.{webp,png,jpg,jpeg,svg}');

/** Thumbnail for note lists: the first photo or render in the body, else the first SVG, else none. */
export async function coverOf(note: Note): Promise<{ image: ImageMetadata; isSvg: boolean } | undefined> {
  const files = [...(note.body ?? '').matchAll(/!\[[^\]]*\]\(\.\/([^)\s]+)/g)].map((m) => m[1]);
  const file = files.find((f) => /\.(webp|png|jpe?g)$/i.test(f)) ?? files.find((f) => /\.svg$/i.test(f));
  const load = file && noteImages[`/src/content/notes/${note.id}/${file}`];
  if (!load) return undefined;
  return { image: (await load()).default, isSvg: /\.svg$/i.test(file) };
}

export interface SeriesPart {
  order: number;
  title: string;
  note?: Note;
}

export interface SeriesView {
  name: string;
  intro?: string;
  parts: SeriesPart[];
}

/** Merge published notes with planned titles into one ordered list per series. */
export function buildSeries(notes: Note[]): SeriesView[] {
  const names = new Set<string>(SERIES.map((s) => s.name));
  for (const n of notes) if (n.data.series) names.add(n.data.series);

  return [...names].map((name) => {
    const meta = SERIES.find((s) => s.name === name);
    const published: SeriesPart[] = notes
      .filter((n) => n.data.series === name)
      .map((n) => ({ order: n.data.seriesOrder ?? Number.MAX_SAFE_INTEGER, title: n.data.title, note: n }));
    const taken = new Set(published.map((p) => p.order));
    const planned: SeriesPart[] = (meta?.planned ?? []).filter((p) => !taken.has(p.order));
    const parts = [...published, ...planned].sort((a, b) => a.order - b.order);
    return { name, intro: meta?.intro, parts };
  });
}

/** Where a note sits in its series: "N편 중 M편" and its neighbours. */
export function seriesPosition(note: Note, all: Note[]) {
  if (!note.data.series) return undefined;
  const view = buildSeries(all).find((s) => s.name === note.data.series);
  if (!view) return undefined;
  const index = view.parts.findIndex((p) => p.note?.id === note.id);
  if (index < 0) return undefined;
  return {
    view,
    index,
    total: view.parts.length,
    prev: view.parts[index - 1],
    next: view.parts[index + 1],
  };
}
