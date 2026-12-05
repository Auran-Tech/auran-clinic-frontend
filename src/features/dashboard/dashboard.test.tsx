// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'
import '../../i18n'

const mocks = vi.hoisted(() => ({
  permissions: new Set<string>(),
  getDashboardSummary: vi.fn(),
  getActiveQueue: vi.fn(),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    hasPermission: (permission: string) => mocks.permissions.has(permission),
    signOut: vi.fn(),
  }),
}))

vi.mock('../reporting/api', () => ({
  getDashboardSummary: mocks.getDashboardSummary,
}))
vi.mock('../queue/api', () => ({ getActiveQueue: mocks.getActiveQueue }))

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('DashboardPage permissions', () => {
  afterEach(() => cleanup())
  beforeEach(() => {
    mocks.permissions.clear()
    mocks.getDashboardSummary.mockReset()
    mocks.getActiveQueue.mockReset()
    mocks.getActiveQueue.mockResolvedValue([])
    mocks.getDashboardSummary.mockResolvedValue({
      localDate: '2026-10-15',
      totalPatients: 10,
      visitsToday: 3,
      activeQueue: 2,
      completedVisitsToday: 1,
      completedVisitsStartedToday: 1,
      pendingDocumentation: 1,
      followUpsToday: 4,
      overdueFollowUps: 2,
      weeklyVisits: [
        { localDate: '2026-10-09', count: 1 },
        { localDate: '2026-10-10', count: 2 },
        { localDate: '2026-10-11', count: 0 },
        { localDate: '2026-10-12', count: 1 },
        { localDate: '2026-10-13', count: 2 },
        { localDate: '2026-10-14', count: 1 },
        { localDate: '2026-10-15', count: 3 },
      ],
    })
  })

  it('does not request clinical summary without Reports_View', () => {
    renderPage()
    expect(screen.getByRole('alert').textContent).toContain('do not have permission')
    expect(mocks.getDashboardSummary).not.toHaveBeenCalled()
  })

  it('shows visit widgets only with visit read permission', async () => {
    mocks.permissions.add('Reports_View')
    mocks.permissions.add('Visit_View')
    renderPage()
    expect(await screen.findByText('Visits today')).toBeTruthy()
    expect(screen.getByText('Visit trend')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open visits' }).getAttribute('href')).toBe(
      '/visits',
    )
    expect(screen.queryByRole('link', { name: /Active queue/ })).toBeNull()
    expect(screen.queryByText('Follow-ups today')).toBeNull()
    expect(mocks.getActiveQueue).not.toHaveBeenCalled()
    expect(
      screen.getByRole('link', { name: 'Completed documentation' }).getAttribute('href'),
    ).toBe('/visits?documentationStatus=Completed')
  })

  it('uses the same visit cohort for the completion percentage', async () => {
    mocks.permissions.add('Reports_View')
    mocks.permissions.add('Visit_View')
    mocks.getDashboardSummary.mockResolvedValueOnce({
      localDate: '2026-10-15',
      totalPatients: 10,
      visitsToday: 4,
      activeQueue: 0,
      completedVisitsToday: 5,
      completedVisitsStartedToday: 2,
      pendingDocumentation: 0,
      followUpsToday: 0,
      overdueFollowUps: 0,
      weeklyVisits: [],
    })

    renderPage()
    const card = await screen.findByRole('link', { name: /Visits today/ })
    expect(card.textContent).toContain('4')
    expect(card.textContent).toContain('50%')
    expect(card.textContent).toContain('of 4 visits started today')
    expect(card.textContent).not.toContain('125%')
  })

  it('requests the selected trend period without leaving the dashboard', async () => {
    mocks.permissions.add('Reports_View')
    mocks.permissions.add('Visit_View')
    renderPage()

    await waitFor(() =>
      expect(mocks.getDashboardSummary).toHaveBeenCalledWith(
        'Month',
        undefined,
        undefined,
      ),
    )

    expect(await screen.findByRole('button', { name: '7 days' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '30 days' }))
    await waitFor(() =>
      expect(mocks.getDashboardSummary).toHaveBeenCalledWith(
        'Month',
        undefined,
        undefined,
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: '12 months' }))
    await waitFor(() =>
      expect(mocks.getDashboardSummary).toHaveBeenCalledWith(
        'Year',
        undefined,
        undefined,
      ),
    )
  })

  it('shows the queue metric only when Queue_View is granted', async () => {
    mocks.permissions.add('Reports_View')
    mocks.permissions.add('Queue_View')
    renderPage()
    expect(await screen.findByRole('link', { name: /Active queue/ })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Visits today/ })).toBeNull()
    expect(screen.getByText('Queue distribution')).toBeTruthy()
  })

  it('shows real queue stages and current arrivals when queue access is granted', async () => {
    mocks.permissions.add('Reports_View')
    mocks.permissions.add('Queue_View')
    mocks.getActiveQueue.mockResolvedValue([
      {
        queueEntryId: 'entry-1',
        patientId: 'patient-1',
        patientName: 'Demo Patient',
        patientNumber: 'PT-1',
        doctorId: 'doctor-1',
        doctorName: 'Demo Doctor',
        workflowStatusId: 'waiting',
        workflowStatusName: 'Waiting',
        workflowStatusColor: '#3b82f6',
        entryAtUtc: '2026-10-15T10:00:00Z',
      },
    ])
    renderPage()
    expect(await screen.findByText(/Demo Patient/)).toBeTruthy()
    expect(screen.getByText('Demo Doctor')).toBeTruthy()
    expect(screen.getByText('Queue distribution')).toBeTruthy()
    expect(screen.getByText('Demo Doctor').closest('a')?.getAttribute('href')).toBe(
      '/queue?doctorId=doctor-1&view=list',
    )
  })
})
