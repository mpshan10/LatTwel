'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Star } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { useLanguage } from '@/lib/i18n/language-context'

type JobReview = {
  application_id: string
  worker_id: string
  vendor_id: string
  vendor_name: string
  job_title: string
  rating: number
  recommended: boolean
  comment: string
  updated_at: string
  image_path?: string | null
}

const key = 'her_demo_job_reviews_v1'
const examples: JobReview[] = [
  {
    application_id: '55555555-5555-4555-8555-555555555503',
    worker_id: '22222222-2222-4222-8222-222222222201',
    vendor_id: '33333333-3333-4333-8333-333333333301',
    vendor_name: 'Mingalar Handmade', job_title: 'Cotton Crochet Gift Pouches',
    rating: 5, recommended: true, comment: 'Consistent stitches and careful finishing. Delivered on time.',
    updated_at: '2026-11-20T09:00:00Z',
  },
  {
    application_id: '55555555-5555-4555-8555-555555555504',
    worker_id: '22222222-2222-4222-8222-222222222201',
    vendor_id: '33333333-3333-4333-8333-333333333302',
    vendor_name: 'Inya Craft Collective', job_title: 'Floral Embroidery Hoops',
    rating: 4, recommended: true, comment: 'Beautiful floral details and neat backing.',
    updated_at: '2026-11-27T09:00:00Z',
  },
]

function readDemo(): JobReview[] {
  try {
    const saved = sessionStorage.getItem(key)
    return saved ? JSON.parse(saved) as JobReview[] : examples
  } catch { return examples }
}

function useReviews(workerId: string, live: boolean) {
  const [reviews, setReviews] = useState<JobReview[]>([])
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    function refresh() { setRevision(n => n + 1) }
    window.addEventListener('her-job-review-updated', refresh)
    if (!live) {
      setReviews(readDemo().filter(r => r.worker_id === workerId))
      setError(false)
    } else {
      const client = createBrowserSupabaseClient()
      if (!client) setError(true)
      else void client.from('worker_job_reviews').select('*').eq('worker_id', workerId)
        .order('updated_at', { ascending: false }).then(({ data, error }) => {
          if (active) { setReviews((data ?? []) as JobReview[]); setError(Boolean(error)) }
        })
    }
    return () => { active = false; window.removeEventListener('her-job-review-updated', refresh) }
  }, [workerId, live, revision])
  return { reviews, error }
}

export function WorkerReviews({ workerId, live }: { workerId: string; live: boolean }) {
  const { t } = useLanguage()
  const { reviews, error } = useReviews(workerId, live)
  const average = reviews.length ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : null
  if (error) return <p role="alert" className="text-sm text-warm-umber">{t('သုံးသပ်ချက်များ ဖွင့်၍မရပါ။', 'Reviews could not be loaded.')}</p>
  if (!reviews.length) return <p className="text-sm text-warm-umber">{t('လုပ်ငန်းရှင် သုံးသပ်ချက် မရှိသေးပါ။', 'No Vendor reviews yet.')}</p>
  return <div>
    <p className="mb-4 flex items-center gap-2 text-sm text-warm-umber"><Star size={16} className="fill-golden-ochre text-golden-ochre" /> <strong className="text-espresso-ink">{average} / 5</strong> · {reviews.length} {live ? t('လုပ်ငန်းရှင် သုံးသပ်ချက်များ', 'Vendor reviews') : t('အစမ်း သုံးသပ်ချက်များ', 'demo reviews')}</p>
    <div role="region" aria-label={t('လုပ်ငန်းရှင် သုံးသပ်ချက် ကတ်များ', 'Vendor review cards')} tabIndex={0} className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:outline-golden-ochre">
      {reviews.map(review => <article key={review.application_id} className="w-[min(85vw,19rem)] shrink-0 snap-start space-y-2 rounded-xl border border-nude-hairline bg-linen-canvas p-4 text-sm">
        <ReviewImage path={review.image_path} live={live} />
        <p className="font-medium text-espresso-ink">{review.vendor_name}</p>
        <p className="text-xs text-warm-umber">{review.job_title}</p>
        <p className="text-golden-ochre">{review.rating}/5 · {review.recommended ? t('အကြံပြုထားသည်', 'Recommended') : t('အကြံမပြုပါ', 'Not recommended')}</p>
        {review.comment && <p className="text-deep-cocoa">{review.comment}</p>}
      </article>)}
    </div>
  </div>
}

function ReviewImage({ path, live }: { path?: string | null; live: boolean }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let active = true
    setUrl('')
    if (!path) return
    if (!live && path.startsWith('data:image/')) { setUrl(path); return }
    const client = createBrowserSupabaseClient()
    if (!client) return
    void client.storage.from('worker-review-images').createSignedUrl(path, 300).then(({ data }) => {
      if (active) setUrl(data?.signedUrl ?? '')
    })
    return () => { active = false }
  }, [path, live])
  if (!url) return null
  // Signed URLs and local previews are supplied by the review upload flow.
  return <img src={url} alt="Image attached to Vendor review" className="h-32 w-full rounded-xl object-cover" />
}

function imageDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read image.'))
    reader.readAsDataURL(file)
  })
}

export function VendorJobReview({ workerId, vendorId, vendorName, applicationId, jobTitle, live }: {
  workerId: string; vendorId: string; vendorName: string; applicationId: string; jobTitle: string; live: boolean
}) {
  const { t } = useLanguage()
  const { reviews, error } = useReviews(workerId, live)
  const existing = reviews.find(r => r.application_id === applicationId && r.vendor_id === vendorId)
  const [editing, setEditing] = useState(false)
  const [rating, setRating] = useState(5)
  const [recommended, setRecommended] = useState(true)
  const [comment, setComment] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [removeImage, setRemoveImage] = useState(false)
  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  function edit() {
    setRating(existing?.rating ?? 5); setRecommended(existing?.recommended ?? true)
    setComment(existing?.comment ?? ''); setFile(null); setRemoveImage(false); setMessage(''); setEditing(true)
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true); setMessage('')
    try {
      let imagePath = removeImage ? null : existing?.image_path ?? null
      if (live) {
        const client = createBrowserSupabaseClient()
        if (!client) throw new Error('Sign in to save your review.')
        const { error } = await client.rpc('review_completed_job', {
          target_application: applicationId, stars: rating, recommends: recommended, review_comment: comment,
        })
        if (error) throw new Error('Could not save this review.')
        if (file) {
          const path = vendorId + '/' + applicationId + '/' + crypto.randomUUID()
          const upload = await client.storage.from('worker-review-images').upload(path, file, { contentType: file.type })
          if (upload.error) throw new Error('Review saved, but the image upload failed.')
          imagePath = path
        }
        if (file || removeImage) {
          const attach = await client.rpc('attach_job_review_image', { target_application: applicationId, image: imagePath })
          if (attach.error) throw new Error('Review saved, but the image could not be attached.')
        }
      } else {
        if (file) imagePath = await imageDataUrl(file)
        const review: JobReview = { application_id: applicationId, worker_id: workerId,
          vendor_id: vendorId, vendor_name: vendorName, job_title: jobTitle, rating, recommended,
          comment: comment.trim(), image_path: imagePath, updated_at: new Date().toISOString() }
        sessionStorage.setItem(key, JSON.stringify([...readDemo().filter(r => r.application_id !== applicationId), review]))
      }
      window.dispatchEvent(new Event('her-job-review-updated'))
      setEditing(false); setMessage('Review saved.')
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Could not save review.') }
    finally { setSaving(false) }
  }
  return <div className="rounded-xl border border-nude-hairline bg-creamy-ivory p-4 text-sm">
    <h3 className="font-medium">{t('လုပ်ငန်းရှင် သုံးသပ်ချက်', 'Vendor feedback')}</h3>
    {error && <p role="alert" className="text-warm-umber">{t('ရှိပြီးသား သုံးသပ်ချက်များကို ဖွင့်၍မရပါ။', 'Could not load existing reviews.')}</p>}
    {!editing ? <>
      {existing && <p className="my-2 text-warm-umber">{existing.rating}/5 · {existing.recommended ? t('အကြံပြုထားသည်', 'Recommended') : t('အကြံမပြုပါ', 'Not recommended')}</p>}
      <Button className="mt-3" size="sm" variant="outline" onClick={edit}>{existing ? t('သုံးသပ်ချက် ပြင်ဆင်ရန်', 'Edit review') : t('ပြီးမြောက်သော အလုပ်ကို အဆင့်သတ်မှတ်ရန်', 'Rate completed job')}</Button>
    </> : <form onSubmit={save} className="mt-3 space-y-3">
      <label className="block">{t('အဆင့်သတ်မှတ်ချက်', 'Rating')}<select className="ml-2 rounded border border-nude-hairline p-2" value={rating} onChange={e => setRating(Number(e.target.value))}>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n} / 5</option>)}</select></label>
      <label className="block"><input type="checkbox" checked={recommended} onChange={e => setRecommended(e.target.checked)} /> {t('ဤလုပ်သားကို အကြံပြုသည်', 'Recommend this Worker')}</label>
      <label className="block">{t('သုံးသပ်ချက် စာသား', 'Written feedback')}<Textarea maxLength={1000} value={comment} onChange={e => setComment(e.target.value)} /></label>
      <label className="block space-y-1">{t('သုံးသပ်ချက် ဓာတ်ပုံ (မထည့်လည်းရသည်)', 'Review image (optional)')}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="block max-w-full text-sm" onChange={e => {
          const selected = e.target.files?.[0] ?? null
          if (selected && (!['image/jpeg','image/png','image/webp'].includes(selected.type) || selected.size > 2097152)) {
            setMessage(t('2 MB အထိ JPG, PNG သို့မဟုတ် WebP ပုံကို ရွေးချယ်ပါ။', 'Choose a JPG, PNG or WebP image up to 2 MB.')); e.target.value = ''; setFile(null); return
          }
          setMessage(''); setFile(selected); setRemoveImage(false)
        }} />
      </label>
      {preview && <img src={preview} alt="Selected review image" className="h-24 w-32 rounded-xl object-cover" />}
      {existing?.image_path && !file && !removeImage && <ReviewImage path={existing.image_path} live={live} />}
      {(file || (existing?.image_path && !removeImage)) && <Button type="button" size="sm" variant="ghost" onClick={() => { setFile(null); setRemoveImage(true) }}>{t('ပုံဖယ်ရှားရန်', 'Remove image')}</Button>}

      <div className="flex gap-2"><Button size="sm" variant="accent" disabled={saving}>{t('သုံးသပ်ချက် သိမ်းဆည်းမည်', 'Save review')}</Button><Button size="sm" variant="ghost" type="button" onClick={() => setEditing(false)}>{t('မလုပ်တော့ပါ', 'Cancel')}</Button></div>
    </form>}
    {message && <p role="status" className="mt-2 text-warm-umber">{message}</p>}
  </div>
}
