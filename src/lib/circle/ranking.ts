import type { CircleComment, CirclePost, CircleSort, CircleTag } from '../../types/domain.ts'

export function computeHotScore(
  likesCount: number,
  commentsCount: number,
  createdAtIso: string,
  nowMs: number = Date.now()
): number {
  const createdMs = Date.parse(createdAtIso)
  const ageHours = Number.isFinite(createdMs) ? Math.max(0, (nowMs - createdMs) / 3600000) : 24
  const engagement = Math.max(0, likesCount) + Math.max(0, commentsCount) * 1.5 + 1
  return engagement / Math.pow(ageHours + 2, 1.35)
}

export function sortCirclePosts(
  posts: CirclePost[],
  sort: CircleSort,
  nowMs: number = Date.now()
): CirclePost[] {
  return [...posts].sort((a, b) => {
    if (sort === 'new') {
      return Date.parse(b.created_at) - Date.parse(a.created_at)
    }
    if (sort === 'top') {
      const scoreDiff =
        b.likes_count + b.comments_count - (a.likes_count + a.comments_count)
      if (scoreDiff !== 0) return scoreDiff
      return Date.parse(b.created_at) - Date.parse(a.created_at)
    }
    const hotDiff =
      computeHotScore(b.likes_count, b.comments_count, b.created_at, nowMs) -
      computeHotScore(a.likes_count, a.comments_count, a.created_at, nowMs)
    if (Math.abs(hotDiff) > 1e-9) return hotDiff
    return Date.parse(b.created_at) - Date.parse(a.created_at)
  })
}

export interface CircleFeedFilter {
  communityId?: string
  joinedCommunityIds?: Set<string>
  feedScope?: 'my' | 'all'
  flair?: CircleTag | 'All'
  query?: string
}

export function filterCirclePosts(posts: CirclePost[], filter: CircleFeedFilter): CirclePost[] {
  const needle = (filter.query ?? '').trim().toLowerCase()

  return posts.filter((post) => {
    if (filter.communityId && post.community_id !== filter.communityId) {
      return false
    }
    if (
      !filter.communityId &&
      filter.feedScope === 'my' &&
      filter.joinedCommunityIds &&
      filter.joinedCommunityIds.size > 0 &&
      !filter.joinedCommunityIds.has(post.community_id)
    ) {
      return false
    }
    if (filter.flair && filter.flair !== 'All' && post.tag !== filter.flair) {
      return false
    }
    if (needle) {
      const haystack = `${post.title} ${post.content} ${post.author_name ?? ''} ${post.community_name_my ?? ''}`.toLowerCase()
      if (!haystack.includes(needle)) return false
    }
    return true
  })
}

export interface CommentThreadNode extends CircleComment {
  replies: CircleComment[]
}

export function buildCommentTree(comments: CircleComment[]): CommentThreadNode[] {
  const sorted = [...comments].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  )
  const repliesByParent = new Map<string, CircleComment[]>()
  const topLevel: CommentThreadNode[] = []

  for (const comment of sorted) {
    if (!comment.parent_id) {
      topLevel.push({ ...comment, replies: [] })
    } else {
      const list = repliesByParent.get(comment.parent_id) ?? []
      list.push(comment)
      repliesByParent.set(comment.parent_id, list)
    }
  }

  for (const node of topLevel) {
    node.replies = repliesByParent.get(node.id) ?? []
  }

  return topLevel
}
