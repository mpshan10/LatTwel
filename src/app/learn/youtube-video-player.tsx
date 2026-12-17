'use client'

import { useState } from 'react'
import { ExternalLink, Play } from 'lucide-react'
import { youtubeVideoId } from './youtube'
import styles from './learn.module.css'

export function YouTubeVideoPlayer({ video }: {
  video: { url: string; title: string; creator: string; duration?: string; startSeconds?: number }
}) {
  const [playing,setPlaying] = useState(false)
  const [thumbnailMissing,setThumbnailMissing] = useState(false)
  const id = youtubeVideoId(video.url)
  if (!id) return <p>ဤဗီဒီယို သင်ခန်းစာကို ကြည့်ရှု၍မရပါ။ အောက်ပါ အဆင့်ဆင့် လမ်းညွှန်ချက်အတိုင်း လေ့ကျင့်ပါ။</p>
  const start = Math.max(0,Math.floor(video.startSeconds ?? 0))
  return <>
    <div className={styles.player}>
      {playing ? <iframe
        title={video.title}
        src={'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&start=' + start}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      /> : <button type="button" className={styles.thumbnailButton} onClick={() => setPlaying(true)} aria-label={'Play ' + video.title}>
        {!thumbnailMissing && <img src={'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'} alt="" loading="lazy" onError={() => setThumbnailMissing(true)} />}
        <span className={styles.playIcon}><Play fill="currentColor" size={23} aria-hidden="true" /></span>
      </button>}
    </div>
    <div className={styles.videoCaption}>
      <div><h3>{video.title}</h3><p>{video.creator}{video.duration && ' · ' + video.duration}</p></div>
      <a className={styles.outlineLink} href={'https://www.youtube.com/watch?v=' + id + (start ? '&t=' + start + 's' : '')} target="_blank" rel="noreferrer">YouTube တွင် ကြည့်ရန် <ExternalLink size={14} /></a>
    </div>
    {playing && <p className="text-sm">ဗီဒီယို ဖွင့်၍မရပါက YouTube တွင် ကြည့်ရန် ခလုတ်ကို နှိပ်ပါ သို့မဟုတ် အောက်ပါစာသား လမ်းညွှန်ချက်အတိုင်း လေ့ကျင့်ပါ။</p>}
  </>
}
