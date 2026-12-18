import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCommentTree,
  computeHotScore,
  filterCirclePosts,
  sortCirclePosts,
} from '../src/lib/circle/ranking.ts'
import {
  scoreCommunitySuggestions,
  scorePeerMatches,
} from '../src/lib/circle/peer-matching.ts'
import { DEFAULT_COMMUNITIES, communityLabel, communityDescription } from '../src/lib/circle/catalog.ts'
import {
  buildChatThreads,
  countTotalUnread,
  getConversationMessages,
} from '../src/lib/circle/chat.ts'
import { detectSafetyAlerts } from '../src/lib/ai/safety.ts'

test('1. Hot, New, and Top sorting rank Circle Posts deterministically', () => {
  const now = Date.parse('2026-12-18T12:00:00Z')
  const posts = [
    {
      id: 'old-popular',
      author_id: 'w1',
      community_id: 'c1',
      title: 'Old popular',
      tag: 'Tips',
      content: 'Old tips',
      image_url: null,
      likes_count: 15,
      comments_count: 5,
      created_at: '2026-12-10T12:00:00Z',
    },
    {
      id: 'fresh-active',
      author_id: 'w2',
      community_id: 'c1',
      title: 'Fresh active',
      tag: 'Question',
      content: 'Fresh question',
      image_url: null,
      likes_count: 8,
      comments_count: 4,
      created_at: '2026-12-18T10:00:00Z',
    },
    {
      id: 'brand-new',
      author_id: 'w3',
      community_id: 'c2',
      title: 'Brand new',
      tag: 'Wins',
      content: 'Just finished!',
      image_url: null,
      likes_count: 1,
      comments_count: 0,
      created_at: '2026-12-18T11:30:00Z',
    },
  ]

  assert.ok(
    computeHotScore(8, 4, posts[1].created_at, now) >
      computeHotScore(15, 5, posts[0].created_at, now)
  )
  assert.equal(sortCirclePosts(posts, 'hot', now)[0].id, 'fresh-active')
  assert.equal(sortCirclePosts(posts, 'new', now)[0].id, 'brand-new')
  assert.equal(sortCirclePosts(posts, 'top', now)[0].id, 'old-popular')
})

test('2. filterCirclePosts filters by feedScope, communityId, flair, and search query', () => {
  const posts = [
    {
      id: 'p1',
      author_id: 'w1',
      author_name: 'Thiri',
      community_id: 'c1',
      community_name_my: 'ဇာထိုးပညာ',
      title: 'Crochet coaster edge tip',
      tag: 'Tips',
      content: 'Count stitches at each corner',
      image_url: null,
      likes_count: 3,
      comments_count: 1,
      created_at: '2026-12-18T10:00:00Z',
    },
    {
      id: 'p2',
      author_id: 'w2',
      author_name: 'May',
      community_id: 'c2',
      community_name_my: 'ပန်းထိုးပညာ',
      title: 'Embroidery hoop question',
      tag: 'Question',
      content: 'Which cotton thread is best?',
      image_url: null,
      likes_count: 2,
      comments_count: 0,
      created_at: '2026-12-18T11:00:00Z',
    },
  ]

  const joined = new Set(['c1'])
  assert.equal(
    filterCirclePosts(posts, { feedScope: 'my', joinedCommunityIds: joined }).length,
    1
  )
  assert.equal(
    filterCirclePosts(posts, { feedScope: 'all', flair: 'Question' })[0].id,
    'p2'
  )
  assert.equal(
    filterCirclePosts(posts, { feedScope: 'all', query: 'coaster' })[0].id,
    'p1'
  )
})

test('3. buildCommentTree builds 2-level threads and preserves soft-deleted parents', () => {
  const comments = [
    {
      id: 'c1',
      post_id: 'p1',
      parent_id: null,
      author_id: 'w1',
      content: '[ဖျက်လိုက်သော မှတ်ချက်]',
      is_deleted: true,
      upvotes_count: 0,
      created_at: '2026-12-18T08:00:00Z',
      updated_at: '2026-12-18T09:00:00Z',
    },
    {
      id: 'c2',
      post_id: 'p1',
      parent_id: 'c1',
      author_id: 'w2',
      content: 'Reply to deleted parent',
      is_deleted: false,
      upvotes_count: 2,
      created_at: '2026-12-18T08:30:00Z',
      updated_at: '2026-12-18T08:30:00Z',
    },
  ]

  const tree = buildCommentTree(comments)
  assert.equal(tree.length, 1)
  assert.equal(tree[0].is_deleted, true)
  assert.equal(tree[0].replies.length, 1)
  assert.equal(tree[0].replies[0].id, 'c2')
})

test('4. scorePeerMatches respects privacy flag, request status, and ranks shared crafts highest', () => {
  const me = {
    id: 'w1',
    name: 'Thiri',
    bio: '',
    skill_goal: 'crochet',
    craft_interests: ['crochet', 'embroidery'],
    skills: [],
    is_work_ready: false,
    work_mode: 'remote',
    daily_minutes: 30,
    location: 'Yangon',
    peer_matching_enabled: true,
    joined_community_slugs: ['crochet', 'general-lounge'],
    posts_count: 1,
  }

  const candidates = [
    me,
    {
      id: 'w2',
      name: 'May',
      bio: '',
      skill_goal: 'crochet',
      craft_interests: ['crochet'],
      skills: ['crochet'],
      is_work_ready: true,
      work_mode: 'remote',
      daily_minutes: 40,
      location: 'Yangon',
      peer_matching_enabled: true,
      joined_community_slugs: ['crochet', 'general-lounge'],
      posts_count: 2,
    },
    {
      id: 'w3',
      name: 'Hidden Worker',
      bio: '',
      skill_goal: 'crochet',
      craft_interests: ['crochet'],
      skills: ['crochet'],
      is_work_ready: true,
      work_mode: 'remote',
      daily_minutes: 30,
      location: 'Yangon',
      peer_matching_enabled: false,
      joined_community_slugs: ['crochet'],
      posts_count: 0,
    },
    {
      id: 'w4',
      name: 'Declined Peer',
      bio: '',
      skill_goal: 'embroidery',
      craft_interests: ['embroidery'],
      skills: [],
      is_work_ready: false,
      work_mode: 'remote',
      daily_minutes: 30,
      location: 'Bago',
      peer_matching_enabled: true,
      joined_community_slugs: ['embroidery'],
      posts_count: 0,
    },
  ]

  const requests = [
    {
      id: 'r1',
      sender_id: 'w1',
      recipient_id: 'w4',
      status: 'declined',
      intro_note: '',
      created_at: '2026-12-18T00:00:00Z',
      updated_at: '2026-12-18T00:00:00Z',
    },
  ]

  const matches = scorePeerMatches(me, candidates, me.joined_community_slugs, requests)
  assert.equal(matches.length, 1)
  assert.equal(matches[0].worker.id, 'w2')
  assert.ok(matches[0].score >= 80)
  assert.ok(matches[0].icebreakerMy.includes('May'))
  const english = scorePeerMatches(me, candidates, me.joined_community_slugs, requests, 'en')
  assert.equal(english[0].score, matches[0].score)
  assert.equal(english[0].worker.id, matches[0].worker.id)
  assert.notEqual(english[0].icebreakerMy, matches[0].icebreakerMy)
})

test('5. scoreCommunitySuggestions excludes joined communities and prioritizes skill_goal', () => {
  const joined = new Set([DEFAULT_COMMUNITIES[8].id]) // general-lounge
  const recs = scoreCommunitySuggestions(
    { skill_goal: 'embroidery', craft_interests: ['embroidery'], is_work_ready: false },
    DEFAULT_COMMUNITIES,
    joined
  )
  assert.ok(recs.every((r) => !joined.has(r.community.id)))
  assert.equal(recs[0].community.slug, 'embroidery')
})

test('6. Deterministic safety alerts trigger on Circle post/comment scam and crisis text', () => {
  const scamAlerts = detectSafetyAlerts('Send your KBZPay OTP code and upfront fee first')
  assert.ok(scamAlerts.some((a) => a.type === 'scam'))

  const crisisAlerts = detectSafetyAlerts('I feel unsafe at home, someone is threatening me')
  assert.ok(crisisAlerts.some((a) => a.type === 'crisis'))
})

test('7. 1-to-1 Worker chat helpers group threads, sort conversation chronologically, and count unread', () => {
  const workers = new Map([
    ['w2', { id: 'w2', name: 'May', is_work_ready: true }],
    ['w3', { id: 'w3', name: 'Ei Phyu', is_work_ready: false }],
  ])

  const messages = [
    {
      id: 'm1',
      sender_id: 'w2',
      recipient_id: 'w1',
      body: 'Hi Thiri!',
      read_at: null,
      created_at: '2026-12-18T08:00:00Z',
    },
    {
      id: 'm2',
      sender_id: 'w1',
      recipient_id: 'w3',
      body: 'Hello Ei Phyu',
      read_at: null,
      created_at: '2026-12-18T09:00:00Z',
    },
    {
      id: 'm3',
      sender_id: 'w2',
      recipient_id: 'w1',
      body: 'Second message',
      read_at: '2026-12-18T08:30:00Z',
      created_at: '2026-12-18T08:20:00Z',
    },
  ]

  assert.equal(countTotalUnread('w1', messages), 1)

  const threads = buildChatThreads('w1', messages, workers)
  assert.equal(threads.length, 2)
  assert.equal(threads[0].otherWorkerId, 'w3')
  assert.equal(threads[1].otherWorkerId, 'w2')
  assert.equal(threads[1].unreadCount, 1)
  assert.equal(threads[1].lastMessage.id, 'm3')

  const convo = getConversationMessages('w1', 'w2', messages)
  assert.deepEqual(
    convo.map((m) => m.id),
    ['m1', 'm3']
  )
})

test('Circle localizes default communities but preserves custom names and descriptions', () => {
  for (const item of DEFAULT_COMMUNITIES) {
    const row = { ...item, id: 'database-id' }
    assert.equal(communityLabel(row, 'en'), item.name_en)
    assert.equal(communityLabel(row, 'my'), item.name_my)
    assert.match(communityDescription(row, 'en'), /[a-z]/i)
    assert.equal(communityDescription(row, 'my'), item.description_my)
    const custom = { ...row, name_my: 'My Group', description_my: 'Original text' }
    for (const language of ['my', 'en']) {
      assert.equal(communityLabel(custom, language), custom.name_my)
      assert.equal(communityDescription(custom, language), custom.description_my)
    }
  }
})
