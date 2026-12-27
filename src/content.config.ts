import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORY_NAMES, NOTE_TYPES, normalizeCategory } from './data/categories';

const filled = z.string().trim().min(1);

// 원논문 서지 정보. Paper Review 글에는 반드시 있어야 한다.
const paper = z.object({
  title: filled,
  authors: z.array(filled).min(1),
  venue: filled,
  year: z.number().int(),
  url: z
    .url({ protocol: /^https?$/, abort: true, error: 'paper.url은 http:// 또는 https://로 시작하는 주소를 적는다.' })
    .regex(/^https?:\/\//i, 'paper.url은 http:// 또는 https://로 시작하는 주소를 적는다.'),
});

const notes = defineCollection({
  // One folder per note: src/content/notes/<slug>/index.md. The folder name is the URL slug.
  loader: glob({
    pattern: '*/index.md',
    base: './src/content/notes',
    generateId: ({ entry }) => entry.replace(/\/index\.md$/, ''),
  }),
  schema: z
    .object({
      title: z.string(),
      date: z.coerce.date(),
      type: z.enum(NOTE_TYPES),
      // One of the themes in src/data/categories.ts. The Korean name is the canonical value.
      category: z.preprocess(normalizeCategory, z.enum(CATEGORY_NAMES)),
      tags: z.array(z.string()).default([]),
      series: z.string().optional(),
      seriesOrder: z.number().int().positive().optional(),
      math: z.boolean().default(false),
      description: z.string().optional(),
      draft: z.boolean().default(false),
      paper: paper.optional(),
      // 논문이 말한 핵심. 내 해석은 본문에 쓴다.
      tldr: z.array(filled).optional(),
    })
    // draft도 같이 검사한다.
    .superRefine((data, ctx) => {
      if (data.type === 'Paper Review' && !data.paper) {
        ctx.addIssue({
          code: 'custom',
          path: ['paper'],
          message:
            'Paper Review 글에는 front matter에 paper를 적어야 한다. 그 아래에 title(원논문 제목), authors(저자 목록), ' +
            'venue(학회나 저널), year(발표 연도), url(논문의 http/https 링크)을 모두 적는다. 형식은 POSTING.md에 있다.',
        });
      }
    }),
});

export const collections = { notes };
