import type { ReactNode } from 'react'

interface AuthLayoutProps {
  children: ReactNode
  title: string
  subtitle?: string
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-primary text-primary-foreground font-bold text-lg mb-4">
            Z
          </div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {subtitle && <p className="text-muted-foreground mt-2">{subtitle}</p>}
        </div>

        {/* Card */}
        <div className="bg-card border rounded-xl p-6 shadow-sm">{children}</div>

        {/* Footer */}
        <p className="text-center text-sm text-muted-foreground mt-6">Zorah CRM - Built for modern sales teams</p>
      </div>
    </div>
  )
}
