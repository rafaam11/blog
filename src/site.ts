export const SITE = {
  title: 'Jinmin Kim',
  author: 'Jinmin Kim',
  /** Name and one-line introduction in the sidebar profile. */
  profileName: '김진민',
  bio: '의료영상·수술 내비게이션 소프트웨어를 개발하는 연구원',
  lang: 'ko',
  locale: 'ko_KR',
  timeZone: 'Asia/Seoul',
  tagline: 'Surgical Navigation · Spatial AI · 3D Vision · Registration · Robotics',
  description:
    'Surgical Navigation, Spatial AI, 3D Vision, Registration, Robotics 분야의 연구 노트와 논문 리뷰를 기록하는 블로그입니다.',
  links: [
    { label: 'GitHub', href: 'https://github.com/rafaam11' },
    { label: 'LinkedIn', href: 'https://kr.linkedin.com/in/rlawlsals' },
  ],
} as const;

export const MENU = [
  { label: '홈', path: '/' },
  { label: '전체 글', path: '/notes/' },
  { label: '시리즈', path: '/series/' },
  { label: '소개', path: '/about/' },
] as const;

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix a site-relative path ("/notes/") with the configured base ("/blog"). */
export function url(path: string): string {
  return base + (path.startsWith('/') ? path : '/' + path);
}
