'use client'

import { useState } from 'react'
import { youtubeVideoId } from './youtube'
import styles from './learn.module.css'

export function ModuleThumbnail({ videoUrl, fallback }: { videoUrl?: string; fallback?: string }) {
  const id = videoUrl ? youtubeVideoId(videoUrl) : null
  return <ThumbnailImage key={id ?? fallback ?? 'empty'} id={id} fallback={fallback} />
}

function ThumbnailImage({ id, fallback }: { id: string | null; fallback?: string }) {
  const [failed, setFailed] = useState(false)
  const src = id && !failed ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : fallback
  if (!src) return null
  return <img className={styles.craftThumbnail} src={src} alt="" loading="lazy"
    onError={() => { if (id && !failed) setFailed(true) }} />
}
