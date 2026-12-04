interface ReportBrandHeaderProps {
  reportName: string
  filters: string
  clinicName: string
  clinicLogoUrl?: string | null
}

export function ReportBrandHeader({
  reportName,
  filters,
  clinicName,
  clinicLogoUrl,
}: ReportBrandHeaderProps) {
  return (
    <div className="report-document-header">
      <div className="report-auran-logo" aria-label="Auran">
        <span aria-hidden="true">A</span>
        <strong>AURAN</strong>
      </div>
      <div className="report-document-title">
        <h2>{reportName}</h2>
        <p>{filters}</p>
      </div>
      <div className="report-clinic-logo">
        {clinicLogoUrl ? (
          <img src={clinicLogoUrl} alt={clinicName} />
        ) : (
          <span aria-hidden="true">✚</span>
        )}
        <strong>{clinicName}</strong>
      </div>
    </div>
  )
}
