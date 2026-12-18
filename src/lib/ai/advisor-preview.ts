import { z } from 'zod'
import { createInitialPreviewDataset } from '../data/seed-preview'
import { craftCategories } from '../data/craft-catalog'
import { productCategories } from '../domain/products'
import { DEFAULT_COMMUNITIES } from '../circle/catalog'
import type { AdvisorData } from './advisor-data'

// Loaded exclusively when the existing server configuration selects Local Preview.
// Demo input is never used to select a live identity or sent to the provider.
export function previewAdvisor(payload: unknown): AdvisorData {
  const demo=createInitialPreviewDataset()
  const strings=z.array(z.string().max(100)).max(80)
  const snapshot=z.object({
    worker:z.object({
      id:z.guid(),role:z.literal('worker'),skill_goal:z.string().max(100),
      skills:strings,craft_interests:strings.optional(),peer_matching_enabled:z.boolean().optional(),
      daily_minutes:z.number().int().positive().max(1440),experienced:z.boolean(),is_work_ready:z.boolean(),
    }),
    applications:z.array(z.object({opportunity_id:z.guid(),worker_id:z.guid()})).max(60).default([]),
    progress:z.array(z.object({worker_id:z.guid(),module_id:z.guid(),completed:z.boolean()})).max(60).default([]),
    opportunities:z.array(z.object({
      id:z.guid(),title:z.string().max(500),description:z.string().max(3000),skill_required:z.string().max(100),
      daily_minutes_needed:z.number().positive(),quantity:z.number().positive(),deadline_date:z.iso.date(),
      work_mode:z.string(),material_provider:z.string().nullish(),delivery_method:z.string().nullish(),
      pay_amount_mmk:z.number().int(),status:z.string(),
    })).max(60).default([]),
  }).parse(payload)
  const w=snapshot.worker
  const skills=productCategories.map(c=>({slug:c.key,label:c.en,label_my:c.my}))
  for (const c of craftCategories) {
    if (!skills.some(s=>s.slug===c.key)) skills.push({slug:c.key,label:c.labelEn,label_my:c.label})
  }
  const products=productCategories.flatMap(c=>c.products.map(p=>({skill_slug:c.key,title:p.en})))
  return {
    profile:{
      skill_goal:w.skill_goal,skills:w.skills,craft_interests:w.craft_interests ?? [w.skill_goal],
      experienced:w.experienced,is_work_ready:w.is_work_ready,daily_minutes:w.daily_minutes,
      peer_matching_enabled:w.peer_matching_enabled ?? true,
      completed:snapshot.progress.filter(p=>p.completed && p.worker_id===w.id).map(p=>p.module_id),
    },
    async hasApplied(id) {
      return snapshot.applications.some(a=>a.opportunity_id===id && a.worker_id===w.id)
    },
    async learning({skill}={}) {
      return {skills:skills.filter(s=>!skill || s.slug===skill),
        products:products.filter(p=>!skill || p.skill_slug===skill),
        modules:demo.modules.filter(m=>!skill || m.skill===skill)}
    },
    async opportunities({skill,id}={}) {
      const today=new Date(Date.now()+390*60000).toISOString().slice(0,10)
      return snapshot.opportunities.filter(o=>o.status==='open' && o.deadline_date>=today &&
        (!id || o.id===id) && (!skill || o.skill_required===skill)).slice(0,16)
        .map(o=>({...o,material_provider:o.material_provider??null,delivery_method:o.delivery_method??null}))
    },
    async communities() {
      return DEFAULT_COMMUNITIES.map(c=>({
        id:c.id,slug:c.slug,name_my:c.name_my,name_en:c.name_en,description_my:c.description_my,
        category:c.category,skill_slug:c.skill_slug??null,joined:false,
      }))
    },
    async peers({skill}={}) {
      return demo.profiles.filter(p=>p.id!==w.id && p.role==='worker' && p.peer_matching_enabled!==false &&
        (!skill || [p.skill_goal,...p.skills,...p.craft_interests??[]].includes(skill)))
        .map(p=>({id:p.id,name:p.name,skill_goal:p.skill_goal,skills:p.skills,
          craft_interests:p.craft_interests??[p.skill_goal],joined_community_slugs:['general-lounge',p.skill_goal.replace(/\s+/g,'-')]}))
    },
  }
}
