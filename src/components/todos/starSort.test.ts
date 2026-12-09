import { expect, it } from 'bun:test'
import { Todo } from '../db'
import { sortByStarPoints, starSort, StarRoleOrderMap } from './starSort'

function todo(id: string, starPoints?: number, starRole?: string): Todo {
	return { id, title: id, starPoints, starRole }
}

it('sorts by star points descending', () => {
	const map: StarRoleOrderMap = new Map()
	const result = starSort([todo('a', 1), todo('b', 8), todo('c', 3)], map)
	expect(result.map(item => item.id)).toEqual(['b', 'c', 'a'])
})

it('puts todos with no star points (undefined) last', () => {
	const map: StarRoleOrderMap = new Map()
	const result = starSort(
		[todo('no-points'), todo('has-points', 5), todo('also-no-points')],
		map,
	)
	expect(result.map(item => item.id)).toEqual([
		'has-points',
		'no-points',
		'also-no-points',
	])
})

it('puts todos with zero star points last', () => {
	const map: StarRoleOrderMap = new Map()
	const result = starSort([todo('zero', 0), todo('five', 5)], map)
	expect(result.map(item => item.id)).toEqual(['five', 'zero'])
})

it('resolves ties by star role order (lower order number wins)', () => {
	const map: StarRoleOrderMap = new Map([
		['role-1', 1],
		['role-2', 2],
	])
	const result = starSort(
		[todo('a', 3, 'role-2'), todo('b', 3, 'role-1')],
		map,
	)
	expect(result.map(item => item.id)).toEqual(['b', 'a'])
})

it('puts todo with no star role after those with one when tied on points', () => {
	const map: StarRoleOrderMap = new Map([['role-1', 1]])
	const result = starSort(
		[todo('no-role', 3), todo('with-role', 3, 'role-1')],
		map,
	)
	expect(result.map(item => item.id)).toEqual(['with-role', 'no-role'])
})

it('sorts no-points todos among themselves by star role order', () => {
	const map: StarRoleOrderMap = new Map([
		['role-1', 1],
		['role-2', 2],
	])
	const result = starSort(
		[todo('a', 0, 'role-2'), todo('b', undefined, 'role-1')],
		map,
	)
	expect(result.map(item => item.id)).toEqual(['b', 'a'])
})

it('does not mutate the input array in starSort', () => {
	const map: StarRoleOrderMap = new Map()
	const todos = [todo('a', 1), todo('b', 5)]
	const original = [...todos]
	starSort(todos, map)
	expect(todos).toEqual(original)
})

it('sortByStarPoints sorts by star points descending and puts zero or undefined points last', () => {
	const result = sortByStarPoints([
		todo('no-points'),
		todo('low', 1),
		todo('zero', 0),
		todo('high', 8),
		todo('mid', 3),
	])
	expect(result.map(item => item.id)).toEqual([
		'high',
		'mid',
		'low',
		'no-points',
		'zero',
	])
})

it('sortByStarPoints preserves input order on ties without sorting by star role', () => {
	const result = sortByStarPoints([
		todo('partner-tied', 5, 'role-partner'),
		todo('father-tied', 5, 'role-father'),
		todo('partner-none', undefined, 'role-partner'),
		todo('father-none', undefined, 'role-father'),
	])
	expect(result.map(item => item.id)).toEqual([
		'partner-tied',
		'father-tied',
		'partner-none',
		'father-none',
	])
})

it('sortByStarPoints does not mutate the input array', () => {
	const todos = [todo('a', 1), todo('b', 5)]
	const original = [...todos]
	expect(sortByStarPoints(todos).map(item => item.id)).toEqual(['b', 'a'])
	expect(todos).toEqual(original)
})

it('handles todos with unknown star role as lowest priority in a tie', () => {
	const map: StarRoleOrderMap = new Map([['role-1', 1]])
	const result = starSort(
		[
			todo('unknown-role', 5, 'role-unknown'),
			todo('known-role', 5, 'role-1'),
		],
		map,
	)
	expect(result.map(item => item.id)).toEqual(['known-role', 'unknown-role'])
})

it('preserves input order when both todos have roles absent from the map', () => {
	const map: StarRoleOrderMap = new Map()
	const result = starSort(
		[todo('a', 5, 'role-x'), todo('b', 5, 'role-y')],
		map,
	)
	expect(result.map(item => item.id)).toEqual(['a', 'b'])
})

it('returns empty array for empty input', () => {
	expect(starSort([], new Map())).toEqual([])
	expect(sortByStarPoints([])).toEqual([])
})

it('treats negative or non-finite star points as zero without corrupting sort order', () => {
	const candidates = [
		todo('nan-points', Number.NaN),
		todo('negative-points', -3),
		todo('valid-points', 3),
	]
	expect(sortByStarPoints(candidates).map(item => item.id)).toEqual([
		'valid-points',
		'nan-points',
		'negative-points',
	])
	expect(starSort(candidates, new Map()).map(item => item.id)).toEqual([
		'valid-points',
		'nan-points',
		'negative-points',
	])
})
