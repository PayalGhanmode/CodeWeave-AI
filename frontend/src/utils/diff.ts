/** Counts added and removed lines using the longest common subsequence. */
export function countChanges(before: string, after: string) {
  const a = before ? before.split('\n') : []
  const b = after ? after.split('\n') : []
  let previous = new Array<number>(b.length + 1).fill(0)
  for (const line of a) {
    const current = [0]
    b.forEach((other, j) => {
      current.push(line === other ? (previous[j] ?? 0) + 1 : Math.max(previous[j + 1] ?? 0, current[j] ?? 0))
    })
    previous = current
  }
  const shared = previous[b.length] ?? 0
  return { additions: b.length - shared, deletions: a.length - shared }
}
