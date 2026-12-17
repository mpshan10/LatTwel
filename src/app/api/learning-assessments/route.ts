import { createClient } from '@supabase/supabase-js'
import { getSupabaseConfig } from '@/lib/supabase/config'
import { createServerSupabaseClient } from '@/lib/supabase/server'

const format = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const
const limit = 5 * 1024 * 1024
const requestLimit = 3 * limit + 65536
const reject = (error: string, status: number) => Response.json({ error }, { status })

async function imageExtension(file: File) {
  if (file.size < 12 || file.size > limit || !(file.type in format)) return null
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('')
  if (file.type === 'image/jpeg' && hex.startsWith('ffd8ff')) return format[file.type]
  if (file.type === 'image/png' && hex.startsWith('89504e470d0a1a0a')) return format[file.type]
  if (file.type === 'image/webp' && hex.startsWith('52494646') && hex.endsWith('57454250')) return format[file.type]
  return null
}

export async function POST(request: Request) {
  const client = await createServerSupabaseClient()
  if (!client) return reject('Connect Supabase to submit evidence for review.',503)
  const { data: { user } } = await client.auth.getUser()
  if (!user) return reject('Sign in to submit evidence.',401)
  const { data: profile } = await client.from('profiles').select('role').eq('id',user.id).single()
  if (profile?.role !== 'worker') return reject('Only Workers can submit evidence.',403)
  if (Number(request.headers.get('content-length')) > requestLimit) return reject('Evidence exceeds the upload limit.',413)
  const stream = request.body?.getReader()
  if (!stream) return reject('Evidence is missing.',400)
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  try {
    for (;;) {
      const { value,done } = await stream.read()
      if (done) break
      size += value.byteLength
      if (size > requestLimit) {
        await stream.cancel()
        return reject('Evidence exceeds the upload limit.',413)
      }
      chunks.push(new Uint8Array(value))
    }
  } catch { return reject('The upload was interrupted.',400) }
  const data = await new Response(new Blob(chunks), {
    headers: { 'Content-Type':request.headers.get('content-type') ?? '' },
  }).formData().catch(() => null)
  const moduleId = data?.get('moduleId')
  const notes = data?.get('notes')
  const photos = data?.getAll('photos') ?? []
  if (typeof moduleId !== 'string' || typeof notes !== 'string' || notes.length > 2000 ||
      photos.length < 1 || photos.length > 3 || photos.some(photo => !(photo instanceof File))) {
    return reject('Choose one to three images and enter no more than 2,000 characters of notes.',400)
  }
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(moduleId)) return reject('Invalid module.',400)
  const { data: module } = await client.from('learning_modules').select('id,required_photo_count').eq('id',moduleId)
    .is('archived_at',null).eq('requires_practice_sample',true).maybeSingle()
  if (!module) return reject('This module is unavailable for assessment.',400)
  if (photos.length < module.required_photo_count) return reject('This module requires '+module.required_photo_count+' photographs.',400)
  const files = photos as File[]
  const extensions = await Promise.all(files.map(imageExtension))
  if (extensions.some(extension => !extension)) return reject('Upload valid JPG, PNG or WebP images of up to 5 MB each.',400)

  const id = crypto.randomUUID()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceKey) return reject('Private evidence storage is not configured.',503)
  const storage = createClient(getSupabaseConfig().url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}})
  const privateBucket = storage.storage.from('learning-evidence')
  const paths: string[] = []
  for (const [index, file] of files.entries()) {
    const path = user.id + '/' + id + '/' + index + '.' + extensions[index]
    const { error } = await privateBucket.upload(path,file,{ contentType:file.type })
    if (error) {
      if (paths.length) await privateBucket.remove(paths)
      return reject('The private upload failed. Please try again.',502)
    }
    paths.push(path)
  }
  const { error } = await client.rpc('submit_learning_assessment', {
    attempt_id:id, target_module:moduleId, evidence:paths, learner_notes:notes,
  })
  if (error) {
    await privateBucket.remove(paths)
    return reject(error.code === '23505' ? 'This module already has a pending or approved assessment.' : error.code === 'P0001' ? error.message : 'Unable to submit this assessment.',error.code === '23505' ? 409 : 400)
  }
  return Response.json({ id },{ status:201 })
}
