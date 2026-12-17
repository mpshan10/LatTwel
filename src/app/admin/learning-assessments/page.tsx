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
    return <Card className="space-y-3">
      <h1 className="text-2xl font-semibold">Learning Assessments</h1>
      <p className="text-[#625b6e]">This page requires a signed-in learning administrator.</p>
      {client && <ReviewerSignIn />}
      <Link href="/" className="font-medium text-[#5b34b4] underline">Return to HER</Link>
    </Card>
  }
  const [assessments, modules, workers] = await Promise.all([
    client.from('learning_assessments').select('*').order('submitted_at',{ascending:false}),
    client.from('learning_modules').select('*'),
    client.from('profiles').select('id,name,skills,daily_minutes,is_work_ready').eq('role','worker'),
  ])
  if (assessments.error || modules.error || workers.error) {
    return <Card role="alert">Could not load Learning Assessments. Check that the assessment migration is applied.</Card>
  }
  return <AssessmentDashboard assessments={assessments.data as Assessment[]} modules={modules.data as LearningModule[]} workers={workers.data} />
}
