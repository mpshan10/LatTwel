'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { validateDraft, type OpportunityDraft } from '@/lib/domain/products'
import { checkPhoto, previewPhoto } from './work-photos'
import { usePathname } from 'next/navigation'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { getSupabaseConfig } from '@/lib/supabase/config'
import {
  computeImpactReport,
  createInitialPreviewDataset,
  connectPreview,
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
  switchDemoRole: (role: Role) => Promise<boolean>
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
  createOpportunity: (input: OpportunityDraft) => Promise<boolean>
  rejectApplication: (applicationId: string) => Promise<boolean>
  assignApplication: (applicationId: string) => Promise<boolean>
  approveApplicationPayout: (applicationId: string) => Promise<boolean>
  createCirclePost: (input: {
    tag: CircleTag
    content: string
    imageFile?: File | null
  }) => Promise<boolean>
  likeCirclePost: (postId: string) => Promise<void>
  selectPreviewProfile: (id: string) => void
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

  const pathname = usePathname()
  const livePath = mode === 'supabase-live' ? pathname : null
  const requestId = useRef(0)
  const [liveImpact, setLiveImpact] = useState<ImpactReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [dataset, setDataset] = useState<PreviewDataset>(() =>
    mode === 'local-preview'
      ? createInitialPreviewDataset()
      : { profiles: [], modules: [], progress: [], opportunities: [], applications: [], posts: [] }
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
      return true
    } catch {
      return false
    }
  }, [])

  const loadFromSupabase = useCallback(async () => {
    const supabase = createBrowserSupabaseClient()
    if (!supabase) return

    const request = ++requestId.current
    setLoading(true)
    setError(null)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      const [profilesRes, modulesRes, oppsRes, appsRes, report] = await Promise.all([
        supabase.rpc('her_directory'),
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
        supabase.rpc('her_impact'),
      ])
      for (const result of [profilesRes, modulesRes, oppsRes, appsRes, report]) {
        if (result.error) throw new Error(result.error.message)
      }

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

      const apps = (appsRes.data ?? []) as Application[]
      // Persist stable object references, sign only the display copies.
      const prefix = getSupabaseConfig().url.replace(/\/$/, '') + '/storage/v1/object/public/her-uploads/'
      const refs = [...profiles.map(p => p.practice_sample_url), ...apps.map(a => a.submission_image_url), ...posts.map(p => p.image_url)]
      const objectPath = (url: string | null) => {
        if (url?.startsWith('work-submissions/')) return url
        if (url?.startsWith(prefix)) return decodeURIComponent(url.slice(prefix.length))
        return null
      }
      const paths = [...new Set(refs.map(objectPath).filter((path): path is string => !!path))]
      const signed = new Map<string,string>()
      if (user && paths.length) {
        const { data, error } = await supabase.storage.from('her-uploads').createSignedUrls(paths, 3600)
        if (error) throw new Error(error.message)
        data?.forEach(item => {
          if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl)
        })
      }
      const display = (url: string | null) => {
        const path = objectPath(url)
        return path ? signed.get(path) ?? null : url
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

      if (request !== requestId.current) return
      setLiveImpact(report.data as ImpactReportData)
      setDataset({
        profiles: profiles.map(p => ({ ...p, practice_sample_url: display(p.practice_sample_url) })),
        modules: (modulesRes.data ?? []) as LearningModule[],
        progress,
        opportunities,
        applications: apps.map(a => ({ ...a, submission_image_url: objectPath(a.submission_image_url) ? display(a.submission_image_url) : null })),
        posts: enrichedPosts.map(p => ({ ...p, image_url: display(p.image_url) })),
      })
      setActiveUserId(user?.id ?? null)
    } catch (err) {
      if (request !== requestId.current) return
      setActiveUserId(null)
      setError(err instanceof Error ? err.message : 'Unable to load Supabase data.')
    } finally {
      if (request === requestId.current) setLoading(false)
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
          const restored = JSON.parse(saved) as PreviewDataset
          const needsUpgrade = restored.connectedVersion !== 2
          setDataset(connectPreview(restored))
          if (needsUpgrade && !persistPreview(restored)) {
            setError('Preview storage is full. Changes may not survive a refresh.')
          }
        }
        if (savedUserId) {
          setActiveUserId(savedUserId)
        }
      } catch {
        // Fallback to initial seed
      }
    }
    setLoading(false)
  }, [mode, loadFromSupabase, livePath, persistPreview])

  useEffect(() => {
    if (mode !== 'supabase-live') return
    const reload = () => void loadFromSupabase()
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [mode, loadFromSupabase])

  const uploadImage = useCallback(
    async (folder: string, file: File): Promise<string> => {
      if (mode === 'local-preview') {
        return fileToDataUrl(file)
      }
      const supabase = createBrowserSupabaseClient()
      if (!supabase) throw new Error('Supabase client unavailable.')

      const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg'
      const path = `${folder}/${crypto.randomUUID()}.${ext}`
      const { error: uploadError } = await supabase.storage
        .from('her-uploads')
        .upload(path, file, { upsert: false })

      if (uploadError) {
        throw new Error(uploadError.message)
      }

      if (folder.startsWith('work-submissions/')) return path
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

  const [photos, setPhotos] = useState<Record<string, string>>({})
  useEffect(() => {
    if (mode !== 'local-preview') return
    let cancelled = false
    const urls: Record<string, string> = {}
    const keys = dataset.applications.map(a => a.submission_image_url)
      .filter((key): key is string => !!key?.startsWith('idb:'))
    void Promise.all(keys.map(async key => {
      const blob = await previewPhoto(key)
      if (blob && !cancelled) urls[key] = URL.createObjectURL(blob)
    })).then(() => {
      if (!cancelled) setPhotos(urls)
    }).catch(() => {
      if (!cancelled) setError('Preview photo storage is unavailable. Refresh to retry.')
    })
    return () => {
      cancelled = true
      Object.values(urls).forEach(url => URL.revokeObjectURL(url))
    }
  }, [dataset.applications, mode])

  const enrichedApplications = useMemo(() => {
    const profileMap = new Map(dataset.profiles.map((p) => [p.id, p]))
    const oppMap = new Map(enrichedOpportunities.map((o) => [o.id, o]))
    return dataset.applications.map((app) => {
      const worker = profileMap.get(app.worker_id)
      return {
        ...app,
        submission_image_url: app.submission_image_url?.startsWith('idb:')
          ? photos[app.submission_image_url] ?? null : app.submission_image_url,
        opportunity: oppMap.get(app.opportunity_id),
        worker: worker
          ? {
              id: worker.id,
              previewBio: worker.previewBio,
              name: worker.name,
              is_work_ready: worker.is_work_ready,
              skills: worker.skills,
              daily_minutes: worker.daily_minutes,
              practice_sample_url: worker.practice_sample_url,
            }
          : undefined,
      }
    })
  }, [dataset.applications, dataset.profiles, enrichedOpportunities, photos])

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
    async (role: Role): Promise<boolean> => {
      setBusy(true)
      setError(null)
      try {
        if (mode === 'local-preview') {
          const targetId = role === 'worker'
            ? dataset.selectedWorker ?? PREVIEW_WORKER_ID
            : dataset.selectedVendor ?? PREVIEW_VENDOR_ID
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
      if (mode === 'local-preview') persistPreview(dataset, null)
      else await loadFromSupabase()
    } finally {
      setBusy(false)
    }
  }, [mode, dataset, persistPreview, loadFromSupabase])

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
              ...(practiceSampleFile ? { practice_sample_url: sampleUrl } : {}),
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
              ...(practiceSampleFile ? { practice_sample_url: sampleUrl } : {}),
              completed_at: new Date().toISOString(),
            })
          if (progErr) throw new Error(progErr.message)

          if (becomesWorkReady || sampleUrl !== currentUser.practice_sample_url) {
            const { error: profErr } = await supabase
              .from('profiles')
              .update({
                is_work_ready: currentUser.is_work_ready || becomesWorkReady,
                skills: nextSkills,
                ...(practiceSampleFile ? { practice_sample_url: sampleUrl } : {}),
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
    async (opportunityId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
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

        setDataset((prev) => {
          const exists = prev.applications.some(
            (a) => a.opportunity_id === opportunityId && a.worker_id === currentUser.id
          )
          if (exists) return prev
          const now = new Date().toISOString()
          const next: PreviewDataset = {
            ...prev,
            applications: [
              {
                id: crypto.randomUUID(),
                opportunity_id: opportunityId,
                worker_id: currentUser.id,
                status: 'applied',
                submission_image_url: null,
                submission_notes: null,
                created_at: now,
                updated_at: now,
              },
              ...prev.applications,
            ],
          }
          persistPreview(next)
          return next
        })
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to apply.')
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, persistPreview]
  )

  const submitting = useRef(false)
  const submitApplicationWork = useCallback(
    async (applicationId: string, notes: string, imageFile?: File | null): Promise<boolean> => {
      if (submitting.current || currentUser?.role !== 'worker') return false
      const target = dataset.applications.find(a => a.id === applicationId &&
        a.worker_id === currentUser.id && a.status === 'assigned')
      if (!target || !dataset.opportunities.some(o => o.id === target.opportunity_id && o.status === 'assigned')) {
        setError('This work is no longer assigned to you.')
        return false
      }
      if (!imageFile || !notes.trim() || notes.trim().length > 500) {
        setError('Add a finished product photo and 1–500 characters of completion notes.')
        return false
      }
      submitting.current = true
      setBusy(true)
      setError(null)
      try {
        await checkPhoto(imageFile)
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')
          const { data: { user } } = await supabase.auth.getUser()
          if (user?.id !== currentUser.id) throw new Error('Sign in again before submitting.')
          const path = await uploadImage('work-submissions/' + user.id + '/' + applicationId, imageFile)
          const { error } = await supabase.from('applications')
            .update({ status: 'submitted', submission_notes: notes.trim(), submission_image_url: path })
            .eq('id', applicationId).eq('worker_id', user.id).eq('status', 'assigned')
            .select('id').single()
          if (error) throw new Error('Could not confirm submission. Refresh before retrying. ' + error.message)
          await loadFromSupabase()
        } else {
          const key = 'idb:' + crypto.randomUUID()
          await previewPhoto(key, imageFile)
          const now = new Date().toISOString()
          const next: PreviewDataset = {
            ...dataset,
            applications: dataset.applications.map(a => a.id !== applicationId ? a : {
              ...a, status: 'submitted', submission_notes: notes.trim(),
              submission_image_url: key, submitted_at: now, updated_at: now,
            }),
          }
          if (!persistPreview(next)) {
            await previewPhoto(key, null)
            throw new Error('Unable to save submission. Check available browser storage.')
          }
          setDataset(next)
        }
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to submit work.')
        return false
      } finally {
        submitting.current = false
        setBusy(false)
      }
    }, [currentUser, dataset, uploadImage, mode, loadFromSupabase, persistPreview]
  )

  const publishing = useRef(false)
  const createOpportunity: HerContextValue['createOpportunity'] = useCallback(
    async (input) => {
      if (publishing.current) return false
      if (currentUser?.role !== 'vendor') {
        setError('Sign in as a vendor to publish an opportunity.')
        return false
      }
      const problem = validateDraft(input)
      if (problem || !input.materialProvider || !input.deliveryMethod) {
        setError(problem || 'Choose materials and delivery options.')
        return false
      }
      publishing.current = true
      setBusy(true)
      setError(null)
      try {
        const row = {
          vendor_id: currentUser.id,
          title: input.title,
          description: input.description.trim(),
          skill_required: 'crochet',
          quantity: input.quantity,
          pay_amount_mmk: input.payAmountMmk,
          daily_minutes_needed: input.dailyMinutesNeeded,
          deadline_date: input.deadlineDate,
          material_provider: input.materialProvider,
          material_notes: input.materialNotes.trim() || null,
          delivery_method: input.deliveryMethod,
          delivery_notes: input.deliveryNotes.trim() || null,
          status: 'open',
        } as const

        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')
          const { data, error } = await supabase.from('opportunities')
            .insert(row).select('*').single()
          if (error || !data) throw new Error(error?.message || 'Publication could not be confirmed.')
          ++requestId.current
          setLoading(false)
          setDataset(prev => ({
            ...prev,
            opportunities: [data as Opportunity, ...prev.opportunities.filter(o => o.id !== data.id)],
          }))
        } else {
          const opportunity: Opportunity = {
            ...row,
            id: crypto.randomUUID(),
            vendor_name: currentUser.business_name || currentUser.name,
            created_at: new Date().toISOString(),
          }
          const next = { ...dataset, opportunities: [opportunity, ...dataset.opportunities] }
          if (!persistPreview(next)) throw new Error('Unable to save this opportunity. Check your browser storage and try again.')
          setDataset(next)
        }
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to publish Opportunity.')
        return false
      } finally {
        publishing.current = false
        setBusy(false)
      }
    },
    [currentUser, dataset, mode, persistPreview]
  )

  const rejectApplication = useCallback(async (id: string) => {
    if (currentUser?.role !== 'vendor' || !enrichedApplications.some(a =>
      a.id === id && a.status === 'applied' && a.opportunity?.vendor_id === currentUser.id && a.opportunity.status === 'open'
    )) return false
    setBusy(true)
    setError(null)
    try {
      if (mode === 'supabase-live') {
        const client = createBrowserSupabaseClient()
        if (!client) throw new Error('Supabase client unavailable.')
        const { error } = await client.rpc('reject_application', { p_application_id: id })
        if (error) throw new Error(error.message)
        await loadFromSupabase()
      } else {
        setDataset(prev => {
          const next: PreviewDataset = {
            ...prev,
            applications: prev.applications.map(a => a.id === id && a.status === 'applied'
              ? { ...a, status: 'not_selected', updated_at: new Date().toISOString() } : a),
          }
          persistPreview(next)
          return next
        })
      }
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reject applicant.')
      return false
    } finally {
      setBusy(false)
    }
  }, [currentUser, enrichedApplications, mode, loadFromSupabase, persistPreview])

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
          if (!target || !prev.opportunities.some(o =>
            o.id === target.opportunity_id && o.vendor_id === currentUser.id &&
            o.status === (target.status === 'applied' ? 'open' : 'assigned')
          )) return prev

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

  const approving = useRef(false)
  const approveApplicationPayout = useCallback(
    async (applicationId: string): Promise<boolean> => {
      if (approving.current || currentUser?.role !== 'vendor') return false
      const target = enrichedApplications.find(a => a.id === applicationId &&
        a.status === 'submitted' && a.opportunity?.vendor_id === currentUser.id &&
        a.opportunity.status === 'assigned')
      if (!target?.submission_notes?.trim() || !target.submission_image_url) {
        setError('A completed submission with notes and a photo is required.')
        return false
      }
      approving.current = true
      setBusy(true)
      setError(null)
      try {
        const photo = new Image()
        photo.src = target.submission_image_url
        await photo.decode().catch(() => { throw new Error('Photo unavailable. Refresh before approving.') })
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase client unavailable.')
          const { error } = await supabase.rpc('approve_application_payout', {
            p_application_id: applicationId,
          })
          if (error) throw new Error(error.message)
          await loadFromSupabase()
        } else {
          const next: PreviewDataset = {
            ...dataset,
            opportunities: dataset.opportunities.map(o =>
              o.id === target.opportunity_id ? { ...o, status: 'completed' } : o),
            applications: dataset.applications.map(a => a.id === applicationId
              ? { ...a, status: 'paid', submitted_at: a.submitted_at ?? a.updated_at, updated_at: new Date().toISOString() }
              : a),
          }
          if (!persistPreview(next)) throw new Error('Unable to record payment. Check browser storage.')
          setDataset(next)
        }
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to approve payout.')
        return false
      } finally {
        approving.current = false
        setBusy(false)
      }
    }, [currentUser, enrichedApplications, dataset, mode, loadFromSupabase, persistPreview]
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
    impact: liveImpact ?? impact,
    clearError: () => setError(null),
    refresh: loadFromSupabase,
    switchDemoRole,
    signOut,
    saveOnboarding,
    regenerateDailyPlan,
    completeModule,
    applyToOpportunity,
    submitApplicationWork,
    createOpportunity,
    rejectApplication,
    assignApplication,
    approveApplicationPayout,
    createCirclePost,
    likeCirclePost,
    selectPreviewProfile: (id) => {
      if (mode !== 'local-preview' || !currentUser || busy) return
      if (!dataset.profiles.some(p => p.id === id && p.role === currentUser.role)) return
      const next = currentUser.role === 'worker'
        ? { ...dataset, selectedWorker: id }
        : { ...dataset, selectedVendor: id }
      if (!persistPreview(next, id)) {
        setError('Could not save this preview profile. Check browser storage.')
        return
      }
      setDataset(next)
      setActiveUserId(id)
    },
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
