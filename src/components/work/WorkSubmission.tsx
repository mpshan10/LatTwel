'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { checkPhoto } from '@/lib/data/work-photos'
import { useLanguage } from '@/lib/i18n/language-context'
import type { Application } from '@/types/domain'

export function PhotoPreview({ file }: { file: File }) {
  const [src, setSrc] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let cancelled = false
    const url = URL.createObjectURL(file)
    setSrc('')
    setError('')
    checkPhoto(file)
      .then(() => {
        if (!cancelled) setSrc(url)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
      URL.revokeObjectURL(url)
    }
  }, [file])
  if (error)
    return (
      <p className="text-sm text-rose-800" role="alert">
        {error}
      </p>
    )
  return src ? (
    <img
      src={src}
      className="max-h-56 max-w-full rounded-xl object-contain"
      alt="Finished pieces preview"
    />
  ) : null
}

export function WorkSubmission({
  app,
  approve,
  busy,
}: {
  app: Application
  approve?: () => void
  busy?: boolean
}) {
  const { t } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [loaded, setLoaded] = useState('')
  const [failed, setFailed] = useState('')
  const image = app.submission_image_url
  const title = app.opportunity?.title
  const name = app.worker?.name || t('လုပ်သား', 'Worker')
  const date =
    app.submitted_at || (app.status === 'submitted' ? app.updated_at : null)
  const demo = image?.startsWith('/demo/submissions/')
  if (app.status === 'assigned') return <p>{t('လုပ်သား တင်ပြချက်ကို စောင့်ဆိုင်းနေပါသည်။', 'Awaiting worker submission.')}</p>
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-white p-4 text-sm [overflow-wrap:anywhere]">
      <h3 className="font-bold">{t('ပြီးစီးကြောင်း တင်ပြချက်', 'Work Submission')}</h3>
      <p>
        {title} · {app.opportunity?.quantity} {t('ခု', 'pieces')} · {name}
      </p>
      {date && (
        <p className="text-xs text-muted-foreground">
          {t('တင်ပြသည့်အချိန်', 'Submitted')}{' '}
          <time dateTime={date}>{new Date(date).toLocaleString()}</time>
        </p>
      )}
      {demo && (
        <p className="text-xs font-semibold text-accent">
          {t('အစမ်းတင်ပြချက် · နမူနာထုတ်ကုန်ပုံ', 'Demo submission · Sample product image')}
        </p>
      )}
      {image && failed !== image ? (
        <>
          <button
            type="button"
            className="block cursor-zoom-in rounded-xl text-left font-semibold text-accent focus-visible:ring-2 focus-visible:ring-accent"
            onClick={() => dialog.current?.showModal()}
          >
            <img
              className="mb-2 max-h-72 max-w-full rounded-xl object-contain"
              src={image}
              alt={title + ' finished product'}
              onLoad={() => setLoaded(image)}
              onError={() => setFailed(image)}
            />
            {t('ပြီးစီးသွားသော ထုတ်ကုန်ကြည့်ရန်', 'View Finished Product')}
          </button>
          <dialog
            ref={dialog}
            aria-labelledby={heading}
            className="fixed inset-0 m-auto max-h-[95dvh] w-[94vw] max-w-5xl overflow-auto rounded-2xl bg-white p-4 text-foreground backdrop:bg-black/70"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 id={heading} className="font-bold">
                {title} · {name}
                {demo ? t(' · အစမ်း', ' · Demo') : ''}
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => dialog.current?.close()}
              >
                {t('ပိတ်ရန်', 'Close')}
              </Button>
            </div>
            <img
              className="mx-auto max-h-[76dvh] w-full object-contain"
              src={image}
              alt={'Full size ' + title}
            />
          </dialog>
        </>
      ) : (
        <p className="text-muted-foreground">
          {image
            ? t('ဓာတ်ပုံ ဖွင့်၍မရပါ။ ပြန်လည်ကြိုးစားရန် စာမျက်နှာကို Refresh လုပ်ပါ။', 'Photo unavailable. Refresh to try again.')
            : t('ပြီးစီးသွားသော ထုတ်ကုန်ဓာတ်ပုံ မရှိသေးပါ။', 'No finished product photo available.')}
        </p>
      )}
      {app.submission_notes && (
        <p className="whitespace-pre-wrap">{app.submission_notes}</p>
      )}
      {approve &&
        app.status === 'submitted' &&
        image &&
        loaded === image &&
        failed !== image &&
        app.submission_notes?.trim() && (
          <Button variant="accent" size="sm" disabled={busy} onClick={approve}>
            {t('လက်ရာအတည်ပြုပြီး ငွေပေးချေပြီးဟု မှတ်သားမည်', 'Approve Work & Mark Paid')}
          </Button>
        )}
    </section>
  )
}
