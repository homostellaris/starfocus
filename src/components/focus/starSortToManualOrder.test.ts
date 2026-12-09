import { afterEach, expect, it, setSystemTime } from 'bun:test'
import { TodayOrder, Todo, WayfinderOrder } from '../db'
import { StarRoleOrderMap } from '../todos/starSort'
import {
	computeVisibleTodayStarSortUpdates,
	computeVisibleWayfinderStarSortUpdates,
} from './starSortToManualOrder'

function todo(id: string, starPoints?: number, starRole?: string): Todo {
	return { id, title: id, starPoints, starRole }
}

const noFilter = () => true
const emptyMap: StarRoleOrderMap = new Map()

it('reorders all todos by star sort when all are visible', () => {
	const entries: WayfinderOrder[] = [
		{ todoId: 'a', order: 'n' },
		{ todoId: 'b', order: 'z' },
	]
	const todos = [todo('a', 1), todo('b', 3)]

	const result = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'',
		noFilter,
	)

	expect(result.map(r => r.todoId)).toEqual(['b', 'a'])
	expect(result.map(r => r.order)).toEqual(['n', 'z'])
})

it('only reorders visible todos, leaving non-visible out of the result', () => {
	const entries: WayfinderOrder[] = [
		{ todoId: 'a', order: 'n' },
		{ todoId: 'b', order: 't' },
		{ todoId: 'c', order: 'z' },
	]
	const todos = [
		todo('a', 1, 'roleX'),
		todo('b', 3, 'roleY'),
		todo('c', 5, 'roleX'),
	]
	const onlyRoleX = (t: Todo) => t.starRole === 'roleX'

	const result = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'',
		onlyRoleX,
	)

	expect(result.map(r => r.todoId)).toEqual(['c', 'a'])
	expect(result.map(r => r.order)).toEqual(['n', 'z'])
})

it('assigns visible slots (not new strings) to sorted todos', () => {
	const entries: WayfinderOrder[] = [
		{ todoId: 'low', order: 'aaa' },
		{ todoId: 'high', order: 'zzz' },
	]
	const todos = [todo('low', 1), todo('high', 9)]

	const result = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'',
		noFilter,
	)

	expect(result[0]).toMatchObject({ todoId: 'high', order: 'aaa' })
	expect(result[1]).toMatchObject({ todoId: 'low', order: 'zzz' })
})

it('preserves snoozedUntil with its todo when slots are redistributed', () => {
	const snoozedDate = new Date('2026-04-01')
	const entries: WayfinderOrder[] = [
		{ todoId: 'a', order: 'n', snoozedUntil: snoozedDate },
		{ todoId: 'b', order: 'z' },
	]
	const todos = [todo('a', 1), todo('b', 5)]

	const result = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'',
		noFilter,
	)

	const aResult = result.find(r => r.todoId === 'a')
	const bResult = result.find(r => r.todoId === 'b')
	expect(aResult?.snoozedUntil).toEqual(snoozedDate)
	expect(bResult?.snoozedUntil).toBeUndefined()
})

it('redistributes todayOrder slots among Today items without returning wayfinder entries', () => {
	const todayEntries: TodayOrder[] = [
		{
			todoId: 'today-low',
			pickedDate: '2026-11-29',
			todayOrder: 'd',
		},
		{
			todoId: 'yesterday-high',
			pickedDate: '2026-11-28',
			todayOrder: 'm',
		},
		{
			todoId: 'today-high',
			pickedDate: '2026-11-29',
			todayOrder: 't',
		},
	]
	const wayfinderEntries: Array<WayfinderOrder | undefined> = [
		{ todoId: 'today-low', order: 'role-a' },
		{ todoId: 'yesterday-high', order: 'role-b' },
		{ todoId: 'today-high', order: 'role-c' },
	]
	const todos = [
		todo('today-low', 1),
		todo('yesterday-high', 9),
		todo('today-high', 5),
	]

	const result = computeVisibleTodayStarSortUpdates(
		todayEntries,
		wayfinderEntries,
		todos,
		emptyMap,
		'2026-11-29',
	)

	expect(result).toEqual([
		{
			todoId: 'today-high',
			pickedDate: '2026-11-29',
			todayOrder: 'd',
		},
		{
			todoId: 'today-low',
			pickedDate: '2026-11-29',
			todayOrder: 't',
		},
	])
})

it('includes todos matching a non-empty query across all star roles', () => {
	const entries: WayfinderOrder[] = [
		{ todoId: 'alpha-low', order: 'a' },
		{ todoId: 'alpha-high', order: 'z' },
	]
	const todos = [
		todo('alpha-low', 1, 'role-a'),
		todo('alpha-high', 8, 'role-b'),
	]
	const onlyRoleA = (item: Todo) => item.starRole === 'role-a'

	const result = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'alpha',
		onlyRoleA,
	)

	expect(result.map(entry => entry.todoId)).toEqual([
		'alpha-high',
		'alpha-low',
	])
	expect(result.map(entry => entry.order)).toEqual(['a', 'z'])
})

it('excludes snoozed todos from wayfinder and today updates when there is no query', () => {
	setSystemTime(new Date('2026-04-10'))

	const entries: WayfinderOrder[] = [
		{ todoId: 'active', order: 'n' },
		{ todoId: 'snoozed', order: 't', snoozedUntil: new Date('2026-04-15') },
		{ todoId: 'also-active', order: 'z' },
	]
	const todos = [todo('active', 1), todo('snoozed', 9), todo('also-active', 5)]

	const wayfinderResult = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'',
		noFilter,
	)

	expect(wayfinderResult.map(r => r.todoId)).toEqual(['also-active', 'active'])
	expect(wayfinderResult.map(r => r.order)).toEqual(['n', 'z'])

	const todayEntries: TodayOrder[] = [
		{ todoId: 'active', pickedDate: '2026-04-10', todayOrder: 'd' },
		{ todoId: 'snoozed', pickedDate: '2026-04-10', todayOrder: 'm' },
		{ todoId: 'also-active', pickedDate: '2026-04-10', todayOrder: 't' },
	]
	const todayResult = computeVisibleTodayStarSortUpdates(
		todayEntries,
		entries,
		todos,
		emptyMap,
		'2026-04-10',
	)
	expect(todayResult.map(r => r.todoId)).toEqual(['also-active', 'active'])
	expect(todayResult.map(r => r.todayOrder)).toEqual(['d', 't'])
})

afterEach(() => setSystemTime())

it('returns empty array when there are no entries', () => {
	const result = computeVisibleWayfinderStarSortUpdates(
		[],
		[],
		emptyMap,
		'',
		noFilter,
	)

	expect(result).toEqual([])
})

it('returns empty array when no todos match the filter', () => {
	const entries: WayfinderOrder[] = [{ todoId: 'a', order: 'n' }]
	const todos = [todo('a', 5, 'roleX')]
	const noneMatch = () => false

	const result = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'',
		noneMatch,
	)

	expect(result).toEqual([])
})

it('returns single todo unchanged when it is the only visible one', () => {
	const entries: WayfinderOrder[] = [{ todoId: 'a', order: 'n' }]
	const todos = [todo('a', 5)]

	const result = computeVisibleWayfinderStarSortUpdates(
		entries,
		todos,
		emptyMap,
		'',
		noFilter,
	)

	expect(result).toEqual([{ todoId: 'a', order: 'n' }])
})

it('generates strictly ascending slots when existing order or todayOrder keys collide', () => {
	const wayfinderEntries: WayfinderOrder[] = [
		{ todoId: 'low', order: 'dup' },
		{ todoId: 'high', order: 'dup' },
	]
	const todayEntries: TodayOrder[] = [
		{ todoId: 'low', pickedDate: '2026-11-29', todayOrder: 'dup' },
		{ todoId: 'high', pickedDate: '2026-11-29', todayOrder: 'dup' },
	]
	const todos = [todo('low', 1), todo('high', 8)]

	const roleUpdates = computeVisibleWayfinderStarSortUpdates(
		wayfinderEntries,
		todos,
		emptyMap,
		'',
		noFilter,
	)
	expect(roleUpdates.map(entry => entry.todoId)).toEqual(['high', 'low'])
	expect(roleUpdates[0].order < roleUpdates[1].order).toBe(true)

	const todayUpdates = computeVisibleTodayStarSortUpdates(
		todayEntries,
		wayfinderEntries,
		todos,
		emptyMap,
		'2026-11-29',
	)
	expect(todayUpdates.map(entry => entry.todoId)).toEqual(['high', 'low'])
	expect(todayUpdates[0].todayOrder < todayUpdates[1].todayOrder).toBe(true)
})

it('includes Today-picked database items when copying Today star sort while keeping them out of role star sort', () => {
	const wayfinderEntries: WayfinderOrder[] = [
		{ todoId: 'wayfinder-item', order: 'm' },
	]
	const todayEntries: TodayOrder[] = [
		{ todoId: 'wayfinder-item', pickedDate: '2026-11-29', todayOrder: 'd' },
		{
			todoId: 'database-today-item',
			pickedDate: '2026-11-29',
			todayOrder: 't',
		},
	]

	const todayUpdates = computeVisibleTodayStarSortUpdates(
		todayEntries,
		[wayfinderEntries[0], undefined],
		[todo('wayfinder-item', 1), todo('database-today-item', 8)],
		emptyMap,
		'2026-11-29',
	)
	expect(todayUpdates).toEqual([
		{
			todoId: 'database-today-item',
			pickedDate: '2026-11-29',
			todayOrder: 'd',
		},
		{
			todoId: 'wayfinder-item',
			pickedDate: '2026-11-29',
			todayOrder: 't',
		},
	])

	const roleUpdates = computeVisibleWayfinderStarSortUpdates(
		wayfinderEntries,
		[todo('wayfinder-item', 1)],
		emptyMap,
		'',
		noFilter,
	)
	expect(roleUpdates.map(entry => entry.todoId)).toEqual(['wayfinder-item'])
})
