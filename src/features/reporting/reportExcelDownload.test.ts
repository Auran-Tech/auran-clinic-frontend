import { describe, expect, it } from 'vitest'
import { strFromU8, unzipSync } from 'fflate'
import { createReportXlsx } from './reportExcelDownload'

describe('report XLSX', () => {
  it('writes a valid workbook package and keeps patient text out of formulas', () => {
    const files = unzipSync(
      createReportXlsx(
        [
          { key: 'name', label: 'Patient' },
          { key: 'count', label: 'Visits' },
        ],
        [{ name: '=HYPERLINK("https://example.invalid") & <A>', count: 3 }],
        {
          reportName: 'Visit report',
          filters: [{ label: 'From date', value: '2026-10-01' }],
          statistics: [{ label: 'Total records', value: 1 }],
        },
      ),
    )

    expect(Object.keys(files)).toContain('[Content_Types].xml')
    expect(Object.keys(files)).toContain('xl/workbook.xml')
    expect(Object.keys(files)).toContain('xl/worksheets/sheet2.xml')
    const workbook = strFromU8(files['xl/workbook.xml'])
    expect(workbook).toContain('name="Data"')
    expect(workbook).toContain('name="Summary"')
    const summary = strFromU8(files['xl/worksheets/sheet2.xml'])
    expect(summary).toContain('Visit report')
    expect(summary).toContain('2026-10-01')
    expect(summary).toContain('Total records')
    const worksheet = strFromU8(files['xl/worksheets/sheet1.xml'])
    expect(worksheet).toContain('t="inlineStr"')
    expect(worksheet).toContain(
      '=HYPERLINK(&quot;https://example.invalid&quot;) &amp; &lt;A&gt;',
    )
    expect(worksheet).toContain('<c r="B2" t="n"><v>3</v></c>')
    expect(worksheet).not.toContain('<f>')
  })
})
