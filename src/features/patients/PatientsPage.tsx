import { FilterDialog } from '../../components/shared/dialogs/FilterDialog'
import './PatientsPage.css'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { ListFilter, Pencil, Plus, UserRound } from 'lucide-react'
import { Dropdown } from 'primereact/dropdown'
import { InputText } from 'primereact/inputtext'
import {
  DataTable,
  TablePagination,
  type DataTableColumn,
} from '../../components/shared/tables/DataTable'
import { useAuth } from '../auth/AuthContext'
import { getPatients } from './api'
import { PatientRegistrationDialog } from './PatientRegistrationDialog'
import { PageHeader } from '../../components/shared/layout/PageHeader'
import { SectionPanel } from '../../components/shared/layout/SectionPanel'
import type { PatientQuery } from './types'
import {
  PATIENT_GENDER,
  PATIENT_SORT_CHOICE,
  PATIENT_SORT_QUERY,
  type PatientSortChoice,
} from './listOptions'

interface PatientFilters {
  search: string
  gender: '' | NonNullable<PatientQuery['gender']>
  sort: PatientSortChoice
}

export function PatientsPage() {
  const { t } = useTranslation('patients')
  const auth = useAuth()
  const [searchParams] = useSearchParams()
  const routeSearch = searchParams.get('search') ?? ''
  const requestedGender = searchParams.get('gender')
  const routeGender: PatientFilters['gender'] =
    requestedGender === PATIENT_GENDER.female ||
    requestedGender === PATIENT_GENDER.male ||
    requestedGender === PATIENT_GENDER.unspecified
      ? requestedGender
      : ''
  const [filters, setFilters] = useState<PatientFilters>({
    search: routeSearch,
    gender: routeGender,
    sort: PATIENT_SORT_CHOICE.nameAsc,
  })
  const [draft, setDraft] = useState<PatientFilters>(filters)
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [searchInput, setSearchInput] = useState(routeSearch)
  const [showRegistration, setShowRegistration] = useState(false)

  useEffect(() => {
    setSearchInput(routeSearch)
    setFilters((current) => ({ ...current, search: routeSearch, gender: routeGender }))
    setDraft((current) => ({ ...current, search: routeSearch, gender: routeGender }))
    setPage(1)
  }, [routeSearch, routeGender])

  const patientsQuery = useQuery({
    queryKey: ['patients', filters, page, pageSize],
    queryFn: () =>
      getPatients({
        search: filters.search.trim() || undefined,
        gender: filters.gender || undefined,
        ...PATIENT_SORT_QUERY[filters.sort],
        page,
        pageSize,
      }),
  })

  const result = patientsQuery.data
  const totalCount = result?.setting.totalCount ?? 0
  const totalPages = Math.max(1, result?.setting.totalPage ?? 1)
  const firstRow = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const lastRow = Math.min(page * pageSize, totalCount)
  const genderOptions = [
    { label: t('allGenders'), value: '' },
    { label: t('female'), value: PATIENT_GENDER.female },
    { label: t('male'), value: PATIENT_GENDER.male },
    { label: t('notSpecified'), value: PATIENT_GENDER.unspecified },
  ]
  const activeFilterCount =
    Number(Boolean(filters.search.trim())) + Number(Boolean(filters.gender))

  function sortByHeader(ascending: PatientSortChoice, descending: PatientSortChoice) {
    setFilters((current) => ({
      ...current,
      sort: current.sort === ascending ? descending : ascending,
    }))
    setPage(1)
  }

  function sortDirection(
    ascending: PatientSortChoice,
    descending: PatientSortChoice,
  ): DataTableColumn['sortDirection'] {
    return filters.sort === ascending
      ? 'ascending'
      : filters.sort === descending
        ? 'descending'
        : 'none'
  }

  const columns: DataTableColumn[] = [
    {
      key: 'number',
      label: t('patientNumber'),
      sortDirection: sortDirection(
        PATIENT_SORT_CHOICE.numberAsc,
        PATIENT_SORT_CHOICE.numberDesc,
      ),
      onSort: () =>
        sortByHeader(PATIENT_SORT_CHOICE.numberAsc, PATIENT_SORT_CHOICE.numberDesc),
    },
    {
      key: 'name',
      label: t('name'),
      sortDirection: sortDirection(
        PATIENT_SORT_CHOICE.nameAsc,
        PATIENT_SORT_CHOICE.nameDesc,
      ),
      onSort: () =>
        sortByHeader(PATIENT_SORT_CHOICE.nameAsc, PATIENT_SORT_CHOICE.nameDesc),
    },
    {
      key: 'phone',
      label: t('phone'),
      sortDirection: sortDirection(
        PATIENT_SORT_CHOICE.phoneAsc,
        PATIENT_SORT_CHOICE.phoneDesc,
      ),
      onSort: () =>
        sortByHeader(PATIENT_SORT_CHOICE.phoneAsc, PATIENT_SORT_CHOICE.phoneDesc),
    },
    {
      key: 'gender',
      label: t('gender'),
      sortDirection: sortDirection(
        PATIENT_SORT_CHOICE.genderAsc,
        PATIENT_SORT_CHOICE.genderDesc,
      ),
      onSort: () =>
        sortByHeader(PATIENT_SORT_CHOICE.genderAsc, PATIENT_SORT_CHOICE.genderDesc),
    },
    { key: 'actions', label: t('actions') },
  ]

  return (
    <main className="page-shell auran-workspace-page patients-page">
      <PageHeader
        eyebrow={t('clinic')}
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          auth.hasPermission('Patient_Create') && (
            <button
              className="button primary patients-register-button"
              type="button"
              onClick={() => setShowRegistration(true)}
            >
              <Plus size={15} aria-hidden="true" />
              {t('register')}
            </button>
          )
        }
      />

      <SectionPanel
        title={t('totalPatients', { count: totalCount })}
        className="patients-card"
        actions={
          <div className="patients-filter-actions">
            <form
              className="patients-inline-search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault()
                setFilters((current) => ({ ...current, search: searchInput }))
                setDraft((current) => ({ ...current, search: searchInput }))
                setPage(1)
              }}
            >
              <label className="sr-only" htmlFor="patients-inline-search">
                {t('searchLabel')}
              </label>
              <InputText
                id="patients-inline-search"
                value={searchInput}
                placeholder={t('searchPlaceholder')}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <button type="submit" className="button secondary">
                {t('searchLabel')}
              </button>
            </form>
            <button
              type="button"
              className="button secondary"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setFilters((current) => ({ ...current, search: '', gender: '' }))
                setSearchInput('')
                setPage(1)
              }}
            >
              {t('clearFilters')}
            </button>
            <button
              type="button"
              className="button secondary patients-filter-button"
              onClick={() => {
                setDraft(filters)
                setShowFilters(true)
              }}
            >
              <ListFilter size={16} aria-hidden="true" />
              {t('filters')}
              {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
            </button>
          </div>
        }
      >
        {patientsQuery.isLoading && <p className="patients-state">{t('loading')}</p>}
        {patientsQuery.isError && (
          <div className="patients-state" role="alert">
            <p>{t('loadError')}</p>
            <button
              className="button secondary"
              type="button"
              onClick={() => patientsQuery.refetch()}
            >
              {t('retry')}
            </button>
          </div>
        )}
        {result && result.data.length === 0 && (
          <p className="patients-state">{t('empty')}</p>
        )}

        {result && result.data.length > 0 && (
          <DataTable
            columns={columns}
            className="patients-table"
            wrapClassName="patients-table-wrap"
          >
            {result.data.map((patient) => (
              <tr key={patient.id}>
                <td className="patients-number" dir="ltr">
                  {patient.patientNumber}
                </td>
                <td>
                  <Link className="patients-name" to={`/patients/${patient.id}`}>
                    {patient.fullName}
                  </Link>
                </td>
                <td className="patients-phone" dir="ltr">
                  {patient.phone}
                </td>
                <td>
                  <span className="patients-gender">
                    {patient.gender === 'Female'
                      ? t('female')
                      : patient.gender === 'Male'
                        ? t('male')
                        : t('notSpecified')}
                  </span>
                </td>
                <td>
                  <div className="patients-row-actions">
                    <Link to={`/patients/${patient.id}`}>
                      <UserRound size={13} aria-hidden="true" />
                      {t('open')}
                    </Link>
                    {auth.hasPermission('Patient_Edit_Basic') && (
                      <Link to={`/patients/${patient.id}?edit=1`}>
                        <Pencil size={13} aria-hidden="true" />
                        {t('edit')}
                      </Link>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}

        {result && (
          <TablePagination
            page={page}
            totalPages={totalPages}
            totalItems={totalCount}
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
            labels={{
              rowsPerPage: t('rowsPerPage'),
              previous: t('previous'),
              next: t('next'),
              page: t('page', { current: page, total: totalPages }),
              showing: t('showing', {
                first: firstRow,
                last: lastRow,
                total: totalCount,
              }),
            }}
          />
        )}
      </SectionPanel>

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
              onClick={() =>
                setDraft({
                  search: '',
                  gender: '',
                  sort: filters.sort,
                })
              }
            >
              {t('clearFilters')}
            </button>
            <button
              type="button"
              className="button primary"
              onClick={() => {
                setFilters(draft)
                setSearchInput(draft.search)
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
          <label htmlFor="patient-filter-search">
            {t('searchLabel')}
            <InputText
              id="patient-filter-search"
              className="auran-prime-field"
              value={draft.search}
              placeholder={t('searchPlaceholder')}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  search: event.target.value,
                }))
              }
            />
          </label>
          <label htmlFor="patient-filter-gender">
            {t('gender')}
            <Dropdown
              inputId="patient-filter-gender"
              className="auran-prime-field"
              panelClassName="auran-prime-panel"
              value={draft.gender}
              options={genderOptions}
              optionLabel="label"
              optionValue="value"
              filter
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  gender: event.value as PatientFilters['gender'],
                }))
              }
            />
          </label>
        </div>
      </FilterDialog>

      {showRegistration && (
        <PatientRegistrationDialog onClose={() => setShowRegistration(false)} />
      )}
    </main>
  )
}
