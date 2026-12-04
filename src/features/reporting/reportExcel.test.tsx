// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../i18n'
import { ReportingPage } from './ReportingPage'

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  exportExcel: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ hasPermission: (name: string) => mocks.permissions.has(name) }),
}))
vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data:
      queryKey[0] === 'report-preview'
        ? {
            rows: [{ visitId: 'v1', patientId: 'p1', patientName: 'Demo Patient' }],
            totalCount: 1,
          }
        : [],
    isFetching: false,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))
vi.mock('primereact/dialog', () => ({
  Dialog: ({
    visible,
    header,
    children,
  }: {
    visible: boolean
    header: string
    children: React.ReactNode
  }) =>
    visible ? (
      <div role="dialog" aria-label={header}>
        {children}
      </div>
    ) : null,
}))
vi.mock('../employees/api', () => ({ getEmployees: vi.fn() }))
vi.mock('../../components/shared/fields/DateField', () => ({
  DateField: ({
    ariaLabel,
    value,
    onChange,
  }: {
    ariaLabel: string
    value: string
    onChange: (value: string) => void
  }) => (
    <input
      type="date"
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}))
vi.mock('./reportExcelDownload', () => ({ downloadReportExcel: mocks.exportExcel }))
vi.mock('./api', () => ({
  getVisitReport: vi.fn(),
  getReportBranding: vi.fn(),
  exportVisitReport: vi.fn(),
  exportVisitReportXlsx: mocks.exportExcel,
}))
vi.mock('./patientReportApi', () => ({
  getPatientReport: vi.fn(),
  exportPatientReportCsv: vi.fn(),
}))
vi.mock('./queueReportApi', () => ({
  getQueueReport: vi.fn(),
  exportQueueReportCsv: vi.fn(),
}))
vi.mock('./doctorActivityApi', () => ({
  getDoctorActivity: vi.fn(),
  exportDoctorActivityCsv: vi.fn(),
}))

beforeEach(() => {
  mocks.permissions.clear()
  mocks.exportExcel.mockClear()
})
afterEach(cleanup)

describe('report preview and Excel export', () => {
  it('opens filters from a report row and then shows a preview', () => {
    mocks.permissions.add('Reports_View')
    render(
      <MemoryRouter>
        <ReportingPage />
      </MemoryRouter>,
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Patients report/ }))
    expect(screen.getByRole('dialog', { name: /Filters · Patients report/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    expect(screen.getByRole('dialog', { name: /Preview · Patients report/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Export Excel (.xlsx)' })).toBeNull()
  })

  it('exports visits with the filters applied to the preview', async () => {
    mocks.permissions.add('Reports_View')
    mocks.permissions.add('Reports_Export')
    render(
      <MemoryRouter>
        <ReportingPage />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: /Visit report/ }))
    fireEvent.change(screen.getByLabelText('From date'), {
      target: { value: '2026-10-01' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Export' }))
    fireEvent.click(screen.getByRole('button', { name: 'Export Excel (.xlsx)' }))
    await waitFor(() =>
      expect(mocks.exportExcel).toHaveBeenCalledWith(
        expect.stringContaining('2026-10-01'),
        expect.any(Array),
        expect.any(Array),
        expect.objectContaining({
          filters: expect.arrayContaining([
            expect.objectContaining({ label: 'From date', value: '2026-10-01' }),
          ]),
        }),
      ),
    )
  })
})
