import { expect, test } from 'vitest'
import type { Commit } from '@/types/workspace'
import { completeSince, countPerDay } from '@/utils/activity'
import { buildTree } from '@/utils/file-tree'

const day = (date: number, hour = 12) => new Date(2026, 4, date, hour).getTime()
const commit = (at: number): Commit => ({ sha: String(at), message: '', author: 'Ada', avatarUrl: '', at, url: '' })

test('days without anything still count', () => {
  const rows = countPerDay([day(3), day(3, 23), day(1), day(20)], 3, day(3))
  expect(rows.map(({ count }) => count)).toEqual([1, 0, 2])
})

test('days that GitHub only partly returned are left out', () => {
  const short = [commit(day(1))]
  const cutOff = Array.from({ length: 100 }, (_, index) => commit(day(10, 0) + index * 60_000))
  expect(completeSince([short])).toBe(0)
  expect(completeSince([short, cutOff])).toBe(day(11, 0))
})

test('paths become folders first, then files, by name', () => {
  const tree = buildTree(['b.py', 'src/deep/z.py', 'a.py', 'src/a.py'])
  expect(tree.map(({ name }) => name)).toEqual(['src', 'a.py', 'b.py'])
  expect(tree[0]?.children?.map(({ path }) => path)).toEqual(['src/deep', 'src/a.py'])
})
