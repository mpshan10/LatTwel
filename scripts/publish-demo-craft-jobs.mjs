import { existsSync, readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
if (!url || !key) throw new Error('Missing Supabase public configuration.')
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
const { data: login, error: loginError } = await db.auth.signInWithPassword({
  email: process.env.DEMO_VENDOR_EMAIL || 'vendor.demo@lattwel.local',
  password: process.env.DEMO_VENDOR_PASSWORD || 'LatTwelDemoPassword123!',
})
if (loginError || !login.user) throw new Error('Demo vendor login failed.')
const { data: profile, error: profileError } = await db.from('profiles')
  .select('role').eq('id', login.user.id).single()
if (profileError || profile?.role !== 'vendor') throw new Error('Demo account is not a vendor.')
const [{ data: products, error: productError }, { data: jobs, error: jobsError }] = await Promise.all([
  db.from('craft_products').select('skill_slug,title,sort_order').eq('is_active', true).order('sort_order'),
  db.from('opportunities').select('skill_required,title').eq('status', 'open'),
])
if (productError || jobsError) throw new Error('Could not read the active catalog or opportunities.')
const skills = [...new Set(products.map(p => p.skill_slug))]
const materials = JSON.parse(readFileSync(new URL('../src/lib/data/demo-materials.json', import.meta.url), 'utf8'))
const rows = []
for (const skill of skills) {
  const current = jobs.filter(j => j.skill_required === skill)
  const candidates = products.filter(p => p.skill_slug === skill && !current.some(j => j.title === p.title))
  for (const product of candidates.slice(0, Math.max(0, 2 - current.length))) {
    rows.push({ vendor_id: login.user.id, title: product.title, skill_required: skill,
      description: `Demo order: make a consistent batch of ${product.title} with neat finishing.`,
      quantity: 10, pay_amount_mmk: 30000, daily_minutes_needed: 30,
      material_provider: rows.length < 5 ? 'vendor' : 'worker', material_availability: rows.length < 5 ? 'provided' : null, material_notes: materials[skill], delivery_method: 'vendor_pickup',
      work_mode: 'remote', deadline_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), status: 'open' })
  }
}
console.log(`Prepared ${rows.length} demo jobs for ${skills.length} catalog skills.`)
if (process.argv.includes('--publish') && rows.length) {
  const { error } = await db.from('opportunities').insert(rows)
  if (error) throw new Error(`Publication failed: ${error.code || error.message}`)
  console.log(`Published ${rows.length} demo jobs.`)
}
await db.auth.signOut()
