'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { getSupabaseConfig } from '@/lib/supabase/config'
import {
  computeImpactReport,
  createInitialPreviewDataset,
  PREVIEW_VENDOR_ID,
  PREVIEW_WORKER_ID,
  type PreviewDataset,
} from '@/lib/data/seed-preview'
import type {
  Application,
  CirclePost,
  CircleTag,
  DailyPlan,
  ImpactReportData,
  LearningModule,
  Opportunity,
  Profile,
  Role,
  WorkerModuleProgress,
} from '@/types/domain'

const STORAGE_KEY = 'her_preview_dataset_v1'
const ROLE_STORAGE_KEY = 'her_preview_role_v1'

interface HerContextValue {
  mode: 'supabase-live' | 'local-preview'
  loading: boolean
  busy: boolean
  error: string | null
  currentUser: Profile | null
  profiles: Profile[]
  modules: LearningModule[]
  progress: WorkerModuleProgress[]
  opportunities: Opportunity[]
  applications: Application[]
  posts: CirclePost[]
  impact: ImpactReportData
  clearError: () => void
  refresh: () => Promise<void>
  submitReviewedApplication: (opportunityId: string, message: string, confirmed: boolean) => Promise<boolean>
  switchDemoRole: (role: Role, previewVendorId?: string) => Promise<boolean>
  signOut: () => Promise<void>
  saveOnboarding: (input: {
    name: string
    busyHours: string
    dailyMinutes: number
    skillGoal: string
    experienced: boolean
    practiceSampleFile?: File | null
  }) => Promise<DailyPlan | null>
  regenerateDailyPlan: () => Promise<DailyPlan | null>
  completeModule: (moduleId: string, practiceSampleFile?: File | null) => Promise<boolean>
  applyToOpportunity: (opportunityId: string) => Promise<boolean>
  submitApplicationWork: (
    applicationId: string,
    notes: string,
    imageFile?: File | null
  ) => Promise<boolean>
  createOpportunity: (input: {
    title: string
    description: string
    skillRequired: string
    quantity: number
    payAmountMmk: number
    dailyMinutesNeeded: number
    deadlineDate: string
  }) => Promise<boolean>
  assignApplication: (applicationId: string) => Promise<boolean>
  approveApplicationPayout: (applicationId: string) => Promise<boolean>
  createCirclePost: (input: {
    tag: CircleTag
    content: string
    imageFile?: File | null
  }) => Promise<boolean>
  likeCirclePost: (postId: string) => Promise<void>
  resetPreviewData: () => void
}

const HerContext = createContext<HerContextValue | null>(null)

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })
}

export function HerProvider({ children }: { children: ReactNode }) {
  const { isConfigured } = getSupabaseConfig()
  const mode: 'supabase-live' | 'local-preview' = isConfigured
    ? 'supabase-live'
    : 'local-preview'

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [dataset, setDataset] = useState<PreviewDataset>(() =>
    createInitialPreviewDataset()
  )
  const [activeUserId, setActiveUserId] = useState<string | null>(null)

  const persistPreview = useCallback((next: PreviewDataset, nextUserId?: string | null) => {
    if (typeof window === 'undefined') return
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      if (nextUserId !== undefined) {
        if (nextUserId) {
          window.sessionStorage.setItem(ROLE_STORAGE_KEY, nextUserId)
        } else {
          window.sessionStorage.removeItem(ROLE_STORAGE_KEY)
        }
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [])

  const loadFromSupabase = useCallback(async () => {
    const supabase = createBrowserSupabaseClient()
    if (!supabase) return

    setLoading(true)
    setError(null)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      const [profilesRes, modulesRes, oppsRes, appsRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: true }),
        supabase
          .from('learning_modules')
          .select('*')
          .order('order_index', { ascending: true }),
        supabase
          .from('opportunities')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('applications')
          .select('*')
          .order('created_at', { ascending: false }),
      ])

      const profiles = (profilesRes.data ?? []) as Profile[]
      const currentProfile = user
        ? profiles.find((p) => p.id === user.id) ?? null
        : null

      let progress: WorkerModuleProgress[] = []
      if (currentProfile?.role === 'worker') {
        const progressRes = await supabase
          .from('worker_module_progress')
          .select('*')
          .eq('worker_id', currentProfile.id)
        progress = (progressRes.data ?? []) as WorkerModuleProgress[]
      }

      let posts: CirclePost[] = []
      if (currentProfile?.role === 'worker') {
        const postsRes = await supabase
          .from('circle_posts')
          .select('*')
          .order('created_at', { ascending: false })
        posts = (postsRes.data ?? []) as CirclePost[]
      }

      const profileMap = new Map(profiles.map((p) => [p.id, p]))
      const opportunities = ((oppsRes.data ?? []) as Opportunity[]).map((opp) => ({
        ...opp,
        vendor_name:
          profileMap.get(opp.vendor_id)?.business_name ||
          profileMap.get(opp.vendor_id)?.name ||
          'Vendor',
      }))

      const enrichedPosts = posts.map((post) => ({
        ...post,
        author_name: profileMap.get(post.author_id)?.name || 'Worker',
      }))

      setDataset({
        profiles,
        modules: (modulesRes.data ?? []) as LearningModule[],
        progress,
        opportunities,
        applications: (appsRes.data ?? []) as Application[],
        posts: enrichedPosts,
      })
      setActiveUserId(user?.id ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Supabase data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (mode === 'supabase-live') {
      void loadFromSupabase()
      return
    }

    if (typeof window !== 'undefined') {
      try {
        const saved = window.sessionStorage.getItem(STORAGE_KEY)
        const savedUserId = window.sessionStorage.getItem(ROLE_STORAGE_KEY)
        if (saved) {
          setDataset(JSON.parse(saved) as PreviewDataset)
        }
        if (savedUserId) {
          setActiveUserId(savedUserId)
        }
      } catch {
        // Fallback to initial seed
      }
    }
    setLoading(false)
  }, [mode, loadFromSupabase])

  const uploadImage = useCallback(
    async (folder: string, file: File): Promise<string> => {
      if (mode === 'local-preview') {
        return fileToDataUrl(file)
      }
      const supabase = createBrowserSupabaseClient()
      if (!supabase) return fileToDataUrl(file)

      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${folder}/${crypto.randomUUID()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('her-uploads')
        .upload(path, file, { upsert: true })

      if (uploadError) {
        throw new Error(uploadError.message)
      }

      const { data } = supabase.storage.from('her-uploads').getPublicUrl(path)
      return data.publicUrl
    },
    [mode]
  )

  const currentUser = useMemo(
    () => dataset.profiles.find((p) => p.id === activeUserId) ?? null,
    [dataset.profiles, activeUserId]
  )

  const enrichedOpportunities = useMemo(() => {
    const profileMap = new Map(dataset.profiles.map((p) => [p.id, p]))
    return dataset.opportunities.map((opp) => ({
      ...opp,
      vendor_name:
        opp.vendor_name ||
        profileMap.get(opp.vendor_id)?.business_name ||
        profileMap.get(opp.vendor_id)?.name ||
        'Vendor',
    }))
  }, [dataset.opportunities, dataset.profiles])

  const enrichedApplications = useMemo(() => {
    const profileMap = new Map(dataset.profiles.map((p) => [p.id, p]))
    const oppMap = new Map(enrichedOpportunities.map((o) => [o.id, o]))
    return dataset.applications.map((app) => {
      const worker = profileMap.get(app.worker_id)
      return {
        ...app,
        opportunity: oppMap.get(app.opportunity_id),
        worker: worker
          ? {
              id: worker.id,
              name: worker.name,
              is_work_ready: worker.is_work_ready,
              skills: worker.skills,
              daily_minutes: worker.daily_minutes,
              practice_sample_url: worker.practice_sample_url,
            }
          : undefined,
      }
    })
  }, [dataset.applications, dataset.profiles, enrichedOpportunities])

  const impact = useMemo(
    () =>
      computeImpactReport(
        dataset.profiles,
        enrichedOpportunities,
        dataset.applications
      ),
    [dataset.profiles, enrichedOpportunities, dataset.applications]
  )

  const requestAiPlan = useCallback(
    async (
      dailyMinutes: number,
      busyHours: string,
      skillGoal: string,
      remainingModules: LearningModule[]
    ): Promise<DailyPlan> => {
      const res = await fetch('/api/ai/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dailyMinutes,
          busyHours,
          skillGoal,
          remainingModules,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.plan) {
        throw new Error(data.error || 'Failed to generate Daily Plan.')
      }
      return data.plan as DailyPlan
    },
    []
  )

  const switchDemoRole = useCallback(
    async (role: Role, previewVendorId?: string): Promise<boolean> => {
      setBusy(true)
      setError(null)
      try {
        if (mode === 'local-preview') {
          const vendor = dataset.profiles.find(p => p.role === 'vendor' && p.id === previewVendorId)
          const targetId = role === 'worker' ? PREVIEW_WORKER_ID : (vendor?.id ?? PREVIEW_VENDOR_ID)
          setActiveUserId(targetId)
          persistPreview(dataset, targetId)
          return true
        }

        const res = await fetch('/api/auth/demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data.error || 'Unable to switch demo role.')
          return false
        }
        await loadFromSupabase()
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to switch role.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [mode, dataset, persistPreview, loadFromSupabase]
  )

  const signOut = useCallback(async () => {
    setBusy(true)
    try {
      if (mode === 'supabase-live') {
        const supabase = createBrowserSupabaseClient()
        await supabase?.auth.signOut()
      }
      setActiveUserId(null)
      persistPreview(dataset, null)
    } finally {
      setBusy(false)
    }
  }, [mode, dataset, persistPreview])

  const saveOnboarding: HerContextValue['saveOnboarding'] = useCallback(
    async ({ name, busyHours, dailyMinutes, skillGoal, experienced, practiceSampleFile }) => {
      if (!currentUser || currentUser.role !== 'worker') {
        setError('Switch to the Worker role to save onboarding.')
        return null
      }

      setBusy(true)
      setError(null)
      try {
        let sampleUrl = currentUser.practice_sample_url
        if (practiceSampleFile) {
          sampleUrl = await uploadImage('practice-samples', practiceSampleFile)
        }

        const normalizedGoal = skillGoal.trim().toLowerCase() || 'crochet'
        const completedModuleIds = new Set(
          dataset.progress
            .filter((p) => p.worker_id === currentUser.id && p.completed)
            .map((p) => p.module_id)
        )

        const skillModules = dataset.modules.filter((m) => m.skill === normalizedGoal)
        const remainingModules = experienced
          ? []
          : skillModules.filter((m) => !completedModuleIds.has(m.id))

        const plan = await requestAiPlan(
          dailyMinutes,
          busyHours,
          normalizedGoal,
          remainingModules
        )

        // Q7: Experienced Worker + Practice Sample grants Work-Ready immediately
        const becomesWorkReady =
          currentUser.is_work_ready || Boolean(experienced && sampleUrl)
        const nextSkills = becomesWorkReady
          ? Array.from(new Set([...currentUser.skills, normalizedGoal]))
          : currentUser.skills

        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: updateErr } = await supabase
            .from('profiles')
            .update({
              name: name.trim(),
              busy_hours: busyHours.trim(),
              daily_minutes: dailyMinutes,
              skill_goal: normalizedGoal,
              experienced,
              practice_sample_url: sampleUrl,
              is_work_ready: becomesWorkReady,
              skills: nextSkills,
              daily_plan_json: plan,
              updated_at: new Date().toISOString(),
            })
            .eq('id', currentUser.id)

          if (updateErr) throw new Error(updateErr.message)
          await loadFromSupabase()
          return plan
        }

        setDataset((prev) => {
          const next: PreviewDataset = {
            ...prev,
            profiles: prev.profiles.map((p) =>
              p.id === currentUser.id
                ? {
                    ...p,
                    name: name.trim(),
                    busy_hours: busyHours.trim(),
                    daily_minutes: dailyMinutes,
                    skill_goal: normalizedGoal,
                    experienced,
                    practice_sample_url: sampleUrl,
                    is_work_ready: becomesWorkReady,
                    skills: nextSkills,
                    daily_plan_json: plan,
                  }
                : p
            ),
          }
          persistPreview(next)
          return next
        })
        return plan
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save onboarding.')
        return null
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      dataset.progress,
      dataset.modules,
      uploadImage,
      requestAiPlan,
      mode,
      loadFromSupabase,
      persistPreview,
    ]
  )

  const regenerateDailyPlan = useCallback(async (): Promise<DailyPlan | null> => {
    if (!currentUser || currentUser.role !== 'worker') return null
    setBusy(true)
    setError(null)
    try {
      const completedIds = new Set(
        dataset.progress
          .filter((p) => p.worker_id === currentUser.id && p.completed)
          .map((p) => p.module_id)
      )
      const remaining = dataset.modules.filter(
        (m) => m.skill === currentUser.skill_goal && !completedIds.has(m.id)
      )
      const plan = await requestAiPlan(
        currentUser.daily_minutes,
        currentUser.busy_hours,
        currentUser.skill_goal,
        remaining
      )

      if (mode === 'supabase-live') {
        const supabase = createBrowserSupabaseClient()
        await supabase
          ?.from('profiles')
          .update({
            daily_plan_json: plan,
            updated_at: new Date().toISOString(),
          })
          .eq('id', currentUser.id)
        await loadFromSupabase()
        return plan
      }

      setDataset((prev) => {
        const next: PreviewDataset = {
          ...prev,
          profiles: prev.profiles.map((p) =>
            p.id === currentUser.id ? { ...p, daily_plan_json: plan } : p
          ),
        }
        persistPreview(next)
        return next
      })
      return plan
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to regenerate plan.')
      return null
    } finally {
      setBusy(false)
    }
  }, [
    currentUser,
    dataset.progress,
    dataset.modules,
    requestAiPlan,
    mode,
    loadFromSupabase,
    persistPreview,
  ])

  const completeModule = useCallback(
    async (moduleId: string, practiceSampleFile?: File | null): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      const targetModule = dataset.modules.find((m) => m.id === moduleId)
      if (!targetModule) return false

      if (targetModule.requires_practice_sample && !practiceSampleFile && !currentUser.practice_sample_url) {
        setError('Please upload a Practice Sample photo to complete the final Learning Module.')
        return false
      }

      setBusy(true)
      setError(null)
      try {
        let sampleUrl: string | null = currentUser.practice_sample_url
        if (practiceSampleFile) {
          sampleUrl = await uploadImage('practice-samples', practiceSampleFile)
        }

        const skillModules = dataset.modules.filter((m) => m.skill === targetModule.skill)
        const existingDone = new Set(
          dataset.progress
            .filter((p) => p.worker_id === currentUser.id && p.completed)
            .map((p) => p.module_id)
        )
        existingDone.add(moduleId)

        const allModulesDone = skillModules.every((m) => existingDone.has(m.id))
        const becomesWorkReady = Boolean(allModulesDone && sampleUrl)
        const nextSkills = becomesWorkReady
          ? Array.from(new Set([...currentUser.skills, targetModule.skill]))
          : currentUser.skills

        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: progErr } = await supabase
            .from('worker_module_progress')
            .upsert({
              worker_id: currentUser.id,
              module_id: moduleId,
              completed: true,
              practice_sample_url: targetModule.requires_practice_sample ? sampleUrl : null,
              completed_at: new Date().toISOString(),
            })
          if (progErr) throw new Error(progErr.message)

          if (becomesWorkReady || sampleUrl !== currentUser.practice_sample_url) {
            const { error: profErr } = await supabase
              .from('profiles')
              .update({
                is_work_ready: currentUser.is_work_ready || becomesWorkReady,
                skills: nextSkills,
                practice_sample_url: sampleUrl,
                updated_at: new Date().toISOString(),
              })
              .eq('id', currentUser.id)
            if (profErr) throw new Error(profErr.message)
          }

          await loadFromSupabase()
          return true
        }

        setDataset((prev) => {
          const filteredProgress = prev.progress.filter(
            (p) => !(p.worker_id === currentUser.id && p.module_id === moduleId)
          )
          const next: PreviewDataset = {
            ...prev,
            progress: [
              ...filteredProgress,
              {
                worker_id: currentUser.id,
                module_id: moduleId,
                completed: true,
                practice_sample_url: targetModule.requires_practice_sample ? sampleUrl : null,
                completed_at: new Date().toISOString(),
              },
            ],
            profiles: prev.profiles.map((p) =>
              p.id === currentUser.id
                ? {
                    ...p,
                    is_work_ready: p.is_work_ready || becomesWorkReady,
                    skills: nextSkills,
                    practice_sample_url: sampleUrl,
                  }
                : p
            ),
          }
          persistPreview(next)
          return next
        })
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to complete module.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      dataset.modules,
      dataset.progress,
      uploadImage,
      mode,
      loadFromSupabase,
      persistPreview,
    ]
  )

  const applyToOpportunity = useCallback(
    async (opportunityId: string, message = '', confirmed = false): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      if (message.length > 500 || busy) return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: insertErr } = await supabase.from('applications').insert({
            opportunity_id: opportunityId,
            worker_id: currentUser.id,
            status: 'applied',
          })
          if (insertErr) throw new Error(insertErr.message)
          await loadFromSupabase()
          return true
        }

        if (dataset.applications.some(a => a.opportunity_id === opportunityId && a.worker_id === currentUser.id)) {
          throw new Error('You already applied for this Opportunity.')
        }
        const now = new Date().toISOString()
        const application: Application = {
          id: crypto.randomUUID(),
          opportunity_id: opportunityId,
          worker_id: currentUser.id,
          status: 'applied',
          worker_message: message.trim(),
          deadline_confirmed: confirmed,
          submission_image_url: null,
          submission_notes: null,
          created_at: now,
          updated_at: now,
        }
        const next = { ...dataset, applications: [application, ...dataset.applications] }
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        setDataset(next)
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to apply.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, dataset, busy]
  )

  const submitApplicationWork = useCallback(
    async (
      applicationId: string,
      notes: string,
      imageFile?: File | null
    ): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      if (!notes.trim()) {
        setError('Please include short completion notes with your Work Submission.')
        return false
      }

      setBusy(true)
      setError(null)
      try {
        if (!imageFile?.type.startsWith('image/') || !imageFile.size) {
          throw new Error('Choose a photo of the finished pieces.')
        }
        if (!dataset.applications.some(a => a.id === applicationId && a.worker_id === currentUser.id && a.status === 'assigned')) {
          throw new Error('This Application is no longer awaiting a Work Submission.')
        }
        const imageUrl = await uploadImage('work-submissions', imageFile)

        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: updateErr } = await supabase
            .from('applications')
            .update({
              status: 'submitted',
              submission_notes: notes.trim(),
              submission_image_url: imageUrl,
              updated_at: new Date().toISOString(),
            })
            .eq('id', applicationId)
            .eq('worker_id', currentUser.id)
            .eq('status', 'assigned')
            .select('id')
            .single()

          if (updateErr) throw new Error(updateErr.message)
          await loadFromSupabase()
          return true
        }

        const next: PreviewDataset = {
          ...dataset,
          applications: dataset.applications.map(a =>
            a.id === applicationId && a.worker_id === currentUser.id && a.status === 'assigned'
              ? {
                  ...a,
                  status: 'submitted',
                  submission_notes: notes.trim(),
                  submission_image_url: imageUrl,
                  updated_at: new Date().toISOString(),
                }
              : a
          ),
        }
        try {
          window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        } catch {
          throw new Error('Unable to save this photo in Local Preview. Try a smaller image.')
        }
        setDataset(next)
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to submit work.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, dataset, uploadImage, mode, loadFromSupabase]
  )

  const createOpportunity: HerContextValue['createOpportunity'] = useCallback(
    async (input) => {
      if (!currentUser || currentUser.role !== 'vendor') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: insertErr } = await supabase.from('opportunities').insert({
            vendor_id: currentUser.id,
            title: input.title.trim(),
            description: input.description.trim(),
            skill_required: input.skillRequired.trim().toLowerCase() || 'crochet',
            quantity: input.quantity,
            pay_amount_mmk: input.payAmountMmk,
            daily_minutes_needed: input.dailyMinutesNeeded,
            deadline_date: input.deadlineDate,
            status: 'open',
          })
          if (insertErr) throw new Error(insertErr.message)
          await loadFromSupabase()
          return true
        }

        setDataset((prev) => {
          const next: PreviewDataset = {
            ...prev,
            opportunities: [
              {
                id: crypto.randomUUID(),
                vendor_id: currentUser.id,
                vendor_name: currentUser.business_name || currentUser.name,
                title: input.title.trim(),
                description: input.description.trim(),
                skill_required: input.skillRequired.trim().toLowerCase() || 'crochet',
                quantity: input.quantity,
                pay_amount_mmk: input.payAmountMmk,
                daily_minutes_needed: input.dailyMinutesNeeded,
                deadline_date: input.deadlineDate,
                status: 'open',
                created_at: new Date().toISOString(),
              },
              ...prev.opportunities,
            ],
          }
          persistPreview(next)
          return next
        })
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to publish Opportunity.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, persistPreview]
  )

  const assignApplication = useCallback(
    async (applicationId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'vendor') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: rpcErr } = await supabase.rpc('assign_application', {
            p_application_id: applicationId,
          })
          if (rpcErr) throw new Error(rpcErr.message)
          await loadFromSupabase()
          return true
        }

        // Single-assignee atomic transition (Q8 & ADR-0001)
        setDataset((prev) => {
          const target = prev.applications.find(
            (a) => a.id === applicationId && a.status === 'applied'
          )
          if (!target) return prev

          const now = new Date().toISOString()
          const next: PreviewDataset = {
            ...prev,
            opportunities: prev.opportunities.map((o) =>
              o.id === target.opportunity_id ? { ...o, status: 'assigned' } : o
            ),
            applications: prev.applications.map((a) => {
              if (a.opportunity_id !== target.opportunity_id) return a
              if (a.id === applicationId) {
                return { ...a, status: 'assigned', updated_at: now }
              }
              if (a.status === 'applied') {
                return { ...a, status: 'not_selected', updated_at: now }
              }
              return a
            }),
          }
          persistPreview(next)
          return next
        })
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to assign Worker.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, persistPreview]
  )

  const approveApplicationPayout = useCallback(
    async (applicationId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'vendor') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: rpcErr } = await supabase.rpc('approve_application_payout', {
            p_application_id: applicationId,
          })
          if (rpcErr) throw new Error(rpcErr.message)
          await loadFromSupabase()
          return true
        }

        setDataset((prev) => {
          const target = prev.applications.find(
            (a) => a.id === applicationId && a.status === 'submitted'
          )
          if (!target) return prev

          const now = new Date().toISOString()
          const next: PreviewDataset = {
            ...prev,
            opportunities: prev.opportunities.map((o) =>
              o.id === target.opportunity_id ? { ...o, status: 'completed' } : o
            ),
            applications: prev.applications.map((a) =>
              a.id === applicationId
                ? { ...a, status: 'paid', updated_at: now }
                : a
            ),
          }
          persistPreview(next)
          return next
        })
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to approve payout.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, persistPreview]
  )

  const createCirclePost: HerContextValue['createCirclePost'] = useCallback(
    async ({ tag, content, imageFile }) => {
      if (!currentUser || currentUser.role !== 'worker') {
        setError('HER Circle is a Worker-only community.')
        return false
      }
      if (!content.trim()) return false

      setBusy(true)
      setError(null)
      try {
        const imageUrl = imageFile
          ? await uploadImage('circle-posts', imageFile)
          : null

        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')

          const { error: insertErr } = await supabase.from('circle_posts').insert({
            author_id: currentUser.id,
            tag,
            content: content.trim(),
            image_url: imageUrl,
          })
          if (insertErr) throw new Error(insertErr.message)
          await loadFromSupabase()
          return true
        }

        setDataset((prev) => {
          const next: PreviewDataset = {
            ...prev,
            posts: [
              {
                id: crypto.randomUUID(),
                author_id: currentUser.id,
                author_name: currentUser.name,
                tag,
                content: content.trim(),
                image_url: imageUrl,
                likes_count: 0,
                created_at: new Date().toISOString(),
              },
              ...prev.posts,
            ],
          }
          persistPreview(next)
          return next
        })
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to publish Circle Post.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, uploadImage, mode, loadFromSupabase, persistPreview]
  )

  const likeCirclePost = useCallback(
    async (postId: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          await supabase?.rpc('increment_circle_post_likes', { p_post_id: postId })
          await loadFromSupabase()
          return
        }

        setDataset((prev) => {
          const next: PreviewDataset = {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === postId ? { ...p, likes_count: p.likes_count + 1 } : p
            ),
          }
          persistPreview(next)
          return next
        })
      } catch {
        // Ignore transient like error
      }
    },
    [currentUser, mode, loadFromSupabase, persistPreview]
  )

  const resetPreviewData = useCallback(() => {
    const fresh = createInitialPreviewDataset()
    setDataset(fresh)
    setActiveUserId(null)
    persistPreview(fresh, null)
  }, [persistPreview])

  const value: HerContextValue = {
    mode,
    loading,
    busy,
    error,
    currentUser,
    profiles: dataset.profiles,
    modules: dataset.modules,
    progress: dataset.progress,
    opportunities: enrichedOpportunities,
    applications: enrichedApplications,
    posts: dataset.posts,
    impact,
    clearError: () => setError(null),
    refresh: loadFromSupabase,
    switchDemoRole,
    signOut,
    saveOnboarding,
    regenerateDailyPlan,
    completeModule,
    applyToOpportunity,
    submitApplicationWork,
    submitReviewedApplication: applyToOpportunity,
    createOpportunity,
    assignApplication,
    approveApplicationPayout,
    createCirclePost,
    likeCirclePost,
    resetPreviewData,
  }

  return <HerContext.Provider value={value}>{children}</HerContext.Provider>
}

export function useHer() {
  const ctx = useContext(HerContext)
  if (!ctx) {
    throw new Error('useHer must be used inside <HerProvider>')
  }
  return ctx
}
