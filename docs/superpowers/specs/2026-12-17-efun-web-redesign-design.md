# Efun.vn redesign — design

## Intent
Rebuild the Efun Corp corporate site (https://efun.vn) with a new UI and working features.
The current site is a Next.js template with dead `#` links, duplicated dummy testimonials and
placeholder pricing. The new site is **frontend only**: all dynamic content comes from the
`pm-news-cms` API. The key new feature is a **Careers (Tuyển dụng)** section.

## Goals
- 6 pages, Vietnamese UI: Home, About, Services, News (list + detail), Careers (list + detail), Contact.
- News and Careers come from `pm-news-cms`; everything else is static content in code.
- SEO: server-rendered HTML, per-page `<title>`/description/OG tags, sitemap.xml.
- Responsive (mobile first), accessible (semantic HTML, keyboard nav, alt text).

## Non-goals
- No admin/CMS, no database access, no auth/login, no comments.
- No online job application storage (no applications table exists).
- No contact form backend (no API for it).

## Anti-goals
- Any dead link or `#` placeholder in the shipped site.
- Client-only rendering of News/Careers (kills SEO).
- Hard-coding the API base URL or site id.

## Constraints
- Stack (decided by user): **TanStack** → TanStack Start (SSR, file-based routes via TanStack Router,
  server functions), TanStack Query for data, Tailwind CSS + shadcn/ui (same UI kit as `jx1-efun-client`).
- API: `pm-news-cms`, sandbox `https://pm-news-sandbox.efun.vn/api`. Public endpoints, no token.
  Scope: only articles and jobs.
- Efun Corp **`SITE_ID=5`** (user). Not listed in `/api/sites/active`; on sandbox it currently holds
  a few sample game articles and 0 categories — the user will add real articles later. Still read
  from env, never hard-coded.
- The jobs API exists but is not deployed yet → Careers runs on **mock data** behind a switch.

## Approaches considered
| | Approach | Trade-off |
|---|---|---|
| **Picked** | TanStack Start (SSR) + Query + Tailwind/shadcn | SEO + fresh data without rebuilds; needs a Node server |
| | TanStack Router SPA (Vite) | Simplest hosting; no SEO for news/jobs, needs CORS on the API |
| | Next.js App Router + ISR | Proposed first; user chose TanStack instead |

## API contract

### Articles (exists)
- `GET /articles?siteId&categorySlug&page&limit&sortBy&sortOrder` → list
- `GET /articles/{slug}?siteId` → detail
- `GET /categories?siteId` → article categories
- Envelope: `{ success, data: { data: T[], meta: { total, page, limit, totalPages } }, timestamp }`
  (detail: `{ success, data: T }`).
- List item: `id, title, slug, thumbnailUrl, excerpt, publishedAt, viewCount, isFeatured,
  author{fullName}, category{name,slug}, site{...}`. Detail adds `content` (HTML), `metaTitle`,
  `metaDesc`, `metaThumbnail`, `ogImageUrl`, `canonicalUrl` (all nullable; fall back to
  title/excerpt/thumbnailUrl).

### Games (exists)
- `GET /sites/active` → `{ success, data: Site[] }` (no pagination), **excluding `SITE_ID` (5 = Efun
  Corp itself)**. Site: `id, gameId, name, slug, domain, logoUrl, thumbnailUrl, description,
  linkAndroid, linkIos, linkPc, linkApk, fbFanpageUrl, youtubeUrl, tiktokUrl, zaloGroupUrl, orderIndex`.
- Sandbox data is dirty (`https:///jjj/android`, relative `/android`, `https://google.comaa`):
  render a link only if it is an absolute http(s) URL with a host; missing logo → initial on gradient.

### Jobs (mock until deployed; assumed shape, same conventions as articles)
- `GET /job-categories?siteId` → `{ id, name, slug, orderIndex }[]` (active only, sorted by orderIndex)
- `GET /job-positions?siteId&categorySlug&page&limit` → paginated envelope of positions
- `GET /job-positions/{slug}?siteId` → one position
- Position fields (camelCase of the DB table): `id, code, title, slug, quantity, salaryRange,
  experience, academicLevel, workingTime, location,
  employmentType: 'FULL_TIME'|'PART_TIME'|'CONTRACT'|'INTERNSHIP', description, requirements,
  benefits (HTML), deadlineAt, metaTitle, metaDesc, category{name,slug}`.
- Only active, non-expired positions are listed (filter client-side too if the API doesn't).
- When the real API lands, only the paths/field mapping in one module change.

### Config (env)
- `API_BASE_URL` — pm-news-cms base URL
- `SITE_ID` — Efun Corp site id (placeholder until the site is created in the CMS)
- `USE_MOCK_JOBS` — `true` → jobs read from local fixtures
- `HR_EMAIL` — target of the "Ứng tuyển" button

## Pages & routes
URLs keep the current site's paths so existing links/SEO survive.

| Route | Content | Data |
|---|---|---|
| `/` | Hero, 4 business lines (game, cloud, ads, AI), stats, latest 3 news, open jobs teaser, partners | static + API |
| `/about-us` | Story, mission, values | static |
| `/service` | Services detail; server plans only if real data is provided, else omitted | static |
| `/games` | Grid of published games: logo, name, description, "Trang chủ game" (domain) + Android/iOS/PC links | sites |
| `/news` | Category tabs + paginated grid (`?category=&page=`) | articles |
| `/news/$slug` | Article, related articles | articles |
| `/careers` | Job category filter + list cards (title, type, location, salary, quantity, deadline) | jobs |
| `/careers/$slug` | Job info table + Description / Requirements / Benefits + "Ứng tuyển" button | jobs |
| `/contact-us` | Address, hotline 1900 988961, email, embedded map | static |
| 404 / error | Friendly pages | — |

Careers card sketch:
```
[Tất cả] [Kỹ thuật] [Marketing] [Game]
┌──────────────────────────────────────────┐
│ Web Developer           Full-time · Hà Nội│
│ 15–25 triệu · SL: 2 · Hạn: 31/12/2026     │
└──────────────────────────────────────────┘
```

## Visual direction (user)
- **Reference:** https://vnggames.com/vi/ — bold uppercase display headings with small eyebrow
  labels, full-width hero carousel, alternating dark/light sections, stats row, partner logo
  marquee, news card grid (thumb + category tag + date), strong closing CTA band, dark footer.
  Take the structure and feel, not VNG's assets or copy.
- **Logos:** header uses the full lockup `.../logo_efun.png` (user). It is 852×610 with transparent
  padding; artwork bbox ≈ (78,210)–(778,398) → crop (or ask design for a trimmed file).
  Mark-only `.../logo.png` (600×600) for favicon / hero art.
- **Colors from the logo** (eyeballed; refine with an eyedropper):
  sky `#8DD6F5` → blue `#3FA9E0` → deep `#1B4BA0` (the mark's vertical gradient),
  wordmark blue `#0B72BD` as primary. Dark sections use a deep navy derived from `#1B4BA0`;
  the gradient is the signature accent (hero, CTA band, buttons).

## Design system
Source: ui-ux-pro-max ("Trust & Authority" landing pattern + Geometric/Tech typography), adapted to
the logo. Its default red palette and serif headings were rejected (off-brand).

**Tokens** (Tailwind theme / CSS vars; components never use raw hex)
| Token | Value | Use |
|---|---|---|
| `primary` | `#0B72BD` | buttons, links, active nav |
| `primary-foreground` | `#FFFFFF` | |
| `brand-sky` / `brand-blue` / `brand-deep` | `#8DD6F5` / `#3FA9E0` / `#1B4BA0` | gradient `--brand-gradient: linear-gradient(135deg, sky, blue, deep)` |
| `navy` (dark surface) | `#0A1A3A` | hero, stats band, CTA band, footer |
| `background` / `foreground` | `#FFFFFF` / `#0F172A` | light sections |
| `muted` / `muted-foreground` | `#F1F5F9` / `#475569` | alt sections, meta text (≥4.5:1) |
| `border` | `#E2E8F0` | cards, dividers |
On navy: text `#FFFFFF`, secondary `#CBD5E1`; `brand-sky` only for accents/eyebrows, never body text.

**Typography** — both have full Vietnamese diacritics:
- Headings: **Lexend** 600–800, uppercase for section titles (VNG feel, matches the rounded
  geometric wordmark). Eyebrow labels: Lexend 600, 12–14px, tracking-wide, `brand-blue`.
- Body: **Be Vietnam Pro** 400/500, 16px, line-height 1.6, article measure ≤ 72ch.
- Scale: 12 / 14 / 16 / 18 / 24 / 32 / 48 / 64 (hero, desktop).

**Style & effects**
- Light content pages + navy feature bands (not dark-only: news/job text reads best on white).
- Radius 12px cards / 9999px buttons; one shadow scale (sm cards, lg on hover).
- Motion 150–300ms ease-out, transform/opacity only; hero slides + logo marquee pause on hover and
  stop under `prefers-reduced-motion`.
- Icons: lucide-react only, no emoji.

**Section order (home)**: Hero carousel (mission + 4 business lines) → stats band (navy) →
business lines cards → latest news → open jobs teaser → partners marquee → CTA band (gradient) → footer.

**Must-haves**: skip-link, visible focus rings (`ring` = primary), 44px touch targets, alt text,
sequential headings, images with width/height (CLS), lazy-load below fold, active nav state,
responsive at 375 / 768 / 1024 / 1440, max content width 1280px.

## Footer (user, verbatim)
```
Phát hành bởi Efun Corp
Hotline: 1900 988961            → tel:1900988961
Email: support@efun.vn          → mailto:support@efun.vn
Người chịu trách nhiệm nội dung: Ông Nguyễn Văn Hiển
Địa chỉ: Số 10-16A8 làng Việt Kiều Châu Âu, phường Hà Đông, Tp Hà Nội
Điều khoản dịch vụ & Chính sách bảo mật
```
Same contact data is reused on `/contact-us`. "Điều khoản dịch vụ & Chính sách bảo mật" links to
a real page (URL from user, or a static page in this site) — never `#`.

## Decided by the user
- Frontend only; data from pm-news-cms; only articles and jobs.
- Jobs on mock data until the API is committed.
- TanStack stack.

## Builder's calls (flagged, change freely)
- `USE_MOCK_JOBS` is for dev only. A `CAREERS_ENABLED=false` mode for production before the jobs
  API ships: hide the nav link and home teaser, `/careers` shows "Hiện chưa có vị trí tuyển dụng",
  job URLs are left out of the sitemap.
- Terms & Privacy: a static `/terms` page with a content skeleton until real text/URL is given.
- News category tabs only render when the site has categories (siteId 5 has none yet).
- "Ứng tuyển" = `mailto:HR_EMAIL` with the job code/title in the subject (no apply API exists).
- Careers route is `/careers` (English, consistent with `/news`, `/about-us`).
- Static copy is taken from the current efun.vn, minus placeholders (duplicate testimonial,
  identical server plans, dead social links are removed unless real URLs are given).
- CMS HTML bodies are sanitized before rendering. Job `description`, `requirements`, `benefits`
  are all treated as HTML (longtext from a rich-text editor); mock fixtures use HTML too.
- No redirect map for old efun.vn article URLs: the 2024 posts are not in the CMS, so old
  `/news/<slug>` links 404 unless the same slug is re-created in the CMS.
- Empty states (no articles / no jobs) are first-class: friendly message, no broken sections;
  home teasers hide when their list is empty.
- Exact component layout within the visual direction, caching headers, deployment target.
