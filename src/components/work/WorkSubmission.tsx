'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { checkPhoto } from '@/lib/data/work-photos'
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
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [loaded, setLoaded] = useState('')
  const [failed, setFailed] = useState('')
  const image = app.submission_image_url
  const title = app.opportunity?.title
  const name = app.worker?.name || 'Worker'
  const date =
    app.submitted_at || (app.status === 'submitted' ? app.updated_at : null)
  const demo = image?.startsWith('/demo/submissions/')
  if (app.status === 'assigned') return <p>Awaiting worker submission.</p>
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-white p-4 text-sm [overflow-wrap:anywhere]">
      <h3 className="font-bold">Work Submission</h3>
      <p>
        {title} · {app.opportunity?.quantity} pieces · {name}
      </p>
      {date && (
        <p className="text-xs text-muted-foreground">
          Submitted{' '}
          <time dateTime={date}>{new Date(date).toLocaleString()}</time>
        </p>
      )}
      {demo && (
        <p className="text-xs font-semibold text-accent">
          Demo submission · AI-generated product image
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
            View Finished Product
          </button>
          <dialog
            ref={dialog}
            aria-labelledby={heading}
            className="fixed inset-0 m-auto max-h-[95dvh] w-[94vw] max-w-5xl overflow-auto rounded-2xl bg-white p-4 text-foreground backdrop:bg-black/70"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 id={heading} className="font-bold">
                {title} · {name}
                {demo ? ' · Demo' : ''}
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => dialog.current?.close()}
              >
                Close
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
            ? 'Photo unavailable. Refresh to try again.'
            : 'No finished product photo available.'}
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
            Approve Work &amp; Mark Paid
          </Button>
        )}
    </section>
  )
}
