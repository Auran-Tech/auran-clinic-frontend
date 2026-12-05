export function clinicDate(timestamp, timeZone = 'Africa/Cairo') {
  const normalized = typeof timestamp === 'string' && timestamp && !/(?:Z|[+-]\d\d:\d\d)$/i.test(timestamp)
    ? `${timestamp}Z`
    : timestamp
  const value = new Date(normalized)
  if (!Number.isFinite(value.getTime())) return null
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(value)
}

export function shouldStartVisit(visits, localDate) {
  return !visits.some((visit) =>
    clinicDate(visit.entryAtUtc) === localDate,
  )
}

export function staleDemoEntries(entries, demoPatientIds, localDate) {
  return entries.filter((entry) =>
    demoPatientIds.has(entry.patientId) &&
    !entry.exitAtUtc &&
    clinicDate(entry.entryAtUtc) !== localDate,
  )
}

export function exitPath(statusId, exitId, transitions) {
  const queue = [[statusId]]
  const seen = new Set([statusId])
  while (queue.length) {
    const path = queue.shift()
    const last = path.at(-1)
    if (last === exitId) return path.slice(1)
    for (const transition of transitions) {
      if (transition.fromStatusId !== last || seen.has(transition.toStatusId)) continue
      seen.add(transition.toStatusId)
      queue.push([...path, transition.toStatusId])
    }
  }
  return null
}
