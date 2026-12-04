export type ReportId = 'visits' | 'patients' | 'queue' | 'doctors'

export interface ReportStatistic {
  key: string
  labelKey: string
  value: number
  matches: (row: Record<string, unknown>) => boolean
}

export function reportStatistics(
  report: ReportId,
  rows: Record<string, unknown>[],
): ReportStatistic[] {
  const definitions: Omit<ReportStatistic, 'value'>[] = [
    { key: 'all', labelKey: 'statTotal', matches: () => true },
  ]

  switch (report) {
    case 'visits':
      definitions.push(
        {
          key: 'completed',
          labelKey: 'statCompletedVisits',
          matches: (row) => row.visitStatus === 'Completed',
        },
        {
          key: 'pending',
          labelKey: 'statPendingDocs',
          matches: (row) =>
            row.documentationStatus === 'Pending' || row.documentationStatus === 'Draft',
        },
      )
      break
    case 'patients':
      definitions.push(
        {
          key: 'female',
          labelKey: 'statFemale',
          matches: (row) => row.gender === 'Female',
        },
        { key: 'male', labelKey: 'statMale', matches: (row) => row.gender === 'Male' },
      )
      break
    case 'queue':
      definitions.push(
        { key: 'active', labelKey: 'statActive', matches: (row) => !row.exitAtUtc },
        {
          key: 'exited',
          labelKey: 'statExited',
          matches: (row) => Boolean(row.exitAtUtc),
        },
      )
      break
    case 'doctors':
      definitions.push(
        {
          key: 'visits',
          labelKey: 'statVisits',
          matches: (row) => Number(row.totalVisits) > 0,
        },
        {
          key: 'pending',
          labelKey: 'statDoctorsPending',
          matches: (row) => Number(row.pendingDocs) > 0,
        },
      )
      break
  }

  return definitions.map((definition) => ({
    ...definition,
    value: rows.filter(definition.matches).length,
  }))
}
