'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { useHer } from '@/lib/data/her-store'
import { formatDate, formatMmk } from '@/lib/utils'
import type { Opportunity, Profile } from '@/types/domain'
import { itemRate } from '../summary'

type Props = { opp: Opportunity; worker: Profile; applied: boolean; eligible: boolean }

export function ApplicationDialog({ opp, worker, applied, eligible }: Props) {
  const { mode, submitReviewedApplication, busy, error } = useHer()
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState(false)
  const vendor = opp.vendor_name || 'the Vendor'
  const close = () => dialog.current?.close()

  return <>
    {applied || sent ? (
      <div className="flex flex-wrap items-center gap-2 font-semibold text-emerald-800">
        <CheckCircle2 size={18}/> Applied
        <Link href="/assignments?view=applications" className="underline">Track in My Work</Link>
      </div>
    ) : (
      <Button className="w-full whitespace-normal px-2" variant="accent" disabled={busy || !eligible}
        onClick={() => dialog.current?.showModal()}>
        Apply for this Opportunity <ArrowRight size={16}/>
      </Button>
    )}
    <dialog ref={dialog} aria-labelledby="application-title"
      onCancel={event => { if (busy) event.preventDefault() }}
      onClose={() => { setConfirmed(false); setMessage(''); setFailed(false) }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[92vw] max-w-lg overflow-y-auto rounded-3xl bg-white p-5 text-[#141218] shadow-xl backdrop:bg-[#181024]/50 backdrop:backdrop-blur-sm sm:p-7">
      <button type="button" aria-label="Close" onClick={close} disabled={busy}
        className="absolute top-4 right-4 cursor-pointer rounded-full bg-[#f2ecfc] p-2"><X size={18}/></button>
      {sent ? (
        <div role="status" className="animate-fade-up space-y-4 py-5 text-center">
          <CheckCircle2 className="mx-auto text-emerald-600" size={50}/>
          <h2 id="application-title" className="text-2xl font-bold">Application submitted!</h2>
          <p>Your Application for {opp.title} was sent to {vendor}.</p>
          <div className="flex flex-wrap items-center justify-center gap-4 font-semibold">
            <Link href="/opportunities" className="text-[#5b34b4]">Browse more</Link>
            <Link href="/assignments?view=applications" className="rounded-2xl bg-[#5b34b4] px-5 py-3 text-white">View My Work</Link>
          </div>
        </div>
      ) : (
        <form className="animate-fade-up space-y-4 text-sm" onSubmit={async event => {
          event.preventDefault()
          if (!confirmed || busy || applied || !eligible) return
          setFailed(false)
          if (await submitReviewedApplication(opp.id, message, confirmed)) {
            setSent(true)
            dialog.current?.scrollTo(0, 0)
          } else setFailed(true)
        }}>
          <h2 id="application-title" className="pr-9 text-2xl font-bold">Review Application</h2>
          <section className="overflow-hidden rounded-2xl border border-[#e7e2ee]">
            <div className="space-y-3 p-4">
              <div>
                <p className="mb-1 text-xs font-semibold text-[#625b6e]">{vendor}</p>
                <h3 className="text-lg leading-tight font-bold">{opp.title}</h3>
              </div>
              <dl className="space-y-2 border-t border-[#eeeaf4] pt-3 text-[#625b6e]">
                <div className="flex flex-wrap justify-between gap-1">
                  <dt>Deadline</dt>
                  <dd className="font-medium text-[#141218]">{formatDate(opp.deadline_date)}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-1">
                  <dt>{opp.quantity} pieces</dt>
                  <dd className="font-medium text-[#141218]">{itemRate(opp)}</dd>
                </div>
              </dl>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1 bg-[#f6f2fd] px-4 py-3 font-semibold text-[#5b34b4]">
              Total payout <strong className="text-lg tabular-nums">{formatMmk(opp.pay_amount_mmk)}</strong>
            </div>
          </section>
          <section className="space-y-1">
            <h3 className="font-bold">Profile shared with {vendor}</h3>
            <p>{worker.name} · Work-Ready · {opp.skill_required} · {worker.daily_minutes} min/day</p>
            {worker.practice_sample_url && <details>
              <summary className="cursor-pointer font-semibold text-[#5b34b4]">View Practice Sample</summary>
              <img src={worker.practice_sample_url} alt="Practice Sample" className="mt-2 h-32 rounded-xl"/>
            </details>}
          </section>
          {mode === 'local-preview' && <label className="block space-y-2">
            <span className="font-semibold">Message to Vendor (optional)</span>
            <Textarea rows={3} maxLength={500} value={message} disabled={busy}
              placeholder="Tell the Vendor about your experience or how you plan to finish the pieces."
              onChange={event => setMessage(event.target.value)}/>
            <span className="block text-right text-xs text-[#625b6e]">{message.length}/500</span>
          </label>}
          <label className="flex items-start gap-3">
            <input type="checkbox" required checked={confirmed} disabled={busy}
              className="mt-0.5 size-4 shrink-0 accent-[#5b34b4]" onChange={event => setConfirmed(event.target.checked)}/>
            I can finish all {opp.quantity} pieces by {formatDate(opp.deadline_date)}.
          </label>
          {failed && <p role="alert" className="text-red-700">{error || 'Unable to apply. Please try again.'}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={!confirmed || busy}>{busy ? 'Sending…' : 'Submit Application'}</Button>
          </div>
        </form>
      )}
    </dialog>
  </>
}
