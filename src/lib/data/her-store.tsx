'use client'

import { useLanguage } from '@/lib/i18n/language-context'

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
import { categoryFor, validateDraft, type OpportunityDraft } from '@/lib/domain/products'
import { checkPhoto, previewPhoto } from './work-photos'
import { usePathname } from 'next/navigation'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { getSupabaseConfig } from '@/lib/supabase/config'
import {
  computeImpactReport,
  createInitialPreviewDataset,
  connectPreview,
  upgradePreviewProfileExamples,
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

function emptyLiveDataset(): PreviewDataset {
  return { profiles: [], modules: [], progress: [], opportunities: [], applications: [], posts: [], householdItems: [] }
}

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
  const { language } = useLanguage()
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
      : emptyLiveDataset()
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

  const sessionId = useRef<string | null>(null)
  const clearLiveSession = useCallback(() => {
    sessionId.current = null
    setActiveUserId(null)
    setLiveImpact(null)
    setDataset(emptyLiveDataset())
  }, [])

  const loadFromSupabase = useCallback(async () => {
    const supabase = createBrowserSupabaseClient()
    if (!supabase) return

    const request = ++requestId.current
    setLoading(true)
    setError(null)
    let verifiedProfile: Profile | null = null
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()
      if (request !== requestId.current) return
      if (authError && authError.name !== 'AuthSessionMissingError') {
        throw new Error('Unable to verify your session. Please sign in again.')
      }
      if (sessionId.current !== (user?.id ?? null)) clearLiveSession()
      sessionId.current = user?.id ?? null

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
        user
          ? supabase.from('applications').select('*').order('created_at', { ascending: false })
          : { data: [], error: null },
        supabase.rpc('her_impact'),
      ])
      if (request !== requestId.current) return
      if (profilesRes.error) throw new Error('Could not load your profile. Please try again.')
      const ownProfiles = (profilesRes.data ?? []) as Profile[]
      if (user) {
        const profile = ownProfiles.find(p => p.id === user.id)
        if (!profile || (profile.role !== 'worker' && profile.role !== 'vendor')) {
          throw new Error('Your account has no valid profile. Please contact support.')
        }
        verifiedProfile = profile
      }
      for (const result of [modulesRes, oppsRes, appsRes, report]) {
        if (result.error) throw new Error(result.error.message)
      }

      const vendorNames = user ? await supabase.rpc('public_vendor_names') : null
      if (vendorNames?.error) throw new Error('Could not load Vendor names.')
      const vendorApplicants = verifiedProfile?.role === 'vendor'
        ? await supabase.rpc('vendor_applicant_profiles')
        : null
      if (vendorApplicants?.error) throw new Error('Could not load applicant profiles.')
      const applicantProfiles = (vendorApplicants?.data ?? []).map((item: {
        id: string; name: string; bio?: string; skills: string[]; is_work_ready: boolean; experienced: boolean; daily_minutes: number; skill_goal: string; craft_interests: string[]
      }): Profile => ({
        ...item, bio: item.bio ?? '', role: 'worker', business_name: null, busy_hours: '',
        practice_sample_url: null, daily_plan_json: null, created_at: '',
      }))
      const publicVendors = (vendorNames?.data ?? []).filter((item: { id: string }) => !ownProfiles.some(profile => profile.id === item.id)).map((item: {
        id: string; name: string; business_name: string | null
      }): Profile => ({
        ...item, role: 'vendor', skills: [], is_work_ready: false, experienced: false,
        daily_minutes: 30, busy_hours: '', skill_goal: '', practice_sample_url: null,
        daily_plan_json: null, created_at: '',
      }))
      const byId = new Map(ownProfiles.map(profile => [profile.id, profile]))
      for (const applicant of applicantProfiles) {
        const existing = byId.get(applicant.id)
        byId.set(applicant.id, { ...applicant, practice_sample_url: existing?.practice_sample_url ?? null })
      }
      const profiles = [...byId.values(), ...publicVendors]
      const currentProfile = verifiedProfile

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
        modules: ((modulesRes.data ?? []) as LearningModule[]).filter(module => !module.archived_at),
        progress,
        opportunities,
        applications: apps.map(a => ({ ...a, submission_image_url: objectPath(a.submission_image_url) ? display(a.submission_image_url) : null })),
        posts: enrichedPosts.map(p => ({ ...p, image_url: display(p.image_url) })),
        householdItems,
      })
      setActiveUserId(user?.id ?? null)
    } catch (err) {
      if (request !== requestId.current) return
      if (verifiedProfile) {
        // Keep the verified account if unrelated dashboard data failed to load.
        const profile = verifiedProfile
        setDataset(previous => ({
          ...previous,
          profiles: [...previous.profiles.filter(p => p.id !== profile.id), profile],
        }))
        setActiveUserId(profile.id)
      } else {
        clearLiveSession()
      }
      setError(err instanceof Error ? err.message : 'Unable to load Supabase data.')
    } finally {
      if (request === requestId.current) setLoading(false)
    }
  }, [clearLiveSession])

  useEffect(() => {
    if (mode !== 'supabase-live') return
    const client = createBrowserSupabaseClient()
    if (!client) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_OUT' && event !== 'SIGNED_IN') return
      if (event === 'SIGNED_IN' && session?.user.id === sessionId.current) return
      clearTimeout(timer)
      const generation = ++requestId.current
      clearLiveSession()
      setLoading(true)
      // Leave the auth callback before querying Supabase. An explicit refresh takes priority.
      timer = setTimeout(() => {
        if (generation === requestId.current) void loadFromSupabase()
      }, 0)
    })
    return () => {
      clearTimeout(timer)
      subscription.unsubscribe()
    }
  }, [mode, clearLiveSession, loadFromSupabase])

  useEffect(() => {
    if (mode === 'supabase-live') {
      void loadFromSupabase()
      return
    }

    if (typeof window !== 'undefined') {
      try {
        const current = window.sessionStorage.getItem(STORAGE_KEY)
        const saved = current ?? window.sessionStorage.getItem('her_preview_dataset_v1')
        const savedUserId = window.sessionStorage.getItem(
          current === null && saved ? 'her_preview_role_v1' : ROLE_STORAGE_KEY
        )
        if (saved) {
          const restored = JSON.parse(saved) as PreviewDataset
          const catalogChanged = restored.modules.length !== SEED_LEARNING_MODULES.length ||
            restored.modules.some(module => !SEED_LEARNING_MODULES.some(current => current.id === module.id))
          const needsUpgrade = restored.connectedVersion !== 3 || catalogChanged
          restored.modules = SEED_LEARNING_MODULES
          if (!restored.householdItems) {
            restored.householdItems = createInitialPreviewDataset().householdItems
          }
          const next = upgradePreviewProfileExamples(connectPreview(restored))
          if (catalogChanged) {
            next.profiles = next.profiles.map(profile => profile.role === 'worker'
              ? { ...profile, daily_plan_json: null } : profile)
          }
          setDataset(next)
          if ((needsUpgrade || current === null) && !persistPreview(next, savedUserId)) {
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
              bio: worker.bio,
              previewBio: worker.bio || worker.previewBio,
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
      remainingModules: LearningModule[],
      householdItems: HouseholdItem[] = []
    ): Promise<DailyPlan> => {
      const res = await fetch('/api/ai/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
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
    [language]
  )

  const switchDemoRole = useCallback(
    async (role: Role, previewVendorId?: string): Promise<boolean> => {
      setBusy(true)
      setError(null)
      try {
        if (mode === 'local-preview') {
          const vendor = dataset.profiles.find(p => p.role === 'vendor' && p.id === previewVendorId)
          const targetId = role === 'worker'
            ? dataset.selectedWorker ?? PREVIEW_WORKER_ID
            : vendor?.id ?? dataset.selectedVendor ?? PREVIEW_VENDOR_ID
          setActiveUserId(targetId)
          const next = vendor ? { ...dataset, selectedVendor: vendor.id } : dataset
          if (vendor) setDataset(next)
          persistPreview(next, targetId)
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
        return Boolean(data.userId && data.userId === sessionId.current)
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
    async ({ name, busyHours, dailyMinutes, skillGoal, experienced, craftInterests, location, workMode, practiceSampleFile }) => {
      if (!currentUser || currentUser.role !== 'worker') {
        setError('Switch to the Worker role to save onboarding.')
        return null
      }

      setBusy(true)
      setError(null)
      try {
        const sampleUrl = practiceSampleFile
          ? await uploadImage('practice-samples', practiceSampleFile)
          : currentUser.practice_sample_url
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
              ...(practiceSampleFile ? { practice_sample_url: sampleUrl } : {}),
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
                    practice_sample_url: sampleUrl,
                    ...(experienced && sampleUrl ? {
                      is_work_ready: true,
                      skills: Array.from(new Set([...p.skills, normalizedGoal])),
                    } : {}),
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
      uploadImage,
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
            worker_message: message.trim(),
            deadline_confirmed: confirmed,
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
      const category = categoryFor(input.category)
      const product = category?.products.find(item => item.id === input.productId)
      if (problem || !category || !product || !input.materialProvider || !input.deliveryMethod) {
        setError(problem || 'Choose materials and delivery options.')
        return false
      }
      publishing.current = true
      setBusy(true)
      setError(null)
      try {
        const row = {
          vendor_id: currentUser.id,
          title: product.en,
          description: input.description.trim(),
          skill_required: category.key,
          quantity: input.quantity,
          pay_amount_mmk: input.payAmountMmk,
          daily_minutes_needed: input.dailyMinutesNeeded,
          deadline_date: input.deadlineDate,
          material_provider: input.materialProvider,
          material_availability: input.materialProvider === 'vendor' ? 'provided' : null,
          material_notes: input.materialNotes.trim() || null,
          worker_material_notes: input.materialProvider === 'vendor' ? input.workerMaterialNotes?.trim() || null : null,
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
                community_id: 'c1111111-1111-4111-8111-111111111109',
                title: content.trim().slice(0, 80),
                tag,
                content: content.trim(),
                image_url: imageUrl,
                likes_count: 0,
                comments_count: 0,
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

  const selectPreviewProfile = useCallback(
    (id: string) => {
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
    [mode, currentUser, busy, dataset, persistPreview]
  )

  const workerHouseholdItems = useMemo(
    () =>
      currentUser?.role === 'worker'
        ? (dataset.householdItems ?? []).filter((i) => i.worker_id === currentUser.id)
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
      impact: liveImpact ?? impact,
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
      rejectApplication,
      assignApplication,
      approveApplicationPayout,
      createCirclePost,
      likeCirclePost,
      selectPreviewProfile,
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
      liveImpact,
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
      rejectApplication,
      assignApplication,
      approveApplicationPayout,
      createCirclePost,
      likeCirclePost,
      selectPreviewProfile,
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
