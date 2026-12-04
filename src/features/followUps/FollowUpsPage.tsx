import { FilterDialog } from '../../components/shared/dialogs/FilterDialog'
import './followUps.css'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  CalendarDays,
  CircleCheck,
  Clock3,
  LayoutGrid,
  List,
  ListFilter,
  Stethoscope,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import { Dropdown } from 'primereact/dropdown'
import { InputText } from 'primereact/inputtext'
import { Menu } from 'primereact/menu'
import { KpiCard } from '../../components/shared/kpi/KpiCard'
import { PageHeader } from '../../components/shared/layout/PageHeader'
import { SectionPanel } from '../../components/shared/layout/SectionPanel'
import {
  DataTable,
  TablePagination,
  type DataTableColumn,
} from '../../components/shared/tables/DataTable'
import { useAuth } from '../auth/AuthContext'
import { cancelFollowUp, completeFollowUp, getFollowUps } from './api'
import type { FollowUp, FollowUpBucket } from './types'

interface Filters {
  search: string
  doctorId: string
  bucket: FollowUpBucket
}

const emptyFilters: Filters = { search: '', doctorId: '', bucket: 'All' }

function filtersFromRoute(params: URLSearchParams): Filters {
  const bucket = params.get('bucket')
  return {
    search: params.get('search') ?? '',
    doctorId: params.get('doctorId') ?? '',
    bucket:
      bucket === 'Today' ||
      bucket === 'Upcoming' ||
      bucket === 'Overdue' ||
      bucket === 'Completed'
        ? bucket
        : 'All',
  }
}
const summary = [
  { bucket: 'Today', icon: Clock3, tone: 'amber' },
  { bucket: 'Upcoming', icon: CalendarDays, tone: 'blue' },
  { bucket: 'Overdue', icon: TriangleAlert, tone: 'violet' },
  { bucket: 'Completed', icon: CircleCheck, tone: 'teal' },
] as const

function displayDate(value: string | null | undefined, language: string) {
  if (!value) return '—'
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(date)
}

function FollowUpActions({
  item,
  canManage,
  disabled,
  onComplete,
  onCancel,
}: {
  item: FollowUp
  canManage: boolean
  disabled: boolean
  onComplete: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation('followUps')
  const navigate = useNavigate()
  const menu = useRef<Menu>(null)
  const items = [
    ...(item.status === 'Open' && canManage
      ? [
          { label: t('complete'), disabled, command: onComplete },
          { label: t('cancel'), disabled, command: onCancel },
        ]
      : []),
    { label: t('viewPatient'), command: () => navigate(`/patients/${item.patientId}`) },
  ]

  return (
    <div className="follow-ups-row-actions">
      <Menu model={items} popup ref={menu} />
      <button
        className="button secondary"
        type="button"
        aria-label={`${t('actions')}: ${item.patientName}`}
        aria-haspopup="menu"
        onClick={(event) => menu.current?.toggle(event)}
      >
        {t('actions')}
      </button>
    </div>
  )
}

export function FollowUpsPage() {
  const { t, i18n } = useTranslation('followUps')
  const auth = useAuth()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const routeKey = searchParams.toString()
  const [filters, setFilters] = useState<Filters>(() => filtersFromRoute(searchParams))
  const [draft, setDraft] = useState<Filters>(() => filtersFromRoute(searchParams))
  const [filterOpen, setFilterOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [view, setView] = useState<'list' | 'grid'>('list')
  const [sort, setSort] = useState<{
    field: 'patientName' | 'doctorName' | 'recommendedDate' | 'bucket'
    descending: boolean
  }>({
    field: 'recommendedDate',
    descending: false,
  })
  useEffect(() => {
    const next = filtersFromRoute(new URLSearchParams(routeKey))
    setFilters(next)
    setDraft(next)
    setPage(1)
  }, [routeKey])

  const query = useQuery({
    queryKey: ['follow-ups', 'All'],
    queryFn: () => getFollowUps('All'),
    enabled: auth.hasPermission('FollowUp_View'),
  })
  const completeMutation = useMutation({
    mutationFn: completeFollowUp,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['follow-ups'] }),
  })
  const cancelMutation = useMutation({
    mutationFn: cancelFollowUp,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['follow-ups'] }),
  })

  const followUps = query.data ?? []
  const doctors = [
    { label: t('allDoctors'), value: '' },
    ...Array.from(new Map(followUps.map((item) => [item.doctorId, item.doctorName])))
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ]
  const search = filters.search.trim().toLocaleLowerCase()
  const filtered = followUps
    .filter(
      (item) =>
        (filters.bucket === 'All' || item.bucket === filters.bucket) &&
        (!filters.doctorId || item.doctorId === filters.doctorId) &&
        (!search ||
          [item.id, item.patientName, item.patientNumber, item.recommendation]
            .join(' ')
            .toLocaleLowerCase()
            .includes(search)),
    )
    .sort((left, right) => {
      const first = String(left[sort.field] ?? '')
      const second = String(right[sort.field] ?? '')
      const comparison = first.localeCompare(second, i18n.language)
      return sort.descending ? -comparison : comparison
    })
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const firstRow = filtered.length ? (currentPage - 1) * pageSize + 1 : 0
  const lastRow = Math.min(currentPage * pageSize, filtered.length)
  const filterCount =
    Number(Boolean(filters.search.trim())) +
    Number(Boolean(filters.doctorId)) +
    Number(filters.bucket !== 'All')
  const pendingAction = completeMutation.isPending || cancelMutation.isPending
  const columns: DataTableColumn[] = [
    { key: 'patientName', label: t('patient') },
    { key: 'recommendation', label: t('recommendation') },
    { key: 'doctorName', label: t('doctor') },
    { key: 'recommendedDate', label: t('recommendedDate') },
    { key: 'bucket', label: t('status') },
    { key: 'actions', label: t('actions') },
  ].map((column) => {
    if (!['patientName', 'doctorName', 'recommendedDate', 'bucket'].includes(column.key))
      return column
    const field = column.key as typeof sort.field
    return {
      ...column,
      sortDirection:
        sort.field === field ? (sort.descending ? 'descending' : 'ascending') : 'none',
      onSort: () => {
        setSort((current) => ({
          field,
          descending: current.field === field && !current.descending,
        }))
        setPage(1)
      },
    }
  })

  function actionButtons(item: FollowUp) {
    return (
      <FollowUpActions
        item={item}
        canManage={auth.hasPermission('FollowUp_Manage')}
        disabled={pendingAction}
        onComplete={() => completeMutation.mutate(item.id)}
        onCancel={() => cancelMutation.mutate(item.id)}
      />
    )
  }

  function applyFilters(next: Filters) {
    setFilters(next)
    setDraft(next)
    setPage(1)
    setFilterOpen(false)
  }

  if (!auth.hasPermission('FollowUp_View')) {
    return (
      <main className="page-shell">
        <p className="state error">{t('forbidden')}</p>
      </main>
    )
  }

  return (
    <main className="page-shell auran-workspace-page follow-ups-page">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} subtitle={t('subtitle')} />

      <section className="follow-ups-kpis" aria-label={t('statusFilter')}>
        {summary.map(({ bucket, icon, tone }) => (
          <KpiCard
            key={bucket}
            label={t(bucket)}
            value={followUps.filter((item) => item.bucket === bucket).length}
            icon={icon}
            tone={tone}
            pressed={filters.bucket === bucket}
            onClick={() =>
              applyFilters({
                ...filters,
                bucket: filters.bucket === bucket ? 'All' : bucket,
              })
            }
          />
        ))}
      </section>

      <SectionPanel
        title={t('listTitle')}
        subtitle={t('listSubtitle')}
        className="follow-ups-panel"
        actions={
          <div className="follow-ups-toolbar-actions">
            <div className="follow-ups-view-switch" role="group" aria-label={t('view')}>
              <button
                type="button"
                aria-pressed={view === 'list'}
                onClick={() => setView('list')}
              >
                <List size={15} aria-hidden="true" /> {t('list')}
              </button>
              <button
                type="button"
                aria-pressed={view === 'grid'}
                onClick={() => setView('grid')}
              >
                <LayoutGrid size={15} aria-hidden="true" /> {t('grid')}
              </button>
            </div>
            {filterCount > 0 && (
              <button
                className="button secondary"
                type="button"
                onClick={() => applyFilters(emptyFilters)}
              >
                {t('clearFilters')}
              </button>
            )}
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setDraft(filters)
                setFilterOpen(true)
              }}
            >
              <ListFilter size={16} aria-hidden="true" />
              {t('filters')}
              {filterCount ? ` (${filterCount})` : ''}
            </button>
          </div>
        }
      >
        {query.isLoading && <p className="state">{t('loading')}</p>}
        {query.isError && <p className="state error">{t('loadError')}</p>}
        {(completeMutation.isError || cancelMutation.isError) && (
          <p className="state error" role="alert">
            {t('actionError')}
          </p>
        )}
        {query.isSuccess && filtered.length === 0 && (
          <p className="state">{t('empty', { bucket: t(filters.bucket) })}</p>
        )}

        {visible.length > 0 && view === 'list' && (
          <DataTable columns={columns} className="follow-ups-table">
            {visible.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link
                    className="follow-ups-table-patient"
                    to={`/patients/${item.patientId}`}
                  >
                    <strong>{item.patientName}</strong>
                    <small dir="ltr">{item.patientNumber}</small>
                  </Link>
                </td>
                <td>{item.recommendation}</td>
                <td>{item.doctorName}</td>
                <td>{displayDate(item.recommendedDate, i18n.language)}</td>
                <td>
                  <span
                    className={`follow-ups-status follow-ups-status-${item.bucket.toLowerCase()}`}
                  >
                    {item.status === 'Cancelled'
                      ? t('Cancelled')
                      : t(item.bucket as FollowUpBucket, { defaultValue: item.bucket })}
                  </span>
                </td>
                <td>{actionButtons(item)}</td>
              </tr>
            ))}
          </DataTable>
        )}
        {visible.length > 0 && view === 'grid' && (
          <div className="follow-ups-list">
            {visible.map((item) => (
              <article className="follow-ups-row" key={item.id}>
                <div className="follow-ups-row-heading">
                  <div className="follow-ups-row-title">
                    <span className="follow-ups-row-icon" aria-hidden="true">
                      <CalendarDays size={18} />
                    </span>
                    <div>
                      <strong>{item.recommendation}</strong>
                    </div>
                  </div>
                  <span
                    className={`follow-ups-status follow-ups-status-${item.bucket.toLowerCase()}`}
                  >
                    {item.status === 'Cancelled'
                      ? t('Cancelled')
                      : t(item.bucket as FollowUpBucket, { defaultValue: item.bucket })}
                  </span>
                </div>
                <div className="follow-ups-row-details">
                  <Link
                    className="follow-ups-detail follow-ups-patient"
                    to={`/patients/${item.patientId}`}
                  >
                    <UserRound size={16} aria-hidden="true" />
                    <span>
                      <small>{t('patient')}</small>
                      <strong>{item.patientName}</strong>
                      <small className="mono" dir="ltr">
                        {item.patientNumber}
                      </small>
                    </span>
                  </Link>
                  <div className="follow-ups-detail">
                    <Stethoscope size={16} aria-hidden="true" />
                    <span>
                      <small>{t('doctor')}</small>
                      <strong>{item.doctorName}</strong>
                    </span>
                  </div>
                  <div className="follow-ups-detail">
                    <Clock3 size={16} aria-hidden="true" />
                    <span>
                      <small>{t('recommendedDate')}</small>
                      <strong dir="auto">
                        {displayDate(item.recommendedDate, i18n.language)}
                      </strong>
                    </span>
                  </div>
                </div>
                <div className="follow-ups-row-footer">{actionButtons(item)}</div>
              </article>
            ))}
          </div>
        )}
        {query.isSuccess && filtered.length > 0 && (
          <TablePagination
            page={currentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
            labels={{
              rowsPerPage: t('rowsPerPage'),
              previous: t('previousPage'),
              next: t('nextPage'),
              page: t('pageNumber', { page: currentPage, total: totalPages }),
              showing: t('showingRows', {
                first: firstRow,
                last: lastRow,
                total: filtered.length,
              }),
            }}
          />
        )}
      </SectionPanel>

      <FilterDialog
        header={t('filters')}
        visible={filterOpen}
        modal
        onHide={() => setFilterOpen(false)}
      >
        <div className="follow-ups-filter-fields">
          <label>
            <span>{t('search')}</span>
            <InputText
              className="auran-prime-field"
              value={draft.search}
              placeholder={t('searchPlaceholder')}
              onChange={(event) => setDraft({ ...draft, search: event.target.value })}
            />
          </label>
          <label>
            <span>{t('doctor')}</span>
            <Dropdown
              className="auran-prime-field"
              value={draft.doctorId}
              options={doctors}
              optionLabel="label"
              optionValue="value"
              filter
              panelClassName="auran-prime-panel"
              onChange={(event) =>
                setDraft({ ...draft, doctorId: event.value as string })
              }
            />
          </label>
          <label>
            <span>{t('statusFilter')}</span>
            <Dropdown
              className="auran-prime-field"
              value={draft.bucket}
              options={['All', ...summary.map((item) => item.bucket)].map((value) => ({
                label: t(value as FollowUpBucket),
                value,
              }))}
              optionLabel="label"
              optionValue="value"
              filter
              panelClassName="auran-prime-panel"
              onChange={(event) =>
                setDraft({ ...draft, bucket: event.value as FollowUpBucket })
              }
            />
          </label>
          <div className="follow-ups-filter-actions">
            <button
              className="button secondary"
              type="button"
              onClick={() => applyFilters(emptyFilters)}
            >
              {t('clearFilters')}
            </button>
            <button
              className="button primary"
              type="button"
              onClick={() => applyFilters(draft)}
            >
              {t('applyFilters')}
            </button>
          </div>
        </div>
      </FilterDialog>
    </main>
  )
}
