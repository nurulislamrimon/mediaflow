/** Returns a copy of `ids` with `id` moved to `toIndex` (clamped). */
export function moveItem(ids: readonly string[], id: string, toIndex: number): string[] {
  const from = ids.indexOf(id)
  if (from === -1) return [...ids]
  const next = ids.filter((x) => x !== id)
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, id)
  return next
}
