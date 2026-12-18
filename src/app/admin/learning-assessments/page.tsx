import { LocalizedText } from '@/lib/i18n/language-context'
import Link from 'next/link'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { Card } from '@/components/ui/card'
import type { LearningModule } from '@/types/domain'
import type { Assessment } from '@/app/learn/assessment-data'
import AssessmentDashboard from './assessment-dashboard'
import ReviewerSignIn from './reviewer-sign-in'

export default async function AssessmentsPage() {
  const client = await createServerSupabaseClient()
  const { data } = client ? await client.auth.getUser() : { data: null }
  if (!client || data?.user?.app_metadata?.learning_assessor !== true) {
    return <Card className="space-y-4">
      <h1 className="font-display text-2xl font-bold tracking-tight text-espresso-ink"><LocalizedText my="သင်ယူမှု အကဲဖြတ်စစ်ဆေးခြင်း" en="Learning assessments" /></h1>
      <p className="leading-relaxed text-warm-umber"><LocalizedText my="ဤစာမျက်နှာကို ဝင်ရောက်ရန် သင်ယူမှု စီမံခန့်ခွဲသူအကောင့်ဖြင့် ဝင်ရောက်ရန် လိုအပ်ပါသည်။" en="Sign in with a reviewer account to access this page." /></p>
      {client && <ReviewerSignIn />}
      <Link href="/" className="text-sm font-medium text-golden-ochre underline transition-colors duration-150 hover:text-golden-ochre/80"><LocalizedText my="ပင်မစာမျက်နှာသို့ ပြန်သွားရန်" en="Back to home" /></Link>
    </Card>
  }
  const [assessments, modules, workers] = await Promise.all([
    client.from('learning_assessments').select('*').order('submitted_at',{ascending:false}),
    client.from('learning_modules').select('*'),
    client.from('profiles').select('id,name,skills,daily_minutes,is_work_ready').eq('role','worker'),
  ])
  if (assessments.error || modules.error || workers.error) {
    return <Card role="alert"><LocalizedText my="အကဲဖြတ်ချက်များကို မဖွင့်နိုင်ပါ။ ဒေတာဘေ့စ် ပြင်ဆင်မှုကို စစ်ဆေးပါ။" en="Could not load Learning Assessments. Check that the assessment migration is applied." /></Card>
  }
  return <AssessmentDashboard assessments={assessments.data as Assessment[]} modules={modules.data as LearningModule[]} workers={workers.data} />
}
