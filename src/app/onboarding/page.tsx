'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CalendarClock, Sparkles, Upload } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import type { WorkMode } from '@/types/domain'

export default function OnboardingPage() {
  const router = useRouter()
  const { t } = useLanguage()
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
        <Badge>{t('လုပ်သား စတင်သတ်မှတ်ခြင်း', 'Worker Onboarding')}</Badge>
        <CardTitle>{t('အချိန်ဇယားသတ်မှတ်ရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ', 'Switch to a Worker account to set your schedule')}</CardTitle>
        <CardDescription>
          {t(
            'စတင်သတ်မှတ်ခြင်းဖြင့် သင့်မိသားစုအချိန်ဇယားနှင့် ကိုက်ညီသော နေ့စဉ်အစီအစဉ်နှင့် အလုပ်အခွင့်အလမ်းများကို စီစဉ်ပေးပါမည်။',
            'Onboarding configures your Daily Plan and matching Opportunities around your household schedule.'
          )}
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            {t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}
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
        t(
          `သိမ်းဆည်းပြီးပါပြီ။ သင့်အတွက် ${plan.source === 'gemini' ? 'Gemini AI' : 'စနစ်အခြေပြု'} နေ့စဉ်အစီအစဉ်ကို ဖန်တီးပြီးပါပြီ။`,
          `Saved. Your ${plan.source === 'gemini' ? 'Gemini AI' : 'system'} Daily Plan has been generated.`
        )
      )
      router.push('/learn')
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-9 animate-fade-up">
      <div className="space-y-4">
        <Badge>
          <CalendarClock className="h-3.5 w-3.5" />
          {t('အဆင့် ၁ · လုပ်သား စတင်သတ်မှတ်ခြင်း', 'Step 1 · Worker Onboarding')}
        </Badge>
        <h1 className="font-display text-3xl font-bold tracking-tight text-espresso-ink md:text-[2.375rem] md:leading-tight">
          {t(
            'သင့်အိမ်မှုကိစ္စ အချိန်ဇယားနှင့်အညီ LatTwel ကို ချိန်ညှိပါ။',
            'Tune LatTwel around your household schedule.'
          )}
        </h1>
        <p className="max-w-prose text-[17px] leading-[1.85] text-warm-umber">
          {t(
            'LatTwel စနစ်သည် သင့်အလုပ်များသောအချိန်နှင့် နေ့စဉ်အားလပ်ချိန်များအပေါ် အခြေခံ၍ လက်တွေ့ကျသော နေ့စဉ်သင်ယူမှုအစီအစဉ်နှင့် ကိုက်ညီသော အလုပ်အခွင့်အလမ်းများကို စီစစ်ပေးပါသည်။',
            'LatTwel builds a practical Daily Plan and filters matching Opportunities based on your busy hours and daily available minutes.'
          )}
        </p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-7">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium tracking-[0.25px] text-warm-umber">
                {t('အမည်', 'Name')}
              </span>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={40}
                placeholder={t('ဥပမာ - သီရိ', 'e.g. Thiri')}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium tracking-[0.25px] text-warm-umber">
                {t('တစ်နေ့လျှင် အားလပ်ချိန်', 'Daily available minutes')}
              </span>
              <Select
                value={String(dailyMinutes)}
                onChange={(e) => setDailyMinutes(Number(e.target.value))}
              >
                <option value="15">{t('တစ်နေ့ ၁၅ မိနစ်', '15 min/day')}</option>
                <option value="20">{t('တစ်နေ့ ၂၀ မိနစ်', '20 min/day')}</option>
                <option value="30">{t('တစ်နေ့ ၃၀ မိနစ်', '30 min/day')}</option>
                <option value="45">{t('တစ်နေ့ ၄၅ မိနစ်', '45 min/day')}</option>
                <option value="60">{t('တစ်နေ့ ၆၀ မိနစ်', '60 min/day')}</option>
              </Select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium tracking-[0.25px] text-warm-umber">
              {t('ရှောင်ရှားလိုသော အိမ်မှုကိစ္စနှင့် မိသားစုအလုပ်များချိန်', 'Busy household & caregiving hours to avoid')}
            </span>
            <Input
              value={busyHours}
              onChange={(e) => setBusyHours(e.target.value)}
              required
              maxLength={200}
              placeholder={t(
                'ဥပမာ - မနက် ၇–၉ ကျောင်းပို့ချိန်၊ ညနေ ၅–၇ ညစာချက်ချိန်',
                'e.g. 7–9am school drop-off, 5–7pm family dinner'
              )}
            />
          </label>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium tracking-[0.25px] text-warm-umber">
                {t('လေ့လာလိုသော ကျွမ်းကျင်မှု', 'Target skill')}
              </span>
              <Select
                value={skillGoal}
                onChange={(e) => setSkillGoal(e.target.value)}
              >
                <option value="crochet">{t('ဇာထိုးပညာ (Crochet)', 'Crochet')}</option>
                <option value="tatting">{t('တက်တင်း ဇာထိုး (Tatting)', 'Tatting')}</option>
                <option value="needle felting">{t('သိုးမွှေးအပ်ထိုး (Needle Felting)', 'Needle Felting')}</option>
                <option value="pipe cleaner crafts">{t('ပိုက်သန့်စင်တံ လက်မှု (Pipe Cleaner Crafts)', 'Pipe Cleaner Crafts')}</option>
                <option value="embroidery">{t('ပန်းထိုးပညာ (Embroidery)', 'Embroidery')}</option>
                <option value="flower boutique">{t('ပန်းစည်းပြုလုပ်ခြင်း (Flower Boutique)', 'Flower Boutique')}</option>
              </Select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium tracking-[0.25px] text-warm-umber">
                {t('လက်ရှိ အတွေ့အကြုံအဆင့်', 'Current experience level')}
              </span>
              <Select
                value={experienced ? 'yes' : 'no'}
                onChange={(e) => setExperienced(e.target.value === 'yes')}
              >
                <option value="no">{t('အခြေခံမှ စတင်လေ့လာမည်', 'Starting from basics')}</option>
                <option value="yes">
                  {t(
                    'အခြေခံလက်မှုကို ကိုယ်တိုင်ပြုလုပ်နိုင်ပြီးသားဖြစ်သည်',
                    'I already have basic craft experience'
                  )}
                </option>
              </Select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium tracking-[0.25px] text-warm-umber">
                {t('မြို့နယ် / တည်နေရာ', 'City / Location')}
              </span>
              <Select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              >
                <option value="Yangon">{t('ရန်ကုန် (Yangon)', 'Yangon')}</option>
                <option value="Mandalay">{t('မန္တလေး (Mandalay)', 'Mandalay')}</option>
                <option value="Bago">{t('ပဲခူး (Bago)', 'Bago')}</option>
                <option value="Naypyitaw">{t('နေပြည်တော် (Naypyitaw)', 'Naypyitaw')}</option>
                <option value="Other">{t('အခြားမြို့နယ်', 'Other')}</option>
              </Select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium tracking-[0.25px] text-warm-umber">
                {t('အလုပ်လုပ်ကိုင်လိုသည့် ပုံစံ', 'Preferred work mode')}
              </span>
              <Select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
              >
                <option value="remote">{t('အိမ်မှသာ လုပ်ကိုင်မည် (Remote)', 'Remote (work from home)')}</option>
                <option value="hybrid">{t('အိမ်မှလုပ် + ပစ္စည်းပို့ (Hybrid)', 'Hybrid (home + delivery)')}</option>
                <option value="pickup">{t('ပစ္စည်းလာယူ/ပို့ (Pickup)', 'Pickup / Collection')}</option>
              </Select>
            </label>
          </div>

          {experienced && (
            <div className="rounded-2xl border border-nude-hairline bg-linen-canvas p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold leading-relaxed text-espresso-ink">
                <Upload className="h-4 w-4 text-golden-ochre" />
                {t(
                  'အလုပ်အသင့်ဖြစ်ရန် အမြန်လမ်းကြောင်း - လေ့ကျင့်နမူနာ ဓာတ်ပုံ ၁ ပုံ တင်ပါ',
                  'Fast-track to Work-Ready — Upload 1 Practice Sample photo'
                )}
              </div>
              <p className="text-xs leading-relaxed text-warm-umber">
                {t(
                  'အတွေ့အကြုံရှိသော လုပ်သားများအနေဖြင့် လေ့ကျင့်နမူနာ ဓာတ်ပုံတင်ပြီးပါက အလုပ်အသင့်ဖြစ်ကြောင်း ချက်ချင်းအတည်ပြုနိုင်ပြီး လုပ်ငန်းရှင်များထံ ပြသနိုင်ပါသည်။',
                  'Experienced Workers can upload a Practice Sample photo to verify Work-Ready status and showcase proof to Vendors.'
                )}
              </p>
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => setSampleFile(e.target.files?.[0] ?? null)}
              />
            </div>
          )}

          {statusMessage && (
            <p role="status" className="rounded-xl border border-honey-butter bg-petal-cream px-4 py-3 text-sm font-medium leading-relaxed text-golden-ochre">
              {statusMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="text-xs leading-relaxed text-warm-umber flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-golden-ochre" />
              {t(
                'Gemini AI ဖြင့် သိမ်းဆည်းထားသော နေ့စဉ်အစီအစဉ်ကို ဖန်တီးပေးပါမည်။',
                'Creates and saves your personalized Daily Plan with Gemini AI.'
              )}
            </p>
            <Button type="submit" variant="accent" size="lg" disabled={busy}>
              {busy
                ? t('နေ့စဉ်အစီအစဉ် ဖန်တီးနေပါသည်...', 'Generating Daily Plan...')
                : t('သိမ်းဆည်းပြီး အစီအစဉ်ဖန်တီးရန်', 'Save & Generate Daily Plan')}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
