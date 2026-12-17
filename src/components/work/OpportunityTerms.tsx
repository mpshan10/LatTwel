import { Package, Truck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { Opportunity } from '@/types/domain'

export function OpportunityTerms({
  opportunity: o,
  preview,
}: {
  opportunity: Opportunity
  preview: boolean
}) {
  return (
    <div className="space-y-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
      <div className="flex flex-wrap gap-2">
        <Badge variant={o.material_provider ? 'default' : 'neutral'}>
          <Package className="h-3.5 w-3.5" />
          {o.material_provider === 'vendor'
            ? 'Materials Provided by Vendor'
            : o.material_provider === 'worker'
              ? 'Worker Provides Materials'
              : 'Materials · Not specified'}
        </Badge>
        <Badge variant={o.delivery_method ? 'default' : 'neutral'}>
          <Truck className="h-3.5 w-3.5" />
          {o.delivery_method === 'vendor_pickup'
            ? 'Vendor Pickup'
            : o.delivery_method === 'worker_delivery'
              ? 'Worker Delivery'
              : 'Delivery · Not specified'}
        </Badge>
      </div>
      {o.material_notes && (
        <p>
          <strong>Materials</strong> · {o.material_notes}
        </p>
      )}
      {o.delivery_notes && (
        <p>
          <strong>Collection &amp; delivery</strong> · {o.delivery_notes}
        </p>
      )}
      {preview && (
        <p className="text-xs">Demo opportunity · Illustrative pay only</p>
      )}
    </div>
  )
}
