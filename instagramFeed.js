
import { handle, instagramLink } from './src/instagram.js'

export function instagramFeed(token, request = fetch) {
  let expires = 0
  let cached = []
  let pending

  async function refresh() {
    try {
      const url = new URL(
        'https://graph.instagram.com/v23.0/me/media'
      )

      url.searchParams.set(
        'fields',
        'id,username,permalink,media_type,media_url,thumbnail_url,children{media_type,media_url,thumbnail_url}'
      )

      url.searchParams.set('limit', '50')

      const posts = new Map()
      const visited = new Set()

      let nextUrl = url
      let page = 0

      while (nextUrl && page < 20) {
        const currentUrl = new URL(nextUrl)

        if (
          currentUrl.origin !== 'https://graph.instagram.com'
        ) {
          break
        }

        currentUrl.searchParams.delete('access_token')

        if (visited.has(currentUrl.href)) break
        visited.add(currentUrl.href)

        const response = await request(currentUrl, {
          headers: {
            Authorization: 'Bearer ' + token
          },
          redirect: 'error',
          signal: AbortSignal.timeout(10000)
        })

        if (!response.ok) {
          throw new Error(
            'Instagram API error: ' + response.status
          )
        }

        const result = await response.json()

        for (const item of result.data || []) {
          const permalink = instagramLink(item.permalink)

          if (
            item.username?.toLowerCase() !== handle ||
            !permalink
          ) {
            continue
          }

          let image =
            item.media_type === 'VIDEO'
              ? item.thumbnail_url
              : item.media_url

          if (
            !image &&
            item.media_type === 'CAROUSEL_ALBUM'
          ) {
            const child = item.children?.data?.[0]

            image =
              child?.media_type === 'VIDEO'
                ? child.thumbnail_url
                : child?.media_url
          }

          if (
            typeof image !== 'string' ||
            !image.startsWith('https://')
          ) {
            continue
          }

          const shortcode = permalink
            .split('/')
            .filter(Boolean)
            .pop()

          posts.set(shortcode, {
            permalink,
            image
          })
        }

        nextUrl = result.paging?.next || null
        page++
      }

      cached = Array.from(posts.values())

      expires = Date.now() + 600000

      console.log(
        'Instagram feed loaded:',
        cached.length,
        'posts'
      )
    } catch (error) {
      console.warn(
        'Instagram feed unavailable:',
        error.message
      )

      expires = Date.now() + 60000
    }

    return cached
  }

  return async () => {
    if (!token || Date.now() < expires) {
      return cached
    }

    pending ??= refresh().finally(() => {
      pending = undefined
    })

    return pending
  }
}
