# 새 글 작성 방법

이 저장소는 [Astro](https://astro.build/)로 만든 정적 사이트다. 글은 마크다운 파일이고, 빌드할 때 front matter를 검사한다.

작업 범위와 승인 규칙은 `AGENTS.md`, 글 유형과 문체는 `docs/CONTENT-GUIDE.md`, 발행 절차는 `docs/PUBLISHING.md`를 본다.

## 파일 위치

글 한 편에 폴더 하나를 쓴다. 폴더 이름이 글 주소가 된다.

```
src/content/notes/<slug>/index.md
src/content/notes/<slug>/그림.svg
```

예: `src/content/notes/depth-estimation-notes/index.md`는 `/blog/posts/depth-estimation-notes/`로 발행된다.

- slug는 영문 소문자, 숫자, 하이픈만 쓴다.
- 발행한 글의 폴더 이름은 바꾸지 않는다. 바꾸면 주소가 바뀐다.

## Front Matter (YAML)

```yaml
---
title: 글 제목
date: YYYY-MM-DD HH:MM:SS +0900
type: Research Note
category: 3D 비전
tags: [태그1, 태그2]
series: 시리즈 이름
seriesOrder: 1
math: false
draft: true
---
```

| 필드 | 필수 | 설명 |
|---|---|---|
| `title` | 예 | 글 제목 |
| `date` | 예 | 발행 시각. `+0900`을 붙인다. 비공개 글은 쓴 날을 적어 두고, 공개할 때 그날로 고친다 |
| `type` | 예 | 글 유형. 아래 여덟 가지 가운데 하나 |
| `category` | 예 | 테마. 아래 여덟 가지 가운데 하나를 한국어 이름으로 적는다 |
| `tags` | 아니오 | 태그 목록. 태그 주소는 소문자로 바뀐다(`3D-Vision`은 `/tags/3d-vision/`) |
| `series` | 아니오 | 시리즈 이름. 시리즈에 속한 글에만 적는다 |
| `seriesOrder` | 아니오 | 시리즈 안의 순서. 1부터 시작한다 |
| `math` | 아니오 | `true`이면 수식 스타일(KaTeX)을 불러온다. 수식이 있는 글에만 켠다 |
| `paper` | Paper Review만 예 | 원논문 정보. `title`, `authors`(한 명 이상의 목록), `venue`, `year`(정수), `url`(http 또는 https)을 모두 적는다. Paper Review에 빠뜨리면 비공개 글이어도 빌드가 실패한다. 글 위의 상자에 나온다 |
| `tldr` | 아니오 | 논문이 말한 핵심을 한 줄씩 적는 목록. 내 해석은 본문에 쓴다. 글 위의 상자에 나오고 검색에 쓴다 |
| `description` | 아니오 | 글 목록, 검색 결과, 공유 미리보기에 쓰는 한두 문장. 없으면 목록에서는 빠지고, 검색과 공유에는 사이트 설명을 쓴다 |
| `draft` | 아니오 | `true`이면 비공개다. 목록, 시리즈, 태그, RSS, 검색 색인, 주소 모두 배포본에서 빠지고 `npm run dev`에서만 보인다. 새 글은 `true`로 시작한다 |

논문 리뷰는 여기에 `paper`와 `tldr`을 더한다.

```yaml
type: Paper Review
paper:
  title: 원논문 제목
  authors: [저자1, 저자2]
  venue: ICCV
  year: 2025
  url: https://doi.org/...
tldr:
  - 핵심 한 줄
```

제목에 `: `가 있으면 따옴표로 감싼다.

`type`에 쓸 수 있는 값: `Research Note`, `Paper Review`, `Technical Deep Dive`, `Implementation Note`, `Development Log`, `Research Journey`, `Project Case Study`, `Essay`. 뜻은 `docs/CONTENT-GUIDE.md`에 있다.

## 비공개에서 공개로

1. `draft: true` 줄을 지우고 `date`를 공개하는 날로 고친다.
2. `npm run build`와 `npm run check:links`를 돌린다. 공개 글이 비공개 글을 링크하면 끊긴 링크로 잡힌다.
3. `main`에 push하면 공개된다.

`draft: true`는 사이트에서만 숨긴다. 이 레포는 공개 레포라서 push한 비공개 글의 원고는 GitHub에서 읽을 수 있다. 절차는 `docs/PUBLISHING.md`에 있다.

## 테마 (`category`)

| 한국어 이름 (front matter 값) | 주제별 목록 주소 |
|---|---|
| `3D 비전` | `/category/3d-vision/` |
| `로보틱스` | `/category/robotics/` |
| `AI 비서` | `/category/ai-assistant/` |
| `대학원` | `/category/grad-school/` |
| `영어` | `/category/english/` |
| `책` | `/category/books/` |
| `여행` | `/category/travel/` |
| `리뷰` | `/category/reviews/` |

## 분류

글은 종류 > 테마 두 단계로 나뉜다. 종류는 적지 않는다. `category`가 일상 테마(책, 여행, 리뷰)면 `일상`이고, 아니면 `type`을 따라 정해진다.

| 종류 | 주소 | `type` |
|---|---|---|
| 논문 리뷰 | `/category/paper-review/` | `Paper Review` |
| 개념 정리 | `/category/concepts/` | `Technical Deep Dive` |
| 연구 노트 | `/category/research-notes/` | `Research Note` |
| 개발 기록 | `/category/dev-notes/` | `Implementation Note`, `Development Log`, `Project Case Study` |
| 에세이 | `/category/essays/` | `Essay`, `Research Journey` |
| 일상 | `/category/life/` | 일상 테마의 모든 글 |

| 목록 | 주소 |
|---|---|
| 종류 안의 테마 | `/category/<종류>/<테마>/` (글이 있을 때만 생긴다) |
| 일상 안의 테마 | `/category/<테마>/` |
| 종류를 가리지 않는 테마 | `/category/<테마>/` |
| 2쪽 이후 | `/notes/2/`, `/category/concepts/2/`처럼 목록 주소 뒤에 번호. 한 쪽은 10편이다 |

예전의 `/category/research/`와 `/category/log/`는 `/category/`로 넘긴다.

- 일상 글은 홈과 사이드바의 최근 글, RSS에 나오지 않는다. `/notes/`와 분류 페이지에는 나온다.
- 한국어 이름이 정본이다. bolt Press가 내보내는 md의 `category`도 이 이름을 쓴다.
- 띄어쓰기와 대소문자가 달라도(`AI비서`, `3d 비전`), 영어 slug를 적어도(`grad-school`), 한 칸짜리 목록(`[영어]`)이어도 빌드가 한국어 이름으로 바꿔 받는다.
- 이름과 slug의 대응은 `src/data/categories.ts`에 있다. 테마 설명은 `docs/CONTENT-GUIDE.md`에 있다.

표에 없는 값을 `type`이나 `category`에 쓰거나, 테마를 두 개 이상 적거나, 필수 필드를 빠뜨리면 빌드가 실패한다.

## 시리즈

`series`와 `seriesOrder`를 적으면 시리즈 페이지와 글 위의 시리즈 상자에 자동으로 들어간다.

아직 쓰지 않은 편을 "준비 중"으로 보여 주려면 `src/data/series.ts`의 `planned`에 순번과 제목을 적는다. 그 편을 발행하면 글이 자리를 대신한다.

## 그림

그림은 글과 같은 폴더에 두고 상대 경로로 가리킨다.

```markdown
![대체 텍스트](./그림.svg)

*그림. 설명 문장.*
```

- 그림 바로 다음 문단을 기울임 한 줄로 쓰면 그림 설명으로 표시된다.
- 대체 텍스트는 빠뜨리지 않는다.
- 남의 그림을 쓰면 설명에 출처와 사용 조건을 적는다.
- 글 목록의 썸네일은 본문에서 자동으로 고른다. 첫 번째 webp, png, jpg를 쓰고, 없으면 첫 번째 SVG를 쓴다. 그림이 없으면 썸네일 없이 나온다. 위처럼 `./`로 시작하는 경로만 찾는다.

### 3D 그림

정지 그림을 `fig3d` 상자로 감싸고 장면 이름을 적는다. 상자 안팎의 빈 줄을 지우면 그림이 나오지 않는다.

```markdown
<div class="fig3d" data-scene="frame-chain">

![대체 텍스트](./frame-chain.webp)

</div>

*그림. 설명 문장.*
```

- 장면은 `src/figures3d/scenes/`에 파일 하나로 만들고 `src/figures3d/index.ts`의 `SCENES`에 이름을 올린다.
- 정지 그림은 장면의 처음 상태를 2배 해상도로 캡처한 것이다. 장면을 고치면 `npm run dev`를 켠 채 `node scripts/capture-figures.mjs http://localhost:4321/blog <장면 이름>`으로 다시 찍는다. 장면 이름을 빼면 모두 찍는다.
- three.js는 독자가 그림 근처까지 내려왔을 때만 받는다. 3D 그림이 없는 글은 받지 않는다.
- 쓰는 기준은 `docs/DESIGN.md`의 "3D 그림"을 본다.

## 수식과 코드

- 수식: 인라인은 `$ ... $`, 블록은 앞뒤에 빈 줄을 두고 `$$ ... $$`. front matter에 `math: true`가 필요하다.
- 코드: 언어 이름을 붙인 코드 fence를 쓴다.
- Mermaid는 지원하지 않는다. 도식은 SVG로 그려서 넣는다.

## 참고문헌

글 끝에 `## 참고문헌` 제목과 번호 목록을 둔다. 본문에서는 `[1]`처럼 번호로 가리킨다.

## 로컬 미리보기

Node 22.23.4 이상이 필요하다.

```bash
npm install
npm run dev
```

브라우저: http://localhost:4321/blog/

올리기 전에 배포와 같은 검사를 돌린다.

```bash
npm run check
npm test
npm run build
npm run check:links
```
