import { createFileRoute } from '@tanstack/react-router'
import { Empty, GameTile, PageHero } from '~/components/ui'
import { getGames } from '~/lib/api'

export const Route = createFileRoute('/games')({
  loader: () => getGames(),
  head: () => ({ meta: [{ title: 'Games — Efun Corp' }, { name: 'description', content: 'Các tựa game do Efun Corp phát hành.' }] }),
  component: Games,
})

function Games() {
  const games = Route.useLoaderData()
  return (
    <>
      <PageHero eyebrow="Games" title="Game đang phát hành">Các tựa game Efun đang vận hành trên mobile và PC.</PageHero>
      <section className="mx-auto max-w-site px-4 py-16 md:px-8">
        {games.length ? (
          <ul className="grid gap-6 md:grid-cols-2">{games.map((g) => <GameTile key={g.id} g={g} />)}</ul>
        ) : (
          <Empty>Chưa có game nào.</Empty>
        )}
      </section>
    </>
  )
}
