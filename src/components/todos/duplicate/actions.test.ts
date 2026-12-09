import { afterEach, expect, spyOn, test } from 'bun:test'
import { db } from '../../db'
import {
	combineNoteContents,
	deleteDuplicateTodo,
	determineHighestStarPoints,
	dismissDuplicatePair,
	mergeAllDuplicateClusters,
	mergeDuplicateTodos,
} from './actions'

const activeSpies: Array<{ mockRestore: () => void }> = []

function trackSpy<T extends { mockRestore: () => void }>(spy: T): T {
	activeSpies.push(spy)
	return spy
}

function spyTableMethod(
	table: object,
	method: string,
	implementation: (...args: any[]) => any,
) {
	return trackSpy(
		spyOn(table as any, method).mockImplementation(implementation as any),
	)
}

afterEach(() => {
	while (activeSpies.length > 0) {
		activeSpies.pop()?.mockRestore()
	}
})

test('combines unique note contents with markdown dividers', () => {
	const result = combineNoteContents([
		'First important note',
		'Second supplementary note',
	])
	expect(result).toBe(
		'First important note\n\n---\n\nSecond supplementary note',
	)
})

test('deduplicates identical notes when combining', () => {
	const result = combineNoteContents(['Same note content', 'Same note content'])
	expect(result).toBe('Same note content')
})

test('determines highest star points among merged candidates', () => {
	const result = determineHighestStarPoints([1, 5, 2, undefined])
	expect(result).toBe(5)
})

test('merges duplicate todos by combining metadata, reassigning visits, and deleting duplicates', async () => {
	const canonicalTodo = {
		id: 'canonical-1',
		title: 'Ship rocket',
		starPoints: 2,
		noteInitialContent: 'Primary note',
	}
	const duplicateTodo = {
		id: 'duplicate-1',
		title: 'Ship rocket!',
		starPoints: 8,
		starRole: 'role-eng',
		noteInitialContent: 'Extra note',
	}

	spyTableMethod(
		db,
		'transaction',
		async (_mode: any, _tables: any, callback: () => Promise<void>) =>
			callback(),
	)
	spyTableMethod(db.todos, 'get', async () => canonicalTodo)
	spyTableMethod(db.todos, 'bulkGet', async () => [duplicateTodo])
	const updateTodoSpy = spyTableMethod(db.todos, 'update', async () => 1)
	const deleteTodoSpy = spyTableMethod(db.todos, 'delete', async () => {})
	const deleteWayfinderSpy = spyTableMethod(
		db.wayfinderOrder,
		'delete',
		async () => {},
	)
	const deleteTodaySpy = spyTableMethod(db.todayOrder, 'delete', async () => {})
	const deleteAsteroidSpy = spyTableMethod(
		db.asteroidFieldOrder,
		'delete',
		async () => {},
	)
	const updateVisitSpy = spyTableMethod(db.visits, 'update', async () => 1)
	spyTableMethod(db.visits, 'where', () => ({
		equals: () => ({
			toArray: async () => [{ id: 'visit-1', todoId: 'duplicate-1' }],
		}),
	}))

	await mergeDuplicateTodos('canonical-1', ['duplicate-1'])

	expect(updateTodoSpy).toHaveBeenCalledWith('canonical-1', {
		noteInitialContent: 'Primary note\n\n---\n\nExtra note',
		starPoints: 8,
		starRole: 'role-eng',
	})
	expect(updateVisitSpy).toHaveBeenCalledWith('visit-1', {
		todoId: 'canonical-1',
	})
	expect(deleteTodoSpy).toHaveBeenCalledWith('duplicate-1')
	expect(deleteWayfinderSpy).toHaveBeenCalledWith('duplicate-1')
	expect(deleteTodaySpy).toHaveBeenCalledWith('duplicate-1')
	expect(deleteAsteroidSpy).toHaveBeenCalledWith('duplicate-1')
})

test('deletes a duplicate todo across todos, order tables, and visits', async () => {
	spyTableMethod(
		db,
		'transaction',
		async (_mode: any, _tables: any, callback: () => Promise<void>) =>
			callback(),
	)
	const deleteTodoSpy = spyTableMethod(db.todos, 'delete', async () => {})
	const deleteWayfinderSpy = spyTableMethod(
		db.wayfinderOrder,
		'delete',
		async () => {},
	)
	const deleteTodaySpy = spyTableMethod(db.todayOrder, 'delete', async () => {})
	const deleteAsteroidSpy = spyTableMethod(
		db.asteroidFieldOrder,
		'delete',
		async () => {},
	)
	let deletedVisitsCount = 0
	spyTableMethod(db.visits, 'where', () => ({
		equals: () => ({
			delete: async () => {
				deletedVisitsCount += 1
				return 1
			},
		}),
	}))

	await deleteDuplicateTodo('duplicate-9')

	expect(deleteTodoSpy).toHaveBeenCalledWith('duplicate-9')
	expect(deleteWayfinderSpy).toHaveBeenCalledWith('duplicate-9')
	expect(deleteTodaySpy).toHaveBeenCalledWith('duplicate-9')
	expect(deleteAsteroidSpy).toHaveBeenCalledWith('duplicate-9')
	expect(deletedVisitsCount).toBe(1)
})

test('persists a dismissed duplicate pair once without duplicating existing entries', async () => {
	let storedPairs: string[] = []
	spyTableMethod(db.settings, 'get', async () => ({
		key: '#dismissedDuplicatePairs',
		value: storedPairs,
	}))
	const putSettingSpy = spyTableMethod(db.settings, 'put', async entry => {
		storedPairs = entry.value as string[]
		return entry.key
	})

	await dismissDuplicatePair('todo-b', 'todo-a')
	expect(putSettingSpy).toHaveBeenCalledTimes(1)
	expect(storedPairs).toEqual(['todo-a:::todo-b'])

	await dismissDuplicatePair('todo-a', 'todo-b')
	expect(putSettingSpy).toHaveBeenCalledTimes(1)
})

test('merges all duplicate clusters sequentially', async () => {
	spyTableMethod(
		db,
		'transaction',
		async (_mode: any, _tables: any, callback: () => Promise<void>) =>
			callback(),
	)
	const getSpy = spyTableMethod(db.todos, 'get', async () => undefined)

	await mergeAllDuplicateClusters([
		{
			canonicalTodo: { id: 'c1', title: 'One' },
			duplicateTodos: [{ todo: { id: 'd1', title: 'One!' }, score: 0.95 }],
		} as any,
		{
			canonicalTodo: { id: 'c2', title: 'Two' },
			duplicateTodos: [{ todo: { id: 'd2', title: 'Two!' }, score: 0.95 }],
		} as any,
	])

	expect(getSpy).toHaveBeenCalledTimes(2)
})

test('returns undefined when all notes are empty or undefined', () => {
	const result = combineNoteContents([undefined, '   ', ''])
	expect(result).toBeUndefined()
})

test('returns undefined when no positive star points are present', () => {
	const result = determineHighestStarPoints([undefined, 0, undefined])
	expect(result).toBeUndefined()
})

test('skips transaction when merging with no duplicate identifiers', async () => {
	const transactionSpy = trackSpy(spyOn(db, 'transaction'))
	await mergeDuplicateTodos('canonical-1', [])
	expect(transactionSpy).not.toHaveBeenCalled()
})

test('handles empty arrays gracefully without throwing', () => {
	expect(combineNoteContents([])).toBeUndefined()
	expect(determineHighestStarPoints([])).toBeUndefined()
})
