import { FilterDialog } from '../../components/shared/dialogs/FilterDialog'
import './visitsPage.css'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { Activity, CircleCheck, FileClock, ListFilter } from 'lucide-react'
import { Dropdown } from 'primereact/dropdown'
import { InputText } from 'primereact/inputtext'
import {
  DataTable,
  TablePagination,
  type DataTableColumn,
} from '../../components/shared/tables/DataTable'
import { KpiCard } from '../../components/shared/kpi/KpiCard'
import { DateField } from '../../components/shared/fields/DateField'
import { PageHeader } from '../../components/shared/layout/PageHeader'
import { SectionPanel } from '../../components/shared/layout/SectionPanel'
import { useAuth } from '../auth/AuthContext'
import { getClinicVisitDoctors, getClinicVisits } from './api'
import type { ClinicVisitListQuery } from './types'

type VisitFilters = Pick<
  ClinicVisitListQuery,
  'search' | 'doctorId' | 'status' | 'documentationStatus'
> & { fromDate: string; toDate: string; pendingDocumentationOnly: boolean }

const emptyFilters: VisitFilters = {
  search: '',
  doctorId: '',
  status: undefined,
  documentationStatus: undefined,
  pendingDocumentationOnly: false,
  fromDate: '',
  toDate: '',
}

const statusKeys = ['Open', 'Completed', 'Cancelled'] as const
const documentationKeys = ['NotStarted', 'Draft', 'Pending', 'Completed'] as const

function filtersFromRoute(params: URLSearchParams): VisitFilters {
  const status = statusKeys.find((value) => value === params.get('status'))
  const documentationStatus = documentationKeys.find(
    (value) => value === params.get('documentationStatus'),
  )
  const pendingDocumentationOnly = params.get('pendingDocumentationOnly') === 'true'
  const fromDate = params.get('fromDate') ?? ''
  const toDate = params.get('toDate') ?? ''
  return {
    search: params.get('search') ?? '',
    doctorId: params.get('doctorId') ?? '',
    status,
    documentationStatus: pendingDocumentationOnly ? undefined : documentationStatus,
    pendingDocumentationOnly,
    fromDate: /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : '',
    toDate: /^\d{4}-\d{2}-\d{2}$/.test(toDate) ? toDate : '',
  }
}

export function VisitsPage() {
  const { t, i18n } = useTranslation('visits')
  const auth = useAuth()
  const [searchParams] = useSearchParams()
  const routeKey = searchParams.toString()
  const [filters, setFilters] = useState<VisitFilters>(() =>
    filtersFromRoute(searchParams),
  )
  const [draft, setDraft] = useState<VisitFilters>(() => filtersFromRoute(searchParams))
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(5)
  const [sortBy, setSortBy] = useState<ClinicVisitListQuery['sortBy']>('entryAtUtc')
  const [descending, setDescending] = useState(true)
  const canView = auth.hasPermission('Visit_View')

  useEffect(() => {
    const next = filtersFromRoute(new URLSearchParams(routeKey))
    setFilters(next)
    setDraft(next)
    setPage(1)
  }, [routeKey])

  const query: ClinicVisitListQuery = {
    page,
    pageSize,
    search: filters.search?.trim() || undefined,
    doctorId: filters.doctorId || undefined,
    status: filters.status,
    documentationStatus: filters.documentationStatus,
    pendingDocumentationOnly: filters.pendingDocumentationOnly || undefined,
    fromDate: filters.fromDate || undefined,
    toDate: filters.toDate || undefined,
    sortBy,
    descending,
  }
  const visitsQuery = useQuery({
    queryKey: ['clinic-visits', query],
    queryFn: () => getClinicVisits(query),
    enabled: canView,
  })
  const doctorsQuery = useQuery({
    queryKey: ['clinic-visit-doctors'],
    queryFn: getClinicVisitDoctors,
    enabled: canView,
  })

  const result = visitsQuery.data
  const items = result?.visits.data ?? []
  const total = result?.visits.setting.totalCount ?? 0
  const totalPages = result?.visits.setting.totalPage ?? 1
  const filterCount =
    Number(Boolean(filters.search?.trim())) +
    Number(Boolean(filters.doctorId)) +
    Number(Boolean(filters.status)) +
    Number(Boolean(filters.documentationStatus)) +
    Number(filters.pendingDocumentationOnly) +
    Number(Boolean(filters.fromDate)) +
    Number(Boolean(filters.toDate))
  const invalidDateRange = Boolean(
    draft.fromDate && draft.toDate && draft.fromDate > draft.toDate,
  )
  const columns: DataTableColumn[] = [
    { key: 'patientName', label: t('patient') },
    { key: 'doctorName', label: t('doctor') },
    { key: 'status', label: t('status') },
    { key: 'documentationStatus', label: t('documentationStatus') },
    { key: 'entryAtUtc', label: t('started') },
    { key: 'action', label: t('action') },
  ].map((column) => {
    if (!['patientName', 'doctorName', 'status', 'entryAtUtc'].includes(column.key)) {
      return column
    }
    const key = column.key as ClinicVisitListQuery['sortBy']
    return {
      ...column,
      sortDirection: sortBy === key ? (descending ? 'descending' : 'ascending') : 'none',
      onSort: () => {
        setDescending(sortBy === key ? !descending : key === 'entryAtUtc')
        setSortBy(key)
        setPage(1)
      },
    }
  })

  function applyFilters(next: VisitFilters) {
    setFilters(next)
    setDraft(next)
    setPage(1)
    setFiltersOpen(false)
  }

  if (!canView) {
    return (
      <main className="page-shell">
        <p className="state error">{t('forbidden')}</p>
      </main>
    )
  }

  return (
    <main className="page-shell auran-workspace-page visits-page">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} subtitle={t('subtitle')} />

      <section className="visits-kpis" aria-label={t('summary')}>
        <KpiCard
          label={t('activeVisits')}
          value={result?.summary.active ?? 0}
          icon={Activity}
          tone="blue"
          onClick={() => applyFilters({ ...emptyFilters, status: 'Open' })}
          pressed={filters.status === 'Open'}
        />
        <KpiCard
          label={t('completedVisits')}
          value={result?.summary.completed ?? 0}
          icon={CircleCheck}
          tone="teal"
          onClick={() => applyFilters({ ...emptyFilters, status: 'Completed' })}
          pressed={filters.status === 'Completed'}
        />
        <KpiCard
          label={t('pendingDocs')}
          value={result?.summary.pendingDocumentation ?? 0}
          icon={FileClock}
          tone="amber"
          onClick={() =>
            applyFilters({ ...emptyFilters, pendingDocumentationOnly: true })
          }
          pressed={filters.pendingDocumentationOnly}
        />
      </section>

      <SectionPanel
        title={t('listTitle')}
        subtitle={t('listSubtitle')}
        className="visits-panel"
        actions={
          <div className="visits-toolbar-actions">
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
                setFiltersOpen(true)
              }}
            >
              <ListFilter size={16} aria-hidden="true" />
              {t('filters')}
              {filterCount ? ` (${filterCount})` : ''}
            </button>
          </div>
        }
      >
        {visitsQuery.isLoading && <p className="state">{t('loadingList')}</p>}
        {visitsQuery.isError && <p className="state error">{t('loadListError')}</p>}
        {visitsQuery.isSuccess && items.length === 0 && (
          <p className="state">{t('emptyList')}</p>
        )}
        {items.length > 0 && (
          <DataTable columns={columns} className="visits-table">
            {items.map((visit) => (
              <tr key={visit.visitId}>
                <td>
                  <Link className="visits-patient" to={`/patients/${visit.patientId}`}>
                    <span className="visits-patient-avatar" aria-hidden="true">
                      {visit.patientName.slice(0, 1).toLocaleUpperCase(i18n.language)}
                    </span>
                    <span>
                      <strong>{visit.patientName}</strong>
                      <small className="mono" dir="ltr">
                        {visit.patientNumber}
                      </small>
                    </span>
                  </Link>
                </td>
                <td>{visit.doctorName}</td>
                <td>
                  <span
                    className={`visits-badge visits-badge-${visit.status.toLowerCase()}`}
                  >
                    {t(visit.status as 'Open', { defaultValue: visit.status })}
                  </span>
                </td>
                <td>
                  <span
                    className={`visits-badge visits-badge-${visit.documentationStatus.toLowerCase()}`}
                  >
                    {t(visit.documentationStatus as 'Draft', {
                      defaultValue: visit.documentationStatus,
                    })}
                  </span>
                </td>
                <td>
                  <time dateTime={visit.entryAtUtc}>
                    {new Date(visit.entryAtUtc).toLocaleString(i18n.language)}
                  </time>
                </td>
                <td>
                  <Link
                    className="button secondary nav-button"
                    to={`/patients/${visit.patientId}`}
                  >
                    {t('open')}
                  </Link>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
        {visitsQuery.isSuccess && total > 0 && (
          <TablePagination
            page={page}
            totalPages={totalPages}
            totalItems={total}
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
              page: t('pageNumber', { page, total: totalPages }),
              showing: t('showingRows', {
                first: (page - 1) * pageSize + 1,
                last: Math.min(page * pageSize, total),
                total,
              }),
            }}
          />
        )}
      </SectionPanel>

      <FilterDialog
        header={t('filters')}
        visible={filtersOpen}
        modal
        onHide={() => setFiltersOpen(false)}
      >
        <div className="visits-filter-fields">
          <label>
            <span>{t('search')}</span>
            <InputText
              className="auran-prime-field"
              value={draft.search ?? ''}
              placeholder={t('searchPlaceholder')}
              onChange={(event) => setDraft({ ...draft, search: event.target.value })}
            />
          </label>
          <label>
            <span>{t('doctor')}</span>
            <Dropdown
              className="auran-prime-field"
              value={draft.doctorId ?? ''}
              options={[
                { label: t('allDoctors'), value: '' },
                ...(doctorsQuery.data ?? []).map((doctor) => ({
                  label: doctor.fullName,
                  value: doctor.id,
                })),
              ]}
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
            <span>{t('status')}</span>
            <Dropdown
              className="auran-prime-field"
              value={draft.status ?? ''}
              options={[
                { label: t('allStatuses'), value: '' },
                ...statusKeys.map((key) => ({ label: t(key), value: key })),
              ]}
              optionLabel="label"
              optionValue="value"
              filter
              panelClassName="auran-prime-panel"
              onChange={(event) =>
                setDraft({ ...draft, status: event.value || undefined })
              }
            />
          </label>
          <label>
            <span>{t('documentationStatus')}</span>
            <Dropdown
              className="auran-prime-field"
              value={
                draft.pendingDocumentationOnly
                  ? 'Incomplete'
                  : (draft.documentationStatus ?? '')
              }
              options={[
                { label: t('allStatuses'), value: '' },
                { label: t('pendingDocs'), value: 'Incomplete' },
                ...documentationKeys.map((key) => ({ label: t(key), value: key })),
              ]}
              optionLabel="label"
              optionValue="value"
              filter
              panelClassName="auran-prime-panel"
              onChange={(event) =>
                setDraft({
                  ...draft,
                  documentationStatus:
                    event.value === 'Incomplete' ? undefined : event.value || undefined,
                  pendingDocumentationOnly: event.value === 'Incomplete',
                })
              }
            />
          </label>
          <label>
            <span>{t('fromDate')}</span>
            <DateField
              ariaLabel={t('fromDate')}
              value={draft.fromDate}
              onChange={(value) => setDraft({ ...draft, fromDate: value })}
            />
          </label>
          <label>
            <span>{t('toDate')}</span>
            <DateField
              ariaLabel={t('toDate')}
              value={draft.toDate}
              onChange={(value) => setDraft({ ...draft, toDate: value })}
            />
          </label>
          <div className="visits-filter-actions">
            {invalidDateRange && (
              <p className="field-error" role="alert">
                {t('dateRangeError')}
              </p>
            )}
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
              disabled={invalidDateRange}
            >
              {t('applyFilters')}
            </button>
          </div>
        </div>
      </FilterDialog>
    </main>
  )
}
