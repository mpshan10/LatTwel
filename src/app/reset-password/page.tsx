import { Suspense } from 'react'
import { AuthScreen } from '@/components/auth/auth-screen'
export default function Page() { return <Suspense fallback={<p>Loading…</p>}><AuthScreen screen="reset-password" /></Suspense> }
