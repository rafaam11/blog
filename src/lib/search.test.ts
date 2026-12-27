import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plainText, search, type SearchDoc } from './search.ts';

const doc = (over: Partial<SearchDoc> = {}): SearchDoc => ({
  title: '제목',
  url: '/posts/x/',
  category: '개념 정리 / 3D 비전',
  date: '2026-01-01',
  tags: [],
  description: '',
  tldr: [],
  body: '',
  ...over,
});
const titles = (docs: SearchDoc[], q: string) => search(docs, q).map((r) => r.doc.title);
const marked = (excerpt: { text: string; marks: [number, number][] }) =>
  excerpt.marks.map(([a, b]) => excerpt.text.slice(a, b));

test('plainText: drops images, link addresses, heading and emphasis marks', () => {
  const md = '## 제목 하나\n\n![대체](./a.svg)\n\n[앞 글](/blog/posts/a/)에서 **FLE**와 *FRE*를 ~~본다~~ 봤다.\n\n> 인용';
  assert.equal(plainText(md), '제목 하나 앞 글에서 FLE와 FRE를 본다 봤다. 인용');
});

test('plainText: removes HTML tags but keeps their content', () => {
  const md = '<div class="fig3d" data-scene="a">\n\n그림 <sub>아래</sub> 끝<br/>\n\n</div>\n<!-- 메모 -->';
  assert.equal(plainText(md), '그림 아래 끝');
});

test('plainText: keeps inequalities and code', () => {
  assert.equal(plainText('a < b 이고 c > d 이다. 1<2, x<y and y>z'), 'a < b 이고 c > d 이다. 1<2, x<y and y>z');
  const md = '```python\nif a < 1e-12 and b > 0:  # **주석**\n```\n\n`<img src=x>` 태그';
  assert.equal(plainText(md), 'if a < 1e-12 and b > 0: # **주석** <img src=x> 태그');
});

test('plainText: drops block math and unwraps inline math', () => {
  const md = '앞\n\n$$\n\\frac{3N-6}{3N}\n$$\n\n$\\text{FRE}$ 와 $N$개, $d_k / f_k$';
  assert.equal(plainText(md), '앞 FRE 와 N개, d_k / f_k');
});

test('plainText: drops table rules and list marks', () => {
  assert.equal(plainText('| 가 | 나 |\n|---|:--:|\n| 1 | 2 |\n\n- 하나\n- 둘\n\n---'), '가 나 1 2 하나 둘');
});

test('search: ignores spaces and case in both directions', () => {
  const docs = [doc({ title: '붙임', body: '수술내비게이션' }), doc({ title: '띄움', body: '수술 내비게이션과 Hand-Eye' })];
  assert.deepEqual(titles(docs, '수술내비게이션'), ['붙임', '띄움']);
  assert.deepEqual(titles(docs, '수술 내비게이션'), ['붙임', '띄움']);
  assert.deepEqual(titles(docs, 'hand-eye'), ['띄움']);
});

test('search: matches decomposed Hangul', () => {
  assert.equal(search([doc({ body: '정합'.normalize('NFD') })], '정합').length, 1);
  assert.equal(search([doc({ body: '정합' })], '정합'.normalize('NFD')).length, 1);
});

test('search: every word must be present, in any field', () => {
  const docs = [doc({ title: '둘 다', tags: ['정합'], body: '카메라' }), doc({ title: '하나', body: '카메라' })];
  assert.deepEqual(titles(docs, '카메라 정합'), ['둘 다']);
});

test('search: no match across field or tag borders', () => {
  const docs = [doc({ title: '수술', tags: ['내비', '게이션'], description: '정', body: '합' })];
  assert.deepEqual(titles(docs, '수술내비'), []);
  assert.deepEqual(titles(docs, '내비게이션'), []);
  assert.deepEqual(titles(docs, '정합'), []);
});

test('search: empty query and unknown word give nothing', () => {
  assert.deepEqual(search([doc({ body: '글' })], '   '), []);
  assert.deepEqual(search([doc({ body: '글' })], '없는낱말'), []);
});

test('search: title > tags > description > body, then newest', () => {
  const docs = [
    doc({ title: '본문', body: '정합', date: '2026-05-01' }),
    doc({ title: '설명', description: '정합' }),
    doc({ title: '태그', tags: ['정합'] }),
    doc({ title: '정합' }),
    doc({ title: '본문 새 글', body: '정합', date: '2026-06-01' }),
  ];
  assert.deepEqual(titles(docs, '정합'), ['정합', '태그', '설명', '본문 새 글', '본문']);
});

test('excerpt: around the first body match, marks follow the original spacing', () => {
  const body = `${'가'.repeat(200)} 수술 내비게이션 ${'나'.repeat(200)}`;
  const [{ excerpt }] = search([doc({ body })], '수술내비게이션');
  assert.deepEqual(marked(excerpt), ['수술 내비게이션']);
  assert.ok(excerpt.text.startsWith('…') && excerpt.text.endsWith('…'));
  assert.ok(excerpt.text.length <= 122, String(excerpt.text.length));
});

test('excerpt: marks stay right when normalising changes the length', () => {
  const body = `İ 😀  ${'정합'.normalize('NFD')}   TRE`;
  const [{ excerpt }] = search([doc({ body })], '정합 tre');
  assert.deepEqual(marked(excerpt), ['정합', 'TRE']);
});

test('excerpt: overlapping terms merge into one mark', () => {
  const [{ excerpt }] = search([doc({ body: '정합오차' })], '정합오 합오차');
  assert.deepEqual(marked(excerpt), ['정합오차']);
});

test('excerpt: falls back to the description when the body has no match', () => {
  const [{ excerpt }] = search([doc({ title: '정합', description: '설명 글', body: '본문' })], '정합');
  assert.deepEqual(excerpt, { text: '설명 글', marks: [] });
});

test('search: TL;DR weighs as much as the description', () => {
  const docs = [
    doc({ title: '본문', body: '정합', date: '2026-07-01' }),
    doc({ title: '요약', tldr: ['카메라', '정합'], date: '2026-05-01' }),
    doc({ title: '설명', description: '정합', date: '2026-06-01' }),
    doc({ title: '태그', tags: ['정합'] }),
  ];
  assert.deepEqual(titles(docs, '정합'), ['태그', '설명', '요약', '본문']);
  const [a, b] = search(docs.slice(1, 3), '정합');
  assert.equal(a.score, b.score);
});

test('search: no match across TL;DR lines or into other fields', () => {
  const docs = [doc({ title: '가', tags: ['나'], description: '다', tldr: ['라', '마'], body: '바' })];
  for (const q of ['라마', '다라', '마바', '나다']) assert.deepEqual(titles(docs, q), []);
});

test('excerpt: takes the description or the TL;DR line that matched', () => {
  const base = { description: '설명 글', tldr: ['첫 줄', '정합 요약'], body: '본문' };
  assert.equal(search([doc(base)], '정합')[0].excerpt.text, '정합 요약');
  assert.equal(search([doc(base)], '설명')[0].excerpt.text, '설명 글');
  assert.equal(search([doc({ ...base, description: '' })], '정합')[0].excerpt.text, '정합 요약');
  assert.equal(search([doc({ ...base, body: '정합 본문' })], '정합')[0].excerpt.text, '정합 본문');
});
