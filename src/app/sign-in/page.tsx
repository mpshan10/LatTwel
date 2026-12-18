import { LoadingText } from '@/lib/i18n/language-context'
import { Suspense } from 'react'
import { AuthScreen } from '@/components/auth/auth-screen'

export default function Page() { return <Suspense fallback={<LoadingText />}><AuthScreen screen="sign-in" showLiveDemo={process.env.ENABLE_DEMO_LOGIN === 'true'} /></Suspense> }
