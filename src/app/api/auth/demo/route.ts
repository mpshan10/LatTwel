import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createServerSupabaseClient } from '@/lib/supabase/server'

const DemoLoginSchema = z.object({
  role: z.enum(['worker', 'vendor']),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = DemoLoginSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid role. Expected worker or vendor.' },
        { status: 400 }
      )
    }

    const supabase = await createServerSupabaseClient()
    if (!supabase) {
      return NextResponse.json({
        ok: true,
        mode: 'local-preview',
        role: parsed.data.role,
      })
    }

    if (process.env.ENABLE_DEMO_LOGIN !== 'true') {
      return NextResponse.json({ error: 'Live demo login is disabled.' }, { status: 403 })
    }

    const email =
      parsed.data.role === 'worker'
        ? process.env.DEMO_WORKER_EMAIL || 'worker.demo@lattwel.local'
        : process.env.DEMO_VENDOR_EMAIL || 'vendor.demo@lattwel.local'

    const password =
      parsed.data.role === 'worker'
        ? process.env.DEMO_WORKER_PASSWORD || 'LatTwelDemoPassword123!'
        : process.env.DEMO_VENDOR_PASSWORD || 'LatTwelDemoPassword123!'

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error || !data.user) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            'Demo account not found. Run `npm run seed:demo` after configuring Supabase.',
        },
        { status: 401 }
      )
    }

    return NextResponse.json({
      ok: true,
      mode: 'supabase-live',
      role: parsed.data.role,
      userId: data.user.id,
    })
  } catch {
    return NextResponse.json(
      { error: 'Failed to switch demo account.' },
      { status: 500 }
    )
  }
}
