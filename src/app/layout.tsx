import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { HerProvider } from '@/lib/data/her-store'
import { LanguageProvider } from '@/lib/i18n/language-context'
import './globals.css'

export const metadata: Metadata = {
  title: 'LatTwel | အလားအလာမှ အခွင့်အလမ်းဆီသို့',
  description:
    'မိသားစုတာဝန်များနှင့် ဟန်ချက်ညီစွာ ကျွမ်းကျင်မှုလေ့လာရင်း လက်မှုအလုပ်အကိုင်အခွင့်အလမ်းများနှင့် ချိတ်ဆက်ပေးသည့် ပလက်ဖောင်း။',
  manifest: '/manifest.webmanifest',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="my">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&family=Noto+Sans+Myanmar:wght@100..900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased">
        <LanguageProvider>
          <HerProvider>
            <AppShell>{children}</AppShell>
          </HerProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
