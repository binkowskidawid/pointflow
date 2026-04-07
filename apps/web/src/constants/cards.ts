import { CardTier } from '@pointflow/contracts'

export const TIER_LABELS: Record<CardTier, string> = {
  [CardTier.BRONZE]: 'Bronze',
  [CardTier.SILVER]: 'Silver',
  [CardTier.GOLD]: 'Gold',
  [CardTier.PLATINUM]: 'Platinum',
  [CardTier.DIAMOND]: 'Diamond',
}

export const TIER_GRADIENT: Record<CardTier, string> = {
  [CardTier.BRONZE]: 'from-amber-700 to-orange-800',
  [CardTier.SILVER]: 'from-slate-500 to-zinc-700',
  [CardTier.GOLD]: 'from-yellow-500 to-amber-700',
  [CardTier.PLATINUM]: 'from-emerald-600 to-teal-700',
  [CardTier.DIAMOND]: 'from-violet-600 to-indigo-700',
}
