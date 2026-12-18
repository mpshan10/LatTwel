import Image from 'next/image'
import { ImageIcon } from 'lucide-react'
import photoManifest from '@/lib/data/opportunity-photos.json'
import { CraftArt } from './CraftArt'

type ReferencePhoto = {
  src: string
  title: string
  author?: string
  license?: string
  licenseUrl?: string
  source?: string
  objectPosition?: string
}

const photos: Record<string, ReferencePhoto> = photoManifest

export function opportunityPhoto(skill: string, title: string) {
  const category = skill.trim().toLowerCase()
  if (title === 'Crochet Bags') return photos['Handmade Crochet Bag']
  return photos[`${category}:${title.trim()}`] ?? photos[title] ??
    (category === 'crochet' ? undefined : photos[category])
}

export function OpportunityPhoto({ skill, title }: { skill: string; title: string }) {
  const photo = opportunityPhoto(skill, title)
  if (!photo && skill.trim().toLowerCase() === 'crochet') return <CraftArt title={title} />
  if (!photo) return <div className="flex h-full items-center justify-center bg-petal-cream text-warm-umber"><ImageIcon size={32} aria-label="No opportunity photo" /></div>
  return <>
    <Image src={photo.src} alt={photo.title} fill sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: photo.objectPosition }} />
  </>
}
