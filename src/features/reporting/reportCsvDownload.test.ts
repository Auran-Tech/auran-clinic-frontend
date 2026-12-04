import { describe, expect, it } from 'vitest'
import { createReportCsv } from './reportCsvDownload'

describe('report CSV', () => {
  it('quotes patient text and neutralizes spreadsheet formulas', () => {
    const csv = createReportCsv(
      [{ key: 'name', label: 'Patient' }],
      [{ name: ' =HYPERLINK("https://example.invalid")' }],
    )

    expect(csv).toContain('"\' =HYPERLINK(""https://example.invalid"")"')
    expect(csv.startsWith('\uFEFF')).toBe(true)
  })
})
