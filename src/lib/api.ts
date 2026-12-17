// All pm-news-cms calls run on the server (the API sends no CORS headers for browsers, and env stays private).
import { createServerFn } from '@tanstack/react-start'
import { notFound } from '@tanstack/react-router'
import sanitizeHtml from 'sanitize-html'
import type { Article, ArticleSummary, Category, Game, Job, JobCategory, Page } from './types'
import { mockJobCategories, mockJobs } from './mock-jobs'

const env = () => ({
  base: (process.env.API_BASE_URL ?? '').replace(/\/$/, ''),
  siteId: Number(process.env.SITE_ID),
  mockJobs: process.env.USE_MOCK_JOBS === 'true',
  careers: process.env.CAREERS_ENABLED !== 'false',
  hrEmail: process.env.HR_EMAIL ?? '',
})

async function get<T>(path: string, query: Record<string, string | number | undefined> = {}): Promise<T | null> {
  const { base, siteId } = env()
  const url = new URL(base + path)
  for (const [k, v] of Object.entries({ siteId, ...query })) if (v !== undefined && String(v) !== '') url.searchParams.set(k, String(v))
  const res = await fetch(url, { headers: { 'X-Site-ID': String(siteId) } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`pm-news-cms ${res.status} ${url.pathname}`)
  return ((await res.json()) as { data: T }).data
}

const clean = (html: string | null | undefined) =>
  sanitizeHtml(html ?? '', {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'figure', 'figcaption', 'iframe']),
    allowedAttributes: { ...sanitizeHtml.defaults.allowedAttributes, '*': ['style'], iframe: ['src', 'width', 'height', 'allowfullscreen'] },
    allowedIframeHostnames: ['www.youtube.com', 'www.facebook.com'],
    // whitelist inline styles: no position/z-index/inset → CMS HTML can't overlay the page (UI redress)
    allowedStyles: {
      '*': {
        'text-align': [/^(left|right|center|justify)$/],
        color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
        'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
        'font-weight': [/^(normal|bold|[1-9]00)$/],
        'font-style': [/^(normal|italic)$/],
        'text-decoration': [/^(none|underline|line-through)$/],
        width: [/^\d+(px|%)$/],
        height: [/^\d+(px|%)$/],
      },
    },
  })

const emptyPage = <T,>(limit: number): Page<T> => ({ data: [], meta: { total: 0, page: 1, limit, totalPages: 0 } })

export const getSiteConfig = createServerFn({ method: 'GET' }).handler(async () => {
  const { careers, hrEmail } = env()
  return { careers, hrEmail }
})

export const getArticles = createServerFn({ method: 'GET' })
  .validator((d: { page?: number; limit?: number; category?: string }) => d)
  .handler(async ({ data }) => {
    const limit = data.limit ?? 9
    return (
      (await get<Page<ArticleSummary>>('/articles', { page: data.page ?? 1, limit, categorySlug: data.category, status: 'PUBLISHED' })) ??
      emptyPage<ArticleSummary>(limit)
    )
  })

export const getArticle = createServerFn({ method: 'GET' })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const a = await get<Article>(`/articles/${encodeURIComponent(slug)}`)
    if (!a) throw notFound()
    return { ...a, content: clean(a.content) }
  })

export const getCategories = createServerFn({ method: 'GET' }).handler(async () => {
  return (await get<Page<Category>>('/categories', { limit: 50 }))?.data ?? []
})

export const getGames =createServerFn({ method: 'GET' }).handler(async () => {
  const sites = (await get<Game[]>('/sites/active')) ?? []
  return sites.filter((s) => s.id !== env().siteId) // siteId 5 = Efun Corp itself
})

const isOpen = (j: Job) => new Date(j.deadlineAt).getTime() >= Date.now()

export const getJobCategories = createServerFn({ method: 'GET' }).handler(async (): Promise<JobCategory[]> => {
  const { mockJobs: mock, careers } = env()
  if (!careers) return []
  const cats = mock ? mockJobCategories : ((await get<JobCategory[]>('/job-categories')) ?? [])
  return [...cats].sort((a, b) => a.orderIndex - b.orderIndex)
})

export const getJobs = createServerFn({ method: 'GET' })
  .validator((d: { category?: string }) => d)
  .handler(async ({ data }): Promise<Job[]> => {
    const { mockJobs: mock, careers } = env()
    if (!careers) return []
    const jobs = mock ? mockJobs : ((await get<Page<Job>>('/job-positions', { categorySlug: data.category, limit: 100 }))?.data ?? [])
    return jobs.filter((j) => isOpen(j) && (!data.category || j.category.slug === data.category))
  })

export const getJob = createServerFn({ method: 'GET' })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const { mockJobs: mock, careers } = env()
    if (!careers) throw notFound()
    const j = mock ? mockJobs.find((x) => x.slug === slug) : await get<Job>(`/job-positions/${encodeURIComponent(slug)}`)
    if (!j) throw notFound()
    return { ...j, description: clean(j.description), requirements: clean(j.requirements), benefits: clean(j.benefits), isOpen: isOpen(j) }
  })
