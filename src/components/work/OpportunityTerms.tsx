import { Package, Truck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { ProductLanguage } from '@/lib/domain/products'
import type { Opportunity } from '@/types/domain'

export function OpportunityTerms({
  opportunity: o,
  preview,
  language = 'en',
}: {
  opportunity: Opportunity
  preview: boolean
  language?: ProductLanguage
}) {
  const t = (my: string, en: string) => (language === 'my' ? my : en)
  return (
    <div className="space-y-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
      <div className="flex flex-wrap gap-2">
        <Badge variant={o.material_provider ? 'default' : 'neutral'}>
          <Package className="h-3.5 w-3.5" />
          {o.material_provider === 'vendor'
            ? t('လုပ်ငန်းရှင်က ပံ့ပိုးမည်', 'Materials Provided by Vendor')
            : o.material_provider === 'worker'
              ? t('လုပ်သားက စီစဉ်မည်', 'Worker Provides Materials')
              : t('ကုန်ကြမ်း · မသတ်မှတ်ထားပါ', 'Materials · Not specified')}
        </Badge>
        <Badge variant={o.delivery_method ? 'default' : 'neutral'}>
          <Truck className="h-3.5 w-3.5" />
          {o.delivery_method === 'vendor_pickup'
            ? t('လုပ်ငန်းရှင်က လာယူမည်', 'Vendor Pickup')
            : o.delivery_method === 'worker_delivery'
              ? t('လုပ်သားက ပို့ဆောင်မည်', 'Worker Delivery')
              : t('ပို့ဆောင်မှု · မသတ်မှတ်ထားပါ', 'Delivery · Not specified')}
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
