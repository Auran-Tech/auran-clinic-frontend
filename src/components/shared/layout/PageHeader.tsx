import './PageHeader.css'
import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow: string
  title: string
  subtitle?: string
  actions?: ReactNode
  className?: string
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  className = '',
}: PageHeaderProps) {
  return (
    <header className={`auran-page-header ${className}`}>
      <span className="auran-page-eyebrow">{eyebrow}</span>
      <div className="auran-page-heading-row">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="auran-page-actions">{actions}</div>}
      </div>
    </header>
  )
}
