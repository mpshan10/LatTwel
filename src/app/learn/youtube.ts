export function youtubeVideoId(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    const path = url.pathname.split('/').filter(Boolean)
    let id: string | null | undefined
    if (url.hostname === 'youtu.be' && path.length === 1) {
      id = path[0]
    } else if (['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(url.hostname)) {
      if (url.pathname === '/watch' && !url.hostname.includes('nocookie')) id = url.searchParams.get('v')
      if (path[0] === 'embed' && path.length === 2) id = path[1]
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch { return null }
}
