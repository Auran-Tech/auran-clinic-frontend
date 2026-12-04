import { FilterDialog } from '../../components/shared/dialogs/FilterDialog'
import './pendingDocumentation.css'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { Dialog } from 'primereact/dialog'
import { Dropdown } from 'primereact/dropdown'
import {
  ClipboardPenLine,
  FileClock,
  FilePenLine,
  ListFilter,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { KpiCard } from '../../components/shared/kpi/KpiCard'
import { PageHeader } from '../../components/shared/layout/PageHeader'
import { SectionPanel } from '../../components/shared/layout/SectionPanel'
import {
  DataTable,
  TablePagination,
  type DataTableColumn,
} from '../../components/shared/tables/DataTable'
import { useAuth } from '../auth/AuthContext'
import { PendingDocumentationEditor } from './PendingDocumentationEditor'
import { getPendingDocumentation } from './api'
import type { PendingDocumentation } from './types'

type SortField = 'patientName' | 'doctorName' | 'documentationStatus' | 'entryAtUtc'

interface Filters {
  patientId: string
  doctorId: string
  documentationStatus: string
  exitedOnly: boolean
}

const emptyFilters: Filters = {
  patientId: '',
  doctorId: '',
  documentationStatus: '',
  exitedOnly: false,
}

function filtersFromRoute(params: URLSearchParams): Filters {
  const requestedStatus = params.get('documentationStatus')
  return {
    patientId: params.get('patientId') ?? '',
    doctorId: params.get('doctorId') ?? '',
    documentationStatus:
      requestedStatus === 'Draft' || requestedStatus === 'Pending' ? requestedStatus : '',
    exitedOnly: params.get('exitedOnly') === 'true',
  }
}

export function PendingDocumentationPage() {
  const { t, i18n } = useTranslation('pendingDocumentation')
  const auth = useAuth()
  const isSuperUser = Boolean(auth.session?.user.isSuperUser)
  const canView = auth.hasPermission('Visit_View')
  const [searchParams] = useSearchParams()
  const routeKey = searchParams.toString()
  const [selected, setSelected] = useState<PendingDocumentation | null>(null)
  const [filters, setFilters] = useState<Filters>(() => filtersFromRoute(searchParams))
  const [draft, setDraft] = useState<Filters>(() => filtersFromRoute(searchParams))
  const [showFilters, setShowFilters] = useState(false)
  const [sort, setSort] = useState<{ field: SortField; descending: boolean }>({
    field: 'entryAtUtc',
    descending: false,
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  useEffect(() => {
    const next = filtersFromRoute(new URLSearchParams(routeKey))
    setFilters(next)
    setDraft(next)
    setPage(1)
  }, [routeKey])
  const query = useQuery({
    queryKey: ['pending-documentation', isSuperUser],
    queryFn: () => getPendingDocumentation(!isSuperUser),
    enabled: canView,
  })

  if (!canView) {
    return (
      <main className="page-shell">
        <p className="state error" role="alert">
          {t('forbidden')}
        </p>
      </main>
    )
  }

  const items = query.data ?? []
  const counts = {
    total: items.length,
    draft: items.filter((item) => item.documentationStatus === 'Draft').length,
    pending: items.filter((item) => item.documentationStatus === 'Pending').length,
    exited: items.filter((item) => Boolean(item.exitAtUtc)).length,
  }
  const activeFilterCount =
    Number(Boolean(filters.patientId)) +
    Number(Boolean(filters.doctorId)) +
    Number(Boolean(filters.documentationStatus)) +
    Number(filters.exitedOnly)
  const patients = [
    { label: t('allPatients'), value: '' },
    ...Array.from(
      new Map(
        items.map((item) => [
          item.patientId,
          `${item.patientName} · ${item.patientNumber}`,
        ]),
      ).entries(),
    )
      .map(([value, label]) => ({ label, value }))
      .sort((left, right) => left.label.localeCompare(right.label, i18n.language)),
  ]
  const doctors = [
    { label: t('allDoctors'), value: '' },
    ...Array.from(
      new Map(items.map((item) => [item.doctorId, item.doctorName])).entries(),
    )
      .map(([value, label]) => ({ label, value }))
      .sort((left, right) => left.label.localeCompare(right.label, i18n.language)),
  ]
  const visible = items
    .filter(
      (item) =>
        (!filters.doctorId || item.doctorId === filters.doctorId) &&
        (!filters.patientId || item.patientId === filters.patientId) &&
        (!filters.documentationStatus ||
          item.documentationStatus === filters.documentationStatus) &&
        (!filters.exitedOnly || Boolean(item.exitAtUtc)),
    )
    .sort((left, right) => {
      const comparison = left[sort.field].localeCompare(right[sort.field], i18n.language)
      return sort.descending ? -comparison : comparison
    })
  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageItems = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const firstRow = visible.length === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const lastRow = Math.min(currentPage * pageSize, visible.length)

  function sortBy(field: SortField) {
    setSort((current) => ({
      field,
      descending: current.field === field ? !current.descending : false,
    }))
    setPage(1)
  }

  function sortDirection(field: SortField): DataTableColumn['sortDirection'] {
    return sort.field === field ? (sort.descending ? 'descending' : 'ascending') : 'none'
  }

  const columns: DataTableColumn[] = [
    {
      key: 'patient',
      label: t('patient'),
      sortDirection: sortDirection('patientName'),
      onSort: () => sortBy('patientName'),
    },
    {
      key: 'doctor',
      label: t('doctor'),
      sortDirection: sortDirection('doctorName'),
      onSort: () => sortBy('doctorName'),
    },
    {
      key: 'documentation',
      label: t('documentation'),
      sortDirection: sortDirection('documentationStatus'),
      onSort: () => sortBy('documentationStatus'),
    },
    { key: 'visit', label: t('visit') },
    {
      key: 'started',
      label: t('started'),
      sortDirection: sortDirection('entryAtUtc'),
      onSort: () => sortBy('entryAtUtc'),
    },
    { key: 'actions', label: t('actions') },
  ]

  function timeSinceVisit(entryAtUtc: string) {
    const elapsedHours = Math.max(
      0,
      Math.floor((Date.now() - new Date(entryAtUtc).getTime()) / 3_600_000),
    )

    if (!Number.isFinite(elapsedHours) || elapsedHours < 1) {
      return t('lessThanHour')
    }

    const relativeTime = new Intl.RelativeTimeFormat(i18n.language, {
      numeric: 'always',
    })
    return elapsedHours < 24
      ? relativeTime.format(-elapsedHours, 'hour')
      : relativeTime.format(-Math.floor(elapsedHours / 24), 'day')
  }

  return (
    <main className="page-shell auran-workspace-page pending-page">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} subtitle={t('subtitle')} />

      <section
        className="pending-summary"
        aria-label={t('summary')}
        aria-busy={query.isLoading}
      >
        {[
          {
            label: t('totalOutstanding'),
            value: counts.total,
            icon: ClipboardPenLine,
            tone: 'blue',
            selected: activeFilterCount === 0,
            onClick: () => setFilters(emptyFilters),
          },
          {
            label: t('draftNotes'),
            value: counts.draft,
            icon: FilePenLine,
            tone: 'amber',
            selected: filters.documentationStatus === 'Draft',
            onClick: () => setFilters({ ...emptyFilters, documentationStatus: 'Draft' }),
          },
          {
            label: t('pendingNotes'),
            value: counts.pending,
            icon: FileClock,
            tone: 'violet',
            selected: filters.documentationStatus === 'Pending',
            onClick: () =>
              setFilters({ ...emptyFilters, documentationStatus: 'Pending' }),
          },
          {
            label: t('exitedVisits'),
            value: counts.exited,
            icon: UsersRound,
            tone: 'teal',
            selected: filters.exitedOnly,
            onClick: () => setFilters({ ...emptyFilters, exitedOnly: true }),
          },
        ].map(({ label, value, icon, tone, selected, onClick }) => (
          <KpiCard
            key={label}
            label={label}
            value={query.data ? value : '—'}
            icon={icon}
            tone={tone as 'blue' | 'amber' | 'violet' | 'teal'}
            onClick={() => {
              onClick()
              setPage(1)
            }}
            pressed={selected}
          />
        ))}
      </section>

      <SectionPanel
        title={t('outstandingVisits')}
        className="pending-list"
        actions={
          <div className="pending-filter-actions">
            <button
              type="button"
              className="button secondary"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setFilters(emptyFilters)
                setPage(1)
              }}
            >
              {t('clearFilters')}
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                setDraft(filters)
                setShowFilters(true)
              }}
            >
              <ListFilter size={15} aria-hidden="true" />
              {t('filters')}
              {activeFilterCount > 0 && (
                <span className="pending-filter-count">{activeFilterCount}</span>
              )}
            </button>
          </div>
        }
      >
        {query.isLoading && (
          <p className="pending-state" role="status">
            {t('loading')}
          </p>
        )}
        {query.isError && (
          <div className="pending-state" role="alert">
            <p>{t('loadError')}</p>
            <button
              type="button"
              className="button secondary"
              onClick={() => query.refetch()}
            >
              {t('retry')}
            </button>
          </div>
        )}
        {query.data && items.length === 0 && (
          <p className="pending-state">{t('empty')}</p>
        )}
        {query.data && items.length > 0 && visible.length === 0 && (
          <p className="pending-state">{t('noMatches')}</p>
        )}

        {query.data && visible.length > 0 && (
          <>
            <DataTable
              columns={columns}
              className="pending-table"
              wrapClassName="pending-table-wrap"
            >
              {pageItems.map((item) => (
                <tr key={item.visitId}>
                  <td>
                    <div className="pending-patient-cell">
                      <span className="pending-patient-icon" aria-hidden="true">
                        <UserRound size={16} />
                      </span>
                      <span>
                        <Link to={`/patients/${item.patientId}`}>{item.patientName}</Link>
                        <small dir="ltr">{item.patientNumber}</small>
                      </span>
                    </div>
                  </td>
                  <td>{item.doctorName}</td>
                  <td>
                    <span
                      className={`pending-status pending-status-${item.documentationStatus.toLowerCase()}`}
                    >
                      {t(item.documentationStatus, {
                        defaultValue: item.documentationStatus,
                      })}
                    </span>
                  </td>
                  <td>{t(item.visitStatus, { defaultValue: item.visitStatus })}</td>
                  <td>
                    <time dateTime={item.entryAtUtc}>
                      {new Date(item.entryAtUtc).toLocaleString(i18n.language)}
                    </time>
                    <small className="pending-visit-age">
                      {timeSinceVisit(item.entryAtUtc)}
                    </small>
                  </td>
                  <td>
                    {auth.hasPermission('Visit_Edit') && (
                      <button
                        type="button"
                        className="button secondary pending-finish-button"
                        onClick={() => setSelected(item)}
                      >
                        <FilePenLine size={14} aria-hidden="true" />
                        {t('finishNote')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </DataTable>
            <TablePagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={visible.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
              labels={{
                rowsPerPage: t('rowsPerPage'),
                previous: t('previous'),
                next: t('next'),
                page: t('page', { current: currentPage, total: totalPages }),
                showing: t('showingRange', {
                  first: firstRow,
                  last: lastRow,
                  total: visible.length,
                }),
              }}
            />
          </>
        )}
      </SectionPanel>

      <Dialog
        header={
          selected ? `${t('finishNote')} · ${selected.patientName}` : t('finishNote')
        }
        visible={Boolean(selected)}
        modal
        draggable={false}
        resizable={false}
        className="pending-editor-dialog"
        onHide={() => setSelected(null)}
      >
        {selected && (
          <PendingDocumentationEditor
            key={selected.visitId}
            item={selected}
            onClose={() => setSelected(null)}
          />
        )}
      </Dialog>

      <FilterDialog
        header={t('filters')}
        visible={showFilters}
        modal
        draggable={false}
        resizable={false}
        onHide={() => setShowFilters(false)}
        footer={
          <div className="auran-filter-footer">
            <button
              type="button"
              className="button secondary"
              onClick={() => setDraft(emptyFilters)}
            >
              {t('clearFilters')}
            </button>
            <button
              type="button"
              className="button primary"
              onClick={() => {
                setFilters(draft)
                setPage(1)
                setShowFilters(false)
              }}
            >
              {t('applyFilters')}
            </button>
          </div>
        }
      >
        <div className="auran-filter-fields">
          <label htmlFor="pending-filter-patient">
            {t('patient')}
            <Dropdown
              inputId="pending-filter-patient"
              className="auran-prime-field"
              panelClassName="auran-prime-panel"
              value={draft.patientId}
              options={patients}
              optionLabel="label"
              optionValue="value"
              filter
              onChange={(event) =>
                setDraft((current) => ({ ...current, patientId: event.value as string }))
              }
            />
          </label>
          {isSuperUser && (
            <label htmlFor="pending-filter-doctor">
              {t('doctor')}
              <Dropdown
                inputId="pending-filter-doctor"
                className="auran-prime-field"
                panelClassName="auran-prime-panel"
                value={draft.doctorId}
                options={doctors}
                optionLabel="label"
                optionValue="value"
                filter
                onChange={(event) =>
                  setDraft((current) => ({ ...current, doctorId: event.value as string }))
                }
              />
            </label>
          )}
          <label htmlFor="pending-filter-status">
            {t('documentation')}
            <Dropdown
              inputId="pending-filter-status"
              className="auran-prime-field"
              panelClassName="auran-prime-panel"
              value={draft.documentationStatus}
              options={[
                { label: t('allStatuses'), value: '' },
                { label: t('Draft'), value: 'Draft' },
                { label: t('Pending'), value: 'Pending' },
              ]}
              optionLabel="label"
              optionValue="value"
              filter
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  documentationStatus: event.value as string,
                }))
              }
            />
          </label>
        </div>
      </FilterDialog>
    </main>
  )
}
