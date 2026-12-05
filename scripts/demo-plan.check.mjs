import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { clinicDate, shouldStartVisit, staleDemoEntries, exitPath } from './demo-plan.mjs'

test('one visit per clinic day even across UTC midnight and repeat runs', () => {
  const day = '2026-10-25'
  assert.equal(clinicDate('2026-10-24T22:30:00Z'), day)
  assert.equal(clinicDate('2026-10-24T22:30:00'), day)
  assert.equal(shouldStartVisit([], day), true)
  const afterFirstRun = [{ entryAtUtc: '2026-10-24T22:30:00Z' }]
  assert.equal(shouldStartVisit(afterFirstRun, day), false)
  assert.equal(shouldStartVisit(afterFirstRun, '2026-10-26'), true)
})

test('only prior-day synthetic open entries are retired', () => {
  const entries = [
    { patientId: 'demo', entryAtUtc: '2026-10-23T10:00:00Z', exitAtUtc: null },
    { patientId: 'demo', entryAtUtc: '2026-10-24T22:30:00Z', exitAtUtc: null },
    { patientId: 'real', entryAtUtc: '2026-10-23T10:00:00Z', exitAtUtc: null },
    { patientId: 'demo', entryAtUtc: '2026-10-23T10:00:00Z', exitAtUtc: '2026-10-23T11:00:00Z' },
  ]
  assert.deepEqual(staleDemoEntries(entries, new Set(['demo']), '2026-10-25'), [entries[0]])
})

test('exit path follows configured transitions without inventing a move', () => {
  const transitions = [
    { fromStatusId: 'drops', toStatusId: 'ready' },
    { fromStatusId: 'ready', toStatusId: 'exit' },
  ]
  assert.deepEqual(exitPath('drops', 'exit', transitions), ['ready', 'exit'])
  assert.equal(exitPath('isolated', 'exit', transitions), null)
})
