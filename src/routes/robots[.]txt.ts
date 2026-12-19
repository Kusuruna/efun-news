import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: ({ request }) => {
        const site = (process.env.SITE_URL || new URL(request.url).origin).replace(/\/$/, '')
        return new Response(`User-agent: *\nDisallow: /img\n\nSitemap: ${site}/sitemap.xml\n`, {
          headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' },
        })
      },
    },
  },
})
