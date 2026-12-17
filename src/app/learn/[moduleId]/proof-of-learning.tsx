'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, CheckCircle2, ImagePlus, RefreshCw, Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { assessmentColors, assessmentLabels, evidenceTypes, maxEvidenceSize, type Assessment } from '../assessment-data'
import { craftImage } from '@/lib/data/craft-catalog'
import styles from '../learn.module.css'

function PhotoPreview({ file, remove, replace, progress, busy }: {
  file: File; remove: () => void; replace: () => void; progress: number; busy: boolean
}) {
  const [url,setUrl] = useState('')
  useEffect(() => {
    const preview = URL.createObjectURL(file)
    setUrl(preview)
    return () => URL.revokeObjectURL(preview)
  },[file])
  return <figure className={styles.photoPreview}>
    {url && <img src={url} alt={'Preview of ' + file.name} />}
    <figcaption>
      <span className={styles.photoState} role="status">{busy ? 'Sending submission · ' + progress + '%' : <><CheckCircle2 size={15} /> Ready to submit</>}</span>
      <div className={styles.photoActions}>
        <button type="button" disabled={busy} onClick={replace} aria-label={'Replace ' + file.name}><RefreshCw size={15} /> Replace</button>
        <button type="button" disabled={busy} onClick={remove} aria-label={'Remove ' + file.name}><X size={15} /> Remove</button>
      </div>
    </figcaption>
  </figure>
}

export default function ProofOfLearning({ moduleId, craft, sample, attempts, canSubmit, live, reload }: {
  moduleId: string
  craft: string
  sample: { description: string; quality: string[]; requiredPhotos?: number }
  attempts: Assessment[]
  canSubmit: boolean
  live: boolean
  reload: () => void
}) {
  const [files,setFiles] = useState<File[]>([])
  const [notes,setNotes] = useState('')
  const [busy,setBusy] = useState(false)
  const [progress,setProgress] = useState(0)
  const [sent,setSent] = useState(false)
  const [message,setMessage] = useState('')
  const [dragging,setDragging] = useState(false)
  const [savedPhotos,setSavedPhotos] = useState<Record<string,string[]>>({})
  const picker = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const replacing = useRef<number | null>(null)
  const latest = attempts[0]
  useEffect(() => { if (latest?.status === 'pending' || latest?.status === 'approved' || latest?.status === 'revision') setSent(false) },[latest?.id,latest?.status])
  useEffect(() => {
    if (!live || !attempts.length) return
    let active = true
    const client = createBrowserSupabaseClient()
    if (client) void Promise.all(attempts.map(async attempt => {
      const { data } = await client.storage.from('learning-evidence').createSignedUrls(attempt.photographs,300)
      return [attempt.id,(data ?? []).flatMap(item => item.signedUrl ? [item.signedUrl] : [])] as const
    })).then(rows => { if (active) setSavedPhotos(Object.fromEntries(rows)) })
    return () => { active = false }
  },[live,attempts])

  function add(incoming: File[], index: number | null = null) {
    if (!incoming.length) return
    if (incoming.some(file => !evidenceTypes.includes(file.type) || file.size === 0 || file.size > maxEvidenceSize)) {
      setMessage('Choose JPG, PNG, or WebP photos up to 5 MB each.')
      return
    }
    if (index !== null) {
      setFiles(previous => previous.map((file,i) => i === index ? incoming[0] : file))
    } else {
      if (files.length + incoming.length > 3) { setMessage('You can add up to three photos. Remove one to add another.'); return }
      setFiles(previous => [...previous,...incoming])
    }
    setMessage('')
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !live || !canSubmit || files.length < (sample.requiredPhotos ?? 1)) return
    setBusy(true)
    setProgress(0)
    setMessage('')
    const data = new FormData()
    data.set('moduleId',moduleId)
    data.set('notes',notes)
    files.forEach(file => data.append('photos',file))
    const request = new XMLHttpRequest()
    request.open('POST','/api/learning-assessments')
    request.upload.onprogress = event => {
      if (event.lengthComputable) setProgress(Math.round(event.loaded / event.total * 100))
    }
    request.onload = () => {
      setBusy(false)
      if (request.status >= 200 && request.status < 300) {
        setSent(true)
        setFiles([])
        setNotes('')
        reload()
        return
      }
      let detail = ''
      try { detail = JSON.parse(request.responseText).error ?? '' } catch {}
      setMessage(request.status === 401 ? 'Sign in to submit your completed work.' : detail || 'Submission is currently unavailable. Please try again later.')
    }
    request.onerror = () => {
      setBusy(false)
      setMessage('Your photos could not be sent. Check your connection and try again.')
    }
    request.send(data)
  }

  const statusMessage = latest?.status === 'pending' ? 'Your submission is awaiting review.'
    : latest?.status === 'approved' ? 'Your work has been approved.'
    : latest?.status === 'revision' ? 'Please review the feedback and submit your work again.' : ''
  return <section id="practice-sample" className={styles.lessonSection}>
    <h2>Proof of Learning</h2>
    <p>{sample.description}</p>
    <div className={styles.assessmentInfo}>
      <div>
        <h3>Assessment criteria</h3>
        <p>These are the points your reviewer will assess.</p>
        <ul className={styles.criteriaList}>{sample.quality.map(item => <li key={item}><CheckCircle2 size={17} aria-hidden="true" /> <span>{item}</span></li>)}</ul>
      </div>
      {craftImage(craft) && <figure><img alt="" className={styles.craftReference} src={craftImage(craft)} /><figcaption>Craft category reference</figcaption></figure>}
    </div>
    {latest && <div className={styles.notice} role="status">
      <span className={styles.status + ' ' + assessmentColors[latest.status]}>{assessmentLabels[latest.status]}</span>
      <p>{statusMessage}</p>
      <p>Submitted {new Date(latest.submitted_at).toLocaleDateString()}</p>
      {latest.feedback && <p className="whitespace-pre-wrap">Reviewer feedback · {latest.feedback}</p>}
      {(savedPhotos[latest.id] ?? []).length > 0 && <div className={styles.photoGrid}>{savedPhotos[latest.id].map((url,index) => <a key={url} href={url} target="_blank" rel="noreferrer" className={styles.photoPreview}><img src={url} alt={'Open submitted photograph ' + (index + 1)} /></a>)}</div>}
    </div>}
    {attempts.length > 1 && <details className={styles.notice}><summary>Previous submissions ({attempts.length - 1})</summary><ul className="mt-2 space-y-2">
      {attempts.slice(1).map(item => <li key={item.id}><p>{new Date(item.submitted_at).toLocaleDateString()} · {assessmentLabels[item.status]}</p>{item.feedback && <p>{item.feedback}</p>}<div className={styles.photoGrid}>{(savedPhotos[item.id] ?? []).map((url,index) => <a key={url} href={url} target="_blank" rel="noreferrer" className={styles.photoPreview}><img src={url} alt={'Open previous photograph ' + (index + 1)} /></a>)}</div></li>)}
    </ul></details>}
    {!live && <p className={styles.notice}>Photo previews are available here. Sign in to your learning account to submit work for review.</p>}
    {sent && <p role="status" className={styles.notice}>Your submission is awaiting review.</p>}
    {!sent && latest?.status !== 'pending' && latest?.status !== 'approved' &&
      <form onSubmit={submit} className={styles.proofForm}>
        <div className={styles.dropzone + (dragging ? ' ' + styles.dragging : '')}
          onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true) }}
          onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false) }}
          onDrop={event => { event.preventDefault(); setDragging(false); if (!busy) add(Array.from(event.dataTransfer.files)) }}>
          <span className={styles.uploadIcon}><Upload size={23} aria-hidden="true" /></span>
          <h3>Upload your completed work</h3>
          <p>Drop photos here or choose them from your device.</p>
          <div className={styles.uploadActions}>
            <button type="button" className={styles.outlineLink} disabled={busy} onClick={() => { replacing.current = null; picker.current?.click() }}><ImagePlus size={17} /> Choose Photos</button>
            <button type="button" className={styles.outlineLink} disabled={busy} onClick={() => { replacing.current = null; camera.current?.click() }}><Camera size={17} /> Take Photo</button>
          </div>
          <small>JPG, PNG or WebP · {sample.requiredPhotos ?? 1}–3 photos · up to 5 MB each</small>
          <input ref={picker} type="file" hidden multiple accept={evidenceTypes.join(',')} onChange={event => { add(Array.from(event.target.files ?? []),replacing.current); event.target.value = ''; replacing.current = null }} />
          <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={event => { add(Array.from(event.target.files ?? [])); event.target.value = '' }} />
        </div>
        {!!files.length && <div className={styles.photoGrid}>{files.map((file,index) => <PhotoPreview key={file.name + ':' + index} file={file} busy={busy} progress={progress} remove={() => setFiles(files.filter((_,i) => i !== index))} replace={() => { replacing.current = index; if (picker.current) { picker.current.multiple = false; picker.current.click(); picker.current.multiple = true } }} />)}</div>}
        <label className={styles.notesLabel}>Submission notes <span>(optional)</span>
          <textarea className={styles.notes} rows={3} maxLength={2000} placeholder="Add any details your reviewer should know." value={notes} disabled={busy} onChange={event => setNotes(event.target.value)} />
        </label>
        <p>An administrator will review your photos. Your module is completed after approval.</p>
        {!canSubmit && <p>Complete every practice activity before submitting.</p>}
        <Button variant="accent" className={styles.submitProof} disabled={busy || !live || !canSubmit || files.length < (sample.requiredPhotos ?? 1)}>{busy ? 'Submitting…' : latest?.status === 'revision' ? 'Resubmit for Review' : 'Submit for Review'}</Button>
        {message && <p role="alert" className={styles.uploadError}>{message}</p>}
      </form>}
  </section>
}
