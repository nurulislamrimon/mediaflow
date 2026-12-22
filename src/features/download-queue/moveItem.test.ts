import { expect, it } from 'vitest'
import { moveItem } from './moveItem'

it('moves an item within the queue', () => {
  expect(moveItem(['a', 'b', 'c', 'd'], 'a', 2)).toEqual(['b', 'c', 'a', 'd'])
  expect(moveItem(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
  expect(moveItem(['a', 'b', 'c'], 'b', 99)).toEqual(['a', 'c', 'b'])
  expect(moveItem(['a', 'b'], 'zz', 0)).toEqual(['a', 'b'])
})
