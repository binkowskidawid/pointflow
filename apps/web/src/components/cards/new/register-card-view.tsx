'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, PlusCircle } from 'lucide-react'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { CardTier } from '@pointflow/contracts/enums'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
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
import { cardsApi } from '@/lib/api/cards'
import { getApiErrorMessage } from '@/lib/get-api-error-message'
import { useAuthSession } from '@/lib/auth/session'

const CARD_TIERS = Object.values(CardTier)

const createCardSchema = z.object({
  phoneNumber: z
    .string()
    .min(9, 'Phone number must be at least 9 digits')
    .max(9, 'Phone number must be at most 9 digits')
    .transform((value) => value.replace(/\D/g, '').slice(-9))
    .refine((value) => value.length === 9, 'Phone number must be exactly 9 digits'),
  email: z.email('Please enter a valid email address').trim(),
  name: z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value.length <= 255, 'Customer name must be 255 characters or fewer'),
  pointsBalance: z
    .string()
    .transform((value) => value.trim())
    .refine(
      (value) => value === '' || /^\d+$/.test(value),
      'Initial points must be a whole number greater than or equal to 0.',
    ),
  tier: z.enum(CardTier),
})

type CreateCardFormValues = z.infer<typeof createCardSchema>

const INITIAL_FORM: CreateCardFormValues = {
  phoneNumber: '',
  email: '',
  name: '',
  pointsBalance: '',
  tier: CardTier.BRONZE,
}

export function RegisterCardView() {
  const queryClient = useQueryClient()
  const { user } = useAuthSession()
  const [submittedCustomer, setSubmittedCustomer] = useState<{
    phoneNumber: string
    email: string
    name: string
  } | null>(null)

  const form = useForm<CreateCardFormValues>({
    resolver: zodResolver(createCardSchema),
    defaultValues: INITIAL_FORM,
    mode: 'onChange',
  })

  const {
    mutate,
    isPending,
    data: createdCard,
  } = useMutation({
    mutationFn: cardsApi.register,
    onSuccess: (card, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['cards', card.tenantId] })
      toast.success(`Card created — ${card.code}`)
      setSubmittedCustomer({
        phoneNumber: variables.phoneNumber,
        email: variables.email,
        name: variables.name || variables.email.split('@')[0] || 'Anonymous',
      })
      form.reset(INITIAL_FORM)
    },
    onError: (error: Error) => {
      toast.error(getApiErrorMessage(error, 'Card creation failed.'))
    },
  })

  function onSubmit(values: CreateCardFormValues) {
    const pointsBalance = values.pointsBalance === '' ? undefined : Number(values.pointsBalance)

    mutate({
      phoneNumber: values.phoneNumber,
      email: values.email,
      name: values.name || undefined,
      pointsBalance,
      tier: values.tier,
    })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Register Card</h1>
        <p className="text-sm text-zinc-400">
          Create a loyalty card and customer together using contact details.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PlusCircle className="h-4 w-4 text-emerald-500" />
            New Card
          </CardTitle>
          <CardDescription>
            Provide phone and email. Name is optional. The server creates or reuses the customer,
            then creates the card for the current tenant.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-5 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-4 text-sm text-zinc-400">
            <p className="text-xs uppercase tracking-wider text-zinc-500">Operator</p>
            <p className="mt-1 font-medium text-zinc-200">
              {user?.name ?? user?.email ?? 'Signed-in user'}
            </p>
          </div>

          <Form {...form}>
            <form
              id="register-card-form"
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-5"
              noValidate
            >
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="phoneNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="card-phone-number">Phone number</FormLabel>
                      <FormControl>
                        <Input
                          id="card-phone-number"
                          type="text"
                          placeholder="e.g. 123456789"
                          className="font-mono"
                          autoComplete="tel"
                          inputMode="numeric"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="text-xs text-zinc-500">
                        Exactly 9 digits, same format as login.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="card-email">Email</FormLabel>
                      <FormControl>
                        <Input
                          id="card-email"
                          type="email"
                          placeholder="e.g. jane.doe@example.com"
                          autoComplete="email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel htmlFor="card-name">Customer name</FormLabel>
                    <FormControl>
                      <Input
                        id="card-name"
                        type="text"
                        placeholder="Optional"
                        autoComplete="name"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs text-zinc-500">
                      Optional. If you leave it blank, the server uses a safe fallback.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="pointsBalance"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel htmlFor="card-points-balance">Initial points balance</FormLabel>
                      <FormControl>
                        <Input
                          id="card-points-balance"
                          type="number"
                          placeholder="0"
                          min="0"
                          step="1"
                          inputMode="numeric"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="text-xs text-zinc-500">
                        Optional. Leave empty to start from zero.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="tier"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tier</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select tier" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent className="bg-black/80 backdrop-blur-sm w-42">
                          {CARD_TIERS.map((tier) => (
                            <SelectItem key={tier} value={tier}>
                              {tier}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription className="text-xs text-zinc-500">
                        Bronze is the default when nothing is chosen.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="rounded-lg border border-emerald-600/20 bg-emerald-950/20 p-4 text-sm text-emerald-200/90">
                Card code is generated by the server. A customer can have only one card per tenant.
              </div>

              <Button
                id="register-card-submit"
                type="submit"
                className="w-full"
                disabled={isPending || !form.formState.isValid}
              >
                {isPending ? 'Creating…' : 'Create Card'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {createdCard && (
        <Card className="border-emerald-700/40 bg-emerald-950/20">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Card Created
            </CardTitle>
            <CardDescription className="text-zinc-400">
              Keep the generated code somewhere safe. It is what staff will use during visits.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
              <div>
                <p className="text-zinc-500">Code</p>
                <p className="font-mono text-xs text-zinc-300">{createdCard.code}</p>
              </div>
              <div>
                <p className="text-zinc-500">Phone</p>
                <p className="font-mono text-xs text-zinc-300">
                  {submittedCustomer?.phoneNumber ?? 'n/a'}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Email</p>
                <p className="text-zinc-300">{submittedCustomer?.email ?? 'n/a'}</p>
              </div>
              <div>
                <p className="text-zinc-500">Name</p>
                <p className="text-zinc-300">{submittedCustomer?.name || 'Anonymous'}</p>
              </div>
              <div>
                <p className="text-zinc-500">Tier</p>
                <Badge variant="default" className="mt-1">
                  {createdCard.tier}
                </Badge>
              </div>
              <div>
                <p className="text-zinc-500">Points</p>
                <p className="text-zinc-300">{createdCard.pointsBalance.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
