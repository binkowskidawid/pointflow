'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PlusCircle, CheckCircle2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { Currency } from '@pointflow/contracts/enums'
import { visitsApi } from '@/lib/api/visits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { getApiErrorMessage } from '@/lib/get-api-error-message'
import { useAuthSession } from '@/lib/auth/session'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'

const CURRENCIES = Object.values(Currency)

const registerVisitSchema = z.object({
  cardIdentifier: z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, 'Identifier (email, phone or code) is required'),
  receiptAmount: z
    .string()
    .transform((value) => value.trim())
    .refine(
      (value) => value.length > 0 && Number.isFinite(Number(value)) && Number(value) > 0,
      'Receipt amount must be a positive number.',
    ),
  receiptCurrency: z.enum(Currency),
})

type RegisterVisitFormValues = z.infer<typeof registerVisitSchema>

const INITIAL_FORM: RegisterVisitFormValues = {
  cardIdentifier: '',
  receiptAmount: '',
  receiptCurrency: Currency.PLN,
}

export function RegisterVisitView() {
  const queryClient = useQueryClient()
  const { status, user } = useAuthSession()

  const tenantId = user?.tenantId
  const userId = user?.id

  const form = useForm<RegisterVisitFormValues>({
    resolver: zodResolver(registerVisitSchema),
    defaultValues: INITIAL_FORM,
    mode: 'onChange',
  })

  const {
    mutate,
    isPending,
    data: lastVisit,
  } = useMutation({
    mutationFn: visitsApi.register,
    onSuccess: (visit) => {
      void queryClient.invalidateQueries({ queryKey: ['visits', 'card', visit.cardId] })
      void queryClient.invalidateQueries({
        queryKey: ['dashboard', 'tenant-visits', visit.tenantId],
      })
      toast.success(`Visit registered — ${visit.pointsEarned} points awarded!`)
      form.reset(INITIAL_FORM)
    },
    onError: (error: Error) => {
      toast.error(getApiErrorMessage(error, 'Visit registration failed.'))
    },
  })

  function onSubmit(values: RegisterVisitFormValues) {
    if (!tenantId || !userId) {
      toast.error('Your session is not ready yet. Please wait a moment and try again.')
      return
    }

    const amountCents = Math.round(Number(values.receiptAmount) * 100)

    mutate({
      identifier: values.cardIdentifier,
      tenantId,
      receiptAmount: amountCents,
      receiptCurrency: values.receiptCurrency,
      registeredByUserId: userId,
    })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Register Visit</h1>
        <p className="text-sm text-zinc-400">
          Record a customer visit and award loyalty points based on receipt amount.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PlusCircle className="h-4 w-4 text-emerald-500" />
            New Visit
          </CardTitle>
          <CardDescription>
            Fill in the card number or phone number and receipt details. Points are calculated
            automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              id="register-visit-form"
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-5"
              noValidate
            >
              <FormField
                control={form.control}
                name="cardIdentifier"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="visit-card-identifier">
                      Loyalty Card Number or Phone Number
                    </FormLabel>
                    <FormControl>
                      <Input
                        id="visit-card-identifier"
                        type="text"
                        placeholder="e.g. 1234567890 or c98765..."
                        className="font-mono"
                        autoComplete="off"
                        minLength={1}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs text-zinc-500">
                      Enter the card code, card ID, or phone number assigned to the customer.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-3">
                <div className="flex-1 space-y-1.5">
                  <FormField
                    control={form.control}
                    name="receiptAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel htmlFor="visit-amount">Receipt Amount</FormLabel>
                        <FormControl>
                          <Input
                            id="visit-amount"
                            type="number"
                            placeholder="e.g. 49.99"
                            min="0.01"
                            step="0.01"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <div className="w-32 space-y-1.5">
                  <FormField
                    control={form.control}
                    name="receiptCurrency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Currency</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger id="visit-currency">
                              <SelectValue placeholder="Currency" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="bg-black/80 backdrop-blur-sm w-32">
                            {CURRENCIES.map((currency) => (
                              <SelectItem key={currency} value={currency}>
                                {currency}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <Button
                id="register-visit-submit"
                type="submit"
                className="w-full"
                disabled={
                  isPending ||
                  status === 'checking' ||
                  !tenantId ||
                  !userId ||
                  !form.formState.isValid
                }
              >
                {isPending ? 'Registering…' : 'Register Visit'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Last registered visit confirmation */}
      {lastVisit && (
        <Card className="border-emerald-700/40 bg-emerald-950/20">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Visit Registered
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-zinc-500">Card</p>
                <p className="font-mono text-xs text-zinc-300">{lastVisit.cardCode}</p>
              </div>
              <div>
                <p className="text-zinc-500">Date</p>
                <p className="text-zinc-300">
                  {new Date(lastVisit.occurredAt).toLocaleString('en-GB')}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Amount</p>
                <p className="text-zinc-300">
                  {(lastVisit.amountSpent / 100).toFixed(2)} {lastVisit.currency}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Points Awarded</p>
                <Badge variant="default" className="mt-1">
                  +{lastVisit.pointsEarned} pts
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
