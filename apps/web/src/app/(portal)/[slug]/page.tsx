import { CheckCardView } from '@/components/portal/check-card-view'

interface PortalPageProps {
  params: Promise<{ slug: string }>
}

export default async function PortalPage({ params }: PortalPageProps) {
  const { slug } = await params
  return <CheckCardView slug={slug} />
}
