import { getAllGuidanceDocs } from '@/lib/ai/retriever'

export async function GET() {
  return Response.json({ docs: getAllGuidanceDocs() })
}
