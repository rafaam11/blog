// Themes sit under three groups. A note's front matter names only the theme; the group follows from it.
// Groups and themes share the /category/<slug>/ address space, so slugs must be unique across both.
export const GROUPS = [
  { name: '연구', slug: 'research', intro: '3D 비전과 로보틱스에서 다루는 연구 주제.' },
  { name: '기록', slug: 'log', intro: '일하고 공부하며 남긴 기록과 생각.' },
  { name: '일상', slug: 'life', intro: '연구와 무관한 책, 여행, 리뷰.' },
] as const;

export type Group = (typeof GROUPS)[number];
export type GroupName = Group['name'];

// Theme categories. The Korean names of the 연구 and 기록 themes are shared with Deck labels, the Press
// mini app's themes and Threads topics, so a note's front matter uses the Korean name. The 일상 themes
// exist only on this site. URLs use the English slug.
// docs/CONTENT-GUIDE.md ("테마") describes what each theme covers.
export const CATEGORIES = [
  { name: '3D 비전', slug: '3d-vision', group: '연구', intro: '3D 재구성, 공간 AI, 의료영상, 수술 내비게이션.' },
  { name: '로보틱스', slug: 'robotics', group: '연구', intro: '수술 로봇과 피지컬 AI.' },
  { name: 'AI 비서', slug: 'ai-assistant', group: '기록', intro: 'AI 비서 팀 운영, 에이전트, 개인 인프라, 도구, 개발 팁.' },
  { name: '대학원', slug: 'grad-school', group: '기록', intro: '대학원 진학과 연구자 커리어.' },
  { name: '영어', slug: 'english', group: '기록', intro: '영어 공부와 해외 커뮤니케이션.' },
  { name: '책', slug: 'books', group: '일상', intro: '읽은 책과 거기서 든 생각.' },
  { name: '여행', slug: 'travel', group: '일상', intro: '다녀온 곳의 기록.' },
  { name: '리뷰', slug: 'reviews', group: '일상', intro: '직접 써 보거나 겪은 물건, 앱, 영화, 음식점.' },
] as const satisfies readonly { name: string; slug: string; group: GroupName; intro: string }[];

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

/** The group a theme belongs to. */
export function groupOf(name: CategoryName): Group {
  const { group } = categoryByName(name);
  return GROUPS.find((g) => g.name === group)!;
}

export function categoriesIn(group: GroupName): Category[] {
  return CATEGORIES.filter((c) => c.group === group);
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
