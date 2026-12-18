'use client'

import { useLanguage } from '@/lib/i18n/language-context'
import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { CircleProvider } from '@/lib/circle/circle-store'
import { DirectChatDrawer } from '@/components/circle/DirectChatDrawer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'

export default function CircleLayout({ children }: { children: ReactNode }) {
  const { t } = useLanguage()
  const { currentUser, loading, busy, switchDemoRole } = useHer()

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl py-12 text-center text-sm text-warm-umber">
        {t('LatTwel အသိုင်းအဝိုင်းကို ဖွင့်နေပါသည်...', 'Loading LatTwel Circle…')}
      </div>
    )
  }

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="mx-auto max-w-xl text-center space-y-5 animate-fade-up">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-petal-cream text-golden-ochre">
          <Lock className="h-5 w-5" />
        </div>
        <Badge>{t('လုပ်သားများအတွက်သာ လုံခြုံသောနေရာ', 'A private space for workers')}</Badge>
        <CardTitle>{t('LatTwel အသိုင်းအဝိုင်းသည် လုပ်သားများအတွက်သာ သီးသန့်ဖြစ်သည်', 'LatTwel Circle is for workers only')}</CardTitle>
        <CardDescription>
          {t('အချင်းချင်း ပွင့်ပွင့်လင်းလင်း အားပေးကူညီနိုင်စေရန် လုပ်ငန်းရှင်များသည် LatTwel အသိုင်းအဝိုင်း ပို့စ်များနှင့် လေ့လာဖော် ရှာဖွေမှု ကို ဝင်ရောက်ကြည့်ရှုခွင့် မရှိပါ။ ပါဝင်ရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ။', 'Vendors cannot see Circle posts or peer matches. Switch to a worker account to join.')}

        </CardDescription>
        <div className="pt-2">
          <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>
            {t('လုပ်သားအကောင့်သို့ ပြောင်းရန်', 'Switch to a worker account')}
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
