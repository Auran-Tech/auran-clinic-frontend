import type { ExcelColumn } from './reportExcelDownload'

function csvCell(value: unknown): string {
  let text = String(value ?? '')
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replaceAll('"', '""')}"`
}

export function createReportCsv(
  columns: ExcelColumn[],
  rows: Record<string, unknown>[],
): string {
  return `\uFEFF${[
    columns.map((column) => csvCell(column.label)),
    ...rows.map((row) => columns.map((column) => csvCell(row[column.key]))),
  ]
    .map((cells) => cells.join(','))
    .join('\r\n')}`
}

export function downloadReportCsv(
  fileName: string,
  columns: ExcelColumn[],
  rows: Record<string, unknown>[],
) {
  const url = URL.createObjectURL(
    new Blob([createReportCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }),
  )
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    URL.revokeObjectURL(url)
  }
}
