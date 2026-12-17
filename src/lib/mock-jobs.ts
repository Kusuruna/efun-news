// ponytail: mock until the pm-news-cms jobs API is deployed (USE_MOCK_JOBS=true). Delete when it lands.
import type { Job, JobCategory } from './types'

export const mockJobCategories: JobCategory[] = [
  { id: 1, name: 'Kỹ thuật', slug: 'ky-thuat', orderIndex: 1 },
  { id: 2, name: 'Game', slug: 'game', orderIndex: 2 },
  { id: 3, name: 'Marketing', slug: 'marketing', orderIndex: 3 },
]

const common = {
  academicLevel: 'Cao đẳng / Đại học',
  workingTime: 'Thứ 2 – Thứ 6, 8:30 – 17:30',
  location: 'Hà Đông, Hà Nội',
  benefits:
    '<ul><li>Lương tháng 13, thưởng theo hiệu quả dự án</li><li>BHXH, BHYT đầy đủ theo luật</li><li>Review lương 2 lần/năm</li><li>Du lịch, team building hằng năm</li></ul>',
  metaTitle: null,
  metaDesc: null,
}

export const mockJobs: Job[] = [
  {
    ...common,
    id: 1,
    code: 'EF-WEB-01',
    title: 'Web Developer (ReactJS)',
    slug: 'web-developer-reactjs',
    quantity: 2,
    salaryRange: '15 – 25 triệu',
    experience: 'Từ 2 năm',
    employmentType: 'FULL_TIME',
    description:
      '<p>Phát triển website tin tức và cổng game cho các sản phẩm của Efun.</p><ul><li>Xây dựng giao diện với React, TanStack</li><li>Tích hợp API từ hệ thống CMS</li><li>Tối ưu hiệu năng, SEO</li></ul>',
    requirements: '<ul><li>Thành thạo React, TypeScript</li><li>Hiểu SSR, SEO cơ bản</li><li>Có tinh thần tự học</li></ul>',
    deadlineAt: '2026-12-31T16:59:59.000Z',
    category: { name: 'Kỹ thuật', slug: 'ky-thuat' },
  },
  {
    ...common,
    id: 2,
    code: 'EF-GO-02',
    title: 'Game Operator',
    slug: 'game-operator',
    quantity: 3,
    salaryRange: 'Thỏa thuận',
    experience: 'Từ 1 năm',
    employmentType: 'FULL_TIME',
    description: '<p>Vận hành sự kiện, theo dõi số liệu và chăm sóc cộng đồng cho các tựa game MMORPG.</p>',
    requirements: '<ul><li>Đam mê game nhập vai</li><li>Kỹ năng phân tích số liệu</li></ul>',
    deadlineAt: '2027-01-15T16:59:59.000Z',
    category: { name: 'Game', slug: 'game' },
  },
  {
    ...common,
    id: 3,
    code: 'EF-MKT-03',
    title: 'Thực tập sinh Performance Marketing',
    slug: 'thuc-tap-sinh-performance-marketing',
    quantity: 2,
    salaryRange: '3 – 5 triệu',
    experience: 'Không yêu cầu',
    academicLevel: 'Sinh viên năm 3, 4',
    employmentType: 'INTERNSHIP',
    description: '<p>Hỗ trợ triển khai chiến dịch quảng cáo Google, Facebook, TikTok cho game.</p>',
    requirements: '<ul><li>Sinh viên Marketing, Thương mại điện tử</li><li>Nhanh nhạy với xu hướng</li></ul>',
    deadlineAt: '2027-01-20T16:59:59.000Z',
    category: { name: 'Marketing', slug: 'marketing' },
  },
]
