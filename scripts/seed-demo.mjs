import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

function loadEnvFile(filename) {
  const fullPath = resolve(process.cwd(), filename)
  if (!existsSync(fullPath)) return
  const lines = readFileSync(fullPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
    if (!process.env[key]) process.env[key] = value
  }
}

loadEnvFile('.env.local')
loadEnvFile('.env')

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local'
  )
  process.exit(1)
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const DEMO_USERS = [
  {
    email: process.env.DEMO_WORKER_EMAIL || 'worker.demo@lattwel.local',
    password: process.env.DEMO_WORKER_PASSWORD || 'LatTwelDemoPassword123!',
    profile: {
      name: 'Thiri',
      role: 'worker',
      business_name: null,
      bio: 'Balancing caregiving responsibilities while crafting neat cotton crochet pieces.',
      skills: ['crochet'],
      is_work_ready: true,
      experienced: false,
      daily_minutes: 30,
      busy_hours: '7:00–9:00 AM school run, 5:30–7:30 PM family dinner',
      skill_goal: 'crochet',
      craft_interests: ['crochet'],
      location: 'Yangon',
      work_mode: 'remote',
    },
  },
  {
    email: 'may.worker@lattwel.local',
    password: 'LatTwelDemoPassword123!',
    profile: {
      name: 'May',
      role: 'worker',
      business_name: null,
      bio: 'Experienced crocheter specializing in table mats and cup sleeves.',
      skills: ['crochet'],
      is_work_ready: true,
      experienced: true,
      daily_minutes: 45,
      busy_hours: '8:00–10:00 AM chores',
      skill_goal: 'crochet',
      craft_interests: ['crochet'],
      location: 'Mandalay',
      work_mode: 'remote',
    },
  },
  {
    email: process.env.DEMO_VENDOR_EMAIL || 'vendor.demo@lattwel.local',
    password: process.env.DEMO_VENDOR_PASSWORD || 'LatTwelDemoPassword123!',
    profile: {
      name: 'Daw Aye',
      role: 'vendor',
      business_name: 'Mingalar Handmade',
      skills: [],
      is_work_ready: false,
      experienced: false,
      daily_minutes: 30,
      busy_hours: '',
      skill_goal: 'crochet',
    },
  },
]

async function ensureAuthUser({ email, password, profile }) {
  const { data: listData } = await supabase.auth.admin.listUsers()
  let user = listData?.users?.find((u) => u.email === email)

  if (!user) {
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (error) throw error
    user = data.user
  }

  const { error: profileError } = await supabase.from('profiles').upsert({
    id: user.id,
    ...profile,
  })
  if (profileError) throw profileError

  return user.id
}

async function run() {
  const ids = {}
  for (const entry of DEMO_USERS) {
    ids[entry.profile.name] = await ensureAuthUser(entry)
    console.log(`Seeded ${entry.profile.role}: ${entry.profile.name} (${entry.email})`)
  }

  const vendorId = ids['Daw Aye']
  const mayId = ids['May']

  // Seed realistic MMK Opportunities (1 open, 1 completed for live Impact Report)
  const { data: existingOpps } = await supabase.from('opportunities').select('id')
  if (!existingOpps || existingOpps.length === 0) {
    const { data: insertedOpps, error: oppErr } = await supabase
      .from('opportunities')
      .insert([
        {
          vendor_id: vendorId,
          title: 'Handmade Crochet Coasters',
          description:
            'Natural beige 10cm cotton coasters for our Yangon cafe retail shelf. Consistent flat edge required.',
          skill_required: 'crochet',
          quantity: 20,
          pay_amount_mmk: 36000,
          daily_minutes_needed: 30,
          material_availability: 'provided',
          material_provider: 'vendor',
          material_notes: 'Cotton yarn, crochet hooks and stitch markers',
          delivery_method: 'vendor_pickup',
          location: 'Yangon',
          work_mode: 'pickup',
          deadline_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
          status: 'open',
        },
        {
          vendor_id: vendorId,
          title: 'Crochet Cup Sleeves',
          description: 'Soft cotton sleeves for takeaway coffee cups.',
          skill_required: 'crochet',
          quantity: 12,
          pay_amount_mmk: 24000,
          daily_minutes_needed: 20,
          material_availability: 'provided',
          material_provider: 'vendor',
          material_notes: 'Cotton yarn, crochet hooks and stitch markers',
          delivery_method: 'worker_delivery',
          location: 'Yangon',
          work_mode: 'remote',
          deadline_date: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
          status: 'open',
        },
        {
          vendor_id: vendorId,
          title: 'Crochet Table Mats',
          description: 'Completed pilot batch for local craft boutique.',
          skill_required: 'crochet',
          quantity: 15,
          pay_amount_mmk: 45000,
          daily_minutes_needed: 30,
          material_availability: 'provided',
          material_provider: 'vendor',
          material_notes: 'Cotton yarn, crochet hooks and stitch markers',
          delivery_method: 'vendor_pickup',
          location: 'Yangon',
          work_mode: 'remote',
          deadline_date: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10),
          status: 'completed',
        },
      ])
      .select()

    if (oppErr) throw oppErr

    const completedOpp = insertedOpps?.find((o) => o.status === 'completed')
    if (completedOpp) {
      const { data: paidApp } = await supabase.from('applications').insert({
        opportunity_id: completedOpp.id,
        worker_id: mayId,
        status: 'paid',
        worker_message: 'Ready to complete on time.',
        deadline_confirmed: true,
        submission_notes: 'All 15 table mats steamed flat and packed neatly.',
        paid_at: new Date().toISOString(),
      }).select().single()
      if (paidApp) {
        await supabase.from('payout_transactions').insert({
          application_id: paidApp.id,
          opportunity_id: completedOpp.id,
          vendor_id: vendorId,
          worker_id: mayId,
          amount_mmk: completedOpp.pay_amount_mmk,
          status: 'recorded',
          payment_method: 'platform_recorded',
        })
      }
    }
    console.log('Seeded MMK Opportunities and historical paid Application.')
  }

  // Seed initial Circle Posts
  const { data: existingPosts } = await supabase.from('circle_posts').select('id')
  if (!existingPosts || existingPosts.length === 0) {
    await supabase.from('circle_posts').insert([
      {
        author_id: mayId,
        tag: 'Tips',
        content:
          'Taking a quick daylight photo of my first swatch helped me spot uneven edge tension before starting the full coaster set.',
        likes_count: 7,
      },
      {
        author_id: mayId,
        tag: 'Wins',
        content:
          'Completed my first 15 botanical table mats during afternoon nap hours — 45,000 MMK earned from home!',
        likes_count: 14,
      },
    ])
    console.log('Seeded LatTwel Circle posts.')
  }

  console.log('LatTwel demo seed complete.')
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
