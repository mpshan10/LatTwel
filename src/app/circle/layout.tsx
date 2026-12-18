'use client'

import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { CircleProvider } from '@/lib/circle/circle-store'
import { DirectChatDrawer } from '@/components/circle/DirectChatDrawer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'

export default function CircleLayout({ children }: { children: ReactNode }) {
  const { currentUser, loading, busy, switchDemoRole } = useHer()

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl py-12 text-center text-sm text-warm-umber">
        LatTwel အသိုင်းအဝိုင်းကို ဖွင့်နေပါသည်...
      </div>
    )
  }

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="mx-auto max-w-xl text-center space-y-5 animate-fade-up">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-petal-cream text-golden-ochre">
          <Lock className="h-5 w-5" />
        </div>
        <Badge>လုပ်သားများအတွက်သာ လုံခြုံသောနေရာ</Badge>
        <CardTitle>LatTwel အသိုင်းအဝိုင်းသည် လုပ်သားများအတွက်သာ သီးသန့်ဖြစ်သည်</CardTitle>
        <CardDescription>
          အချင်းချင်း ပွင့်ပွင့်လင်းလင်း အားပေးကူညီနိုင်စေရန် လုပ်ငန်းရှင်များသည် LatTwel အသိုင်းအဝိုင်း
          ပို့စ်များနှင့် Peer Matching ကို ဝင်ရောက်ကြည့်ရှုခွင့် မရှိပါ။ ပါဝင်ရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ။
        </CardDescription>
        <div className="pt-2">
          <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>
            လုပ်သားအကောင့်သို့ ပြောင်းရန်
          </Button>
        </div>
      </Card>
    )
  }

  return (
    <CircleProvider>
      {children}
      <DirectChatDrawer />
    </CircleProvider>
  )
}
