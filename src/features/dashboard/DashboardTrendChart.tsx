import { useTranslation } from 'react-i18next'
import type { DashboardSummary, DashboardTrendPeriod } from '../reporting/types'

interface Props {
  visits: DashboardSummary['weeklyVisits']
  period: DashboardTrendPeriod | 'Custom'
  isMonthly?: boolean
  color?: 'blue' | 'teal'
  description?: string
  emptyLabel?: string
}

export function DashboardTrendChart({
  visits,
  period,
  isMonthly = false,
  color = 'blue',
  description,
  emptyLabel,
}: Props) {
  const { t, i18n } = useTranslation('dashboard')
  const counts = visits.map((day) => day.count)
  const max = Math.max(1, ...counts)
  const left = 12
  const right = 588
  const top = 18
  const bottom = 160
  const points = counts.map((count, index) => ({
    x: left + (index * (right - left)) / Math.max(1, counts.length - 1),
    y: bottom - (count / max) * (bottom - top),
  }))

  const line = points.reduce((path, point, index) => {
    if (index === 0) return `M ${point.x} ${point.y}`
    const previous = points[index - 1]
    const middle = (previous.x + point.x) / 2
    return `${path} C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`
  }, '')
  const area = points.length
    ? `${line} L ${points.at(-1)!.x} ${bottom} L ${points[0].x} ${bottom} Z`
    : ''
  const locale = i18n.resolvedLanguage === 'ar' ? 'ar-EG' : 'en-US'
  const periodLabel =
    period === 'Week'
      ? t('periodWeek')
      : period === 'Month'
        ? t('periodMonth')
        : period === 'Year'
          ? t('periodYear')
          : t('customRange')
  const monthlyLabels = period === 'Year' || (period === 'Custom' && isMonthly)
  const denseLabels = period === 'Month' || (period === 'Custom' && !isMonthly)
  const labels = visits.filter(
    (_, index) =>
      !denseLabels ||
      index === 0 ||
      index === visits.length - 1 ||
      index % Math.max(1, Math.ceil(visits.length / 6)) === 0,
  )

  function label(date: string) {
    const value = new Date(`${date}T12:00:00`)
    if (monthlyLabels) {
      return new Intl.DateTimeFormat(locale, { month: 'short' }).format(value)
    }
    if (denseLabels) {
      return new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(value)
    }
    return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(value)
  }

  return (
    <div className="dashboard-trend">
      <svg
        aria-label={description ?? t('visitsChartDescription', { period: periodLabel })}
        className="dashboard-trend-graphic"
        preserveAspectRatio="none"
        role="img"
        viewBox="0 0 600 180"
      >
        <defs>
          <linearGradient
            id={`dashboard-trend-fill-${color}`}
            x1="0"
            x2="0"
            y1="0"
            y2="1"
          >
            <stop
              offset="0"
              stopColor={color === 'teal' ? '#14b8a6' : '#3b82f6'}
              stopOpacity="0.5"
            />
            <stop
              offset="1"
              stopColor={color === 'teal' ? '#0d9488' : '#6366f1'}
              stopOpacity="0"
            />
          </linearGradient>
        </defs>
        {[35, 85, 135].map((position) => (
          <line
            className="dashboard-trend-gridline"
            key={position}
            x1={left}
            x2={right}
            y1={position}
            y2={position}
          />
        ))}
        {points.length > 0 && (
          <>
            <path d={area} fill={`url(#dashboard-trend-fill-${color})`} />
            <path
              className={`dashboard-trend-line dashboard-trend-line-${color}`}
              d={line}
            />
            {points.map((point, index) => (
              <circle
                className="dashboard-trend-point"
                cx={point.x}
                cy={point.y}
                key={visits[index].localDate}
                r={denseLabels ? 2.5 : 4}
              >
                <title>{`${visits[index].localDate}: ${visits[index].count}`}</title>
              </circle>
            ))}
          </>
        )}
      </svg>
      <div className="dashboard-trend-labels">
        {labels.map((day) => (
          <span key={day.localDate}>{label(day.localDate)}</span>
        ))}
      </div>
      {counts.every((count) => count === 0) && (
        <p className="dashboard-trend-empty">{emptyLabel ?? t('noVisitsInPeriod')}</p>
      )}
    </div>
  )
}
