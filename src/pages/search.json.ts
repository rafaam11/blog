import { kindOf } from '../data/categories';
import { getNotes, isoDate } from '../lib/notes';
import { plainText, type SearchDoc } from '../lib/search';
import { url } from '../site';

// The index of /search/. getNotes() leaves drafts out of the build, so they are never in this file.
export async function GET() {
  const docs: SearchDoc[] = (await getNotes()).map((note) => ({
    title: note.data.title,
    url: url(`/posts/${note.id}/`),
    category: `${kindOf(note.data).name} / ${note.data.category}`,
    date: isoDate(note.data.date),
    tags: note.data.tags,
    description: note.data.description ?? '',
    tldr: note.data.tldr ?? [],
    body: plainText(note.body ?? ''),
  }));
  return new Response(JSON.stringify(docs), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
