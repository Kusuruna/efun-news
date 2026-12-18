import { Link, createFileRoute, useLoaderData } from '@tanstack/react-router'
import { MapPin } from 'lucide-react'
import { Heading, btnPrimary } from '~/components/ui'
import { CONTACT } from '~/components/layout'
import { getGames } from '~/lib/api'
import { PHOTOS, SERVICES, STATS } from '~/lib/content'
import { safeUrl } from '~/lib/format'

export const Route = createFileRoute('/about-us')({
  loader: async () => ({ games: await getGames().catch(() => []) }),
  head: () => ({
    meta: [
      { title: 'Về chúng tôi — Efun Corp' },
      { name: 'description', content: 'EFUN CORP: nơi ký ức thanh xuân hồi sinh bằng tư duy bứt phá. Từ năm 2019, đưa trọn vẹn tinh hoa game PC kinh điển lên nền tảng di động.' },
    ],
  }),
  component: About,
})

// Layout follows the big publishers' "about" pages (who we are → mission → DNA → products → people → vision).
// The long-form story lives on the homepage; copy here is Efun's story, condensed.
const FACTS = [['2019', 'Thành lập'], ['Hà Nội', 'Trụ sở'], ...STATS.map(([k, v]) => [v, k] as const)] as const

const DNA = [
  { title: 'Crazy Thinking', text: 'Dám nghĩ khác và làm thật. Công nghệ không khô khan: nó là chất xúc tác biến ý tưởng táo bạo nhất thành những thế giới sống động.', tags: ['Sáng tạo', 'Bứt phá', 'Làm thật'] },
  { title: 'Người chơi thật là kim chỉ nam', text: 'Mỗi sản phẩm là một "tấm vé trở về", chăm chút tỉ mỉ từ đồ họa, lối chơi đến nhịp đập cộng đồng.', tags: ['Trải nghiệm', 'Công bằng', 'Nguyên bản'] },
  { title: 'Tình huynh đệ', text: 'Từ bang hội trong game đến những buổi offline ngoài đời: gắn kết hàng triệu trái tim chung nhịp đam mê.', tags: ['Gắn kết', 'Cộng đồng', 'Bền vững'] },
]

// Flagship titles. Copy is static; key art / logo / link come from the games API, matched by name so it survives
// id differences between sandbox and prod. ponytail: name match; add a "featured" flag in the CMS if titles get renamed.
const HITS = [
  {
    match: /võ lâm truyền kỳ 1|jx1/i,
    name: 'JX1 Efunvn Mobile',
    tag: 'Võ lâm tái hiện',
    text: 'Tái hiện thế giới võ lâm kinh điển trên di động: môn phái, bang hội, những trận Hoa Sơn Luận Kiếm làm nên tuổi thanh xuân của thế hệ game thủ Việt đời đầu.',
    event: 'Hoa Sơn Luận Kiếm',
  },
  {
    match: /^chinh đồ origin/i,
    name: 'Chinh Đồ Origin',
    tag: 'Quốc chiến hồi sinh',
    text: 'Hồi sinh chiến trường quốc chiến rực lửa, tái hiện nguyên bản trên mobile. Tình anh em từ chiến trường bước ra đời thực tại Big Offline Quần Anh Hội Tụ.',
    event: 'Quần Anh Hội Tụ',
  },
]

const chip = 'inline-flex h-10 items-center rounded-full border px-4 text-sm font-semibold transition'

function About() {
  const { games } = Route.useLoaderData()
  const { careers } = useLoaderData({ from: '__root__' })
  return (
    <>
      {/* Who we are: poster hero over a real community photo */}
      <section className="relative overflow-hidden bg-navy pt-16 text-white">
        <img src={PHOTOS[0].src} alt="" className="absolute inset-0 h-full w-full object-cover opacity-60" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy via-navy/80 to-navy/10" />
        <div className="relative mx-auto max-w-site px-4 py-28 md:px-8 md:py-40">
          <Heading eyebrow="Về chúng tôi" title={<span className="block text-5xl md:text-8xl">Chúng tôi là <span className="text-brand">EFUN</span></span>} dark as="h1" />
          <p className="mt-6 max-w-2xl text-xl text-slate-200 md:text-2xl">Nơi ký ức thanh xuân hồi sinh bằng tư duy bứt phá.</p>
          <dl className="mt-12 grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-5">
            {FACTS.map(([v, k]) => (
              <div key={k} className="border-l-2 border-sky/40 pl-4">
                <dd className="font-display text-2xl font-bold tabular-nums text-sky md:text-3xl">{v}</dd>
                <dt className="text-sm text-slate-400">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Mission: one big statement, the origin in two short paragraphs */}
      <section className="mx-auto max-w-site px-4 py-24 md:px-8">
        <p className="eyebrow text-blue">Sứ mệnh</p>
        <blockquote className="reveal mt-4 max-w-5xl font-display text-2xl leading-snug font-bold md:text-4xl">
          Dùng công nghệ hiện đại để <span className="text-brand">đánh thức những huyền thoại kinh điển</span>, đưa trọn vẹn tinh hoa game PC lên nền tảng di động.
        </blockquote>
        <div className="reveal-kids mt-12 grid gap-8 text-slate-600 md:grid-cols-2">
          <p>Mọi hành trình lớn đều bắt đầu từ một niềm đam mê thuần khiết. Với EFUN, ngọn lửa ấy được thắp lên từ chính những đêm thức trắng cùng anh em bang hội của thế hệ game thủ Việt đời đầu.</p>
          <p>Năm 2019, Công ty Cổ phần EFUN ra đời tại Hà Nội, cho thế hệ 8x, 9x vẫn đau đáu tìm lại cảm giác nguyên bản của những tượng đài kiếm hiệp, nhập vai một thời: tình huynh đệ, sự công bằng và những trận công thành rực lửa.</p>
        </div>
      </section>

      {/* Flagship hits */}
      <section className="bg-slate-50 py-24">
        <div className="mx-auto max-w-site px-4 md:px-8">
          <Heading eyebrow="Dấu ấn" title="Những tựa game triệu người chơi" />
          <ul className="reveal-kids mt-12 grid gap-6 md:grid-cols-2">
            {HITS.map((h) => {
              const g = games.find((x) => h.match.test(x.name))
              const art = safeUrl(g?.thumbnailUrl) ?? PHOTOS.find((p) => p.caption === h.event)!.src
              const site = safeUrl(g?.domain)
              return (
                <li key={h.name} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                  <div className="relative aspect-video overflow-hidden bg-brand">
                    <img src={art} alt="" loading="lazy" className="h-full w-full object-cover" />
                    <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-navy/80 to-transparent" />
                    <span className="absolute bottom-4 left-4 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold text-white backdrop-blur">{h.tag}</span>
                  </div>
                  <div className="p-6 md:p-8">
                    <div className="flex items-center gap-4">
                      {g?.logoUrl && <img src={g.logoUrl} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 rounded-xl object-cover" />}
                      <h3 className="font-display text-2xl font-bold">{h.name}</h3>
                    </div>
                    <p className="mt-4 text-slate-600">{h.text}</p>
                    {site && (
                      <a href={site} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex h-11 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline">
                        Trang chủ game ↗<span className="sr-only"> (mở tab mới)</span>
                      </a>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      {/* DNA: values as big numbered rows with keyword tags */}
      <section className="bg-navy py-24 text-white">
        <div className="mx-auto max-w-site px-4 md:px-8">
          <Heading eyebrow="DNA" title="Điều làm nên EFUN" dark />
          <ol className="mt-12 divide-y divide-white/10 border-y border-white/10">
            {DNA.map((d, k) => (
              <li key={d.title} className="reveal grid gap-4 py-10 md:grid-cols-[6rem_1fr_1.2fr] md:items-start md:gap-8">
                <span aria-hidden className="font-display text-5xl font-extrabold text-brand">{String(k + 1).padStart(2, '0')}</span>
                <h3 className="font-display text-2xl font-bold uppercase md:text-3xl">{d.title}</h3>
                <div>
                  <p className="text-slate-300">{d.text}</p>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {d.tags.map((t) => <li key={t} className="rounded-full bg-white/10 px-3 py-1 text-sm text-sky">#{t}</li>)}
                  </ul>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Ecosystem: business lines */}
      <section className="mx-auto max-w-site px-4 py-24 md:px-8">
        <Heading eyebrow="Hệ sinh thái" title="Từ game đến công nghệ" />
        <ul className="reveal-kids mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-xl border border-slate-200 p-6 transition hover:-translate-y-1 hover:shadow-lg">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand text-white"><Icon aria-hidden size={24} /></span>
              <h3 className="mt-5 font-display text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm text-slate-600">{text}</p>
            </li>
          ))}
        </ul>
        <Link to="/games" className={`${chip} reveal mt-10 border-primary text-primary hover:bg-primary hover:text-white`}>Xem tất cả game →</Link>
      </section>

      {/* People: community photos */}
      <section className="bg-slate-50 py-24">
        <div className="mx-auto max-w-site px-4 md:px-8">
          <Heading eyebrow="Cộng đồng" title="Khoảnh khắc ngoài đời thực" />
          <p className="reveal mt-4 max-w-2xl text-slate-600">Giải đấu Hoa Sơn Luận Kiếm, Big Offline Quần Anh Hội Tụ: tình anh em từ thế giới ảo được gắn kết ngoài đời.</p>
          <ul className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
            {/* 10 photos = 2 big (4 cells) + 8 small → 4 full rows. ponytail: full albums belong in News */}
            {PHOTOS.slice(0, 10).map((p, i) => (
              <li key={p.src} className={`reveal overflow-hidden rounded-xl bg-slate-200 ${i === 0 || i === 5 ? 'col-span-2 row-span-2' : ''}`}>
                <img src={p.src} alt={`${p.caption}, ảnh ${i + 1}`} width={800} height={600} loading="lazy" className="h-full w-full object-cover transition duration-500 hover:scale-105" />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Vision + office */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div aria-hidden className="absolute -bottom-40 -left-40 h-[480px] w-[480px] rounded-full bg-brand opacity-25 blur-3xl" />
        <div className="relative mx-auto max-w-site px-4 py-24 md:px-8">
          <Heading eyebrow="Tầm nhìn" title={<>Không dừng lại ở <span className="text-brand">hoài niệm</span></>} dark />
          <p className="reveal mt-5 max-w-2xl text-lg text-slate-300">
            Với khát vọng vươn tầm trong kỷ nguyên giải trí số, EFUN tiếp tục mở rộng hệ sinh thái, kiến tạo những sân chơi đẳng cấp, bền vững cho cộng đồng game thủ Việt Nam và khu vực.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/contact-us" className={btnPrimary}>Hợp tác cùng Efun</Link>
            {careers && <Link to="/careers" className={`${chip} h-12 border-white/30 px-6 text-base hover:bg-white/10`}>Nhập hội Efun</Link>}
          </div>
          <p className="mt-12 flex items-start gap-2 text-sm text-slate-400">
            <MapPin aria-hidden size={18} className="mt-0.5 shrink-0 text-sky" /> Trụ sở: {CONTACT.address}
          </p>
        </div>
      </section>
    </>
  )
}
