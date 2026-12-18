import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Package } from 'lucide-react'
import photos from '@/lib/data/material-photos.json'
import { useLanguage } from '@/lib/i18n/language-context'
import styles from '../learn.module.css'

type Credit = { src: string }
const images = photos as Record<string, Credit>

function MaterialPhoto({ src }: { src?: string }) {
  const [failed,setFailed] = useState(false)
  return src && !failed
    ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <div className={styles.materialPlaceholder} aria-hidden="true"><Package size={20} /></div>
}

export function MaterialCards({ materials }: { materials: string[] }) {
  const { t } = useLanguage()
  const track = useRef<HTMLDivElement>(null)
  const [edges,setEdges] = useState({ left: false, right: false })
  useEffect(() => {
    const element = track.current
    if (!element) return
    const update = () => setEdges({ left: element.scrollLeft > 1, right: element.scrollLeft + element.clientWidth < element.scrollWidth - 1 })
    const observer = new ResizeObserver(update)
    observer.observe(element)
    element.addEventListener('scroll',update,{ passive:true })
    update()
    return () => { observer.disconnect(); element.removeEventListener('scroll',update) }
  },[materials])
  function scroll(direction: number) {
    track.current?.scrollBy({ left: direction * 198, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  return <section className={styles.lessonSection}>
    <div className={styles.sectionHeading}>
      <h2>{t('လိုအပ်သော ပစ္စည်းများနှင့် ကိရိယာများ', 'Materials & Tools Needed')}</h2>
      <div className={styles.scrollControls}>
        <button type="button" disabled={!edges.left} aria-label={t('ဘယ်ဘက်သို့ ရွှေ့ရန်', 'Scroll materials left')} onClick={() => scroll(-1)}><ChevronLeft size={17} /></button>
        <button type="button" disabled={!edges.right} aria-label={t('ညာဘက်သို့ ရွှေ့ရန်', 'Scroll materials right')} onClick={() => scroll(1)}><ChevronRight size={17} /></button>
      </div>
    </div>
    <div className={styles.materialTrack} ref={track} tabIndex={0} role="region" aria-label={t('လိုအပ်သော ပစ္စည်းများ', 'Materials, scroll horizontally')}>
      {materials.map(name => <div className={styles.materialCard} key={name}>
        <MaterialPhoto src={images[name]?.src} />
        <span>{name}</span>
      </div>)}
    </div>
  </section>
}
