import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { clinicDate } from './demo-plan.mjs'

const codes = ['WAITING', 'WITH_DOCTOR', 'WAITING_DROPS', 'READY_RECHECK', 'EXIT']
const statuses = codes.map((code) => ({ id: code, code, name: code, color: '#3b82f6' }))
const transitions = [
  ['WAITING', 'EXIT'], ['WAITING', 'WITH_DOCTOR'], ['WAITING', 'WAITING_DROPS'],
  ['WAITING', 'READY_RECHECK'], ['WITH_DOCTOR', 'EXIT'],
  ['WITH_DOCTOR', 'READY_RECHECK'], ['WAITING_DROPS', 'READY_RECHECK'],
  ['READY_RECHECK', 'EXIT'],
].map(([fromStatusId, toStatusId]) => ({ fromStatusId, toStatusId }))

function runSeed(port) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/seed-local-demo.mjs', '--confirm-local'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        AURAN_DEMO_API_BASE: `http://127.0.0.1:${port}/api`,
        AURAN_DEMO_EMAIL: 'demo@example.invalid',
        AURAN_DEMO_PASSWORD: 'mock-only',
      },
      windowsHide: true,
    })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => { output += chunk })
    child.on('error', reject)
    child.on('close', (code) => code === 0 ? resolve(output) : reject(new Error(output)))
  })
}

test('seed can run twice against a disposable mock without duplicates', async () => {
  const patients = []
  const visits = []
  const queue = []
  const followUps = []
  const doctors = [1, 2, 3].map((number) => ({
    id: `doctor-${number}`,
    email: `demo.doctor.0${number}@example.invalid`,
  }))
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost')
    const path = url.pathname.replace(/^\/api/, '')
    let payload = {}
    if (request.method !== 'GET') {
      let raw = ''
      for await (const chunk of request) raw += chunk
      payload = raw ? JSON.parse(raw) : {}
    }
    let data
    if (path === '/auth/login') data = { accessToken: 'mock-token' }
    else if (path === '/users') data = doctors
    else if (path === '/workflow-config') data = { statuses, transitions }
    else if (path === '/patients' && request.method === 'GET') {
      data = { data: patients.filter((item) => item.fullName.includes(url.searchParams.get('search') ?? '')) }
    } else if (path === '/patients' && request.method === 'POST') {
      data = { ...payload, id: `patient-${patients.length + 1}` }
      patients.push(data)
    } else if (path === '/visits/history') {
      data = { visits: { data: visits.filter((item) => item.patientId === url.searchParams.get('patientId')).reverse() } }
    } else if (path === '/visits/start') {
      data = { ...payload, id: `visit-${visits.length + 1}`, entryAtUtc: new Date().toISOString(), documentationStatus: 'NotStarted' }
      visits.push(data)
      queue.push({ queueEntryId: `queue-${queue.length + 1}`, visitId: data.id, patientId: data.patientId,
        patientName: patients.find((item) => item.id === data.patientId).fullName,
        workflowStatusId: 'WAITING', entryAtUtc: data.entryAtUtc, exitAtUtc: null })
    } else if (path === '/queue' && request.method === 'GET') {
      data = queue.filter((item) => !item.exitAtUtc)
    } else if (path === '/queue/move') {
      const entry = queue.find((item) => item.queueEntryId === payload.queueEntryId)
      entry.workflowStatusId = payload.toWorkflowStatusId
      if (entry.workflowStatusId === 'EXIT') entry.exitAtUtc = new Date().toISOString()
      data = entry
    } else if (path === '/clinical-sessions/start' || path === '/clinical-sessions/end') {
      const visit = visits.find((item) => item.id === payload.visitId)
      visit.documentationStatus = path.endsWith('/end') ? 'Pending' : 'Draft'
      data = visit
    } else if (path === '/reporting/dashboard') {
      data = { localDate: clinicDate(Date.now()) }
    } else if (path === '/follow-ups' && request.method === 'GET') {
      data = followUps
    } else if (path === '/follow-ups' && request.method === 'POST') {
      data = payload
      followUps.push(data)
    } else {
      response.writeHead(404, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ status: false, message: path }))
      return
    }
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ status: true, data }))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const port = server.address().port
    await runSeed(port)
    assert.equal(patients.length, 40)
    assert.equal(visits.length, 40)
    const followUpCount = followUps.length
    await runSeed(port)
    assert.equal(patients.length, 40)
    assert.equal(visits.length, 40)
    assert.equal(followUps.length, followUpCount)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
