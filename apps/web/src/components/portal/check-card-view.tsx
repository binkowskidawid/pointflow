'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { useQuery } from '@tanstack/react-query'
import type { PublicCardView } from '@pointflow/types'
import { TIER_LABELS, TIER_GRADIENT, TIER_THRESHOLDS, NEXT_TIER } from '@/constants'
import { publicPortalApi } from '@/lib/api/portal'
import {
  Search,
  CreditCard,
  PhoneCall,
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Calendar,
} from 'lucide-react'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

const checkCardSchema = z.object({
  code: z.string().min(1, 'Card code is required'),
  phone: z
    .string()
    .min(9, 'Phone number must be at least 9 digits')
    .transform((v) => v.replace(/\D/g, '').slice(-9))
    .refine((v) => v.length === 9, 'Phone number must be exactly 9 digits'),
})

type CheckCardFormValues = z.infer<typeof checkCardSchema>

interface CheckCardViewProps {
  slug: string
}

export function CheckCardView({ slug }: CheckCardViewProps) {
  const form = useForm<CheckCardFormValues>({
    resolver: zodResolver(checkCardSchema),
    defaultValues: { code: '', phone: '' },
  })

  const [submittedValues, setSubmittedValues] = useState<CheckCardFormValues | null>(null)

  const { data, isLoading, isError, isFetched } = useQuery<PublicCardView>({
    queryKey: ['public-card', submittedValues?.code, submittedValues?.phone, slug],
    queryFn: () =>
      publicPortalApi.getCardStatus(submittedValues!.code, submittedValues!.phone, slug),
    enabled: submittedValues !== null,
    retry: false,
  })

  const onSubmit = (values: CheckCardFormValues) => {
    setSubmittedValues(values)
  }

  const nextTier = data ? NEXT_TIER[data.tier] : null
  const nextThreshold = nextTier ? TIER_THRESHOLDS[nextTier] : 0
  const tierMin = data ? TIER_THRESHOLDS[data.tier] : 0
  const ptsToNext = nextTier && data ? Math.max(0, nextThreshold - data.pointsBalance) : 0
  const tierProgress =
    nextTier && data
      ? Math.min(
          100,
          Math.round(((data.pointsBalance - tierMin) / (nextThreshold - tierMin)) * 100),
        )
      : 100

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-100">
          Welcome to <span className="text-emerald-500">Loyalty Portal</span>
        </h1>
        <p className="text-zinc-400 max-w-md mx-auto">
          Check your points, current card tier, and visit history — no login required.
        </p>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-xl shadow-black/40">
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2 text-zinc-300">
                    <CreditCard className="w-4 h-4 text-emerald-500" /> Card code
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. CARD-123-456"
                      className="font-mono bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2 text-zinc-300">
                    <PhoneCall className="w-4 h-4 text-emerald-500" /> Phone number
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g. 600 700 800"
                      className="bg-zinc-800 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              disabled={isLoading}
              className="md:col-span-2 w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin mr-2" /> Checking your points…
                </>
              ) : (
                <>
                  <Search className="w-5 h-5 mr-2" /> Check points
                </>
              )}
            </Button>
          </form>
        </Form>
      </div>

      {isFetched && isError && (
        <div className="bg-red-950/20 border border-red-900/40 rounded-xl p-4 flex items-start gap-3 animate-in shake duration-500">
          <AlertCircle className="w-6 h-6 text-red-400 shrink-0" />
          <div className="space-y-1">
            <p className="font-bold text-red-300">Card not found</p>
            <p className="text-sm text-red-400/80">
              No card matched the provided code and phone number. Please check your details and try
              again.
            </p>
          </div>
        </div>
      )}

      {data && (
        <div className="space-y-6 animate-in zoom-in-95 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              className={`md:col-span-2 bg-linear-to-br ${TIER_GRADIENT[data.tier]} rounded-2xl p-6 text-white shadow-lg relative overflow-hidden group`}
            >
              <div className="relative z-10 space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-white/60 text-sm font-medium uppercase tracking-widest">
                      Loyalty Card
                    </p>
                    <h2 className="text-2xl font-bold">
                      {data.customerFirstName}, {TIER_LABELS[data.tier]} Member
                    </h2>
                  </div>
                  <CheckCircle2 className="w-10 h-10 text-white/30" />
                </div>

                <div className="space-y-1">
                  <p className="text-white/60 text-xs">Current balance</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-5xl font-black">{data.pointsBalance}</span>
                    <span className="text-xl font-medium opacity-80 uppercase">pts</span>
                  </div>
                </div>

                <div className="flex justify-between items-end border-t border-white/20 pt-4">
                  <div className="font-mono text-sm opacity-60">{data.code}</div>
                  <div className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold uppercase tracking-tighter">
                    {TIER_LABELS[data.tier]} Status
                  </div>
                </div>
              </div>
              <div className="absolute -right-8 -bottom-8 w-40 h-40 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all duration-1000" />
              <div className="absolute -left-12 -top-12 w-48 h-48 bg-white/10 rounded-full blur-3xl group-hover:bg-white/20 transition-all duration-1000" />
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="text-sm font-medium text-zinc-400">Tier progress</p>
                {nextTier ? (
                  <>
                    <div className="text-2xl font-bold text-emerald-400">
                      {ptsToNext} pts to {TIER_LABELS[nextTier]}
                    </div>
                    <div className="w-full bg-zinc-700 rounded-full h-2">
                      <div
                        className="bg-emerald-500 h-2 rounded-full transition-all duration-700"
                        style={{ width: `${tierProgress}%` }}
                      />
                    </div>
                    <p className="text-xs text-zinc-500">
                      {data.pointsBalance} / {nextThreshold} pts
                    </p>
                  </>
                ) : (
                  <p className="text-base font-bold text-emerald-400">Highest tier achieved!</p>
                )}
              </div>
            </div>
          </div>

          {/* Visit history */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="font-bold text-zinc-100 flex items-center gap-2">
                <History className="w-5 h-5 text-emerald-500" /> Recent visits
              </h3>
              <span className="text-xs text-zinc-500">{data.visits.length} visits</span>
            </div>
            {data.visits.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">No visits recorded yet.</p>
            ) : (
              <div className="divide-y divide-zinc-800">
                {data.visits.map((visit) => (
                  <div
                    key={`${String(visit.occurredAt)}-${visit.pointsEarned}-${visit.amountSpent}`}
                    className="px-6 py-4 flex justify-between items-center hover:bg-zinc-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-500">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-zinc-200">{visit.promotionName}</p>
                        <p className="text-xs text-zinc-500">
                          {new Date(visit.occurredAt).toLocaleString('en-GB')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-emerald-400">
                        +{visit.pointsEarned} pts
                      </p>
                      <p className="text-xs text-zinc-500">
                        {(visit.amountSpent / 100).toFixed(2)} {visit.currency}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
