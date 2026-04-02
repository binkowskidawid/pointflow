import { RegisterCardView } from '@/components/cards/new/register-card-view'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Register Card',
  description: 'Register a new loyalty card for a customer.',
}

export default function RegisterCardPage() {
  return <RegisterCardView />
}
