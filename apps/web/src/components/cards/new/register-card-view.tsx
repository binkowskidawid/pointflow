'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, PlusCircle } from 'lucide-react'
import { toast } from 'sonner'
import { CardTier } from '@pointflow/contracts/enums'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cardsApi } from '@/lib/api/cards'
import { useAuthSession } from '@/lib/auth/session'

type FormState = {
  phoneNumber: string
  email: string
  name: string
  pointsBalance: string
  tier: CardTier
}

const INITIAL_FORM: FormState = {
  phoneNumber: '',
  email: '',
  name: '',
  pointsBalance: '',
  tier: CardTier.BRONZE,
}

const CARD_TIERS = Object.values(CardTier)

function parsePointsBalance(value: string): number | undefined | null {
  const trimmed = value.trim()

  if (trimmed === '') {
    return undefined
  }

  const parsed = Number(trimmed)

  if (!Number.isInteger(parsed) || parsed < 0) {
    return null
  }

  return parsed
}

export function RegisterCardView() {
  const queryClient = useQueryClient()
  const { user } = useAuthSession()
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [submittedCustomer, setSubmittedCustomer] = useState<{
    phoneNumber: string
    email: string
    name: string
  } | null>(null)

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
        name: variables.name?.trim() ?? '',
      })
      setForm(INITIAL_FORM)
    },
    onError: (error: Error) => {
      toast.error(`Card creation failed: ${error.message}`)
    },
  })

  function handleChange(field: keyof FormState) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((previous) => ({ ...previous, [field]: event.target.value }))
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()

    const pointsBalance = parsePointsBalance(form.pointsBalance)

    if (pointsBalance === null) {
      toast.error('Initial points must be a whole number greater than or equal to 0.')
      return
    }

    mutate({
      phoneNumber: form.phoneNumber.trim(),
      email: form.email.trim(),
      name: form.name.trim() || undefined,
      pointsBalance,
      tier: form.tier,
    })
  }

  const isFormValid = Boolean(form.phoneNumber.trim() && form.email.trim())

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

          <form id="register-card-form" onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="card-phone-number">Phone number</Label>
                <Input
                  id="card-phone-number"
                  type="tel"
                  value={form.phoneNumber}
                  onChange={handleChange('phoneNumber')}
                  placeholder="e.g. 123456789"
                  className="font-mono"
                  autoComplete="tel"
                  inputMode="numeric"
                  required
                />
                <p className="text-xs text-zinc-500">Exactly 9 digits, same format as login.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="card-email">Email</Label>
                <Input
                  id="card-email"
                  type="email"
                  value={form.email}
                  onChange={handleChange('email')}
                  placeholder="e.g. jane.doe@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="card-name">Customer name</Label>
              <Input
                id="card-name"
                type="text"
                value={form.name}
                onChange={handleChange('name')}
                placeholder="Optional"
                autoComplete="name"
              />
              <p className="text-xs text-zinc-500">
                Optional. If you leave it blank, the server uses a safe fallback.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="card-points-balance">Initial points balance</Label>
                <Input
                  id="card-points-balance"
                  type="number"
                  value={form.pointsBalance}
                  onChange={handleChange('pointsBalance')}
                  placeholder="0"
                  min="0"
                  step="1"
                  inputMode="numeric"
                />
                <p className="text-xs text-zinc-500">Optional. Leave empty to start from zero.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="card-tier">Tier</Label>
                <select
                  id="card-tier"
                  value={form.tier}
                  onChange={handleChange('tier')}
                  className="flex h-9 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1 text-sm text-zinc-100 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {CARD_TIERS.map((tier) => (
                    <option key={tier} value={tier}>
                      {tier}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-zinc-500">
                  Bronze is the default when nothing is chosen.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-emerald-600/20 bg-emerald-950/20 p-4 text-sm text-emerald-200/90">
              Card code is generated by the server. A customer can have only one card per tenant.
            </div>

            <Button
              id="register-card-submit"
              type="submit"
              className="w-full"
              disabled={!isFormValid || isPending}
            >
              {isPending ? 'Creating…' : 'Create Card'}
            </Button>
          </form>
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
