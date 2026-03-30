'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, ReactNode, Suspense, useState } from 'react'
import { Toaster } from '@/components/ui/toaster'
import { AuthBootstrapper } from '@/components/auth/auth-bootstrapper'

const ReactQueryDevtools =
  process.env.NODE_ENV === 'development'
    ? lazy(() =>
        import('@tanstack/react-query-devtools').then((mod) => ({
          default: mod.ReactQueryDevtools,
        })),
      )
    : () => null

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
          },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      <AuthBootstrapper />
      {children}
      <Toaster />
      <Suspense fallback={null}>
        <ReactQueryDevtools initialIsOpen={false} />
      </Suspense>
    </QueryClientProvider>
  )
}
