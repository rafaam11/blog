// Theme categories. The Korean names are shared with Deck labels, the Press mini app's themes and
// Threads topics, so a note's front matter uses the Korean name. URLs use the English slug.
// docs/CONTENT-GUIDE.md ("테마") describes what each theme covers.
export const CATEGORIES = [
  { name: '3D 비전', slug: '3d-vision', intro: '3D 재구성, 공간 AI, 의료영상, 수술 내비게이션.' },
  { name: '로보틱스', slug: 'robotics', intro: '수술 로봇과 피지컬 AI.' },
  { name: 'AI 비서', slug: 'ai-assistant', intro: 'AI 비서 팀 운영, 에이전트, 개인 인프라, 도구, 개발 팁.' },
  { name: '대학원', slug: 'grad-school', intro: '대학원 진학과 연구자 커리어.' },
  { name: '영어', slug: 'english', intro: '영어 공부와 해외 커뮤니케이션.' },
] as const;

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
