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
      {o.material_notes && (
        <p>
          <strong>{t('ကုန်ကြမ်းများ', 'Materials')}</strong> · {o.material_notes}
        </p>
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
