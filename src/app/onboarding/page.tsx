'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CalendarClock, Sparkles, Upload } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'

export default function OnboardingPage() {
  const router = useRouter()
  const { currentUser, busy, switchDemoRole, saveOnboarding } = useHer()

  const [name, setName] = useState(currentUser?.name || 'Thiri')
  const [busyHours, setBusyHours] = useState(
    currentUser?.busy_hours ||
      '7:00–9:00 AM school run, 5:30–7:30 PM family dinner'
  )
  const [dailyMinutes, setDailyMinutes] = useState(
    currentUser?.daily_minutes || 30
  )
  const [skillGoal, setSkillGoal] = useState(currentUser?.skill_goal || 'crochet')
  const [experienced, setExperienced] = useState(
    Boolean(currentUser?.experienced)
  )
  const [sampleFile, setSampleFile] = useState<File | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>Worker Onboarding</Badge>
        <CardTitle>Switch to the Worker role to set your schedule</CardTitle>
        <CardDescription>
          Onboarding personalizes your Daily Plan and matches Opportunities to
          your caregiving routine.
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setStatusMessage(null)

    const plan = await saveOnboarding({
      name,
      busyHours,
      dailyMinutes,
      skillGoal,
      experienced,
      practiceSampleFile: sampleFile,
    })

    if (plan) {
      setStatusMessage(
        `Saved! Generated your ${plan.source === 'gemini' ? 'Gemini AI' : 'rule-based'} Daily Plan.`
      )
      router.push('/learn')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 animate-fade-up">
      <div className="space-y-3">
        <Badge>
          <CalendarClock className="h-3.5 w-3.5" />
          Step 1 · Worker Onboarding
        </Badge>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
          Shape HER around your household routine.
        </h1>
        <p className="text-base text-[#625b6e]">
          HER Intelligence uses your busy hours and free daily minutes to build a
          realistic Daily Plan and verify which Opportunities fit your schedule.
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <label className="space-y-2 block">
              <span className="text-sm font-semibold text-[#141218]">
                Display name
              </span>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={40}
                placeholder="e.g. Thiri"
              />
            </label>

            <label className="space-y-2 block">
              <span className="text-sm font-semibold text-[#141218]">
                Free time available per day
              </span>
              <Select
                value={String(dailyMinutes)}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
              >
                <option value="15">15 minutes / day</option>
                <option value="20">20 minutes / day</option>
                <option value="30">30 minutes / day</option>
                <option value="45">45 minutes / day</option>
                <option value="60">60 minutes / day</option>
              </Select>
            </label>
          </div>

          <label className="space-y-2 block">
            <span className="text-sm font-semibold text-[#141218]">
              Busy household &amp; caregiving hours to avoid
            </span>
            <Input
              value={busyHours}
              onChange={(e) => setBusyHours(e.target.value)}
              required
              maxLength={200}
              placeholder="e.g. 7–9 AM school run, 5–7 PM dinner"
            />
          </label>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <label className="space-y-2 block">
              <span className="text-sm font-semibold text-[#141218]">
                Skill goal
              </span>
              <Select
                value={skillGoal}
                onChange={(e) => setSkillGoal(e.target.value)}
              >
                <option value="crochet">Crochet (MVP Learning Path)</option>
              </Select>
            </label>

            <label className="space-y-2 block">
              <span className="text-sm font-semibold text-[#141218]">
                Current crochet experience
              </span>
              <Select
                value={experienced ? 'yes' : 'no'}
                onChange={(e) => setExperienced(e.target.value === 'yes')}
              >
                <option value="no">I’m learning from the basics</option>
                <option value="yes">
                  I can already crochet a flat coaster
                </option>
              </Select>
            </label>
          </div>

          {experienced && (
            <div className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#141218]">
                <Upload className="h-4 w-4 text-[#5b34b4]" />
                Fast-track Work-Ready: upload 1 Practice Sample photo
              </div>
              <p className="text-xs text-[#625b6e]">
                Experienced Workers who upload a Practice Sample photo become
                Work-Ready immediately and can showcase it to Vendors.
              </p>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setSampleFile(e.target.files?.[0] ?? null)}
              />
            </div>
          )}

          {statusMessage && (
            <p role="status" className="text-sm font-medium text-emerald-700">
              {statusMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs text-[#625b6e] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#5b34b4]" />
              Generates a persisted Daily Plan via Gemini 2.5 Flash (with
              deterministic fallback).
            </p>
            <Button type="submit" variant="accent" size="lg" disabled={busy}>
              {busy ? 'Building Daily Plan...' : 'Save & Build Daily Plan'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
