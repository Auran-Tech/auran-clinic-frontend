export type DashboardTrendPeriod = 'Week' | 'Month' | 'Year'

export interface DashboardSummary {
  localDate: string
  totalPatients: number
  visitsToday: number
  activeQueue: number
  completedVisitsToday: number
  completedVisitsStartedToday: number
  pendingDocumentation: number
  followUpsToday: number
  overdueFollowUps: number
  weeklyVisits: { localDate: string; count: number }[]
  trendVisits: { localDate: string; count: number }[]
  trendCompletedDocumentation: { localDate: string; count: number }[]
  trendFromDate: string
  trendToDate: string
  trendIsMonthly: boolean
}

export interface VisitReportRow {
  visitId: string
  patientId: string
  patientNumber: string
  patientName: string
  doctorId: string
  doctorName: string
  visitStatus: string
  documentationStatus: string
  entryAtUtc: string
  completedAtUtc?: string | null
  exitAtUtc?: string | null
  diagnosis?: string | null
  treatmentPlan?: string | null
}

export interface VisitReport {
  fromDate?: string | null
  toDate?: string | null
  totalCount: number
  rows: VisitReportRow[]
}

export interface VisitReportQuery {
  fromDate?: string
  toDate?: string
  doctorId?: string
  visitStatus?: string
  documentationStatus?: string
}
