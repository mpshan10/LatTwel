'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { useHer } from '@/lib/data/her-store'
import { categoryFor, productLabel } from '@/lib/domain/products'
import { useLanguage } from '@/lib/i18n/language-context'
import { formatDate as englishDate, formatMmk } from '@/lib/utils'
import type { Opportunity, Profile } from '@/types/domain'
import { formatDate as myanmarDate, itemRate } from '../summary'

type Props = { opp: Opportunity; worker: Profile; applied: boolean; eligible: boolean }

export function ApplicationDialog({ opp, worker, applied, eligible }: Props) {
  const { language, t } = useLanguage()
  const formatDate = language === 'my' ? myanmarDate : englishDate
  const { submitReviewedApplication, busy, error } = useHer()
  const dialog = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState(false)
  const vendor = opp.vendor_name || t('လုပ်ငန်းရှင်', 'the Vendor')
  const close = () => dialog.current?.close()

  return <>
    {applied || sent ? (
      <div className="flex flex-wrap items-center gap-2 font-semibold text-golden-ochre">
        <CheckCircle2 size={18}/> {t('လျှောက်ထားပြီး', 'Applied')}
        <Link href="/assignments?view=applications" className="underline">{t('ကျွန်မ၏ အလုပ်များတွင် ကြည့်ရန်', 'Track in My Work')}</Link>
      </div>
    ) : (
      <Button className="w-full whitespace-normal px-2" variant="accent" disabled={busy || !eligible}
        onClick={() => dialog.current?.showModal()}>
        {t('ဤအလုပ်အခွင့်အလမ်းကို လျှောက်ထားရန်', 'Apply for this Opportunity')} <ArrowRight size={16}/>
      </Button>
    )}
    <dialog ref={dialog} aria-labelledby="application-title"
      onCancel={event => { if (busy) event.preventDefault() }}
      onClose={() => { setConfirmed(false); setMessage(''); setFailed(false) }}
      className="fixed inset-0 m-auto max-h-[min(92dvh,800px)] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto overscroll-contain rounded-xl border border-nude-hairline bg-creamy-ivory p-0 text-espresso-ink [overflow-wrap:anywhere] shadow-modal backdrop:bg-espresso-ink/55 backdrop:backdrop-blur-[2px]">
      <button type="button" aria-label={t('ပိတ်ရန်', 'Close')} onClick={close} disabled={busy}
        className="absolute top-4 right-4 z-10 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-nude-hairline bg-creamy-ivory text-espresso-ink transition-colors duration-150 hover:bg-petal-cream"><X size={18}/></button>
      {sent ? (
        <div role="status" className="animate-fade-up space-y-4 p-6 text-center sm:p-8">
          <CheckCircle2 className="mx-auto text-golden-ochre" size={50}/>
          <h2 id="application-title" className="font-display text-2xl font-bold tracking-tight">{t('လျှောက်လွှာ တင်သွင်းပြီးပါပြီ!', 'Application submitted!')}</h2>
          <p>{t(`${productLabel(opp.skill_required, opp.title, language)} အတွက် သင့်လျှောက်လွှာကို ${vendor} ထံ ပေးပို့ပြီးပါပြီ။`, `Your Application for ${productLabel(opp.skill_required, opp.title, language)} was sent to ${vendor}.`)}</p>
          <div className="flex flex-wrap items-center justify-center gap-4 font-semibold">
            <Link href="/opportunities" className="text-golden-ochre">{t('နောက်ထပ် ရှာဖွေရန်', 'Browse more')}</Link>
            <Link href="/assignments?view=applications" className="rounded-full bg-honey-butter px-5 py-3 text-espresso-on-honey">{t('ကျွန်မ၏ အလုပ်များ ကြည့်ရန်', 'View My Work')}</Link>
          </div>
        </div>
      ) : (
        <form className="animate-fade-up space-y-0 text-sm" onSubmit={async event => {
          event.preventDefault()
          if (!confirmed || busy || applied || !eligible) return
          setFailed(false)
          if (await submitReviewedApplication(opp.id, message, confirmed)) {
            setSent(true)
            dialog.current?.scrollTo(0, 0)
          } else setFailed(true)
        }}>
          <header className="border-b border-nude-hairline px-5 py-5 pr-14 sm:px-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-golden-ochre">{t('အလုပ်လျှောက်ထားခြင်း', 'Application')}</p>
            <h2 id="application-title" className="mt-1 font-display text-xl font-semibold tracking-tight sm:text-2xl">{t('လျှောက်လွှာ စစ်ဆေးအတည်ပြုရန်', 'Review Application')}</h2>
          </header>
          <div className="space-y-5 px-5 py-5 sm:px-7">
          <section className="overflow-hidden rounded-xl border border-nude-hairline bg-white">
            <div className="space-y-3 p-4 sm:p-5">
              <div>
                <p className="mb-1 text-xs font-semibold text-warm-umber">{vendor}</p>
                <h3 className="font-sans text-base font-semibold leading-snug sm:text-lg">{productLabel(opp.skill_required, opp.title, language)}</h3>
              </div>
              <dl className="space-y-2 border-t border-nude-hairline pt-3 text-sm text-warm-umber">
                <div className="flex flex-wrap justify-between gap-1">
                  <dt>{t('နောက်ဆုံးရက်', 'Deadline')}</dt>
                  <dd className="font-medium text-espresso-ink">{formatDate(opp.deadline_date)}</dd>
                </div>
                <div className="flex flex-wrap justify-between gap-1">
                  <dt>{opp.quantity} {t('ခု', 'pieces')}</dt>
                  <dd className="font-medium text-espresso-ink">{itemRate(opp, language)}</dd>
                </div>
              </dl>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-nude-hairline bg-petal-cream px-4 py-3 font-medium text-warm-umber sm:px-5">
              {t('စုစုပေါင်း လုပ်ခ', 'Total payout')} <strong className="text-lg font-semibold tabular-nums text-golden-ochre">{formatMmk(opp.pay_amount_mmk, language)}</strong>
            </div>
          </section>
          <section className="space-y-2 border-b border-nude-hairline pb-4">
            <h3 className="font-sans text-sm font-semibold text-espresso-ink">{t(`${vendor} ထံ မျှဝေမည့် ပရိုဖိုင်`, `Profile shared with ${vendor}`)}</h3>
            <p className="text-sm leading-6 text-warm-umber">{worker.name} · {t('အလုပ်အသင့်ဖြစ်ပြီး', 'Work-Ready')} · {categoryFor(opp.skill_required)?.[language] ?? opp.skill_required} · {worker.daily_minutes} {t('မိနစ်/နေ့', 'min/day')}</p>
            {worker.practice_sample_url && <details>
              <summary className="cursor-pointer font-semibold text-golden-ochre">{t('လေ့ကျင့်နမူနာ ကြည့်ရန်', 'View Practice Sample')}</summary>
              <img src={worker.practice_sample_url} alt="Practice Sample" className="mt-2 h-32 rounded-xl"/>
            </details>}
          </section>
          <label className="block space-y-2">
            <span className="font-medium">{t('လုပ်ငန်းရှင်ထံ စာတို (မထည့်လည်းရသည်)', 'Message to Vendor (optional)')}</span>
            <Textarea rows={3} maxLength={500} value={message} disabled={busy} className="min-h-24 bg-white text-sm"
              placeholder={t('သင့်အတွေ့အကြုံ သို့မဟုတ် လက်ရာများကို မည်သို့ပြီးစီးအောင် ပြုလုပ်မည်ကို ရေးသားပါ။', 'Tell the Vendor about your experience or how you plan to finish the pieces.')}
              onChange={event => setMessage(event.target.value)}/>
            <span className="block text-right text-xs text-warm-umber">{message.length}/500</span>
          </label>
          <label className="flex items-start gap-3 rounded-lg bg-linen-canvas p-3 text-sm leading-6">
            <input type="checkbox" required checked={confirmed} disabled={busy}
              className="mt-0.5 size-4 shrink-0 accent-golden-ochre" onChange={event => setConfirmed(event.target.checked)}/>
            {t(`${formatDate(opp.deadline_date)} မတိုင်မီ ${opp.quantity} ခုလုံး ပြီးစီးအောင် ပြုလုပ်နိုင်ပါသည်။`, `I can finish all ${opp.quantity} pieces by ${formatDate(opp.deadline_date)}.`)}
          </label>
          {failed && <p role="alert" className="text-brick-error">{error || t('လျှောက်ထား၍မရပါ။ ထပ်မံကြိုးစားပါ။', 'Unable to apply. Please try again.')}</p>}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-nude-hairline bg-creamy-ivory px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
            <Button type="button" variant="outline" disabled={busy} onClick={close} className="w-full sm:w-auto">{t('မလုပ်တော့ပါ', 'Cancel')}</Button>
            <Button type="submit" variant="accent" disabled={!confirmed || busy} className="w-full sm:w-auto">{busy ? t('ပေးပို့နေပါသည်…', 'Sending…') : t('လျှောက်လွှာ တင်သွင်းမည်', 'Submit Application')}</Button>
          </div>
        </form>
      )}
    </dialog>
  </>
}
