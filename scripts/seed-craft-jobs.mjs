import { readFileSync, existsSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) throw new Error('Set Supabase URL and service role key in .env.local.')
const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
const email = process.env.DEMO_VENDOR_EMAIL || 'vendor.demo@lattwel.local'
let vendor
for (let page=1; ; page++) {
  const {data,error} = await db.auth.admin.listUsers({page,perPage:1000})
  if (error) throw error
  vendor = data.users.find(u => u.email?.toLowerCase() === email.toLowerCase())
  if (vendor || data.users.length < 1000) break
}
if (!vendor) throw new Error('Demo vendor account missing. Create it with npm run seed:demo first.')
const {data:profile,error:profileError} = await db.from('profiles').select('role').eq('id',vendor.id).single()
if (profileError || profile?.role !== 'vendor') throw new Error('Demo account must have a vendor profile.')
const jobs = JSON.parse(readFileSync(new URL('../src/lib/data/demo-craft-jobs.json',import.meta.url),'utf8'))
const materials = JSON.parse(readFileSync(new URL('../src/lib/data/demo-materials.json',import.meta.url),'utf8'))
const {data:existing,error:readError} = await db.from('opportunities').select('id,skill_required,status')
if (readError) throw readError
const rows = []
for (const [index,[skill,...titles]] of jobs.entries()) {
  const count = existing.filter(o => o.skill_required === skill && o.status === 'open').length
  for (let i=0; i<Math.max(0,2-count); i++) {
    const id = '44444444-4444-4444-8444-' + String(999900000000 + index*10 + i)
    if (existing.some(o => o.id === id)) continue
    rows.push({id,vendor_id:vendor.id,skill_required:skill,title:titles[i],
      description:'Demo order for '+titles[i]+'. Make a consistent batch with neat finishing.',
      quantity:i ? 8 : 12,pay_amount_mmk:i ? 48000 : 36000,daily_minutes_needed:i ? 45 : 30,
      material_provider:rows.length < 5 ? 'vendor' : 'worker',material_availability:rows.length < 5 ? 'provided' : null,material_notes:materials[skill],delivery_method:'vendor_pickup',
      work_mode:'remote',deadline_date:new Date(Date.now()+(i ? 14 : 10)*86400000).toISOString().slice(0,10),status:'open'})
  }
}
if (rows.length) {
  const {error} = await db.from('opportunities').insert(rows)
  if (error) throw error
}
console.log('Added '+rows.length+' demo opportunities.')
