import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { scorePeerMatches } from '../circle/peer-matching.ts'

const id = z.string().uuid()
const skill = z.string().trim().min(1).max(100)
const words = z.array(skill).max(80)
const text = z.string().max(500)
const page = z.number().int().min(0).max(49).optional()
const search = z.strictObject({ skill: skill.optional(), page })
const profileSchema = z.object({
  role: z.literal('worker'), work_mode: z.enum(['remote','hybrid','pickup']), skill_goal: skill, skills: words, craft_interests: words,
  daily_minutes: z.number().int().positive(), experienced: z.boolean(),
  is_work_ready: z.boolean(), peer_matching_enabled: z.boolean(),
})
const course = z.object({
  id, skill, title: text, summary: z.string().max(3000), order_index: z.number().int(),
  duration_minutes: z.number().int().positive(),
})
const opportunity = z.object({
  id, title: text, description: text, skill_required: skill, quantity: z.number().int().positive(),
  pay_amount_mmk: z.number().int().positive().optional(),
  daily_minutes_needed: z.number().positive(), deadline_date: z.iso.date(), work_mode: skill,
  material_provider: skill.nullable(), delivery_method: skill.nullable(),
})
const community = z.object({
  id, slug: z.string().regex(/^[a-z0-9-]{1,100}$/), name_en: text, name_my: text,
  description_my: z.string().max(2000), skill_slug: skill.nullable(), category: z.enum(['craft','life']),
})
const peer = z.object({
  id, name: text, skill_goal: skill, skills: words, craft_interests: words, joined_community_slugs: words,
})
const candidate = peer.extend({
  peer_matching_enabled: z.boolean(), daily_minutes: z.number().int(), is_work_ready: z.boolean(),
  work_mode: z.enum(['remote','pickup','hybrid']),
})

async function bounded<T>(operation: PromiseLike<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted()
  let abort!: () => void
  const cancelled = new Promise<never>((_, reject) => {
    abort = () => reject(new Error('Advisor request cancelled'))
    signal.addEventListener('abort', abort, {once:true})
  })
  try {
    return await Promise.race([operation, cancelled])
  } finally {
    signal.removeEventListener('abort', abort)
  }
}

// Request-scoped. Only pass the cookie-backed server client, never an admin client.
export async function createAdvisorData(client: SupabaseClient, outer?: AbortSignal) {
  const timer = AbortSignal.timeout(12000)
  const signal = outer ? AbortSignal.any([outer, timer]) : timer
  const auth = await bounded(client.auth.getUser(), signal)
  if (auth.error || !auth.data.user) throw new Error('Authentication required')
  const uid = id.parse(auth.data.user.id)

  type Query = { range(start:number, end:number): {
    abortSignal(signal:AbortSignal): PromiseLike<{data:unknown;error:unknown}>
  }}
  async function rows<T extends z.ZodType>(query:Query, schema:T, size:number, index = 0) {
    const start = index * size
    const local = AbortSignal.any([signal, AbortSignal.timeout(3000)])
    const result = await bounded(query.range(start, start + size - 1).abortSignal(local), local)
    if (result.error) throw new Error('Advisor read failed')
    const parsed = z.array(schema).max(size).safeParse(result.data)
    if (!parsed.success) throw new Error('Invalid advisor data')
    return parsed.data
  }

  const [own] = await rows(client.from('profiles')
    .select('role,work_mode,skill_goal,skills,craft_interests,daily_minutes,experienced,is_work_ready,peer_matching_enabled')
    .eq('id', uid).eq('role', 'worker'), profileSchema, 1)
  if (!own) throw new Error('Worker account required')
  const progress = await rows(client.from('worker_module_progress').select('module_id')
    .eq('worker_id', uid).eq('completed', true).order('module_id'), z.object({ module_id:id }), 100)
    .catch(() => {
      signal.throwIfAborted()
      return null
    })
  const {role: _role, work_mode, ...preferences} = own
  const profile = {...preferences, completed: progress?.map(row => row.module_id) ?? [],
    ...(!progress || progress.length === 100 ? { progressUnavailable: true } : {})}

  async function learning(input: z.input<typeof search> = {}) {
    const {skill: topic,page} = search.parse(input)
    const s = client.from('craft_skills').select('slug,label,label_my').eq('is_active',true)
    const p = client.from('craft_products').select('skill_slug,title').eq('is_active',true)
    const m = client.from('learning_modules').select('id,title,skill,summary,order_index,duration_minutes').is('archived_at',null)
    if (topic) {
      s.eq('slug', topic)
      p.eq('skill_slug', topic)
      m.eq('skill', topic)
    }
    const [skills, products, modules] = await Promise.all([
      rows(s.order('sort_order').order('slug'), z.object({slug:skill,label:text,label_my:text}), 24, page),
      rows(p.order('sort_order').order('id'), z.object({skill_slug:skill,title:text}), 60, page),
      rows(m.order('order_index').order('id'), course, 24, page),
    ])
    return {skills, products, modules}
  }

  const filters = search.extend({id:id.optional()})
  async function opportunities(input:z.input<typeof filters> = {}) {
    const {id,skill,page} = filters.parse(input)
    const today = new Date(Date.now() + 390 * 60_000).toISOString().slice(0,10) // Myanmar date
    const q = client.from('opportunities')
      .select('id,title,description,skill_required,quantity,pay_amount_mmk,daily_minutes_needed,deadline_date,work_mode,material_provider,delivery_method')
      .eq('status','open').gte('deadline_date',today)
    if (id) q.eq('id',id)
    if (skill) q.eq('skill_required',skill)
    return rows(q.order('deadline_date').order('id'), opportunity, id ? 1 : 16, page)
  }

  async function communities(input:{page?:number} = {}) {
    const index = z.strictObject({page}).parse(input).page
    const list = await rows(client.from('communities')
      .select('id,slug,name_en,name_my,description_my,skill_slug,category')
      .order('sort_order').order('id'), community, 24, index)
    if (!list.length) return []
    const memberships = await rows(client.from('community_memberships').select('community_id')
      .eq('worker_id',uid).in('community_id',list.map(c=>c.id)), z.object({community_id:id}), 24)
    const joined = new Set(memberships.map(row=>row.community_id))
    return list.map(c=>({...c,joined:joined.has(c.id)}))
  }

  async function peers(input:z.input<typeof search> = {}) {
    const {skill:topic,page} = search.parse(input)
    if (!own.peer_matching_enabled) return []
    const directory = await rows(client.rpc('worker_peer_directory')
      .select('id,name,skill_goal,skills,craft_interests,joined_community_slugs,peer_matching_enabled,daily_minutes,is_work_ready,work_mode')
      .eq('peer_matching_enabled',true).neq('id',uid).order('id'), candidate, 32, page)
    const pool = directory.filter(p => p.peer_matching_enabled && p.id !== uid && (!topic ||
      [p.skill_goal,...p.skills,...p.craft_interests].some(s=>s.toLowerCase()===topic.toLowerCase())))
    if (!pool.length) return []
    // Exclude both directions of all prior requests, including declines. No intro notes.
    const ids = pool.map(p=>p.id)
    const [sent,received,joined] = await Promise.all([
      rows(client.from('learning_partner_requests').select('recipient_id').eq('sender_id',uid)
        .in('recipient_id',ids),z.object({recipient_id:id}),32),
      rows(client.from('learning_partner_requests').select('sender_id').eq('recipient_id',uid)
        .in('sender_id',ids),z.object({sender_id:id}),32),
      communities(),
    ])
    const skip = new Set([...sent.map(x=>x.recipient_id),...received.map(x=>x.sender_id)])
    const common = {bio:'',location:null,posts_count:0}
    const slugs = joined.filter(c=>c.joined).map(c=>c.slug)
    const self = {...own,...common,name:'',id:uid,work_mode,joined_community_slugs:slugs}
    const ranked = scorePeerMatches(self,pool.filter(p=>!skip.has(p.id)).map(p=>({...p,...common})),slugs)
    // Never return the matcher's schedule/location explanations.
    return ranked.map(match=>peer.parse(match.worker))
  }

  // Internal confirmation guard only. No application records go to the model.
  async function hasApplied(opportunityId:string) {
    const selected = id.parse(opportunityId)
    const found = await rows(client.from('applications').select('opportunity_id')
      .eq('worker_id',uid).eq('opportunity_id',selected), z.object({opportunity_id:id}), 1)
    return found.length > 0
  }

  return {profile, learning, opportunities, communities, peers, hasApplied}
}

export type AdvisorData = Awaited<ReturnType<typeof createAdvisorData>>
