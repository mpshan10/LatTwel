'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CalendarClock, Sparkles, Upload } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import type { WorkMode } from '@/types/domain'

export default function OnboardingPage() {
  const router = useRouter()
  const { currentUser, busy, switchDemoRole, saveOnboarding } = useHer()

  const [name, setName] = useState(currentUser?.name || 'သီရိ')
  const [busyHours, setBusyHours] = useState(
    currentUser?.busy_hours ||
      'မနက် ၇:၀၀–၉:၀၀ ကလေးကျောင်းပို့၊ ညနေ ၅:၃၀–၇:၃၀ မိသားစုညစာချက်ပြုတ်ချိန်'
  )
  const [dailyMinutes, setDailyMinutes] = useState(
    currentUser?.daily_minutes || 30
  )
  const [skillGoal, setSkillGoal] = useState(currentUser?.skill_goal || 'crochet')
  const [location, setLocation] = useState(currentUser?.location || 'Yangon')
  const [workMode, setWorkMode] = useState<WorkMode>(currentUser?.work_mode || 'remote')
  const [experienced, setExperienced] = useState(
    Boolean(currentUser?.experienced)
  )
  const [sampleFile, setSampleFile] = useState<File | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>လုပ်သား စတင်သတ်မှတ်ခြင်း</Badge>
        <CardTitle>အချိန်ဇယားသတ်မှတ်ရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ</CardTitle>
        <CardDescription>
          စတင်သတ်မှတ်ခြင်းဖြင့် သင့်မိသားစုအချိန်ဇယားနှင့် ကိုက်ညီသော နေ့စဉ်အစီအစဉ်နှင့်
          အလုပ်အခွင့်အလမ်းများကို စီစဉ်ပေးပါမည်။
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            လုပ်သားအဖြစ် ဝင်ရောက်ရန်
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
      location,
      workMode,
      practiceSampleFile: sampleFile,
    })

    if (plan) {
      setStatusMessage(
        `သိမ်းဆည်းပြီးပါပြီ။ သင့်အတွက် ${plan.source === 'gemini' ? 'Gemini AI' : 'စနစ်အခြေပြု'} နေ့စဉ်အစီအစဉ်ကို ဖန်တီးပြီးပါပြီ။`
      )
      router.push('/learn')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-9 animate-fade-up">
      <div className="space-y-4">
        <Badge>
          <CalendarClock className="h-3.5 w-3.5" />
          အဆင့် ၁ · လုပ်သား စတင်သတ်မှတ်ခြင်း
        </Badge>
        <h1 className="text-3xl md:text-4xl font-black tracking-normal leading-[1.45] text-[#141218]">
          သင့်အိမ်မှုကိစ္စ အချိန်ဇယားနှင့်အညီ LatTwel ကို ချိန်ညှိပါ။
        </h1>
        <p className="text-base leading-[1.9] text-[#625b6e]">
          LatTwel စနစ်သည် သင့်အလုပ်များသောအချိန်နှင့် နေ့စဉ်အားလပ်ချိန်များအပေါ် အခြေခံ၍
          လက်တွေ့ကျသော နေ့စဉ်သင်ယူမှုအစီအစဉ်နှင့် ကိုက်ညီသော အလုပ်အခွင့်အလမ်းများကို စီစစ်ပေးပါသည်။
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-7">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <label className="space-y-2.5 block">
              <span className="text-sm font-semibold leading-relaxed text-[#141218]">
                အမည်
              </span>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={40}
                placeholder="ဥပမာ - သီရိ"
              />
            </label>

            <label className="space-y-2.5 block">
              <span className="text-sm font-semibold leading-relaxed text-[#141218]">
                တစ်နေ့လျှင် အားလပ်ချိန်
              </span>
              <Select
                value={String(dailyMinutes)}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
              >
                <option value="15">တစ်နေ့ ၁၅ မိနစ်</option>
                <option value="20">တစ်နေ့ ၂၀ မိနစ်</option>
                <option value="30">တစ်နေ့ ၃၀ မိနစ်</option>
                <option value="45">တစ်နေ့ ၄၅ မိနစ်</option>
                <option value="60">တစ်နေ့ ၆၀ မိနစ်</option>
              </Select>
            </label>
          </div>

          <label className="space-y-2.5 block">
            <span className="text-sm font-semibold leading-relaxed text-[#141218]">
              ရှောင်ရှားလိုသော အိမ်မှုကိစ္စနှင့် မိသားစုအလုပ်များချိန်
            </span>
            <Input
              value={busyHours}
              onChange={(e) => setBusyHours(e.target.value)}
              required
              maxLength={200}
              placeholder="ဥပမာ - မနက် ၇–၉ ကျောင်းပို့ချိန်၊ ညနေ ၅–၇ ညစာချက်ချိန်"
            />
          </label>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <label className="space-y-2.5 block">
              <span className="text-sm font-semibold leading-relaxed text-[#141218]">
                လေ့လာလိုသော ကျွမ်းကျင်မှု
              </span>
              <Select
                value={skillGoal}
                onChange={(e) => setSkillGoal(e.target.value)}
              >
                <option value="crochet">ဇာထိုးပညာ (Crochet)</option>
                <option value="tatting">တက်တင်း ဇာထိုး (Tatting)</option>
                <option value="needle felting">သိုးမွှေးအပ်ထိုး (Needle Felting)</option>
                <option value="pipe cleaner crafts">ပိုက်သန့်စင်တံ လက်မှု (Pipe Cleaner Crafts)</option>
                <option value="embroidery">ပန်းထိုးပညာ (Embroidery)</option>
                <option value="flower boutique">ပန်းစည်းပြုလုပ်ခြင်း (Flower Boutique)</option>
              </Select>
            </label>

            <label className="space-y-2.5 block">
              <span className="text-sm font-semibold leading-relaxed text-[#141218]">
                လက်ရှိ အတွေ့အကြုံအဆင့်
              </span>
              <Select
                value={experienced ? 'yes' : 'no'}
                onChange={(e) => setExperienced(e.target.value === 'yes')}
              >
                <option value="no">အခြေခံမှ စတင်လေ့လာမည်</option>
                <option value="yes">
                  အခြေခံလက်မှုကို ကိုယ်တိုင်ပြုလုပ်နိုင်ပြီးသားဖြစ်သည်
                </option>
              </Select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <label className="space-y-2.5 block">
              <span className="text-sm font-semibold leading-relaxed text-[#141218]">
                မြို့နယ် / တည်နေရာ
              </span>
              <Select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              >
                <option value="Yangon">ရန်ကုန် (Yangon)</option>
                <option value="Mandalay">မန္တလေး (Mandalay)</option>
                <option value="Bago">ပဲခူး (Bago)</option>
                <option value="Naypyitaw">နေပြည်တော် (Naypyitaw)</option>
                <option value="Other">အခြားမြို့နယ်</option>
              </Select>
            </label>

            <label className="space-y-2.5 block">
              <span className="text-sm font-semibold leading-relaxed text-[#141218]">
                အလုပ်လုပ်ကိုင်လိုသည့် ပုံစံ
              </span>
              <Select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
              >
                <option value="remote">အိမ်မှသာ လုပ်ကိုင်မည် (Remote)</option>
                <option value="hybrid">အိမ်မှလုပ် + ပစ္စည်းပို့ (Hybrid)</option>
                <option value="pickup">ပစ္စည်းလာယူ/ပို့ (Pickup)</option>
              </Select>
            </label>
          </div>

          {experienced && (
            <div className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold leading-relaxed text-[#141218]">
                <Upload className="h-4 w-4 text-[#5b34b4]" />
                အလုပ်အသင့်ဖြစ်ရန် အမြန်လမ်းကြောင်း - လေ့ကျင့်နမူနာ ဓာတ်ပုံ ၁ ပုံ တင်ပါ
              </div>
              <p className="text-xs leading-[1.8] text-[#625b6e]">
                အတွေ့အကြုံရှိသော လုပ်သားများအနေဖြင့် လေ့ကျင့်နမူနာ ဓာတ်ပုံတင်ပြီးပါက
                အလုပ်အသင့်ဖြစ်ကြောင်း ချက်ချင်းအတည်ပြုနိုင်ပြီး လုပ်ငန်းရှင်များထံ ပြသနိုင်ပါသည်။
              </p>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setSampleFile(e.target.files?.[0] ?? null)}
              />
            </div>
          )}

          {statusMessage && (
            <p role="status" className="text-sm font-medium leading-relaxed text-emerald-700">
              {statusMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs leading-relaxed text-[#625b6e] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#5b34b4]" />
              Gemini 2.5 Flash ဖြင့် သိမ်းဆည်းထားသော နေ့စဉ်အစီအစဉ်ကို ဖန်တီးပေးပါမည်။
            </p>
            <Button type="submit" variant="accent" size="lg" disabled={busy}>
              {busy ? 'နေ့စဉ်အစီအစဉ် ဖန်တီးနေပါသည်...' : 'သိမ်းဆည်းပြီး အစီအစဉ်ဖန်တီးရန်'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
