import { handle, instagramLink } from './src/instagram.js'

export function instagramFeed(token, request = fetch) {
  let expires = 0, cached = [], pending
  async function refresh() {
    try {
      const url = new URL('https://graph.instagram.com/v23.0/me/media')
      url.searchParams.set('fields','username,permalink,media_type,media_url,thumbnail_url')
      url.searchParams.set('limit','12')
      const response = await request(url, {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error', signal: AbortSignal.timeout(6000)
      })
      if (!response.ok) throw new Error()
      const { data } = await response.json()
      cached = data.flatMap(item => {
        const permalink = instagramLink(item.permalink)
        const image = item.media_type === 'VIDEO' ? item.thumbnail_url : item.media_url
        if (item.username?.toLowerCase() !== handle || !permalink || !image?.startsWith('https://')) return []
        return [{ permalink, image }]
      })
      expires = Date.now() + 600000
    } catch {
      console.warn('Instagram feed unavailable. Check the Instagram Login token and media permissions.')
      expires = Date.now() + 60000
      cached = []
    }
    return cached
  }
  return async () => {
    if (!token || Date.now() < expires) return cached
    pending ??= refresh().finally(() => { pending = undefined })
    return pending
  }
}
