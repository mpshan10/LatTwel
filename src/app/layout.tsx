import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import type { ReactNode } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { HerProvider } from '@/lib/data/her-store'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'HER | From Potential to Opportunity',
  description:
    'Demand-driven flexible work connecting Vendors with skilled Workers developing marketable skills around caregiving schedules.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans antialiased">
        <HerProvider>
          <AppShell>{children}</AppShell>
        </HerProvider>
      </body>
    </html>
  )
}
