import React from 'react'

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen relative bg-zinc-950">
      <header className="sticky top-0 z-40 w-full border-b border-zinc-800 bg-zinc-950/80 backdrop-blur">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold">
              P
            </div>
            <span className="text-xl font-bold tracking-tight text-zinc-100">
              PointFlow <span className="text-emerald-500 text-sm font-medium">Portal</span>
            </span>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-8 pb-32 md:pb-24">{children}</main>
      <footer className="border-t border-zinc-800 py-6 md:py-0 absolute bottom-0 w-full bg-zinc-950/80 backdrop-blur">
        <div className="container mx-auto flex flex-col items-center justify-between gap-4 md:h-16 md:flex-row px-4">
          <p className="text-center text-sm text-zinc-500 md:text-left">
            Built by PointFlow Team. The open-source loyalty platform.
          </p>
        </div>
      </footer>
    </div>
  )
}
