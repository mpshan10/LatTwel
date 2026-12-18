import { Package, Truck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { ProductLanguage } from '@/lib/domain/products'
import type { Opportunity } from '@/types/domain'

export function OpportunityTerms({
  opportunity: o,
  preview,
  language = 'my',
  inline = false,
  categoryLabel,
}: {
  opportunity: Opportunity
  preview: boolean
  language?: ProductLanguage
  inline?: boolean
  categoryLabel?: string
}) {
  const t = (my: string, en: string) => (language === 'my' ? my : en)
  const materialLabel =
    o.material_provider === 'vendor'
      ? t('လုပ်ငန်းရှင်က ပံ့ပိုးမည်', 'Materials Provided by Vendor')
      : o.material_provider === 'worker'
        ? t('လုပ်သားက စီစဉ်မည်', 'Worker Provides Materials')
        : t('ကုန်ကြမ်း · မသတ်မှတ်ထားပါ', 'Materials · Not specified')
  const deliveryLabel =
    o.delivery_method === 'vendor_pickup'
      ? t('လုပ်ငန်းရှင်က လာယူမည်', 'Vendor Pickup')
      : o.delivery_method === 'worker_delivery'
        ? t('လုပ်သားက ပို့ဆောင်မည်', 'Worker Delivery')
        : t('ပို့ဆောင်မှု · မသတ်မှတ်ထားပါ', 'Delivery · Not specified')

  if (inline) {
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-xs leading-relaxed">
        <span className="font-semibold text-golden-ochre">
          {categoryLabel ?? o.skill_required}
        </span>
        <span aria-hidden="true" className="text-taupe-border">·</span>
        <span className="font-medium text-nude-brown">{materialLabel}</span>
        <span aria-hidden="true" className="text-taupe-border">·</span>
        <span className="font-medium text-nude-brown">{deliveryLabel}</span>
      </div>
    )
  }

  return (
    <div className="space-y-2 text-sm text-warm-umber [overflow-wrap:anywhere]">
      <div className="flex flex-wrap gap-2">
        <Badge variant={o.material_provider ? 'default' : 'neutral'}>
          <Package className="h-3.5 w-3.5" />
          {materialLabel}
        </Badge>
        <Badge variant={o.delivery_method ? 'default' : 'neutral'}>
          <Truck className="h-3.5 w-3.5" />
          {deliveryLabel}
        </Badge>
      </div>
      <section className="space-y-2 rounded-xl border border-nude-hairline bg-creamy-ivory p-3">
        <h3 className="flex items-center gap-2 font-semibold text-espresso-ink">
          <Package size={16} className="shrink-0 text-golden-ochre" />
          {o.material_provider === 'vendor'
            ? t('လုပ်ငန်းရှင် ပံ့ပိုးမည့်ပစ္စည်းများ', 'Vendor supplies')
            : o.material_provider === 'worker'
              ? t('လုပ်သား စီစဉ်ရမည့်ပစ္စည်းများ', 'Worker provides')
              : t('လိုအပ်သောပစ္စည်းများ', 'Materials')}</h3>
        {o.material_notes ? (
          <ul className="list-disc space-y-1 pl-5 leading-relaxed">
            {o.material_notes.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).map((item, index) => <li key={index}>{item}</li>)}
          </ul>
        ) : <p className="text-xs">{t('ပစ္စည်းအသေးစိတ် မဖော်ပြထားပါ။', 'Material details have not been specified.')}</p>}
      </section>
      {o.material_provider === 'vendor' && o.worker_material_notes && (
        <section className="space-y-2 rounded-xl border border-nude-hairline bg-creamy-ivory p-3">
          <h3 className="font-semibold text-espresso-ink">{t('လုပ်သား စီစဉ်ရမည့်ပစ္စည်းများ', 'Worker brings')}</h3>
          <ul className="list-disc space-y-1 pl-5 leading-relaxed">
            {o.worker_material_notes.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).map((item, index) => <li key={index}>{item}</li>)}
          </ul>
        </section>
      )}
      {o.delivery_notes && (
        <p>
          <strong>{t('လက်ခံယူခြင်းနှင့် ပို့ဆောင်ခြင်း', 'Collection & delivery')}</strong>{' '}
          · {o.delivery_notes}
        </p>
      )}
      {preview && (
        <p className="text-xs">
          {t(
            'နမူနာအလုပ်နှင့် နမူနာလုပ်အားခ ဖြစ်ပါသည်။',
            'Demo opportunity · Illustrative pay only'
          )}
        </p>
      )}
    </div>
  )
}
