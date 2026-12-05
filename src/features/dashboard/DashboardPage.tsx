import { FilterDialog } from '../../components/shared/dialogs/FilterDialog'
import './dashboard.css'
import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  FileText,
  RefreshCw,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { KpiCard } from '../../components/shared/kpi/KpiCard'
import { DateField } from '../../components/shared/fields/DateField'
import { PageHeader } from '../../components/shared/layout/PageHeader'
import { useAuth } from '../auth/AuthContext'
import { getActiveQueue } from '../queue/api'
import { getDashboardSummary } from '../reporting/api'
import type { DashboardTrendPeriod } from '../reporting/types'
import { DashboardTrendChart } from './DashboardTrendChart'
import {
  averageTimeInFlow,
  groupDoctorLoad,
  groupQueueStages,
  parseUtcTimestamp,
  queueDonutGradient,
} from './dashboardData'

function DashboardPanelHeading({
  title,
  subtitle,
  action,
  to,
}: {
  title: string
  subtitle: string
  action?: ReactNode
  to?: string
}) {
  return (
    <div className="dashboard-panel-heading">
      <div>
        <h2>{to ? <Link to={to}>{title}</Link> : title}</h2>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  )
}

export function DashboardPage() {
  const auth = useAuth()
  const { t } = useTranslation('dashboard')
  const [trendPeriod, setTrendPeriod] = useState<DashboardTrendPeriod>('Month')
  const [dateDraft, setDateDraft] = useState({ fromDate: '', toDate: '' })
  const [dateRange, setDateRange] = useState({ fromDate: '', toDate: '' })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const canView = auth.hasPermission('Reports_View')
  const canViewVisits = auth.hasPermission('Visit_View')
  const canViewQueue = auth.hasPermission('Queue_View')
  const canViewFollowUps = auth.hasPermission('FollowUp_View')
  const canViewPatients = auth.hasPermission('Patient_View')
  const summary = useQuery({
    queryKey: ['dashboard-summary', trendPeriod, dateRange],
    queryFn: () =>
      getDashboardSummary(
        trendPeriod,
        dateRange.fromDate || undefined,
        dateRange.toDate || undefined,
      ),
    placeholderData: (previous) => previous,
    enabled: canView,
    refetchInterval: 60_000,
  })
  const queue = useQuery({
    queryKey: ['active-queue'],
    queryFn: getActiveQueue,
    enabled: canView && canViewQueue,
    refetchInterval: 30_000,
  })

  if (!canView) {
    return (
      <main className="page-shell dashboard-page">
        <p className="state error" role="alert">
          {t('forbidden')}
        </p>
      </main>
    )
  }

  const data = summary.data
  const queueEntries = queue.data ?? []
  const stages = groupQueueStages(queueEntries)
  const doctors = groupDoctorLoad(queueEntries, t('unassigned'))
  const timeInFlow = averageTimeInFlow(queueEntries)
  const completionPercent =
    data && data.visitsToday > 0
      ? Math.round((data.completedVisitsStartedToday / data.visitsToday) * 100)
      : null
  const recentEntries = [...queueEntries]
    .sort(
      (first, second) =>
        (parseUtcTimestamp(second.entryAtUtc) ?? 0) -
        (parseUtcTimestamp(first.entryAtUtc) ?? 0),
    )
    .slice(0, 4)
  const trendVisits = data?.trendVisits ?? data?.weeklyVisits ?? []
  const trendCompletedDocumentation = data?.trendCompletedDocumentation ?? []
  const trendVisitCount = trendVisits.reduce((total, day) => total + day.count, 0)
  const trendDocumentationCount = trendCompletedDocumentation.reduce(
    (total, day) => total + day.count,
    0,
  )
  const periods: DashboardTrendPeriod[] = ['Week', 'Month', 'Year']
  const hasCustomRange = Boolean(dateRange.fromDate && dateRange.toDate)
  const invalidDateRange = Boolean(
    (dateDraft.fromDate && !dateDraft.toDate) ||
    (!dateDraft.fromDate && dateDraft.toDate) ||
    (dateDraft.fromDate && dateDraft.toDate && dateDraft.fromDate > dateDraft.toDate) ||
    (dateDraft.fromDate &&
      dateDraft.toDate &&
      (Date.parse(`${dateDraft.toDate}T00:00:00Z`) -
        Date.parse(`${dateDraft.fromDate}T00:00:00Z`)) /
        86_400_000 >
        365),
  )
  const visitTrendTo =
    data?.trendFromDate && data?.trendToDate
      ? `/visits?fromDate=${data.trendFromDate}&toDate=${data.trendToDate}`
      : '/visits'
  const completedDocumentationTo = data
    ? `${visitTrendTo}${visitTrendTo.includes('?') ? '&' : '?'}documentationStatus=Completed`
    : '/visits?documentationStatus=Completed'

  function workflowStatusName(name: string) {
    switch (name.toLowerCase()) {
      case 'waiting':
        return t('waiting')
      case 'with doctor':
        return t('statusWithDoctor')
      case 'waiting for drops':
        return t('statusWaitingDrops')
      case 'ready for recheck':
        return t('statusReadyRecheck')
      default:
        return name
    }
  }

  function flowDuration(minutes: number) {
    if (minutes < 60) return t('minuteValue', { value: minutes })
    if (minutes < 1_440) {
      return t('hourMinuteValue', {
        hours: Math.floor(minutes / 60),
        minutes: minutes % 60,
      })
    }
    return t('dayHourValue', {
      days: Math.floor(minutes / 1_440),
      hours: Math.floor((minutes % 1_440) / 60),
    })
  }

  function relativeArrival(value: string) {
    const timestamp = parseUtcTimestamp(value)
    if (timestamp === null) return t('timeUnavailable')
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000))
    if (minutes < 60) return t('minutesAgo', { value: minutes })
    if (minutes >= 1_440) return t('daysAgo', { value: Math.floor(minutes / 1_440) })
    return t('hoursAgo', { value: Math.floor(minutes / 60) })
  }

  return (
    <main className="page-shell auran-workspace-page dashboard-page">
      <PageHeader
        eyebrow={t('home')}
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <>
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setDateDraft({
                  fromDate: dateRange.fromDate || data?.trendFromDate || '',
                  toDate: dateRange.toDate || data?.trendToDate || '',
                })
                setFiltersOpen(true)
              }}
            >
              {t('filters')}
            </button>
            {hasCustomRange && (
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setDateRange({ fromDate: '', toDate: '' })
                  setDateDraft({ fromDate: '', toDate: '' })
                  setTrendPeriod('Month')
                }}
              >
                {t('clearDateRange')}
              </button>
            )}
            <button
              className="button secondary dashboard-refresh"
              disabled={summary.isFetching || queue.isFetching}
              onClick={() => {
                void summary.refetch()
                if (canViewQueue) void queue.refetch()
              }}
              type="button"
            >
              <RefreshCw size={16} aria-hidden="true" />
              {t('refresh')}
            </button>
          </>
        }
      />

      <FilterDialog
        header={t('dateRange')}
        visible={filtersOpen}
        modal
        draggable={false}
        resizable={false}
        onHide={() => setFiltersOpen(false)}
      >
        <div className="dashboard-range-panel">
          <label>
            <span>{t('fromDate')}</span>
            <DateField
              ariaLabel={t('fromDate')}
              value={dateDraft.fromDate}
              onChange={(fromDate) =>
                setDateDraft((current) => ({ ...current, fromDate }))
              }
            />
          </label>
          <label>
            <span>{t('toDate')}</span>
            <DateField
              ariaLabel={t('toDate')}
              value={dateDraft.toDate}
              onChange={(toDate) => setDateDraft((current) => ({ ...current, toDate }))}
            />
          </label>
          <button
            className="button primary"
            type="button"
            disabled={invalidDateRange || !dateDraft.fromDate}
            onClick={() => {
              setDateRange(dateDraft)
              setFiltersOpen(false)
            }}
          >
            {t('applyDateRange')}
          </button>
          <button
            className="button secondary"
            type="button"
            onClick={() => {
              setDateRange({ fromDate: '', toDate: '' })
              setTrendPeriod('Month')
              setFiltersOpen(false)
            }}
          >
            {t('clearDateRange')}
          </button>
          {invalidDateRange && (
            <p className="field-error" role="alert">
              {t('invalidDateRange')}
            </p>
          )}
        </div>
      </FilterDialog>

      {summary.isLoading && (
        <p className="state" role="status">
          {t('loading')}
        </p>
      )}
      {summary.isError && (
        <p className="state error" role="alert">
          {t('error')}
        </p>
      )}

      {data && (
        <>
          <section className="dashboard-metrics" aria-label={t('metrics')}>
            {canViewVisits && (
              <KpiCard
                detail={
                  completionPercent === null
                    ? t('noVisitsToday')
                    : `${completionPercent}% · ${t('visitsStartedToday', { value: data.visitsToday })}`
                }
                icon={Activity}
                label={t('visitsToday')}
                tone="blue"
                to={`/visits?status=Completed&fromDate=${data.localDate}&toDate=${data.localDate}`}
                value={data.visitsToday}
              />
            )}
            {canViewQueue && (
              <KpiCard
                detail={
                  queue.isLoading || timeInFlow === null
                    ? t('averageTimeInFlow')
                    : `${t('averageTimeInFlow')}: ${flowDuration(timeInFlow)}`
                }
                icon={Clock3}
                label={t('activeQueue')}
                tone="violet"
                to="/queue?view=list&sort=longest-wait"
                value={queue.isLoading ? '—' : queueEntries.length}
              />
            )}
            {canViewVisits && (
              <KpiCard
                detail={t('visitsStillPending')}
                icon={FileText}
                label={t('pendingDocumentation')}
                tone="amber"
                to="/pending-documentation?view=outstanding"
                value={data.pendingDocumentation}
              />
            )}
            {canViewFollowUps && (
              <KpiCard
                detail={t('followUpsDueToday')}
                icon={CalendarDays}
                label={t('followUpsToday')}
                tone="teal"
                to="/follow-ups?bucket=Today"
                value={data.followUpsToday}
              />
            )}
          </section>

          <div
            className={`dashboard-chart-grid ${!canViewQueue || !canViewVisits ? 'dashboard-chart-grid-single' : ''}`}
          >
            {canViewVisits && (
              <section className="dashboard-card dashboard-trend-panel">
                <DashboardPanelHeading
                  action={
                    <div className="dashboard-trend-actions">
                      <div
                        className="dashboard-periods"
                        role="group"
                        aria-label={t('trendPeriod')}
                      >
                        {periods.map((period) => (
                          <button
                            aria-pressed={!hasCustomRange && period === trendPeriod}
                            key={period}
                            onClick={() => {
                              setTrendPeriod(period)
                              setDateDraft({ fromDate: '', toDate: '' })
                              setDateRange({ fromDate: '', toDate: '' })
                            }}
                            type="button"
                          >
                            {period === 'Week'
                              ? t('periodWeek')
                              : period === 'Month'
                                ? t('periodMonth')
                                : t('periodYear')}
                          </button>
                        ))}
                      </div>
                      <span className="dashboard-trend-pill">
                        {t('trendVisitCount', { value: trendVisitCount })}
                      </span>
                    </div>
                  }
                  subtitle={t('visitVolumeTrend')}
                  title={t('visitsTrend')}
                  to={visitTrendTo}
                />
                <Link
                  aria-label={t('openVisits')}
                  aria-busy={summary.isPlaceholderData}
                  className="dashboard-trend-link"
                  to={visitTrendTo}
                >
                  <DashboardTrendChart
                    period={hasCustomRange ? 'Custom' : trendPeriod}
                    isMonthly={data.trendIsMonthly}
                    visits={trendVisits}
                  />
                  {summary.isPlaceholderData && (
                    <span className="dashboard-trend-loading">{t('loading')}</span>
                  )}
                </Link>
              </section>
            )}
            {canViewQueue && (
              <section className="dashboard-card dashboard-activity-panel">
                <DashboardPanelHeading
                  action={
                    <Link className="dashboard-live-pill" to="/queue">
                      {t('live')}
                    </Link>
                  }
                  subtitle={t('latestQueueActivity')}
                  title={t('liveActivity')}
                  to="/queue"
                />
                {queue.isError && <p className="state error">{t('queueError')}</p>}
                {queue.isLoading && <p className="state">{t('loadingQueue')}</p>}
                {queue.isSuccess &&
                  (recentEntries.length > 0 ? (
                    <ul className="dashboard-activity-list">
                      {recentEntries.map((entry) => (
                        <li key={entry.queueEntryId}>
                          <Link
                            className="dashboard-activity-item"
                            to={
                              canViewPatients ? `/patients/${entry.patientId}` : '/queue'
                            }
                          >
                            <span
                              className="dashboard-activity-icon"
                              aria-hidden="true"
                              style={{
                                backgroundColor: stages.find(
                                  (stage) => stage.id === entry.workflowStatusId,
                                )?.color,
                              }}
                            >
                              <Activity size={16} />
                            </span>
                            <div>
                              <strong>
                                {workflowStatusName(entry.workflowStatusName)}
                              </strong>
                              <span>
                                {entry.patientName} · {entry.patientNumber}
                              </span>
                            </div>
                            <small>{relativeArrival(entry.entryAtUtc)}</small>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="dashboard-empty">{t('noQueue')}</p>
                  ))}
              </section>
            )}
          </div>

          {(canViewQueue || canViewVisits) && (
            <div className="dashboard-detail-grid">
              {canViewVisits && (
                <section className="dashboard-card dashboard-documentation-trend-panel">
                  <DashboardPanelHeading
                    title={t('completedDocumentationTrend')}
                    subtitle={t('completedDocumentationInPeriod', {
                      period: hasCustomRange
                        ? t('customRange')
                        : trendPeriod === 'Week'
                          ? t('periodWeek')
                          : trendPeriod === 'Month'
                            ? t('periodMonth')
                            : t('periodYear'),
                      count: trendDocumentationCount,
                    })}
                    to={completedDocumentationTo}
                  />
                  <Link className="dashboard-trend-link" to={completedDocumentationTo}>
                    <DashboardTrendChart
                      period={hasCustomRange ? 'Custom' : trendPeriod}
                      isMonthly={data.trendIsMonthly}
                      visits={trendCompletedDocumentation}
                      color="teal"
                      description={t('completedDocumentationChartDescription')}
                      emptyLabel={t('noCompletedDocumentationInPeriod')}
                    />
                  </Link>
                </section>
              )}
              {canViewQueue && (
                <section className="dashboard-card">
                  <DashboardPanelHeading
                    action={
                      <Link className="dashboard-panel-action" to="/queue">
                        {t('open')} <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    }
                    subtitle={t('currentStages')}
                    title={t('queueDistribution')}
                    to="/queue"
                  />
                  {queue.isError && <p className="state error">{t('queueError')}</p>}
                  {queue.isLoading && <p className="state">{t('loadingQueue')}</p>}
                  {queue.isSuccess && (
                    <div className="dashboard-donut-layout">
                      <Link
                        className="dashboard-donut"
                        aria-label={t('queueTotal', { value: queueEntries.length })}
                        style={{ background: queueDonutGradient(stages) }}
                        to="/queue?view=list"
                      >
                        <span>
                          <strong>{queueEntries.length}</strong>
                          <small>{t('inFlow')}</small>
                        </span>
                      </Link>
                      <ul className="dashboard-stage-legend">
                        {stages.map((stage) => (
                          <li key={stage.id}>
                            <Link to={`/queue?stageId=${stage.id}&view=list`}>
                              <span
                                className="dashboard-legend-dot"
                                style={{ backgroundColor: stage.color }}
                              />
                              <span>{workflowStatusName(stage.name)}</span>
                              <strong>{stage.count}</strong>
                            </Link>
                          </li>
                        ))}
                        {stages.length === 0 && <li>{t('noQueue')}</li>}
                      </ul>
                    </div>
                  )}
                </section>
              )}
              {canViewQueue && (
                <section className="dashboard-card">
                  <DashboardPanelHeading
                    action={
                      <Link aria-label={t('doctorWorkload')} to="/queue">
                        <Users size={20} aria-hidden="true" />
                      </Link>
                    }
                    subtitle={t('activePatientsByDoctor')}
                    title={t('doctorWorkload')}
                    to="/queue"
                  />
                  {queue.isSuccess &&
                    (doctors.length > 0 ? (
                      <div className="dashboard-doctor-list">
                        {doctors.map((doctor) => (
                          <Link
                            className="dashboard-doctor-row"
                            key={doctor.id}
                            to={`/queue?doctorId=${doctor.id}&view=list`}
                          >
                            <div>
                              <strong>{doctor.name}</strong>
                              <span>{t('patientCount', { value: doctor.count })}</span>
                              <b>
                                {Math.round((doctor.count / queueEntries.length) * 100)}%
                              </b>
                            </div>
                            <div className="dashboard-doctor-track">
                              <span
                                style={{
                                  width: `${(doctor.count / queueEntries.length) * 100}%`,
                                }}
                              />
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="dashboard-empty">{t('noQueue')}</p>
                    ))}
                  {queue.isError && <p className="state error">{t('queueError')}</p>}
                  {queue.isLoading && <p className="state">{t('loadingQueue')}</p>}
                </section>
              )}
            </div>
          )}

          <div className="dashboard-detail-grid">
            {(canViewQueue || canViewVisits || canViewFollowUps) && (
              <section className="dashboard-card">
                <DashboardPanelHeading
                  subtitle={t('operationalPriority')}
                  title={t('needsAttention')}
                />
                <div className="dashboard-attention-list">
                  {canViewQueue && (
                    <Link to="/queue">
                      <span className="dashboard-attention-dot" aria-hidden="true" />
                      <span>
                        <strong>{t('currentQueue')}</strong>
                        <small>{t('patientCount', { value: data.activeQueue })}</small>
                      </span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                  {canViewVisits && (
                    <Link to="/pending-documentation">
                      <span className="dashboard-attention-dot" aria-hidden="true" />
                      <span>
                        <strong>{t('documentationToFinish')}</strong>
                        <small>
                          {t('pendingVisitCount', { value: data.pendingDocumentation })}
                        </small>
                      </span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                  {canViewFollowUps && (
                    <Link to="/follow-ups?bucket=Overdue">
                      <span className="dashboard-attention-dot" aria-hidden="true" />
                      <span>
                        <strong>{t('followUpsPastDue')}</strong>
                        <small>
                          {t('overdueCount', { value: data.overdueFollowUps })}
                        </small>
                      </span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </section>
            )}
            <section className="dashboard-card">
              <DashboardPanelHeading
                subtitle={t('commonActions')}
                title={t('quickActions')}
              />
              <div className="dashboard-quick-actions">
                {canViewPatients && (
                  <Link to="/patients">
                    <Users size={17} aria-hidden="true" /> {t('patients')}
                  </Link>
                )}
                {canViewQueue && (
                  <Link to="/queue">
                    <Activity size={17} aria-hidden="true" /> {t('liveQueue')}
                  </Link>
                )}
                {canViewVisits && (
                  <Link to="/pending-documentation">
                    <FileText size={17} aria-hidden="true" /> {t('pendingDocumentation')}
                  </Link>
                )}
                <Link to="/reports">
                  <ArrowUpRight size={17} aria-hidden="true" /> {t('reports')}
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </main>
  )
}
