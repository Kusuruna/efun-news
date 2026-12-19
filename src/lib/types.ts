export type Page<T> = { data: T[]; meta: { total: number; page: number; limit: number; totalPages: number } }

export type Category = { id?: number; name: string; slug: string }

export type ArticleSummary = {
  id: number
  title: string
  slug: string
  thumbnailUrl: string | null
  excerpt: string | null
  publishedAt: string
  category: Category | null
}

export type Article = ArticleSummary & {
  content: string
  metaTitle: string | null
  metaDesc: string | null
  ogImageUrl: string | null
  author: { fullName: string } | null
}

export type Game = {
  id: number
  name: string
  slug: string
  domain: string | null
  logoUrl: string | null
  thumbnailUrl: string | null
  metaThumbnail: string | null
  description: string | null
  linkAndroid: string | null
  linkIos: string | null
  linkPc: string | null
}

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP'

export type JobCategory = { id: number; name: string; slug: string; orderIndex?: number }

export type Job = {
  id: number
  code: string
  title: string
  slug: string
  quantity: number
  salaryRange: string
  experience: string
  academicLevel: string
  workingTime: string
  location: string
  employmentType: EmploymentType
  description: string
  requirements: string
  benefits: string
  deadlineAt: string
  metaTitle: string | null
  metaDesc: string | null
  category: Pick<JobCategory, 'name' | 'slug'>
}
