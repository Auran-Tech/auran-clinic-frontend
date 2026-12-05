/** API DateTime values without an explicit offset represent UTC. */
export function parseUtcTimestamp(value: string): number | null {
  if (!value) return null
  const normalized = /(?:Z|[+-]\d\d:\d\d)$/i.test(value) ? value : `${value}Z`
  const timestamp = Date.parse(normalized)
  return Number.isFinite(timestamp) ? timestamp : null
}

export function waitingMinutes(
  entryAtUtc: string,
  exitAtUtc?: string | null,
  now = Date.now(),
): number {
  const arrival = parseUtcTimestamp(entryAtUtc)
  if (arrival === null) return 0
  const departure = exitAtUtc ? parseUtcTimestamp(exitAtUtc) ?? now : now
  return Math.max(0, Math.floor((departure - arrival) / 60_000))
}
