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
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { getSupabaseConfig } from '@/lib/supabase/config'
import { useHer } from '@/lib/data/her-store'
import { checkPhoto } from '@/lib/data/work-photos'
import { detectSafetyAlerts } from '@/lib/ai/safety'
import { DEFAULT_COMMUNITIES } from '@/lib/circle/catalog'
import { countTotalUnread } from '@/lib/circle/chat'
import { scoreCommunitySuggestions, scorePeerMatches } from '@/lib/circle/peer-matching'
import type { SafetyAlert } from '@/types/assistant'
import type {
  CircleComment,
  CircleDirectMessage,
  CirclePost,
  CircleTag,
  CircleWorkerBadge,
  Community,
  CommunityRecommendation,
  LearningPartnerRequest,
  PeerMatchRecommendation,
  PeerWorkerSummary,
} from '@/types/domain'

const PREVIEW_CIRCLE_KEY = 'lattwel_circle_state_v1'

interface PreviewCircleState {
  joinedCommunityIds: string[]
  posts: CirclePost[]
  comments: CircleComment[]
  upvotedPostIds: string[]
  upvotedCommentIds: string[]
  partnerRequests: LearningPartnerRequest[]
  peerMatchingEnabled: boolean
  directMessages?: CircleDirectMessage[]
}

interface CircleContextValue {
  loading: boolean
  busy: boolean
  error: string | null
  clearError: () => void
  safetyAlerts: SafetyAlert[]
  dismissSafetyAlerts: () => void
  communities: Community[]
  joinedCommunityIds: Set<string>
  posts: CirclePost[]
  comments: CircleComment[]
  peers: PeerWorkerSummary[]
  currentPeer: PeerWorkerSummary | null
  partnerRequests: LearningPartnerRequest[]
  peerRecommendations: PeerMatchRecommendation[]
  communityRecommendations: CommunityRecommendation[]
  aiMatchLoading: boolean
  aiMatchSource: 'gemini' | 'deterministic'
  peerMatchingEnabled: boolean
  allWorkers: CircleWorkerBadge[]
  directMessages: CircleDirectMessage[]
  unreadMessagesCount: number
  activeChatWorkerId: string | null
  chatDrawerOpen: boolean
  chatDraftPrefill: string
  refresh: () => Promise<void>
  refreshAiMatches: () => Promise<void>
  openChatDrawer: () => void
  setActiveChatWorkerId: (workerId: string | null) => void
  openChatWith: (workerId: string, prefill?: string) => void
  closeChatDrawer: () => void
  clearChatDraftPrefill: () => void
  sendDirectMessage: (recipientId: string, body: string) => Promise<boolean>
  markConversationRead: (otherWorkerId: string) => Promise<void>
  joinCommunity: (communityId: string) => Promise<boolean>
  leaveCommunity: (communityId: string) => Promise<boolean>
  createPost: (input: {
    communityId: string
    title: string
    tag: CircleTag
    content: string
    imageFile?: File | null
  }) => Promise<string | null>
  deletePost: (postId: string) => Promise<boolean>
  togglePostUpvote: (postId: string) => Promise<void>
  createComment: (input: {
    postId: string
    content: string
    parentId?: string | null
  }) => Promise<boolean>
  deleteComment: (commentId: string) => Promise<boolean>
  toggleCommentUpvote: (commentId: string) => Promise<void>
  sendPartnerRequest: (recipientId: string, introNote: string) => Promise<boolean>
  respondPartnerRequest: (requestId: string, action: 'accepted' | 'declined') => Promise<boolean>
  removePartner: (requestId: string) => Promise<boolean>
  setPeerMatchingEnabled: (enabled: boolean) => Promise<boolean>
}

const CircleContext = createContext<CircleContextValue | null>(null)

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('ဓာတ်ပုံ ဖတ်ရှု၍ မရပါ။'))
    reader.readAsDataURL(file)
  })
}

export function CircleProvider({ children }: { children: ReactNode }) {
  const { mode, currentUser, profiles, posts: herPosts } = useHer()
  const { language } = useLanguage()
  const [copyFor, setCopyFor] = useState('')
  const copyKey = currentUser?.id + '/' + language
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ my: string; en: string } | null>(null)
  const [safetyAlerts, setSafetyAlerts] = useState<SafetyAlert[]>([])

  const [communities, setCommunities] = useState<Community[]>([])
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<Set<string>>(new Set())
  const [posts, setPosts] = useState<CirclePost[]>([])
  const [comments, setComments] = useState<CircleComment[]>([])
  const [peers, setPeers] = useState<PeerWorkerSummary[]>([])
  const [partnerRequests, setPartnerRequests] = useState<LearningPartnerRequest[]>([])
  const [peerMatchingEnabled, setPeerMatchingEnabledState] = useState(true)

  const [aiPeerCopy, setAiPeerCopy] = useState<
    Record<string, { reasonMy: string; icebreakerMy: string }>
  >({})
  const [aiCommunityCopy, setAiCommunityCopy] = useState<Record<string, { reasonMy: string }>>({})
  const [aiMatchLoading, setAiMatchLoading] = useState(false)
  const [aiMatchSource, setAiMatchSource] = useState<'gemini' | 'deterministic'>('deterministic')
  const [allWorkers, setAllWorkers] = useState<CircleWorkerBadge[]>([])
  const [directMessages, setDirectMessages] = useState<CircleDirectMessage[]>([])
  const [activeChatWorkerId, setActiveChatWorkerId] = useState<string | null>(null)
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false)
  const [chatDraftPrefill, setChatDraftPrefill] = useState('')

  const starterEnsuredFor = useRef<string | null>(null)
  const aiFetchedFor = useRef<string | null>(null)
  const reqCounter = useRef(0)

  const loadFromSupabase = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'worker') {
      setLoading(false)
      return
    }
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setLoading(false)
      return
    }

    const request = ++reqCounter.current
    setLoading(true)
    setError(null)
    try {
      if (starterEnsuredFor.current !== currentUser.id) {
        await supabase.rpc('ensure_worker_starter_communities')
        starterEnsuredFor.current = currentUser.id
      }

      const [
        commRes,
        memRes,
        postsRes,
        postLikesRes,
        commentsRes,
        commentUpvotesRes,
        partnerRes,
        peerDirRes,
        namesRes,
        dmRes,
      ] = await Promise.all([
        supabase.from('communities').select('*').order('sort_order', { ascending: true }),
        supabase.from('community_memberships').select('community_id, worker_id'),
        supabase.from('circle_posts').select('*').order('created_at', { ascending: false }),
        supabase.from('circle_post_likes').select('post_id').eq('worker_id', currentUser.id),
        supabase.from('circle_comments').select('*').order('created_at', { ascending: true }),
        supabase.from('circle_comment_upvotes').select('comment_id').eq('worker_id', currentUser.id),
        supabase.from('learning_partner_requests').select('*').order('created_at', { ascending: false }),
        supabase.rpc('worker_peer_directory'),
        supabase.rpc('circle_worker_names'),
        supabase.from('circle_direct_messages').select('*').order('created_at', { ascending: true }),
      ])

      for (const r of [
        commRes,
        memRes,
        postsRes,
        postLikesRes,
        commentsRes,
        commentUpvotesRes,
        partnerRes,
        peerDirRes,
        namesRes,
        dmRes,
      ]) {
        if (r.error) throw new Error(r.error.message)
      }

      if (request !== reqCounter.current) return

      const rawCommunities = (commRes.data ?? []) as Community[]
      const memberships = (memRes.data ?? []) as { community_id: string; worker_id: string }[]
      const rawPosts = (postsRes.data ?? []) as CirclePost[]
      const upvotedPostIds = new Set(
        ((postLikesRes.data ?? []) as { post_id: string }[]).map((r) => r.post_id)
      )
      const rawComments = (commentsRes.data ?? []) as CircleComment[]
      const upvotedCommentIds = new Set(
        ((commentUpvotesRes.data ?? []) as { comment_id: string }[]).map((r) => r.comment_id)
      )
      const rawPartners = (partnerRes.data ?? []) as LearningPartnerRequest[]
      const rawPeers = (peerDirRes.data ?? []) as PeerWorkerSummary[]
      const workerNames = (namesRes.data ?? []) as {
        id: string
        name: string
        is_work_ready: boolean
      }[]

      const nameMap = new Map(workerNames.map((w) => [w.id, w]))
      const myJoined = new Set(
        memberships.filter((m) => m.worker_id === currentUser.id).map((m) => m.community_id)
      )

      const memberCounts = new Map<string, number>()
      for (const m of memberships) {
        memberCounts.set(m.community_id, (memberCounts.get(m.community_id) ?? 0) + 1)
      }
      const postCounts = new Map<string, number>()
      for (const p of rawPosts) {
        postCounts.set(p.community_id, (postCounts.get(p.community_id) ?? 0) + 1)
      }

      const enrichedCommunities: Community[] = rawCommunities.map((c) => ({
        ...c,
        member_count: memberCounts.get(c.id) ?? 0,
        post_count: postCounts.get(c.id) ?? 0,
        is_joined: myJoined.has(c.id),
      }))
      const commMap = new Map(enrichedCommunities.map((c) => [c.id, c]))

      // Sign Circle Post photos from private her-uploads bucket
      const prefix =
        getSupabaseConfig().url.replace(/\/$/, '') + '/storage/v1/object/public/her-uploads/'
      const objectPath = (url: string | null) => {
        if (!url) return null
        if (url.startsWith('circle-posts/')) return url
        if (url.startsWith(prefix)) return decodeURIComponent(url.slice(prefix.length))
        return null
      }
      const paths = [...new Set(rawPosts.map((p) => objectPath(p.image_url)).filter((p): p is string => !!p))]
      const signed = new Map<string, string>()
      if (paths.length > 0) {
        const { data: signedData } = await supabase.storage
          .from('her-uploads')
          .createSignedUrls(paths, 3600)
        signedData?.forEach((item) => {
          if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl)
        })
      }

      const enrichedPosts: CirclePost[] = rawPosts.map((p) => {
        const comm = commMap.get(p.community_id)
        const author = nameMap.get(p.author_id)
        const path = objectPath(p.image_url)
        return {
          ...p,
          title: p.title?.trim() || p.content.slice(0, 80),
          comments_count: p.comments_count ?? 0,
          image_url: path ? signed.get(path) ?? null : p.image_url,
          community_slug: comm?.slug ?? 'general-lounge',
          community_name_my: comm?.name_my ?? 'အထွေထွေ စကားဝိုင်း',
          author_name: author?.name ?? 'လုပ်သား',
          author_is_work_ready: author?.is_work_ready ?? false,
          upvoted_by_me: upvotedPostIds.has(p.id),
        }
      })

      const enrichedComments: CircleComment[] = rawComments.map((c) => {
        const author = nameMap.get(c.author_id)
        return {
          ...c,
          author_name: author?.name ?? 'လုပ်သား',
          author_is_work_ready: author?.is_work_ready ?? false,
          upvoted_by_me: upvotedCommentIds.has(c.id),
        }
      })

      const mePeer = rawPeers.find((p) => p.id === currentUser.id)
      const rawDms = (dmRes.data ?? []) as CircleDirectMessage[]
      setCommunities(enrichedCommunities)
      setJoinedCommunityIds(myJoined)
      setPosts(enrichedPosts)
      setComments(enrichedComments)
      setPeers(rawPeers)
      setAllWorkers(workerNames)
      setDirectMessages(rawDms)
      setPartnerRequests(rawPartners)
      setPeerMatchingEnabledState(mePeer?.peer_matching_enabled ?? true)
    } catch {
      if (request !== reqCounter.current) return
      setError({ my: 'LatTwel Circle ဒေတာ ဖတ်ရှု၍ မရပါ။', en: 'Could not load LatTwel Circle.' })
    } finally {
      if (request === reqCounter.current) setLoading(false)
    }
  }, [currentUser])

  const loadFromPreview = useCallback(() => {
    if (!currentUser || currentUser.role !== 'worker') {
      setLoading(false)
      return
    }
    const workerProfiles = profiles.filter((p) => p.role === 'worker')
    const peerList: PeerWorkerSummary[] = workerProfiles.map((p) => ({
      id: p.id,
      name: p.name,
      bio: p.bio ?? p.previewBio ?? '',
      skill_goal: p.skill_goal,
      craft_interests: p.craft_interests ?? [p.skill_goal],
      skills: p.skills,
      is_work_ready: p.is_work_ready,
      work_mode: p.work_mode ?? 'remote',
      daily_minutes: p.daily_minutes,
      location: p.location ?? null,
      peer_matching_enabled: p.peer_matching_enabled ?? true,
      joined_community_slugs: ['general-lounge', p.skill_goal.replace(/\s+/g, '-')],
      posts_count: 1,
    }))

    let saved: PreviewCircleState | null = null
    if (typeof window !== 'undefined') {
      try {
        const raw = window.sessionStorage.getItem(PREVIEW_CIRCLE_KEY)
        if (raw) saved = JSON.parse(raw) as PreviewCircleState
      } catch {
        saved = null
      }
    }

    const starterIds = DEFAULT_COMMUNITIES.filter(
      (c) => c.slug === 'general-lounge' || c.skill_slug === currentUser.skill_goal
    ).map((c) => c.id)

    const state: PreviewCircleState = saved ?? {
      joinedCommunityIds: starterIds,
      posts: herPosts.map((p) => ({
        ...p,
        community_id: p.community_id || DEFAULT_COMMUNITIES[0].id,
        community_slug: p.community_slug || 'crochet',
        community_name_my: p.community_name_my || 'ဇာထိုးပညာ',
        title: p.title || p.content.slice(0, 80),
        comments_count: p.comments_count ?? 0,
      })),
      comments: [],
      upvotedPostIds: [],
      upvotedCommentIds: [],
      partnerRequests: [],
      peerMatchingEnabled: true,
    }

    const joinedSet = new Set(state.joinedCommunityIds)
    const upvotedPosts = new Set(state.upvotedPostIds)
    const upvotedComments = new Set(state.upvotedCommentIds)
    const commMap = new Map(DEFAULT_COMMUNITIES.map((c) => [c.id, c]))

    setCommunities(
      DEFAULT_COMMUNITIES.map((c) => ({
        ...c,
        member_count: joinedSet.has(c.id) ? 4 : 3,
        post_count: state.posts.filter((p) => p.community_id === c.id).length,
        is_joined: joinedSet.has(c.id),
      }))
    )
    setJoinedCommunityIds(joinedSet)
    setPosts(
      state.posts.map((p) => ({
        ...p,
        community_slug: commMap.get(p.community_id)?.slug ?? p.community_slug ?? 'general-lounge',
        community_name_my:
          commMap.get(p.community_id)?.name_my ?? p.community_name_my ?? 'အထွေထွေ စကားဝိုင်း',
        upvoted_by_me: upvotedPosts.has(p.id),
      }))
    )
    setComments(
      state.comments.map((c) => ({
        ...c,
        upvoted_by_me: upvotedComments.has(c.id),
      }))
    )
    setPeers(peerList)
    setAllWorkers(
      workerProfiles.map((p) => ({
        id: p.id,
        name: p.name,
        is_work_ready: p.is_work_ready,
      }))
    )
    setDirectMessages(state.directMessages ?? [])
    setPartnerRequests(state.partnerRequests)
    setPeerMatchingEnabledState(state.peerMatchingEnabled)
    setLoading(false)
  }, [currentUser, profiles, herPosts])

  const persistPreviewState = useCallback((next: PreviewCircleState) => {
    if (typeof window === 'undefined') return
    try {
      window.sessionStorage.setItem(PREVIEW_CIRCLE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage quota errors
    }
  }, [])

  const refresh = useCallback(async () => {
    if (mode === 'supabase-live') {
      await loadFromSupabase()
    } else {
      loadFromPreview()
    }
  }, [mode, loadFromSupabase, loadFromPreview])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Live Supabase Realtime subscription for 1-to-1 Worker Direct Messages
  useEffect(() => {
    if (mode !== 'supabase-live' || !currentUser || currentUser.role !== 'worker') {
      return
    }
    const supabase = createBrowserSupabaseClient()
    if (!supabase) return

    const channel = supabase
      .channel(`circle-dm-${currentUser.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'circle_direct_messages',
        },
        (payload) => {
          const row = payload.new as CircleDirectMessage | undefined
          if (!row?.id) return
          if (row.sender_id !== currentUser.id && row.recipient_id !== currentUser.id) {
            return
          }
          setDirectMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === row.id)
            if (idx >= 0) {
              const next = [...prev]
              next[idx] = row
              return next
            }
            return [...prev, row]
          })
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [mode, currentUser])

  const currentPeer = useMemo(() => {
    if (!currentUser) return null
    return (
      peers.find((p) => p.id === currentUser.id) ?? {
        id: currentUser.id,
        name: currentUser.name,
        bio: currentUser.bio ?? '',
        skill_goal: currentUser.skill_goal,
        craft_interests: currentUser.craft_interests ?? [currentUser.skill_goal],
        skills: currentUser.skills,
        is_work_ready: currentUser.is_work_ready,
        work_mode: currentUser.work_mode ?? 'remote',
        daily_minutes: currentUser.daily_minutes,
        location: currentUser.location ?? null,
        peer_matching_enabled: peerMatchingEnabled,
        joined_community_slugs: communities
          .filter((c) => joinedCommunityIds.has(c.id))
          .map((c) => c.slug),
        posts_count: 0,
      }
    )
  }, [currentUser, peers, peerMatchingEnabled, communities, joinedCommunityIds])

  const basePeerRecommendations = useMemo(() => {
    if (!currentPeer) return []
    return scorePeerMatches(
      currentPeer,
      peers,
      currentPeer.joined_community_slugs, [], language
    )
  }, [currentPeer, peers, language])

  const baseCommunityRecommendations = useMemo(() => {
    if (!currentPeer) return []
    return scoreCommunitySuggestions(currentPeer, communities, joinedCommunityIds, language)
  }, [currentPeer, communities, joinedCommunityIds, language])

  const refreshAiMatches = useCallback(async () => {
    if (!currentPeer || currentUser?.role !== 'worker') return
    if (basePeerRecommendations.length === 0 && baseCommunityRecommendations.length === 0) return

    setAiMatchLoading(true)
    try {
      const res = await fetch('/api/ai/peer-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          worker: {
            id: currentPeer.id,
            name: currentPeer.name,
            skill_goal: currentPeer.skill_goal,
            craft_interests: currentPeer.craft_interests,
            skills: currentPeer.skills,
            is_work_ready: currentPeer.is_work_ready,
            daily_minutes: currentPeer.daily_minutes,
            location: currentPeer.location,
          },
          peerCandidates: basePeerRecommendations.slice(0, 8).map((r) => ({
            id: r.worker.id,
            name: r.worker.name,
            skill_goal: r.worker.skill_goal,
            craft_interests: r.worker.craft_interests,
            skills: r.worker.skills,
            is_work_ready: r.worker.is_work_ready,
            daily_minutes: r.worker.daily_minutes,
            location: r.worker.location,
            bio: r.worker.bio,
            score: r.score,
          })),
          communityCandidates: baseCommunityRecommendations.slice(0, 4).map((c) => ({
            id: c.community.id,
            slug: c.community.slug,
            name_my: c.community.name_my,
            name_en: c.community.name_en,
            description_my: c.community.description_my,
          })),
        }),
      })

      if (!res.ok) return
      const data = (await res.json()) as {
        source: 'gemini' | 'deterministic'
        peers: Record<string, { reasonMy: string; icebreakerMy: string }>
        communities: Record<string, { reasonMy: string }>
      }
      setCopyFor(copyKey)
      setAiMatchSource(data.source)
      setAiPeerCopy(data.peers ?? {})
      setAiCommunityCopy(data.communities ?? {})
    } catch {
      // Keep deterministic fallback
    } finally {
      setAiMatchLoading(false)
    }
  }, [language, copyKey, currentPeer, currentUser, basePeerRecommendations, baseCommunityRecommendations])

  useEffect(() => {
    if (
      !loading &&
      currentPeer &&
      aiFetchedFor.current !== currentPeer.id &&
      (basePeerRecommendations.length > 0 || baseCommunityRecommendations.length > 0)
    ) {
      aiFetchedFor.current = currentPeer.id
      void refreshAiMatches()
    }
  }, [
    loading,
    currentPeer,
    basePeerRecommendations.length,
    baseCommunityRecommendations.length,
    refreshAiMatches,
  ])

  const peerRecommendations = useMemo<PeerMatchRecommendation[]>(() => {
    return basePeerRecommendations.map((rec) => {
      const ai = aiPeerCopy[rec.worker.id]
      if (!ai || copyFor !== copyKey) return rec
      return {
        ...rec,
        reasonsMy: [ai.reasonMy, ...rec.reasonsMy.slice(1)],
        icebreakerMy: ai.icebreakerMy,
        aiSource: aiMatchSource,
      }
    })
  }, [basePeerRecommendations, aiPeerCopy, aiMatchSource, copyFor, copyKey])

  const communityRecommendations = useMemo<CommunityRecommendation[]>(() => {
    return baseCommunityRecommendations.map((rec) => {
      const ai = aiCommunityCopy[rec.community.id]
      if (!ai || copyFor !== copyKey) return rec
      return {
        ...rec,
        reasonMy: ai.reasonMy,
        aiSource: aiMatchSource,
      }
    })
  }, [baseCommunityRecommendations, aiCommunityCopy, aiMatchSource, copyFor, copyKey])

  const snapshotPreview = useCallback((): PreviewCircleState => {
    return {
      joinedCommunityIds: [...joinedCommunityIds],
      posts,
      comments,
      upvotedPostIds: posts.filter((p) => p.upvoted_by_me).map((p) => p.id),
      upvotedCommentIds: comments.filter((c) => c.upvoted_by_me).map((c) => c.id),
      partnerRequests,
      peerMatchingEnabled,
      directMessages,
    }
  }, [joinedCommunityIds, posts, comments, partnerRequests, peerMatchingEnabled, directMessages])

  const joinCommunity = useCallback(
    async (communityId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: err } = await supabase
            .from('community_memberships')
            .insert({ community_id: communityId, worker_id: currentUser.id })
          if (err && err.code !== '23505') throw new Error(err.message)
          await loadFromSupabase()
          return true
        }
        const nextIds = new Set(joinedCommunityIds)
        nextIds.add(communityId)
        setJoinedCommunityIds(nextIds)
        setCommunities((prev) =>
          prev.map((c) =>
            c.id === communityId
              ? { ...c, is_joined: true, member_count: (c.member_count ?? 0) + 1 }
              : c
          )
        )
        persistPreviewState({ ...snapshotPreview(), joinedCommunityIds: [...nextIds] })
        return true
      } catch {
        setError({ my: 'အသိုင်းအဝိုင်းသို့ ဝင်ရောက်၍ မရပါ။', en: 'Could not join the community.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, joinedCommunityIds, persistPreviewState, snapshotPreview]
  )

  const leaveCommunity = useCallback(
    async (communityId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: err } = await supabase
            .from('community_memberships')
            .delete()
            .eq('community_id', communityId)
            .eq('worker_id', currentUser.id)
          if (err) throw new Error(err.message)
          await loadFromSupabase()
          return true
        }
        const nextIds = new Set(joinedCommunityIds)
        nextIds.delete(communityId)
        setJoinedCommunityIds(nextIds)
        setCommunities((prev) =>
          prev.map((c) =>
            c.id === communityId
              ? { ...c, is_joined: false, member_count: Math.max(0, (c.member_count ?? 1) - 1) }
              : c
          )
        )
        persistPreviewState({ ...snapshotPreview(), joinedCommunityIds: [...nextIds] })
        return true
      } catch {
        setError({ my: 'အသိုင်းအဝိုင်းမှ ထွက်၍ မရပါ။', en: 'Could not leave the community.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, joinedCommunityIds, persistPreviewState, snapshotPreview]
  )

  const createPost: CircleContextValue['createPost'] = useCallback(
    async ({ communityId, title, tag, content, imageFile }) => {
      if (!currentUser || currentUser.role !== 'worker') return null
      const cleanTitle = title.trim()
      const cleanContent = content.trim()
      if (!cleanTitle || !cleanContent) return null

      const alerts = detectSafetyAlerts(`${cleanTitle}\n${cleanContent}`)
      if (alerts.length > 0) setSafetyAlerts(alerts)

      setBusy(true)
      setError(null)
      try {
        let imageUrl: string | null = null
        if (imageFile) {
          await checkPhoto(imageFile)

          if (mode === 'supabase-live') {
            const supabase = createBrowserSupabaseClient()
            if (!supabase) throw new Error('Supabase unavailable')
            const ext = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg'
            const path = `circle-posts/${currentUser.id}/${crypto.randomUUID()}.${ext}`
            const { error: upErr } = await supabase.storage
              .from('her-uploads')
              .upload(path, imageFile, { contentType: imageFile.type })
            if (upErr) throw new Error(upErr.message)
            const { data } = supabase.storage.from('her-uploads').getPublicUrl(path)
            imageUrl = data.publicUrl
          } else {
            imageUrl = await fileToDataUrl(imageFile)
          }
        }

        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { data: postId, error: rpcErr } = await supabase.rpc('create_circle_post', {
            p_community_id: communityId,
            p_title: cleanTitle,
            p_tag: tag,
            p_content: cleanContent,
            p_image_url: imageUrl,
          })
          if (rpcErr) throw new Error(rpcErr.message)
          await loadFromSupabase()
          return String(postId)
        }

        const comm = communities.find((c) => c.id === communityId)
        const newPost: CirclePost = {
          id: crypto.randomUUID(),
          author_id: currentUser.id,
          author_name: currentUser.name,
          author_is_work_ready: currentUser.is_work_ready,
          community_id: communityId,
          community_slug: comm?.slug ?? 'general-lounge',
          community_name_my: comm?.name_my ?? 'အထွေထွေ စကားဝိုင်း',
          title: cleanTitle,
          tag,
          content: cleanContent,
          image_url: imageUrl,
          likes_count: 0,
          comments_count: 0,
          upvoted_by_me: false,
          created_at: new Date().toISOString(),
        }
        const nextPosts = [newPost, ...posts]
        const nextIds = new Set(joinedCommunityIds)
        nextIds.add(communityId)
        setPosts(nextPosts)
        setJoinedCommunityIds(nextIds)
        persistPreviewState({
          ...snapshotPreview(),
          joinedCommunityIds: [...nextIds],
          posts: nextPosts,
        })
        return newPost.id
      } catch {
        setError({ my: 'ပို့စ်တင်၍ မရပါ။', en: 'Could not publish the post.' })
        return null
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      mode,
      loadFromSupabase,
      communities,
      posts,
      joinedCommunityIds,
      persistPreviewState,
      snapshotPreview,
    ]
  )

  const deletePost = useCallback(
    async (postId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: err } = await supabase
            .from('circle_posts')
            .delete()
            .eq('id', postId)
            .eq('author_id', currentUser.id)
          if (err) throw new Error(err.message)
          await loadFromSupabase()
          return true
        }
        const nextPosts = posts.filter((p) => p.id !== postId)
        const nextComments = comments.filter((c) => c.post_id !== postId)
        setPosts(nextPosts)
        setComments(nextComments)
        persistPreviewState({ ...snapshotPreview(), posts: nextPosts, comments: nextComments })
        return true
      } catch {
        setError({ my: 'ပို့စ်ဖျက်၍ မရပါ။', en: 'Could not delete the post.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, posts, comments, persistPreviewState, snapshotPreview]
  )

  const togglePostUpvote = useCallback(
    async (postId: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      const target = posts.find((p) => p.id === postId)
      if (!target) return
      const wasUpvoted = Boolean(target.upvoted_by_me)

      // Optimistic toggle
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                upvoted_by_me: !wasUpvoted,
                likes_count: Math.max(0, p.likes_count + (wasUpvoted ? -1 : 1)),
              }
            : p
        )
      )

      if (mode === 'supabase-live') {
        const supabase = createBrowserSupabaseClient()
        if (!supabase) return
        const { error: err } = wasUpvoted
          ? await supabase
              .from('circle_post_likes')
              .delete()
              .eq('post_id', postId)
              .eq('worker_id', currentUser.id)
          : await supabase
              .from('circle_post_likes')
              .insert({ post_id: postId, worker_id: currentUser.id })
        if (err && err.code !== '23505') {
          await loadFromSupabase()
        }
        return
      }

      const snap = snapshotPreview()
      const nextPosts = snap.posts.map((p) =>
        p.id === postId
          ? {
              ...p,
              upvoted_by_me: !wasUpvoted,
              likes_count: Math.max(0, p.likes_count + (wasUpvoted ? -1 : 1)),
            }
          : p
      )
      persistPreviewState({
        ...snap,
        posts: nextPosts,
        upvotedPostIds: nextPosts.filter((p) => p.upvoted_by_me).map((p) => p.id),
      })
    },
    [currentUser, posts, mode, loadFromSupabase, snapshotPreview, persistPreviewState]
  )

  const createComment: CircleContextValue['createComment'] = useCallback(
    async ({ postId, content, parentId = null }) => {
      if (!currentUser || currentUser.role !== 'worker') return false
      const clean = content.trim()
      if (!clean) return false

      const alerts = detectSafetyAlerts(clean)
      if (alerts.length > 0) setSafetyAlerts(alerts)

      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: rpcErr } = await supabase.rpc('create_circle_comment', {
            p_post_id: postId,
            p_content: clean,
            p_parent_id: parentId,
          })
          if (rpcErr) throw new Error(rpcErr.message)
          await loadFromSupabase()
          return true
        }

        const now = new Date().toISOString()
        const newComment: CircleComment = {
          id: crypto.randomUUID(),
          post_id: postId,
          parent_id: parentId,
          author_id: currentUser.id,
          author_name: currentUser.name,
          author_is_work_ready: currentUser.is_work_ready,
          content: clean,
          is_deleted: false,
          upvotes_count: 0,
          upvoted_by_me: false,
          created_at: now,
          updated_at: now,
        }
        const nextComments = [...comments, newComment]
        const nextPosts = posts.map((p) =>
          p.id === postId ? { ...p, comments_count: p.comments_count + 1 } : p
        )
        setComments(nextComments)
        setPosts(nextPosts)
        persistPreviewState({ ...snapshotPreview(), comments: nextComments, posts: nextPosts })
        return true
      } catch {
        setError({ my: 'မှတ်ချက်ပေး၍ မရပါ။', en: 'Could not add the comment.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, comments, posts, persistPreviewState, snapshotPreview]
  )

  const deleteComment = useCallback(
    async (commentId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        const hasReplies = comments.some((c) => c.parent_id === commentId)
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          if (hasReplies) {
            const { error: softErr } = await supabase.rpc('soft_delete_circle_comment', {
              p_comment_id: commentId,
            })
            if (softErr) throw new Error(softErr.message)
          } else {
            const { error: delErr } = await supabase
              .from('circle_comments')
              .delete()
              .eq('id', commentId)
              .eq('author_id', currentUser.id)
            if (delErr) throw new Error(delErr.message)
          }
          await loadFromSupabase()
          return true
        }

        const target = comments.find((c) => c.id === commentId)
        const nextComments = hasReplies
          ? comments.map((c) =>
              c.id === commentId
                ? { ...c, is_deleted: true, content: '[ဖျက်လိုက်သော မှတ်ချက်]' }
                : c
            )
          : comments.filter((c) => c.id !== commentId)
        const nextPosts =
          !hasReplies && target
            ? posts.map((p) =>
                p.id === target.post_id
                  ? { ...p, comments_count: Math.max(0, p.comments_count - 1) }
                  : p
              )
            : posts
        setComments(nextComments)
        setPosts(nextPosts)
        persistPreviewState({ ...snapshotPreview(), comments: nextComments, posts: nextPosts })
        return true
      } catch {
        setError({ my: 'မှတ်ချက် ဖျက်၍ မရပါ။', en: 'Could not delete the comment.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, comments, mode, loadFromSupabase, posts, persistPreviewState, snapshotPreview]
  )

  const toggleCommentUpvote = useCallback(
    async (commentId: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      const target = comments.find((c) => c.id === commentId)
      if (!target) return
      const wasUpvoted = Boolean(target.upvoted_by_me)

      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? {
                ...c,
                upvoted_by_me: !wasUpvoted,
                upvotes_count: Math.max(0, c.upvotes_count + (wasUpvoted ? -1 : 1)),
              }
            : c
        )
      )

      if (mode === 'supabase-live') {
        const supabase = createBrowserSupabaseClient()
        if (!supabase) return
        const { error: err } = wasUpvoted
          ? await supabase
              .from('circle_comment_upvotes')
              .delete()
              .eq('comment_id', commentId)
              .eq('worker_id', currentUser.id)
          : await supabase
              .from('circle_comment_upvotes')
              .insert({ comment_id: commentId, worker_id: currentUser.id })
        if (err && err.code !== '23505') {
          await loadFromSupabase()
        }
        return
      }

      const snap = snapshotPreview()
      const nextComments = snap.comments.map((c) =>
        c.id === commentId
          ? {
              ...c,
              upvoted_by_me: !wasUpvoted,
              upvotes_count: Math.max(0, c.upvotes_count + (wasUpvoted ? -1 : 1)),
            }
          : c
      )
      persistPreviewState({
        ...snap,
        comments: nextComments,
        upvotedCommentIds: nextComments.filter((c) => c.upvoted_by_me).map((c) => c.id),
      })
    },
    [currentUser, comments, mode, loadFromSupabase, snapshotPreview, persistPreviewState]
  )

  const sendPartnerRequest = useCallback(
    async (recipientId: string, introNote: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: err } = await supabase.rpc('request_learning_partner', {
            p_recipient_id: recipientId,
            p_intro_note: introNote.trim().slice(0, 200),
          })
          if (err) throw new Error(err.message)
          await loadFromSupabase()
          return true
        }
        const now = new Date().toISOString()
        const newReq: LearningPartnerRequest = {
          id: crypto.randomUUID(),
          sender_id: currentUser.id,
          recipient_id: recipientId,
          status: 'pending',
          intro_note: introNote.trim().slice(0, 200),
          created_at: now,
          updated_at: now,
        }
        const nextReqs = [newReq, ...partnerRequests]
        setPartnerRequests(nextReqs)
        persistPreviewState({ ...snapshotPreview(), partnerRequests: nextReqs })
        return true
      } catch {
        setError({ my: 'ချိတ်ဆက်မှု တောင်းဆို၍ မရပါ။', en: 'Could not send the connection request.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, partnerRequests, persistPreviewState, snapshotPreview]
  )

  const respondPartnerRequest = useCallback(
    async (requestId: string, action: 'accepted' | 'declined'): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: err } = await supabase.rpc('respond_learning_partner_request', {
            p_request_id: requestId,
            p_action: action,
          })
          if (err) throw new Error(err.message)
          await loadFromSupabase()
          return true
        }
        const nextReqs = partnerRequests.map((r) =>
          r.id === requestId ? { ...r, status: action, updated_at: new Date().toISOString() } : r
        )
        setPartnerRequests(nextReqs)
        persistPreviewState({ ...snapshotPreview(), partnerRequests: nextReqs })
        return true
      } catch {
        setError({ my: 'တုံ့ပြန်၍ မရပါ။', en: 'Could not respond to the request.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, partnerRequests, persistPreviewState, snapshotPreview]
  )

  const removePartner = useCallback(
    async (requestId: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: err } = await supabase
            .from('learning_partner_requests')
            .delete()
            .eq('id', requestId)
          if (err) throw new Error(err.message)
          await loadFromSupabase()
          return true
        }
        const nextReqs = partnerRequests.filter((r) => r.id !== requestId)
        setPartnerRequests(nextReqs)
        persistPreviewState({ ...snapshotPreview(), partnerRequests: nextReqs })
        return true
      } catch {
        setError({ my: 'ဖယ်ရှား၍ မရပါ။', en: 'Could not remove the connection.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, partnerRequests, persistPreviewState, snapshotPreview]
  )

  const setPeerMatchingEnabled = useCallback(
    async (enabled: boolean): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { error: err } = await supabase.rpc('set_peer_matching_enabled', {
            p_enabled: enabled,
          })
          if (err) throw new Error(err.message)
          await loadFromSupabase()
          return true
        }
        setPeerMatchingEnabledState(enabled)
        persistPreviewState({ ...snapshotPreview(), peerMatchingEnabled: enabled })
        return true
      } catch {
        setError({ my: 'ဆက်တင် ပြောင်းလဲ၍ မရပါ။', en: 'Could not update the settings.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, loadFromSupabase, persistPreviewState, snapshotPreview]
  )

  const unreadMessagesCount = useMemo(() => {
    if (!currentUser) return 0
    return countTotalUnread(currentUser.id, directMessages)
  }, [currentUser, directMessages])

  const setActiveChatWorkerIdSafe = useCallback(
    (workerId: string | null) => {
      if (!workerId || workerId === currentUser?.id) {
        setActiveChatWorkerId(null)
        return
      }
      setActiveChatWorkerId(workerId)
    },
    [currentUser?.id]
  )

  const openChatDrawer = useCallback(() => {
    setActiveChatWorkerId((prev) => (prev === currentUser?.id ? null : prev))
    setChatDrawerOpen(true)
  }, [currentUser?.id])

  const openChatWith = useCallback(
    (workerId: string, prefill?: string) => {
      if (!workerId || workerId === currentUser?.id) {
        setActiveChatWorkerId(null)
        setChatDrawerOpen(true)
        return
      }
      setActiveChatWorkerId(workerId)
      if (prefill !== undefined) setChatDraftPrefill(prefill)
      setChatDrawerOpen(true)
    },
    [currentUser?.id]
  )

  const closeChatDrawer = useCallback(() => {
    setChatDrawerOpen(false)
  }, [])

  const clearChatDraftPrefill = useCallback(() => {
    setChatDraftPrefill('')
  }, [])

  const sendDirectMessage = useCallback(
    async (recipientId: string, body: string): Promise<boolean> => {
      if (!currentUser || currentUser.role !== 'worker') return false
      const clean = body.trim()
      if (!clean) return false

      const alerts = detectSafetyAlerts(clean)
      if (alerts.length > 0) setSafetyAlerts(alerts)

      setBusy(true)
      setError(null)
      try {
        if (mode === 'supabase-live') {
          const supabase = createBrowserSupabaseClient()
          if (!supabase) throw new Error('Supabase unavailable')
          const { data, error: rpcErr } = await supabase.rpc('send_circle_direct_message', {
            p_recipient_id: recipientId,
            p_body: clean,
          })
          if (rpcErr) throw new Error(rpcErr.message)
          const inserted = data as CircleDirectMessage | null
          if (inserted?.id) {
            setDirectMessages((prev) =>
              prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]
            )
          }
          return true
        }

        const msg: CircleDirectMessage = {
          id: crypto.randomUUID(),
          sender_id: currentUser.id,
          recipient_id: recipientId,
          body: clean,
          read_at: null,
          created_at: new Date().toISOString(),
        }
        const nextDms = [...directMessages, msg]
        setDirectMessages(nextDms)
        persistPreviewState({ ...snapshotPreview(), directMessages: nextDms })
        return true
      } catch {
        setError({ my: 'မက်ဆေ့ချ် ပေးပို့၍ မရပါ။', en: 'Could not send the message.' })
        return false
      } finally {
        setBusy(false)
      }
    },
    [currentUser, mode, directMessages, persistPreviewState, snapshotPreview]
  )

  const markConversationRead = useCallback(
    async (otherWorkerId: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      const hasUnread = directMessages.some(
        (m) => m.sender_id === otherWorkerId && m.recipient_id === currentUser.id && !m.read_at
      )
      if (!hasUnread) return

      const now = new Date().toISOString()
      setDirectMessages((prev) =>
        prev.map((m) =>
          m.sender_id === otherWorkerId && m.recipient_id === currentUser.id && !m.read_at
            ? { ...m, read_at: now }
            : m
        )
      )

      if (mode === 'supabase-live') {
        const supabase = createBrowserSupabaseClient()
        await supabase?.rpc('mark_circle_conversation_read', {
          p_other_worker_id: otherWorkerId,
        })
      } else {
        const nextDms = directMessages.map((m) =>
          m.sender_id === otherWorkerId && m.recipient_id === currentUser.id && !m.read_at
            ? { ...m, read_at: now }
            : m
        )
        persistPreviewState({ ...snapshotPreview(), directMessages: nextDms })
      }
    },
    [currentUser, directMessages, mode, persistPreviewState, snapshotPreview]
  )

  const value: CircleContextValue = {
    loading,
    busy,
    error: error?.[language] ?? null,
    clearError: () => setError(null),
    safetyAlerts,
    dismissSafetyAlerts: () => setSafetyAlerts([]),
    communities,
    joinedCommunityIds,
    posts,
    comments,
    peers,
    currentPeer,
    partnerRequests,
    peerRecommendations,
    communityRecommendations,
    aiMatchLoading,
    aiMatchSource: copyFor === copyKey ? aiMatchSource : 'deterministic',
    peerMatchingEnabled,
    allWorkers,
    directMessages,
    unreadMessagesCount,
    activeChatWorkerId,
    chatDrawerOpen,
    chatDraftPrefill,
    refresh,
    refreshAiMatches,
    openChatDrawer,
    setActiveChatWorkerId: setActiveChatWorkerIdSafe,
    openChatWith,
    closeChatDrawer,
    clearChatDraftPrefill,
    sendDirectMessage,
    markConversationRead,
    joinCommunity,
    leaveCommunity,
    createPost,
    deletePost,
    togglePostUpvote,
    createComment,
    deleteComment,
    toggleCommentUpvote,
    sendPartnerRequest,
    respondPartnerRequest,
    removePartner,
    setPeerMatchingEnabled,
  }

  return <CircleContext.Provider value={value}>{children}</CircleContext.Provider>
}

export function useCircle() {
  const ctx = useContext(CircleContext)
  if (!ctx) throw new Error('useCircle must be used inside CircleProvider')
  return ctx
}
