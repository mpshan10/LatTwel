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
  icons: {
    icon: '/logo.jpg',
    shortcut: '/logo.jpg',
    apple: '/logo.jpg',
  },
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
          href="https://fonts.googleapis.com/css2?family=Playfair:ital,opsz,wght@0,5..1200,600..700;1,5..1200,600..700&family=Poppins:wght@400;500;600&family=Source+Code+Pro:wght@500&family=Noto+Sans+Myanmar:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-linen-canvas text-espresso-ink">
        <LanguageProvider>
          <HerProvider>
            <AppShell>{children}</AppShell>
          </HerProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
