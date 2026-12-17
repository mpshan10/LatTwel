'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'

export default function LearnPage() {
  const {
    currentUser,
    modules,
    progress,
    busy,
    switchDemoRole,
    regenerateDailyPlan,
    completeModule,
  } = useHer()

  const [sampleFiles, setSampleFiles] = useState<Record<string, File | null>>({})

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>HER Learn &amp; Intelligence</Badge>
        <CardTitle>Switch to the Worker role to view your Daily Plan</CardTitle>
        <CardDescription>
          Complete your Crochet Learning Path and upload a Practice Sample to
          unlock paid Opportunities.
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            Continue as Worker
          </Button>
        </div>
      </Card>
    )
  }

  const skillModules = modules.filter(
    (m) => m.skill === (currentUser.skill_goal || 'crochet')
  )
  const completedIds = new Set(
    progress
      .filter((p) => p.worker_id === currentUser.id && p.completed)
      .map((p) => p.module_id)
  )
  const plan = currentUser.daily_plan_json

  return (
    <div className="space-y-10 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>
              <Sparkles className="h-3.5 w-3.5" />
              HER Intelligence &amp; Learn
            </Badge>
            {currentUser.is_work_ready ? (
              <Badge variant="success">
                <ShieldCheck className="h-3.5 w-3.5" />
                Work-Ready: Crochet
              </Badge>
            ) : (
              <Badge variant="warning">
                {completedIds.size}/{skillModules.length} Modules Complete
              </Badge>
            )}
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
            Your Daily Plan &amp; Learning Path
          </h1>
          <p className="text-sm md:text-base text-[#625b6e]">
            Paced for <strong>{currentUser.daily_minutes} min/day</strong> around{' '}
            <span>{currentUser.busy_hours || 'your daily routine'}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/onboarding">
            <Button variant="outline">Edit Routine</Button>
          </Link>
          <Link href="/opportunities">
            <Button variant={currentUser.is_work_ready ? 'accent' : 'secondary'}>
              Explore Opportunities
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* HER Intelligence: Persisted Daily Plan */}
      <Card className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <CardTitle>HER Intelligence · Daily Plan</CardTitle>
              {plan && (
                <Badge variant={plan.source === 'gemini' ? 'default' : 'neutral'}>
                  {plan.source === 'gemini'
                    ? 'Gemini 2.5 Flash'
                    : 'Deterministic Fallback'}
                </Badge>
              )}
            </div>
            <CardDescription>
              {plan
                ? plan.summary
                : 'Generate a personalized schedule tailored to your remaining incomplete Learning Modules.'}
            </CardDescription>
          </div>

          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => regenerateDailyPlan()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            {plan ? 'Regenerate Plan' : 'Generate Daily Plan'}
          </Button>
        </div>

        {plan && plan.sessions.length > 0 ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {plan.sessions.map((session, idx) => (
              <div
                key={`${session.day}-${idx}`}
                className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#5b34b4]">
                    Day {session.day} · {session.timeWindow}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#625b6e]">
                    <Clock className="h-3.5 w-3.5" />
                    {session.durationMinutes} min
                  </span>
                </div>
                <p className="font-bold text-[#141218]">{session.title}</p>
                <p className="text-xs leading-relaxed text-[#625b6e]">
                  {session.focus}
                </p>
              </div>
            ))}
          </div>
        ) : plan ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-sm text-emerald-900">
            All Learning Modules in your Crochet Learning Path are complete.
            {currentUser.is_work_ready
              ? ' You are Work-Ready and eligible to apply for matching Opportunities.'
              : ' Upload your Practice Sample photo below to activate Work-Ready status.'}
          </div>
        ) : null}
      </Card>

      {/* HER Learn: Crochet Learning Path */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#5b34b4]">
              HER Learn · Crochet Learning Path
            </p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-[#141218]">
              Complete all 3 modules + Practice Sample
            </h2>
          </div>
          {currentUser.practice_sample_url && (
            <Badge variant="success">Practice Sample Portfolio Saved</Badge>
          )}
        </div>

        <div className="space-y-4">
          {skillModules.map((mod) => {
            const done = completedIds.has(mod.id)
            const chosenFile = sampleFiles[mod.id] ?? null
            return (
              <Card
                key={mod.id}
                className={done ? 'border-emerald-200 bg-emerald-50/20' : ''}
              >
                <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                  <div className="space-y-3 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={done ? 'success' : 'neutral'}>
                        Module 0{mod.order_index}
                      </Badge>
                      <span className="text-xs font-semibold text-[#625b6e] inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {mod.duration_minutes} min
                      </span>
                      {mod.requires_practice_sample && (
                        <Badge variant="default">Requires Practice Sample</Badge>
                      )}
                    </div>

                    <h3 className="text-xl font-black tracking-tight text-[#141218]">
                      {mod.title}
                    </h3>
                    <p className="text-sm text-[#625b6e]">{mod.summary}</p>

                    <ul className="space-y-1.5 pt-1">
                      {mod.steps.map((step, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-xs text-[#453f50]"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5b34b4]" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>

                    {mod.requires_practice_sample && !done && (
                      <div className="mt-4 rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-4 space-y-2.5">
                        <label className="block space-y-1.5">
                          <span className="text-xs font-semibold text-[#141218] flex items-center gap-1.5">
                            <Upload className="h-3.5 w-3.5 text-[#5b34b4]" />
                            Upload Practice Sample photo (required to unlock
                            Work-Ready)
                          </span>
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              setSampleFiles((prev) => ({
                                ...prev,
                                [mod.id]: e.target.files?.[0] ?? null,
                              }))
                            }
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="shrink-0">
                    {done ? (
                      <Badge variant="success" className="px-4 py-2 text-sm">
                        <CheckCircle2 className="h-4 w-4" />
                        Completed
                      </Badge>
                    ) : (
                      <Button
                        variant={mod.requires_practice_sample ? 'accent' : 'default'}
                        disabled={
                          busy ||
                          (mod.requires_practice_sample &&
                            !chosenFile &&
                            !currentUser.practice_sample_url)
                        }
                        onClick={() => completeModule(mod.id, chosenFile)}
                      >
                        {mod.requires_practice_sample
                          ? 'Submit Sample & Become Work-Ready'
                          : 'Mark Complete'}
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}
