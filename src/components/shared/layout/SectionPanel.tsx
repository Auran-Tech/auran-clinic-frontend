import './SectionPanel.css'
import type { ReactNode } from 'react'

interface SectionPanelProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}

export function SectionPanel({
  title,
  subtitle,
  actions,
  children,
  className = '',
}: SectionPanelProps) {
  return (
    <section className={`auran-section-panel ${className}`}>
      <div className="auran-section-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="auran-section-actions">{actions}</div>}
      </div>
      <div className="auran-section-content">{children}</div>
    </section>
  )
}
