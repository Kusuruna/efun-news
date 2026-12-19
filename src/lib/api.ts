// All pm-news-cms calls run on the server (the API sends no CORS headers for browsers, and env stays private).
import { createServerFn } from '@tanstack/react-start'
import { notFound } from '@tanstack/react-router'
import type { Article, ArticleSummary, Category, Game, Job, JobCategory, Page } from './types'
import { clean } from './sanitize'

const env = () => ({
  base: (process.env.API_BASE_URL ?? '').replace(/\/$/, ''),
  siteId: Number(process.env.SITE_ID),
  careers: process.env.CAREERS_ENABLED !== 'false',
  hrEmail: process.env.HR_EMAIL ?? '',
  siteUrl: (process.env.SITE_URL ?? '').replace(/\/$/, ''),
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

const emptyPage = <T,>(limit: number): Page<T> => ({ data: [], meta: { total: 0, page: 1, limit, totalPages: 0 } })

export const getSiteConfig = createServerFn({ method: 'GET' }).handler(async () => {
  const { careers, hrEmail, siteUrl } = env()
  return { careers, hrEmail, siteUrl }
})

// Every public URL for sitemap.xml (server-only; called from the /sitemap.xml route).
export async function sitemapEntries(): Promise<{ path: string; lastmod?: string }[]> {
  const { careers } = env()
  const pages = ['/', '/about-us', '/news', '/games', '/contact-us', ...(careers ? ['/careers'] : [])].map((path) => ({ path }))
  const articles: ArticleSummary[] = []
  // ponytail: 50 pages × 100 caps it at 5k articles; split into a sitemap index past that
  for (let page = 1; page <= 50; page++) {
    const res = await get<Page<ArticleSummary>>('/articles', { page, limit: 100, status: 'PUBLISHED' })
    articles.push(...(res?.data ?? []))
    if (!res || page >= res.meta.totalPages) break
  }
  const jobs = careers ? ((await get<Page<Job>>('/recruitment/positions', { limit: 100 }))?.data ?? []).filter(isOpen) : []
  return [
    ...pages,
    ...articles.map((a) => ({ path: a.slug === LEGAL_SLUG ? '/privacy-policy' : `/news/${encodeURIComponent(a.slug)}`, lastmod: a.publishedAt })),
    ...jobs.map((j) => ({ path: `/careers/${encodeURIComponent(j.slug)}` })),
  ]
}

export const LEGAL_SLUG = 'privacy-policy'

export const getArticles = createServerFn({ method: 'GET' })
  .validator((d: { page?: number; limit?: number; category?: string }) => d)
  .handler(async ({ data }) => {
    const limit = data.limit ?? 9
    const res =
      (await get<Page<ArticleSummary>>('/articles', { page: data.page ?? 1, limit, categorySlug: data.category, status: 'PUBLISHED' })) ??
      emptyPage<ArticleSummary>(limit)
    // legal page is a CMS article but not news. ponytail: a page holding it shows one card fewer; move it to its own
    // CMS category and filter by category instead if that bothers anyone.
    return { ...res, data: res.data.filter((a) => a.slug !== LEGAL_SLUG) }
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

// no deadline = open until the CMS unpublishes it
const isOpen = (j: Job) => !j.deadlineAt || new Date(j.deadlineAt).getTime() >= Date.now()

export const getJobCategories = createServerFn({ method: 'GET' }).handler(async (): Promise<JobCategory[]> => {
  if (!env().careers) return []
  const cats = (await get<JobCategory[]>('/recruitment/categories')) ?? []
  return [...cats].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
})

export const getJobs = createServerFn({ method: 'GET' })
  .validator((d: { category?: string }) => d)
  .handler(async ({ data }): Promise<Job[]> => {
    if (!env().careers) return []
    const jobs = (await get<Page<Job>>('/recruitment/positions', { categorySlug: data.category, limit: 100 }))?.data ?? []
    return jobs.filter(isOpen)
  })

export const getJob = createServerFn({ method: 'GET' })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    if (!env().careers) throw notFound()
    const j = await get<Job>(`/recruitment/positions/${encodeURIComponent(slug)}`)
    if (!j) throw notFound()
    return { ...j, description: clean(j.description), requirements: clean(j.requirements), benefits: clean(j.benefits), isOpen: isOpen(j) }
  })
