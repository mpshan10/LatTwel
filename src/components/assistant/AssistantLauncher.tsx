'use client'

import dynamic from 'next/dynamic'

const LazyAssistantDrawer = dynamic(
  () => import('./AssistantDrawer').then((mod) => mod.AssistantDrawer),
  { ssr: false }
)

export function AssistantLauncher() {
  return <LazyAssistantDrawer />
}
