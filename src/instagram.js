export const handle = 'optimediasolustions_churu'
export const profile = 'https://www.instagram.com/' + handle + '/'

// Keep only the media permalink, never the tracking parameters from Copy Link.
export function instagramLink(input) {
  if (typeof input !== 'string') return ''
  const match = input.trim().match(/^https:\/\/(?:www\.|m\.)?instagram\.com\/(?:([\w.]+)\/)?(p|reels?)\/([\w-]{5,32})\/?(?:[?#].*)?$/i)
  if (!match || (match[1] && match[1].toLowerCase() !== handle)) return ''
  const type = match[2].toLowerCase() === 'p' ? 'p' : 'reel'
  return 'https://www.instagram.com/' + type + '/' + match[3] + '/'
}
