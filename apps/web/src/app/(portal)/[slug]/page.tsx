import { CheckCardView } from '@/components/portal/check-card-view'

export const metadata = {
  title: 'Loyalty Portal',
  description: 'Check your loyalty card status and manage your account.',
}
interface PortalPageProps {
  params: Promise<{ slug: string }>
}

export default async function PortalPage({ params }: PortalPageProps) {
  const { slug } = await params
  return <CheckCardView slug={slug} />
}
