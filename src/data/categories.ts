// Notes are filed by kind first, then by theme. A note's front matter names only its type and theme; the kind
// follows from them. Kinds and themes share the /category/<slug>/ address space, so slugs must be unique
// across both.

// Note types follow docs/CONTENT-GUIDE.md ("글 유형").
export const NOTE_TYPES = [
  'Research Note',
  'Paper Review',
  'Technical Deep Dive',
  'Implementation Note',
  'Development Log',
  'Research Journey',
  'Project Case Study',
  'Essay',
] as const;

export type NoteType = (typeof NOTE_TYPES)[number];

export const KINDS = [
  { name: '논문 리뷰', slug: 'paper-review', intro: '논문을 읽고 내 연구와 이어 본 기록.' },
  { name: '개념 정리', slug: 'concepts', intro: '개념과 알고리즘을 수식과 코드로 풀어 쓴 글.' },
  { name: '연구 노트', slug: 'research-notes', intro: '연구 질문 하나를 놓고 정리한 노트.' },
  { name: '개발 기록', slug: 'dev-notes', intro: '만들면서 겪은 문제와 진행 기록.' },
  { name: '에세이', slug: 'essays', intro: '겪은 일에서 나온 판단과 생각.' },
  { name: '일상', slug: 'life', intro: '연구와 무관한 책, 여행, 리뷰.' },
] as const;

export type Kind = (typeof KINDS)[number];

// Every note type needs a kind: a missing one is a type error. 일상 comes from the theme, not from a type.
const KIND_OF_TYPE: Record<NoteType, Exclude<Kind['slug'], 'life'>> = {
  'Paper Review': 'paper-review',
  'Technical Deep Dive': 'concepts',
  'Research Note': 'research-notes',
  'Implementation Note': 'dev-notes',
  'Development Log': 'dev-notes',
  'Project Case Study': 'dev-notes',
  Essay: 'essays',
  'Research Journey': 'essays',
};

// Theme categories. The Korean names of all but the last three are shared with Deck labels, the Press mini
// app's themes and Threads topics, so a note's front matter uses the Korean name. The `life` themes exist only
// on this site. URLs use the English slug.
// docs/CONTENT-GUIDE.md ("테마") describes what each theme covers.
export const CATEGORIES = [
  { name: '3D 비전', slug: '3d-vision', life: false, intro: '3D 재구성, 공간 AI, 의료영상, 수술 내비게이션.' },
  { name: '로보틱스', slug: 'robotics', life: false, intro: '수술 로봇과 피지컬 AI.' },
  { name: 'AI 비서', slug: 'ai-assistant', life: false, intro: 'AI 비서 팀 운영, 에이전트, 개인 인프라, 도구, 개발 팁.' },
  { name: '대학원', slug: 'grad-school', life: false, intro: '대학원 진학과 연구자 커리어.' },
  { name: '영어', slug: 'english', life: false, intro: '영어 공부와 해외 커뮤니케이션.' },
  { name: '책', slug: 'books', life: true, intro: '읽은 책과 거기서 든 생각.' },
  { name: '여행', slug: 'travel', life: true, intro: '다녀온 곳의 기록.' },
  { name: '리뷰', slug: 'reviews', life: true, intro: '직접 써 보거나 겪은 물건, 앱, 영화, 음식점.' },
] as const satisfies readonly { name: string; slug: string; life: boolean; intro: string }[];

export type Category = (typeof CATEGORIES)[number];
export type CategoryName = Category['name'];

export const CATEGORY_NAMES = CATEGORIES.map((c) => c.name) as [CategoryName, ...CategoryName[]];

/** Korean theme name → URL slug. */
export const CATEGORY_SLUG = Object.fromEntries(CATEGORIES.map((c) => [c.name, c.slug])) as Record<
  CategoryName,
  Category['slug']
>;

export function categorySlug(name: CategoryName): string {
  return CATEGORY_SLUG[name];
}

export function categoryByName(name: CategoryName): Category {
  return CATEGORIES.find((c) => c.name === name)!;
}

/** Whether a theme is one of the 일상 themes. */
export function isLifeTheme(name: CategoryName): boolean {
  return categoryByName(name).life;
}

/** The kind of a note: 일상 for the 일상 themes, otherwise the kind of its type. */
export function kindOf({ type, category }: { type: NoteType; category: CategoryName }): Kind {
  const slug = isLifeTheme(category) ? 'life' : KIND_OF_TYPE[type];
  return KINDS.find((k) => k.slug === slug)!;
}

/** The themes that can appear under a kind. */
export function themesOf(kind: Kind): Category[] {
  return CATEGORIES.filter((c) => c.life === (kind.slug === 'life'));
}

/** Address of a theme's list, which holds notes of every kind. */
export function themePath(name: CategoryName): string {
  return `/category/${categorySlug(name)}/`;
}

/** Address of a kind's list, or of one theme within it. A 일상 theme has no address of its own under 일상. */
export function categoryPath(kind: Kind, theme?: CategoryName): string {
  if (!theme) return `/category/${kind.slug}/`;
  return kind.slug === 'life' ? themePath(theme) : `/category/${kind.slug}/${categorySlug(theme)}/`;
}

// Lookup key that ignores case and spaces, so "3D비전", "3d 비전" and "3d-vision" all match.
const key = (s: string) => s.normalize('NFC').toLowerCase().replace(/[\s_]+/g, '');
const LOOKUP = new Map<string, CategoryName>();
for (const c of CATEGORIES) {
  LOOKUP.set(key(c.name), c.name);
  LOOKUP.set(key(c.slug), c.name);
}

/**
 * Front matter preprocessor. Accepts the Korean theme name as the Press mini app exports it,
 * the English slug, or a one-item list, and returns the Korean name. Anything else is returned
 * unchanged so the schema rejects it with the list of allowed names.
 */
export function normalizeCategory(value: unknown): unknown {
  const v = Array.isArray(value) && value.length === 1 ? value[0] : value;
  if (typeof v !== 'string') return v;
  return LOOKUP.get(key(v)) ?? v.trim();
}
