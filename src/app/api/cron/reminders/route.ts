import { createClient } from '@supabase/supabase-js'
import { getSupabaseConfig } from '@/lib/supabase/config'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import {
  getMyanmarNow,
  isDueWithinWindow,
  parseClockTime,
} from '@/lib/ai/time-parser'

interface DueRow {
  id: string
  worker_id: string
  title: string
  time_window: string
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret) {
    const auth = request.headers.get('authorization')
    if (auth !== `Bearer ${secret}`) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  const now = getMyanmarNow()
  const { url, isConfigured } = getSupabaseConfig()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  if (!isConfigured) {
    return Response.json({
      ok: true,
      mode: 'local-preview',
      checkedAtMyanmar: now.hhmm,
      dueCount: 0,
      items: [],
    })
  }

  let rows: DueRow[] = []
  let queryMode = 'supabase-live'

  if (serviceKey) {
    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data, error } = await admin
      .from('household_items')
      .select('id, worker_id, title, time_window')
      .eq('done', false)
      .neq('time_window', '')
      .limit(200)
    if (error) {
      return Response.json({ error: 'Failed to check reminders.' }, { status: 500 })
    }
    rows = (data ?? []) as DueRow[]
  } else {
    // Local dev / no service role key: check authenticated Worker's own items if signed in
    const client = await createServerSupabaseClient()
    const userRes = client ? await client.auth.getUser() : null
    if (client && userRes?.data?.user) {
      const { data, error } = await client
        .from('household_items')
        .select('id, worker_id, title, time_window')
        .eq('worker_id', userRes.data.user.id)
        .eq('done', false)
        .neq('time_window', '')
        .limit(100)
      if (!error) rows = (data ?? []) as DueRow[]
    } else {
      queryMode = 'supabase-live-unauthenticated'
    }
  }

  const due = rows.filter((row) => {
    const parsed = parseClockTime(row.time_window, now) ?? parseClockTime(row.title, now)
    if (!parsed) return false
    return isDueWithinWindow(parsed, now.hour, now.minute, 2)
  })

  return Response.json({
    ok: true,
    mode: queryMode,
    checkedAtMyanmar: now.hhmm,
    dueCount: due.length,
    items: due.map((row) => ({
      id: row.id,
      worker_id: row.worker_id,
      title: row.title,
      time_window: row.time_window,
    })),
  })
}
