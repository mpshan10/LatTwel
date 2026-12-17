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
  SEED_LEARNING_MODULES,
  type PreviewDataset,
} from '@/lib/data/seed-preview'
import type {
  Application,
  CirclePost,
  CircleTag,
  DailyPlan,
  HouseholdItem,
  ImpactReportData,
  LearningModule,
  Opportunity,
  Profile,
  Role,
  WorkMode,
  WorkerModuleProgress,
} from '@/types/domain'
import type { PersonalSnapshot } from '@/types/assistant'

const STORAGE_KEY = 'lattwel_preview_dataset_v1'
const ROLE_STORAGE_KEY = 'lattwel_preview_role_v1'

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
  householdItems: HouseholdItem[]
  impact: ImpactReportData
  clearError: () => void
  refresh: () => Promise<void>
  commitPersonalSnapshot: (snapshot: PersonalSnapshot) => Promise<boolean>
  submitReviewedApplication: (opportunityId: string, message: string, confirmed: boolean) => Promise<boolean>
  switchDemoRole: (role: Role, previewVendorId?: string) => Promise<boolean>
  signOut: () => Promise<void>
  saveOnboarding: (input: {
    name: string
    busyHours: string
    dailyMinutes: number
    skillGoal: string
    experienced: boolean
    craftInterests?: string[]
    location?: string | null
    workMode?: WorkMode
    practiceSampleFile?: File | null
  }) => Promise<DailyPlan | null>
  regenerateDailyPlan: () => Promise<DailyPlan | null>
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

      const ownProfiles = (profilesRes.data ?? []) as Profile[]
      const vendorNames = user ? await supabase.rpc('public_vendor_names') : null
      if (vendorNames?.error) throw new Error('Could not load Vendor names.')
      const vendorApplicants = user && ownProfiles.some(profile => profile.id === user.id && profile.role === 'vendor')
        ? await supabase.rpc('vendor_applicant_profiles')
        : null
      if (vendorApplicants?.error) throw new Error('Could not load applicant profiles.')
      const applicantProfiles = (vendorApplicants?.data ?? []).map((item: {
        id: string; name: string; skills: string[]; is_work_ready: boolean; experienced: boolean; daily_minutes: number; skill_goal: string; craft_interests: string[]
      }): Profile => ({
        ...item, role: 'worker', business_name: null, busy_hours: '',
        practice_sample_url: null, daily_plan_json: null, created_at: '',
      }))
      const publicVendors = (vendorNames?.data ?? []).filter((item: { id: string }) => !ownProfiles.some(profile => profile.id === item.id)).map((item: {
        id: string; name: string; business_name: string | null
      }): Profile => ({
        ...item, role: 'vendor', skills: [], is_work_ready: false, experienced: false,
        daily_minutes: 30, busy_hours: '', skill_goal: '', practice_sample_url: null,
        daily_plan_json: null, created_at: '',
      }))
      const profiles = [...ownProfiles,...applicantProfiles,...publicVendors]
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
      let householdItems: HouseholdItem[] = []
      if (currentProfile?.role === 'worker') {
        const [postsRes, householdRes] = await Promise.all([
          supabase
            .from('circle_posts')
            .select('*')
            .order('created_at', { ascending: false }),
          supabase
            .from('household_items')
            .select('*')
            .eq('worker_id', currentProfile.id)
            .order('created_at', { ascending: false }),
        ])
        posts = (postsRes.data ?? []) as CirclePost[]
        if (!householdRes.error) {
          householdItems = (householdRes.data ?? []) as HouseholdItem[]
        }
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
        modules: ((modulesRes.data ?? []) as LearningModule[]).filter(module => !module.archived_at),
        progress,
        opportunities,
        applications: (appsRes.data ?? []) as Application[],
        posts: enrichedPosts,
        householdItems,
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
          const previous = JSON.parse(saved) as PreviewDataset
          const catalogChanged = previous.modules.some(module => !SEED_LEARNING_MODULES.some(current => current.id === module.id))
          setDataset({
            ...previous,
            modules: SEED_LEARNING_MODULES,
            householdItems: previous.householdItems ?? createInitialPreviewDataset().householdItems,
            profiles: catalogChanged ? previous.profiles.map(profile => {
              if (profile.role !== 'worker') return profile
              return { ...profile, daily_plan_json: null }
            }) : previous.profiles,
          })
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
              experienced: worker.experienced,
              skill_goal: worker.skill_goal,
              craft_interests: worker.craft_interests,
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
      remainingModules: LearningModule[],
      householdItems: HouseholdItem[] = []
    ): Promise<DailyPlan> => {
      const res = await fetch('/api/ai/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dailyMinutes,
          busyHours,
          skillGoal,
          householdItems,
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
    async ({ name, busyHours, dailyMinutes, skillGoal, experienced, craftInterests, location, workMode }) => {
      if (!currentUser || currentUser.role !== 'worker') {
        setError('Switch to the Worker role to save onboarding.')
        return null
      }

      setBusy(true)
      setError(null)
      try {
        const normalizedGoal = skillGoal.trim().toLowerCase() || 'crochet'
        const completedModuleIds = new Set(
          dataset.progress
            .filter((p) => p.worker_id === currentUser.id && p.completed)
            .map((p) => p.module_id)
        )

        const skillModules = dataset.modules.filter((m) => m.skill === normalizedGoal)
        const remainingModules = skillModules.filter((m) => !completedModuleIds.has(m.id))
        const workerHousehold = dataset.householdItems.filter(
          (i) => i.worker_id === currentUser.id
        )

        const plan = await requestAiPlan(
          dailyMinutes,
          busyHours,
          normalizedGoal,
          remainingModules,
          workerHousehold
        )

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
              ...(craftInterests ? { craft_interests: craftInterests } : {}),
              ...(location !== undefined ? { location } : {}),
              ...(workMode !== undefined ? { work_mode: workMode } : {}),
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
                    ...(craftInterests ? { craft_interests: craftInterests } : {}),
                    ...(location !== undefined ? { location } : {}),
                    ...(workMode !== undefined ? { work_mode: workMode } : {}),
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
      dataset.householdItems,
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
      const workerHousehold = dataset.householdItems.filter(
        (i) => i.worker_id === currentUser.id
      )
      const plan = await requestAiPlan(
        currentUser.daily_minutes,
        currentUser.busy_hours,
        currentUser.skill_goal,
        remaining,
        workerHousehold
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
    dataset.householdItems,
    requestAiPlan,
    mode,
    loadFromSupabase,
    persistPreview,
  ])

  const commitPersonalSnapshot = useCallback(
    async (snapshot: PersonalSnapshot): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      const workerId = currentUser.id
      const previousDataset = dataset

      const applyLocally = (prev: PreviewDataset): PreviewDataset => {
        const otherItems = prev.householdItems.filter((i) => i.worker_id !== workerId)
        const nextItems = snapshot.householdItems.map((i) => ({
          ...i,
          worker_id: workerId,
        }))
        return {
          ...prev,
          profiles: prev.profiles.map((p) =>
            p.id === workerId
              ? {
                  ...p,
                  busy_hours: snapshot.profile.busy_hours,
                  daily_minutes: snapshot.profile.daily_minutes,
                  daily_plan_json: snapshot.profile.daily_plan_json,
                  location: snapshot.profile.location ?? null,
                  work_mode: snapshot.profile.work_mode ?? 'remote',
                }
              : p
          ),
          householdItems: [...nextItems, ...otherItems],
        }
      }

      if (mode === 'local-preview') {
        const next = applyLocally(dataset)
        setDataset(next)
        persistPreview(next)
        return true
      }

      // Optimistic update in supabase-live, rolling back cleanly on error
      setDataset((prev) => applyLocally(prev))

      try {
        const supabase = createBrowserSupabaseClient()
        if (!supabase) throw new Error('Supabase client unavailable.')

        const { error: profileErr } = await supabase
          .from('profiles')
          .update({
            busy_hours: snapshot.profile.busy_hours,
            daily_minutes: snapshot.profile.daily_minutes,
            daily_plan_json: snapshot.profile.daily_plan_json,
            location: snapshot.profile.location ?? null,
            work_mode: snapshot.profile.work_mode ?? 'remote',
            updated_at: new Date().toISOString(),
          })
          .eq('id', workerId)
        if (profileErr) throw new Error(profileErr.message)

        const prevWorkerItems = previousDataset.householdItems.filter(
          (i) => i.worker_id === workerId
        )
        const nextIds = new Set(snapshot.householdItems.map((i) => i.id))
        const deletedIds = prevWorkerItems
          .filter((i) => !nextIds.has(i.id))
          .map((i) => i.id)

        if (deletedIds.length > 0) {
          const { error: delErr } = await supabase
            .from('household_items')
            .delete()
            .in('id', deletedIds)
            .eq('worker_id', workerId)
          if (delErr) throw new Error(delErr.message)
        }

        if (snapshot.householdItems.length > 0) {
          const rows = snapshot.householdItems.map((i) => ({
            id: i.id,
            worker_id: workerId,
            title: i.title,
            category: i.category,
            time_window: i.time_window,
            estimated_minutes: i.estimated_minutes,
            done: i.done,
            notes: i.notes,
            updated_at: new Date().toISOString(),
          }))
          const { error: upsertErr } = await supabase
            .from('household_items')
            .upsert(rows, { onConflict: 'id' })
          if (upsertErr) throw new Error(upsertErr.message)
        }

        return true
      } catch (err) {
        setDataset(previousDataset)
        setError(
          err instanceof Error ? err.message : 'Unable to save assistant changes.'
        )
        return false
      }
    },
    [currentUser, dataset, mode, persistPreview]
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
        setError('LatTwel Circle is a Worker-only community.')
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

  const clearError = useCallback(() => setError(null), [])

  const workerHouseholdItems = useMemo(
    () =>
      currentUser?.role === 'worker'
        ? dataset.householdItems.filter((i) => i.worker_id === currentUser.id)
        : [],
    [currentUser, dataset.householdItems]
  )

  const value: HerContextValue = useMemo(
    () => ({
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
      householdItems: workerHouseholdItems,
      impact,
      clearError,
      refresh: loadFromSupabase,
      commitPersonalSnapshot,
      switchDemoRole,
      signOut,
      saveOnboarding,
      regenerateDailyPlan,
      applyToOpportunity,
      submitApplicationWork,
      submitReviewedApplication: applyToOpportunity,
      createOpportunity,
      assignApplication,
      approveApplicationPayout,
      createCirclePost,
      likeCirclePost,
      resetPreviewData,
    }),
    [
      mode,
      loading,
      busy,
      error,
      currentUser,
      dataset.profiles,
      dataset.modules,
      dataset.progress,
      enrichedOpportunities,
      enrichedApplications,
      dataset.posts,
      workerHouseholdItems,
      impact,
      clearError,
      loadFromSupabase,
      commitPersonalSnapshot,
      switchDemoRole,
      signOut,
      saveOnboarding,
      regenerateDailyPlan,
      applyToOpportunity,
      submitApplicationWork,
      createOpportunity,
      assignApplication,
      approveApplicationPayout,
      createCirclePost,
      likeCirclePost,
      resetPreviewData,
    ]
  )

  return <HerContext.Provider value={value}>{children}</HerContext.Provider>
}

export function useHer() {
  const ctx = useContext(HerContext)
  if (!ctx) {
    throw new Error('useHer must be used inside <HerProvider>')
  }
  return ctx
}
