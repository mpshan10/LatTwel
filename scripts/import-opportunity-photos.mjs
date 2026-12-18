import { mkdir, readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const files = {
  crochet: 'Coasterbox.jpg',
  tatting: 'Tattingfragments.jpg',
  'needle felting': 'Needle Felted German Shepherd.jpg',
  'pipe cleaner crafts': 'Lilies and roses.jpg',
  embroidery: 'Borduurring.jpg',
  'flower boutique': 'Red roses (Rosa) bouquet in flower shop 01.jpg',
  beadwork: 'A handmade beaded bracelets.jpg',
  'garment sewing': 'Sewing pouch (AM 1996.170.6-5).jpg',
  'paper crafts': 'GreetingCards3.jpg',
  knitting: 'Knitted Cowl Scarf.JPG',
  'candle making': 'Scented candle.jpg',
  'sequin embroidery': 'Sequin stitching-16986196536.jpg',
  'Crochet Tote Bags': 'Grannysquaretote.jpg',
  'Handmade Crochet Coasters': 'Coasterbox.jpg',
  'Handmade Crochet Bag': 'Crocheted bucket handbag.JPG',
  'Crochet Flowers': 'Szydełkowane kwiaty.jpg',
  'resin art': 'Resin crafts.jpg',
  'Crochet Keychains': 'Two Micro-Crochet mouse keychains.png',
  'Crochet Scrunchies': 'Scrunchy1.jpg',
  'Crochet Table Mats': 'Crochet white tablecloth.jpg',
  'Crochet Amigurumi Toys': 'RedAmigurumiFlower.jpg',
}
if (process.argv[2]) {
  for (const key of Object.keys(files)) if (!process.argv.slice(2).includes(key)) delete files[key]
}
const endpoint = new URL('https://commons.wikimedia.org/w/api.php')
endpoint.search = new URLSearchParams({ action: 'query', format: 'json', titles: Object.values(files).map(f => `File:${f}`).join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: '960' })
const headers = { 'User-Agent': 'LatTwelCraftReference/1.0 (educational prototype)' }
const response = await fetch(endpoint, { headers })
if (!response.ok) throw new Error(`Commons metadata: ${response.status}`)
const body = await response.json()
if (!body.query) throw new Error(JSON.stringify(body).slice(0, 500))
const pages = Object.values(body.query.pages)
const clean = s => (s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').trim()
const out = await readFile('src/lib/data/opportunity-photos.json', 'utf8').then(JSON.parse).catch(() => ({}))
await mkdir('public/opportunities/references', { recursive: true })
for (const [key, file] of Object.entries(files)) {
  const page = pages.find(p => p.title.replaceAll('_', ' ').toLowerCase() === `File:${file}`.toLowerCase())
  const info = page?.imageinfo?.[0]
  const meta = info?.extmetadata
  const license = clean(meta?.LicenseShortName?.value)
  if (!info || !/^(CC BY(?:-SA)? [234]\.0|CC0|Public domain)/i.test(license)) {
    console.log('Skipped', key, file, license || 'missing'); continue
  }
  const image = await fetch(info.thumburl || info.url, { headers })
  if (!image.ok) { console.log('Download failed', key, image.status); continue }
  const slug = key.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  await sharp(Buffer.from(await image.arrayBuffer())).rotate().resize({ width: 1100, height: 1100, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(`public/opportunities/references/${slug}.webp`)
  out[key] = { src: `/opportunities/references/${slug}.webp`, title: file.replace(/\.[^.]+$/, ''), author: clean(meta?.Artist?.value) || 'Wikimedia Commons contributor', license, licenseUrl: clean(meta?.LicenseUrl?.value) || 'https://creativecommons.org/publicdomain/zero/1.0/', source: info.descriptionurl }
  console.log('Imported', key, license)
}
await writeFile('src/lib/data/opportunity-photos.json', JSON.stringify(out, null, 2) + '\n')
