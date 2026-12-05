import { describe, expect, it } from 'vitest'
import { waitingMinutes } from './waitTime'

describe('queue waiting time', () => {
  it('treats API timestamps without an offset as UTC', () => {
    expect(waitingMinutes('2026-10-24T10:00:00', null, Date.parse('2026-10-24T10:20:00Z'))).toBe(20)
  })

  it('handles zero, future, and missing arrival times', () => {
    const now = Date.parse('2026-10-24T10:00:00Z')
    expect(waitingMinutes('2026-10-24T10:00:00Z', null, now)).toBe(0)
    expect(waitingMinutes('2026-10-24T10:05:00Z', null, now)).toBe(0)
    expect(waitingMinutes('', null, now)).toBe(0)
  })

  it('stops counting after exit and supports offsets across midnight', () => {
    const now = Date.parse('2026-10-25T10:00:00Z')
    expect(waitingMinutes('2026-10-24T01:45:00+02:00', '2026-10-24T00:05:00Z', now)).toBe(20)
  })

  it('reports a stale active entry honestly until it is closed', () => {
    const now = Date.parse('2026-10-25T10:00:00Z')
    expect(waitingMinutes('2026-10-24T10:00:00Z', null, now)).toBe(1440)
  })
})
