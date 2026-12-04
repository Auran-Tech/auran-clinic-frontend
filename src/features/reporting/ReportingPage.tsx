import { FilterDialog } from '../../components/shared/dialogs/FilterDialog'
import './reporting.css'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  Clock3,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { Dialog } from 'primereact/dialog'
import { Dropdown } from 'primereact/dropdown'
import { ProgressBar } from 'primereact/progressbar'
import { DateField } from '../../components/shared/fields/DateField'
import { PageHeader } from '../../components/shared/layout/PageHeader'
import { KpiCard } from '../../components/shared/kpi/KpiCard'
import { DataTable, TablePagination } from '../../components/shared/tables/DataTable'
import { useAuth } from '../auth/AuthContext'
import { getEmployees } from '../employees/api'
import { getReportBranding, getVisitReport } from './api'
import { getPatientReport } from './patientReportApi'
import { getQueueReport } from './queueReportApi'
import { getDoctorActivity } from './doctorActivityApi'
import { downloadReportExcel, type ExcelColumn } from './reportExcelDownload'
import { downloadReportCsv } from './reportCsvDownload'
import { reportErrorMessage } from './reportErrors'
import { reportStatistics, type ReportId } from './reportStatistics'
import { ReportBrandHeader } from './components/ReportBrandHeader'

interface ReportFilters {
  fromDate: string
  toDate: string
  doctorId: string
  visitStatus: string
  documentationStatus: string
  gender: string
  workflowStatusId: string
}

interface ReportResult {
  totalCount: number
  rows: Record<string, unknown>[]
}

function reportResult<T extends object>(value: {
  totalCount: number
  rows: T[]
}): ReportResult {
  return {
    totalCount: value.totalCount,
    rows: value.rows.map((row) => row as Record<string, unknown>),
  }
}

function formatReportCell(
  value: unknown,
  key: string,
  language: string,
  timeZone?: string,
): string {
  if (value === null || value === undefined || value === '') return '—'
  if (key === 'dateOfBirth' && typeof value === 'string') {
    const date = new Date(`${value.slice(0, 10)}T00:00:00Z`)
    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat(language, {
          dateStyle: 'medium',
          timeZone: 'UTC',
        }).format(date)
  }
  if (key.endsWith('AtUtc') && typeof value === 'string') {
    const utc = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
    const date = new Date(utc)
    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat(language, {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone,
        }).format(date)
  }
  return String(value)
}

const emptyFilters: ReportFilters = {
  fromDate: '',
  toDate: '',
  doctorId: '',
  visitStatus: '',
  documentationStatus: '',
  gender: '',
  workflowStatusId: '',
}

const reportDefinitions = [
  { id: 'visits', label: 'visitReport', subtitle: 'visitReportSubtitle', icon: Activity },
  {
    id: 'patients',
    label: 'patientsReport',
    subtitle: 'patientsReportSubtitle',
    icon: UsersRound,
  },
  { id: 'queue', label: 'queueReport', subtitle: 'queueReportSubtitle', icon: Clock3 },
  {
    id: 'doctors',
    label: 'doctorActivity',
    subtitle: 'doctorActivitySubtitle',
    icon: UserRound,
  },
] as const

function queryFor(report: ReportId, filters: ReportFilters) {
  const dates = {
    fromDate: filters.fromDate || undefined,
    toDate: filters.toDate || undefined,
  }
  if (report === 'visits') {
    return {
      ...dates,
      doctorId: filters.doctorId || undefined,
      visitStatus: filters.visitStatus || undefined,
      documentationStatus: filters.documentationStatus || undefined,
    }
  }
  if (report === 'patients') {
    return { ...dates, gender: filters.gender || undefined }
  }
  if (report === 'queue') {
    return {
      ...dates,
      doctorId: filters.doctorId || undefined,
      workflowStatusId: filters.workflowStatusId || undefined,
    }
  }
  return { ...dates, doctorId: filters.doctorId || undefined }
}

async function loadReport(
  report: ReportId,
  filters: ReportFilters,
): Promise<ReportResult> {
  const query = queryFor(report, filters)
  switch (report) {
    case 'visits':
      return reportResult(await getVisitReport(query))
    case 'patients':
      return reportResult(await getPatientReport(query))
    case 'queue':
      return reportResult(await getQueueReport(query))
    case 'doctors':
      return reportResult(await getDoctorActivity(query))
  }
}

export function ReportingPage() {
  const { t, i18n } = useTranslation('reporting')
  const auth = useAuth()
  const canView = auth.hasPermission('Reports_View')
  const canExport = auth.hasPermission('Reports_Export')
  const canViewPatients = auth.hasPermission('Patient_View')
  const [selected, setSelected] = useState<ReportId>('visits')
  const [draft, setDraft] = useState<ReportFilters>(emptyFilters)
  const [applied, setApplied] = useState<ReportFilters>(emptyFilters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [exporting, setExporting] = useState<'csv' | 'excel' | null>(null)
  const [printing, setPrinting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [statisticFilter, setStatisticFilter] = useState('all')
  const [sort, setSort] = useState<{ key: string; descending: boolean }>({
    key: '',
    descending: false,
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const report = useQuery({
    queryKey: ['report-preview', selected, applied],
    queryFn: () => loadReport(selected, applied),
    enabled: canView && previewOpen,
  })
  const employees = useQuery({
    queryKey: ['employees', 'report-filter'],
    queryFn: getEmployees,
    enabled: canView && (filtersOpen || previewOpen) && auth.hasPermission('Users_View'),
  })
  const queueStatuses = useQuery({
    queryKey: ['queue-report', 'status-options'],
    queryFn: () => getQueueReport({}),
    enabled: canView && (filtersOpen || previewOpen) && selected === 'queue',
  })
  const clinic = useQuery({
    queryKey: ['report-branding'],
    queryFn: getReportBranding,
    enabled: canView && previewOpen,
  })

  if (!canView) {
    return (
      <main className="page-shell">
        <p className="state error">{t('forbidden')}</p>
      </main>
    )
  }

  const definition = reportDefinitions.find((item) => item.id === selected)!
  const invalidDateRange = Boolean(
    draft.fromDate && draft.toDate && draft.fromDate > draft.toDate,
  )
  const doctorOptions = [
    { label: t('allDoctors'), value: '' },
    ...(employees.data ?? [])
      .filter((employee) => employee.roles.includes('DOCTOR'))
      .map((doctor) => ({ label: doctor.fullName, value: doctor.id })),
  ]
  const statusOptions = [
    { label: t('allStatuses'), value: '' },
    ...Array.from(
      new Map(
        (queueStatuses.data?.rows ?? []).map((row) => [
          row.workflowStatusId,
          row.workflowStatusName,
        ]),
      ),
    ).map(([value, label]) => ({ label: String(label), value: String(value) })),
  ]
  const columnKeys: Record<ReportId, [string, string][]> = {
    visits: [
      ['patientName', 'patient'],
      ['patientNumber', 'number'],
      ['doctorName', 'doctor'],
      ['visitStatus', 'visitStatus'],
      ['documentationStatus', 'documentation'],
      ['entryAtUtc', 'entry'],
      ['diagnosis', 'diagnosis'],
    ],
    patients: [
      ['patientName', 'patient'],
      ['patientNumber', 'number'],
      ['phone', 'phone'],
      ['gender', 'gender'],
      ['dateOfBirth', 'dateOfBirth'],
      ['createdAtUtc', 'registeredUtc'],
    ],
    queue: [
      ['patientName', 'patient'],
      ['patientNumber', 'number'],
      ['doctorName', 'doctor'],
      ['workflowStatusName', 'workflowStatus'],
      ['entryAtUtc', 'entry'],
      ['exitAtUtc', 'exit'],
      ['durationMinutes', 'durationMinutes'],
    ],
    doctors: [
      ['doctorName', 'doctor'],
      ['currentQueue', 'currentQueue'],
      ['totalVisits', 'totalVisits'],
      ['completedDocs', 'completedDocs'],
      ['pendingDocs', 'pendingDocs'],
    ],
  }
  const columns: ExcelColumn[] = columnKeys[selected].map(([key, label]) => ({
    key,
    label: t(label, { defaultValue: label }),
  }))
  const statistics = reportStatistics(selected, report.data?.rows ?? [])
  const selectedStatistic =
    statistics.find((statistic) => statistic.key === statisticFilter) ?? statistics[0]
  const filteredRows = (report.data?.rows ?? []).filter(selectedStatistic.matches)
  const sortedRows = [...filteredRows].sort((left, right) => {
    if (!sort.key) return 0
    const leftValue = left[sort.key]
    const rightValue = right[sort.key]
    const comparison =
      typeof leftValue === 'number' && typeof rightValue === 'number'
        ? leftValue - rightValue
        : String(leftValue ?? '').localeCompare(String(rightValue ?? ''), i18n.language, {
            numeric: true,
          })
    return sort.descending ? -comparison : comparison
  })
  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const visibleRows = sortedRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )
  const filterSummary = [
    { label: t('fromDate'), value: applied.fromDate || t('any') },
    { label: t('toDate'), value: applied.toDate || t('any') },
    ...(selected !== 'patients'
      ? [
          {
            label: t('doctor'),
            value:
              doctorOptions.find((option) => option.value === applied.doctorId)?.label ||
              t('allDoctors'),
          },
        ]
      : []),
    ...(selected === 'visits'
      ? [
          {
            label: t('visitStatus'),
            value: applied.visitStatus
              ? t(applied.visitStatus, { defaultValue: applied.visitStatus })
              : t('allStatuses'),
          },
          {
            label: t('documentation'),
            value: applied.documentationStatus
              ? t(applied.documentationStatus, {
                  defaultValue: applied.documentationStatus,
                })
              : t('allStatuses'),
          },
        ]
      : []),
    ...(selected === 'patients'
      ? [
          {
            label: t('gender'),
            value: applied.gender
              ? t(applied.gender.toLowerCase(), { defaultValue: applied.gender })
              : t('allGenders'),
          },
        ]
      : []),
    ...(selected === 'queue'
      ? [
          {
            label: t('workflowStatus'),
            value: String(
              statusOptions.find((option) => option.value === applied.workflowStatusId)
                ?.label || t('allStatuses'),
            ),
          },
        ]
      : []),
  ]
  if (statisticFilter !== 'all') {
    filterSummary.push({
      label: t('statistic'),
      value: t(selectedStatistic.labelKey, { defaultValue: selectedStatistic.labelKey }),
    })
  }
  const displayedFilters = filterSummary.filter(
    (filter) =>
      ![t('any'), t('allDoctors'), t('allStatuses'), t('allGenders')].includes(
        filter.value,
      ),
  )

  function displayCell(row: Record<string, unknown>, key: string): string {
    const value = row[key]
    if (
      typeof value === 'string' &&
      (key === 'visitStatus' || key === 'documentationStatus' || key === 'gender')
    ) {
      const translationKey = key === 'gender' ? value.toLowerCase() : value
      return t(translationKey, { defaultValue: value })
    }
    return formatReportCell(
      value,
      key,
      i18n.language,
      clinic.data?.timeZoneId || undefined,
    )
  }

  function openFilters(reportId: ReportId) {
    setSelected(reportId)
    setDraft(emptyFilters)
    setApplied(emptyFilters)
    setPreviewOpen(false)
    setExportError('')
    setStatisticFilter('all')
    setPage(1)
    setSort({ key: '', descending: false })
    setFiltersOpen(true)
  }

  function update<K extends keyof ReportFilters>(key: K, value: ReportFilters[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  async function exportFile(format: 'csv' | 'excel') {
    if (!canExport || !report.data) return
    setExporting(format)
    setExportError('')
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 80))
      if (format === 'csv') {
        downloadReportCsv(
          `auran-${selected}-${applied.fromDate || 'all'}-${applied.toDate || 'all'}.csv`,
          columns,
          sortedRows,
        )
      } else {
        await downloadReportExcel(
          `auran-${selected}-${applied.fromDate || 'all'}-${applied.toDate || 'all'}.xlsx`,
          columns,
          sortedRows,
          {
            reportName: t(definition.label),
            filters: filterSummary,
            statistics: statistics.map((statistic) => ({
              label: t(statistic.labelKey, { defaultValue: statistic.labelKey }),
              value: statistic.value,
            })),
          },
        )
      }
    } catch (error) {
      setExportError(reportErrorMessage(error, t('excelError')))
    } finally {
      setExporting(null)
    }
  }

  return (
    <main className="page-shell auran-workspace-page reports-page">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} subtitle={t('subtitle')} />

      <section className="reports-list" aria-label={t('selectReport')}>
        {reportDefinitions.map((item) => {
          const Icon = item.icon
          return (
            <button
              className="reports-list-item"
              key={item.id}
              onClick={() => openFilters(item.id)}
              type="button"
            >
              <span className="reports-list-icon" aria-hidden="true">
                <Icon size={21} />
              </span>
              <span className="reports-list-copy">
                <strong>{t(item.label)}</strong>
                <small>{t(item.subtitle)}</small>
              </span>
              <span className="reports-list-action">
                <Printer size={16} aria-hidden="true" />
                {t('printReport')}
                <ArrowUpRight size={15} aria-hidden="true" />
              </span>
            </button>
          )
        })}
      </section>

      <FilterDialog
        header={t('reportFiltersTitle', { report: t(definition.label) })}
        visible={filtersOpen}
        onHide={() => setFiltersOpen(false)}
        modal
        draggable={false}
      >
        <div className="report-workflow-fields">
          <label>
            <span>{t('fromDate')}</span>
            <DateField
              ariaLabel={t('fromDate')}
              value={draft.fromDate}
              onChange={(value) => update('fromDate', value)}
            />
          </label>
          <label>
            <span>{t('toDate')}</span>
            <DateField
              ariaLabel={t('toDate')}
              value={draft.toDate}
              onChange={(value) => update('toDate', value)}
            />
          </label>
          {selected !== 'patients' && auth.hasPermission('Users_View') && (
            <label>
              <span>{t('doctor')}</span>
              <Dropdown
                className="auran-prime-field"
                panelClassName="auran-prime-panel"
                value={draft.doctorId}
                options={doctorOptions}
                optionLabel="label"
                optionValue="value"
                filter
                onChange={(event) => update('doctorId', event.value as string)}
              />
            </label>
          )}
          {selected === 'visits' && (
            <>
              <label>
                <span>{t('visitStatus')}</span>
                <Dropdown
                  className="auran-prime-field"
                  panelClassName="auran-prime-panel"
                  value={draft.visitStatus}
                  options={['', 'Open', 'Completed', 'Cancelled'].map((value) => ({
                    label: value ? t(value, { defaultValue: value }) : t('allStatuses'),
                    value,
                  }))}
                  optionLabel="label"
                  optionValue="value"
                  filter
                  onChange={(event) => update('visitStatus', event.value as string)}
                />
              </label>
              <label>
                <span>{t('documentation')}</span>
                <Dropdown
                  className="auran-prime-field"
                  panelClassName="auran-prime-panel"
                  value={draft.documentationStatus}
                  options={['', 'NotStarted', 'Draft', 'Pending', 'Completed'].map(
                    (value) => ({
                      label: value ? t(value, { defaultValue: value }) : t('allStatuses'),
                      value,
                    }),
                  )}
                  optionLabel="label"
                  optionValue="value"
                  filter
                  onChange={(event) =>
                    update('documentationStatus', event.value as string)
                  }
                />
              </label>
            </>
          )}
          {selected === 'patients' && (
            <label>
              <span>{t('gender')}</span>
              <Dropdown
                className="auran-prime-field"
                panelClassName="auran-prime-panel"
                value={draft.gender}
                options={['', 'Female', 'Male', 'Unspecified'].map((value) => ({
                  label: value
                    ? t(value.toLowerCase(), { defaultValue: value })
                    : t('allGenders'),
                  value,
                }))}
                optionLabel="label"
                optionValue="value"
                filter
                onChange={(event) => update('gender', event.value as string)}
              />
            </label>
          )}
          {selected === 'queue' && (
            <label>
              <span>{t('workflowStatus')}</span>
              <Dropdown
                className="auran-prime-field"
                panelClassName="auran-prime-panel"
                value={draft.workflowStatusId}
                options={statusOptions}
                optionLabel="label"
                optionValue="value"
                filter
                onChange={(event) => update('workflowStatusId', event.value as string)}
              />
            </label>
          )}
          {invalidDateRange && (
            <p className="field-error" role="alert">
              {t('dateRangeError')}
            </p>
          )}
          <div className="report-workflow-actions">
            <button
              className="button secondary"
              onClick={() => setDraft(emptyFilters)}
              type="button"
            >
              {t('clearFilters')}
            </button>
            <button
              className="button primary"
              disabled={invalidDateRange}
              onClick={() => {
                setApplied(draft)
                setFiltersOpen(false)
                setPreviewOpen(true)
              }}
              type="button"
            >
              {t('exportReport')}
            </button>
          </div>
        </div>
      </FilterDialog>

      <Dialog
        header={t('previewTitle', { report: t(definition.label) })}
        visible={previewOpen}
        onHide={() => setPreviewOpen(false)}
        className="report-preview-dialog"
        modal
        draggable={false}
      >
        <div className="report-preview-content">
          <div className="report-preview-toolbar">
            <span>{t('previewCount', { count: filteredRows.length })}</span>
            <div className="report-workflow-actions">
              <button
                className="button secondary"
                type="button"
                onClick={() => void report.refetch()}
              >
                <RefreshCw size={15} aria-hidden="true" /> {t('refresh')}
              </button>
              {canExport && (
                <>
                  <button
                    className="button secondary"
                    type="button"
                    disabled={!report.data || report.isFetching || printing}
                    onClick={() => {
                      setPrinting(true)
                      window.setTimeout(() => {
                        window.print()
                        setPrinting(false)
                      }, 80)
                    }}
                  >
                    {t('printPdf')}
                  </button>
                  <button
                    className="button secondary"
                    type="button"
                    disabled={!report.data || exporting !== null}
                    onClick={() => void exportFile('excel')}
                  >
                    <FileSpreadsheet size={15} aria-hidden="true" /> {t('exportExcel')}
                  </button>
                  <button
                    className="button secondary"
                    type="button"
                    disabled={!report.data || exporting !== null}
                    onClick={() => void exportFile('csv')}
                  >
                    {t('exportCsv')}
                  </button>
                </>
              )}
            </div>
          </div>
          {(report.isFetching || exporting || printing) && (
            <div role="status" aria-label={t('preparingReport')}>
              <span>{t('preparingReport')}</span>
              <ProgressBar mode="indeterminate" style={{ height: '5px' }} />
            </div>
          )}
          {report.isLoading && (
            <p className="state" role="status">
              {t('loadingReport')}
            </p>
          )}
          {report.isError && (
            <p className="state error" role="alert">
              {reportErrorMessage(report.error, t('reportError'))}
            </p>
          )}
          {exportError && (
            <p className="state error" role="alert">
              {exportError}
            </p>
          )}
          {report.data && (
            <div className="report-document">
              <ReportBrandHeader
                reportName={t(definition.label)}
                filters={
                  displayedFilters.length
                    ? displayedFilters
                        .map(({ label, value }) => `${label}: ${value}`)
                        .join(' · ')
                    : t('allRecords')
                }
                clinicName={clinic.data?.clinicName || t('clinic')}
                clinicLogoUrl={clinic.data?.logoUrl}
              />
              <div className="report-statistics">
                {statistics.map((statistic, index) => (
                  <KpiCard
                    key={statistic.key}
                    label={t(statistic.labelKey, { defaultValue: statistic.labelKey })}
                    value={statistic.value}
                    icon={[Activity, UsersRound, Clock3][index]}
                    tone={['blue', 'teal', 'amber'][index] as 'blue' | 'teal' | 'amber'}
                    onClick={() => {
                      setStatisticFilter(statistic.key)
                      setPage(1)
                    }}
                    pressed={statisticFilter === statistic.key}
                  />
                ))}
              </div>
              <div className="report-preview-table-wrap">
                <DataTable
                  columns={columns.map((column) => ({
                    ...column,
                    sortDirection:
                      sort.key === column.key
                        ? sort.descending
                          ? 'descending'
                          : 'ascending'
                        : 'none',
                    onSort: () => {
                      setSort({
                        key: column.key,
                        descending: sort.key === column.key && !sort.descending,
                      })
                      setPage(1)
                    },
                  }))}
                >
                  {visibleRows.map((row, index) => (
                    <tr
                      key={String(
                        row.visitId ??
                          row.patientId ??
                          row.queueEntryId ??
                          row.doctorId ??
                          index,
                      )}
                    >
                      {columns.map((column) => (
                        <td key={column.key}>
                          {column.key === 'patientName' &&
                          canViewPatients &&
                          row.patientId ? (
                            <Link to={`/patients/${row.patientId}`}>
                              {String(row.patientName ?? '')}
                            </Link>
                          ) : (
                            displayCell(row, column.key)
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </DataTable>
                {filteredRows.length === 0 && <p className="state">{t('noResults')}</p>}
                <TablePagination
                  page={currentPage}
                  totalPages={totalPages}
                  totalItems={filteredRows.length}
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
                      first: filteredRows.length ? (currentPage - 1) * pageSize + 1 : 0,
                      last: Math.min(currentPage * pageSize, filteredRows.length),
                      total: filteredRows.length,
                    }),
                  }}
                />
              </div>
              <table className="report-print-table">
                <thead>
                  <tr className="report-print-brand-row">
                    <th colSpan={columns.length}>
                      <ReportBrandHeader
                        reportName={t(definition.label)}
                        filters={
                          displayedFilters.length
                            ? displayedFilters
                                .map(({ label, value }) => `${label}: ${value}`)
                                .join(' · ')
                            : t('allRecords')
                        }
                        clinicName={clinic.data?.clinicName || t('clinic')}
                        clinicLogoUrl={clinic.data?.logoUrl}
                      />
                      <div className="report-print-statistics">
                        {statistics.map((statistic) => (
                          <span key={statistic.key}>
                            {t(statistic.labelKey, { defaultValue: statistic.labelKey })}:{' '}
                            <strong>{statistic.value}</strong>
                          </span>
                        ))}
                      </div>
                    </th>
                  </tr>
                  <tr>
                    {columns.map((column) => (
                      <th key={column.key}>{column.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row, index) => (
                    <tr
                      key={String(
                        row.visitId ??
                          row.patientId ??
                          row.queueEntryId ??
                          row.doctorId ??
                          index,
                      )}
                    >
                      {columns.map((column) => (
                        <td key={column.key}>{displayCell(row, column.key)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Dialog>
    </main>
  )
}
