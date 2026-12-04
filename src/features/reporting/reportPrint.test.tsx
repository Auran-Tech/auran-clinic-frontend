// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '../../i18n'
import { ReportingPage } from './ReportingPage'

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  print: vi.fn(),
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
vi.mock('./api', () => ({
  getVisitReport: vi.fn(),
  getReportBranding: vi.fn(),
  exportVisitReport: vi.fn(),
  exportVisitReportXlsx: vi.fn(),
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

afterEach(() => {
  cleanup()
  mocks.permissions.clear()
  vi.unstubAllGlobals()
})

function openVisitPreview() {
  fireEvent.click(screen.getByRole('button', { name: /Visit report/ }))
  expect(screen.getByRole('dialog', { name: /Filters · Visit report/ })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Export' }))
  expect(screen.getByRole('dialog', { name: /Preview · Visit report/ })).toBeTruthy()
}

describe('report print permissions', () => {
  it('keeps export actions hidden for Reports_View-only users', () => {
    mocks.permissions.add('Reports_View')
    render(
      <MemoryRouter>
        <ReportingPage />
      </MemoryRouter>,
    )
    openVisitPreview()
    expect(screen.queryByRole('button', { name: 'Print / Save PDF' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull()
  })

  it('prints only after an authorized user opens the preview', async () => {
    mocks.permissions.add('Reports_View')
    mocks.permissions.add('Reports_Export')
    vi.stubGlobal('print', mocks.print)
    render(
      <MemoryRouter>
        <ReportingPage />
      </MemoryRouter>,
    )
    expect(mocks.print).not.toHaveBeenCalled()
    openVisitPreview()
    fireEvent.click(screen.getByRole('button', { name: 'Print / Save PDF' }))
    await waitFor(() => expect(mocks.print).toHaveBeenCalledTimes(1))
  })
})
