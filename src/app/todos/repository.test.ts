import { expect, it } from 'bun:test'
import {
	DexieStarfocus,
	ListType,
	TodayOrder,
	Todo,
	WayfinderOrder,
} from '../db'
import { TodoRepository } from './repository'

function createTodo(identifier: string, title = identifier): Todo {
	return {
		id: identifier,
		title,
	}
}

function createWayfinderOrder(
	todoIdentifier: string,
	order = 'a',
	overrides: Partial<WayfinderOrder> = {},
): WayfinderOrder {
	return {
		todoId: todoIdentifier,
		order,
		...overrides,
	}
}

function createTodayOrder(
	todoIdentifier: string,
	pickedDate = '2026-11-29',
	todayOrder = 'a',
): TodayOrder {
	return {
		todoId: todoIdentifier,
		pickedDate,
		todayOrder,
	}
}

function compareByOrder(first: WayfinderOrder, second: WayfinderOrder) {
	if (first.order < second.order) return -1
	if (first.order > second.order) return 1
	return 0
}

function createFakeOrderTable<EntryType extends { todoId: string }>(
	entries: Map<string, EntryType>,
	sortedEntries?: () => EntryType[],
) {
	return {
		get: async (identifier: string) => entries.get(identifier),
		bulkGet: async (identifiers: string[]) =>
			identifiers.map(identifier => entries.get(identifier)),
		toArray: async () => Array.from(entries.values()),
		bulkDelete: async (identifiers: string[]) => {
			for (const identifier of identifiers) {
				entries.delete(identifier)
			}
		},
		bulkPut: async (items: EntryType[]) => {
			for (const item of items) entries.set(item.todoId, item)
		},
		orderBy: () => ({
			first: async () => (sortedEntries ? sortedEntries()[0] : undefined),
			toArray: async () =>
				sortedEntries ? sortedEntries() : Array.from(entries.values()),
		}),
		where: (indexOrFilter: keyof EntryType | { todoId: string }) => {
			if (typeof indexOrFilter === 'object' && indexOrFilter !== null) {
				return {
					delete: async () => {
						entries.delete(indexOrFilter.todoId)
					},
				}
			}
			return {
				equals: (value: unknown) => ({
					toArray: async () =>
						Array.from(entries.values()).filter(
							entry => entry[indexOrFilter] === value,
						),
				}),
			}
		},
		put: async (entry: EntryType) => {
			entries.set(entry.todoId, entry)
		},
		update: async (identifier: string, updates: Partial<EntryType>) => {
			const existing = entries.get(identifier)
			if (existing) {
				entries.set(identifier, { ...existing, ...updates })
			}
		},
		delete: async (identifier: string) => {
			entries.delete(identifier)
		},
	}
}

function createFakeWayfinderDatabase(
	wayfinderEntries: Map<string, WayfinderOrder>,
	todayEntries: Map<string, TodayOrder> = new Map(),
) {
	const sortedWayfinderEntries = () =>
		Array.from(wayfinderEntries.values()).sort(compareByOrder)

	return {
		transaction: async (_mode: string, ...argumentsList: unknown[]) => {
			const callback = argumentsList[
				argumentsList.length - 1
			] as () => Promise<unknown>
			return await callback()
		},
		todos: {
			get: async (identifier: string) => createTodo(identifier),
			update: async () => {},
		},
		asteroidFieldOrder: {
			where: () => ({
				delete: async () => {},
			}),
			delete: async () => {},
		},
		wayfinderOrder: createFakeOrderTable(
			wayfinderEntries,
			sortedWayfinderEntries,
		),
		todayOrder: createFakeOrderTable(todayEntries),
	} as unknown as DexieStarfocus
}

it('picks an unpicked wayfinder todo for todayDate in todayOrder without modifying wayfinderOrder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'a')],
		['todo-2', createWayfinderOrder('todo-2', 'b')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'n')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	const picked = await repository.toggleTodaySelection('todo-2', '2026-11-29')

	expect(picked).toBe(true)
	expect(wayfinderEntries.get('todo-2')).toEqual({
		todoId: 'todo-2',
		order: 'b',
	})
	const todayEntry = todayEntries.get('todo-2')
	expect(todayEntry?.pickedDate).toBe('2026-11-29')
	expect(todayEntry?.todayOrder).toBeDefined()
	expect(todayEntry!.todayOrder > 'n').toBe(true)
})

it('picks a yesterday todo for todayDate and updates its row in todayOrder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['yesterday-todo', createWayfinderOrder('yesterday-todo', 'a')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['yesterday-todo', createTodayOrder('yesterday-todo', '2026-11-28', 'd')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	const picked = await repository.toggleTodaySelection(
		'yesterday-todo',
		'2026-11-29',
	)

	expect(picked).toBe(true)
	expect(todayEntries.get('yesterday-todo')?.pickedDate).toBe('2026-11-29')
	expect(todayEntries.get('yesterday-todo')?.todayOrder).toBeDefined()
	expect(todayEntries.size).toBe(1)
})

it('picks a database todo for Today by writing only todayOrder and never wayfinderOrder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'm')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'n')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	const picked = await repository.toggleTodaySelection('new-todo', '2026-11-29')

	expect(picked).toBe(true)
	expect(wayfinderEntries.has('new-todo')).toBe(false)
	const inserted = todayEntries.get('new-todo')!
	expect(inserted.pickedDate).toBe('2026-11-29')
	expect(inserted.todayOrder > 'n').toBe(true)

	const unpicked = await repository.toggleTodaySelection(
		'new-todo',
		'2026-11-29',
	)
	expect(unpicked).toBe(false)
	expect(todayEntries.has('new-todo')).toBe(false)
	expect(wayfinderEntries.has('new-todo')).toBe(false)
})

it('unpicks a wayfinder todo already picked for todayDate while preserving wayfinderOrder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'role-order-key')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'n')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	const picked = await repository.toggleTodaySelection('todo-1', '2026-11-29')

	expect(picked).toBe(false)
	expect(todayEntries.has('todo-1')).toBe(false)
	expect(wayfinderEntries.get('todo-1')).toEqual({
		todoId: 'todo-1',
		order: 'role-order-key',
	})
})

it('uncompletes a completed log todo and picks it in todayOrder when toggleTodaySelection is called', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>()
	const todayEntries = new Map<string, TodayOrder>()
	const todosById = new Map<string, Todo>([
		[
			'completed-log-todo',
			{ ...createTodo('completed-log-todo'), completedAt: new Date() },
		],
	])
	const fakeDatabase = {
		...createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
		todos: {
			get: async (identifier: string) => todosById.get(identifier),
			update: async (identifier: string, updates: Partial<Todo>) => {
				const existing = todosById.get(identifier)
				if (existing) {
					todosById.set(identifier, { ...existing, ...updates })
				}
			},
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const picked = await repository.toggleTodaySelection(
		'completed-log-todo',
		'2026-11-29',
	)

	expect(picked).toBe(true)
	expect(todosById.get('completed-log-todo')?.completedAt).toBeUndefined()
	expect(todayEntries.get('completed-log-todo')?.pickedDate).toBe('2026-11-29')
	expect(todayEntries.get('completed-log-todo')?.todayOrder).toBeDefined()
	expect(wayfinderEntries.has('completed-log-todo')).toBe(false)
})

it('adds a todo to the top of wayfinder without picking it for Today when todayDate is omitted', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'm')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'n')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.addToTopOfWayfinder('new-todo')

	const inserted = wayfinderEntries.get('new-todo')!
	expect(inserted.order < 'm').toBe(true)
	expect(todayEntries.has('new-todo')).toBe(false)
})

it('preserves existing todayOrder row when moving a Today-picked database todo to Wayfinder without todayDate', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'm')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		[
			'database-today-todo',
			createTodayOrder('database-today-todo', '2026-11-29', 'n'),
		],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.addToTopOfWayfinder('database-today-todo')

	const promoted = wayfinderEntries.get('database-today-todo')!
	expect(promoted.order < 'm').toBe(true)
	expect(todayEntries.get('database-today-todo')).toEqual({
		todoId: 'database-today-todo',
		pickedDate: '2026-11-29',
		todayOrder: 'n',
	})
})

it('adds a todo to the top of both role order and Today when adding to top of wayfinder with todayDate', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'm')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'n')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.addToTopOfWayfinder('new-todo', '2026-11-29')

	expect(wayfinderEntries.get('new-todo')!.order < 'm').toBe(true)
	expect(todayEntries.get('new-todo')!.pickedDate).toBe('2026-11-29')
	expect(todayEntries.get('new-todo')!.todayOrder < 'n').toBe(true)
})

it('reorders Today items by updating todayOrder without changing wayfinderOrder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'role-a')],
		['todo-2', createWayfinderOrder('todo-2', 'role-b')],
		['todo-3', createWayfinderOrder('todo-3', 'role-c')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'd')],
		['todo-2', createTodayOrder('todo-2', '2026-11-29', 'm')],
		['todo-3', createTodayOrder('todo-3', '2026-11-29', 't')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.reorderTodayWayfinder('todo-3', 'todo-2', '2026-11-29')

	expect(wayfinderEntries.get('todo-3')!.order).toBe('role-c')
	const movedTodayEntry = todayEntries.get('todo-3')!
	expect(movedTodayEntry.todayOrder > 'd').toBe(true)
	expect(movedTodayEntry.todayOrder < 'm').toBe(true)
})

it('rebalances Today keys before reordering when neighbouring items share a key', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>()
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'a')],
		['todo-2', createTodayOrder('todo-2', '2026-11-29', 'a')],
		['todo-3', createTodayOrder('todo-3', '2026-11-29', 'z')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.reorderTodayWayfinder('todo-3', 'todo-2', '2026-11-29')

	const todayOrderKeys = ['todo-1', 'todo-3', 'todo-2'].map(
		identifier => todayEntries.get(identifier)!.todayOrder,
	)
	expect(todayOrderKeys).toEqual([...todayOrderKeys].sort())
	expect(new Set(todayOrderKeys).size).toBe(3)
})

it('moves a Today item above the first Today item without changing role order', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'role-a')],
		['todo-2', createWayfinderOrder('todo-2', 'role-b')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'm')],
		['todo-2', createTodayOrder('todo-2', '2026-11-29', 't')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.moveToTopOfToday('todo-2', '2026-11-29')

	expect(wayfinderEntries.get('todo-2')!.order).toBe('role-b')
	expect(todayEntries.get('todo-2')!.todayOrder < 'm').toBe(true)
})

it('reorders role wayfinder items and moves an item to the top of role wayfinder without changing todayOrder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'd')],
		['todo-2', createWayfinderOrder('todo-2', 'm')],
		['todo-3', createWayfinderOrder('todo-3', 't')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'today-1')],
		['todo-2', createTodayOrder('todo-2', '2026-11-29', 'today-2')],
		['todo-3', createTodayOrder('todo-3', '2026-11-29', 'today-3')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.reorderWayfinder('todo-3', 'todo-2')

	expect(wayfinderEntries.get('todo-3')!.order > 'd').toBe(true)
	expect(wayfinderEntries.get('todo-3')!.order < 'm').toBe(true)
	expect(todayEntries.get('todo-3')!.todayOrder).toBe('today-3')

	await repository.moveToTopOfWayfinder('todo-2')
	expect(
		wayfinderEntries.get('todo-2')!.order <
			wayfinderEntries.get('todo-1')!.order,
	).toBe(true)
	expect(todayEntries.get('todo-2')!.todayOrder).toBe('today-2')
})

it('rebalances automatically when inserting or moving above an inseparable boundary key like a', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'a')],
		['todo-2', createWayfinderOrder('todo-2', 'm')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'a')],
		['todo-2', createTodayOrder('todo-2', '2026-11-29', 'm')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.moveToTopOfToday('todo-2', '2026-11-29')
	expect(
		todayEntries.get('todo-2')!.todayOrder <
			todayEntries.get('todo-1')!.todayOrder,
	).toBe(true)

	await repository.addToTopOfWayfinder('todo-3', '2026-11-29')
	expect(
		wayfinderEntries.get('todo-3')!.order <
			wayfinderEntries.get('todo-1')!.order,
	).toBe(true)
	expect(
		todayEntries.get('todo-3')!.todayOrder <
			todayEntries.get('todo-2')!.todayOrder,
	).toBe(true)
})

it('deletes both wayfinderOrder and todayOrder when completing a todo', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'a')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'n')],
		['db-today', createTodayOrder('db-today', '2026-11-29', 't')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.complete(createTodo('todo-1'))
	await repository.complete(createTodo('db-today'))

	expect(wayfinderEntries.has('todo-1')).toBe(false)
	expect(todayEntries.has('todo-1')).toBe(false)
	expect(todayEntries.has('db-today')).toBe(false)
})

it('returns joined wayfinder todos and order metadata for existing todos', async () => {
	const orderEntries: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'order-1'),
		createWayfinderOrder('todo-2', 'order-2'),
	]
	const todosById = new Map<string, Todo>([
		['todo-1', createTodo('todo-1', 'First Todo')],
		['todo-2', createTodo('todo-2', 'Second Todo')],
	])

	const fakeDatabase = {
		wayfinderOrder: {
			orderBy: () => ({
				toArray: async () => orderEntries,
			}),
		},
		todos: {
			bulkGet: async (identifiers: string[]) =>
				identifiers.map(identifier => todosById.get(identifier)),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const result = await repository.wayfinderTodos()

	expect(result).toHaveLength(2)
	expect(result[0]).toMatchObject({
		todoId: 'todo-1',
		order: 'order-1',
		id: 'todo-1',
		title: 'First Todo',
	})
	expect(result[1]).toMatchObject({
		todoId: 'todo-2',
		order: 'order-2',
		id: 'todo-2',
		title: 'Second Todo',
	})
})

it('filters out missing todos from wayfinder list without throwing', async () => {
	const orderEntries: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('deleted-todo', 'b'),
		createWayfinderOrder('todo-3', 'c'),
	]
	const todosById = new Map<string, Todo>([
		['todo-1', createTodo('todo-1')],
		['todo-3', createTodo('todo-3')],
	])

	const fakeDatabase = {
		wayfinderOrder: {
			orderBy: () => ({
				toArray: async () => orderEntries,
			}),
		},
		todos: {
			bulkGet: async (identifiers: string[]) =>
				identifiers.map(identifier => todosById.get(identifier)),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const result = await repository.wayfinderTodos()

	expect(result).toHaveLength(2)
	expect(result.map(item => item.todoId)).toEqual(['todo-1', 'todo-3'])
})

it('returns empty array when wayfinder order is empty', async () => {
	const fakeDatabase = {
		wayfinderOrder: {
			orderBy: () => ({
				toArray: async () => [],
			}),
		},
		todos: {
			bulkGet: async () => [],
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const result = await repository.wayfinderTodos()

	expect(result).toEqual([])
})

it('does not prune when all wayfinder entries have existing todos', async () => {
	const orderEntries: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('todo-2', 'b'),
	]
	const todosById = new Map<string, Todo>([
		['todo-1', createTodo('todo-1')],
		['todo-2', createTodo('todo-2')],
	])
	let deletedIdentifiers: string[] = []

	const fakeDatabase = {
		wayfinderOrder: {
			toArray: async () => orderEntries,
			bulkDelete: async (identifiers: string[]) => {
				deletedIdentifiers = identifiers
			},
		},
		todos: {
			bulkGet: async (identifiers: string[]) =>
				identifiers.map(identifier => todosById.get(identifier)),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const pruned = await repository.pruneOrphanedWayfinderEntries()

	expect(pruned).toEqual([])
	expect(deletedIdentifiers).toEqual([])
})

it('prunes orphaned wayfinder entries whose todos no longer exist', async () => {
	const orderEntries: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('orphaned-todo-2', 'b'),
		createWayfinderOrder('orphaned-todo-3', 'c'),
	]
	const todosById = new Map<string, Todo>([['todo-1', createTodo('todo-1')]])
	let deletedIdentifiers: string[] = []

	const fakeDatabase = {
		wayfinderOrder: {
			toArray: async () => orderEntries,
			bulkDelete: async (identifiers: string[]) => {
				deletedIdentifiers = identifiers
			},
		},
		todos: {
			bulkGet: async (identifiers: string[]) =>
				identifiers.map(identifier => todosById.get(identifier)),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const pruned = await repository.pruneOrphanedWayfinderEntries()

	expect(pruned).toEqual(['orphaned-todo-2', 'orphaned-todo-3'])
	expect(deletedIdentifiers).toEqual(['orphaned-todo-2', 'orphaned-todo-3'])
})

it('returns empty array when pruning with an empty wayfinder table', async () => {
	const fakeDatabase = {
		wayfinderOrder: {
			toArray: async () => [],
			bulkDelete: async () => {},
		},
		todos: {
			bulkGet: async () => [],
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const pruned = await repository.pruneOrphanedWayfinderEntries()

	expect(pruned).toEqual([])
})

it('preserves existing wayfinder order when editing a wayfinder todo', async () => {
	let updatedTodoProperties: Record<string, unknown> | undefined
	let wayfinderOrderPutCalled = false
	const existingWayfinderOrder = { todoId: 'todo-middle', order: 'm' }

	const fakeDatabase = {
		transaction: async (_mode: string, ...argumentsList: unknown[]) => {
			const callback = argumentsList[
				argumentsList.length - 1
			] as () => Promise<void>
			return await callback()
		},
		todos: {
			update: async (identifier: string, updates: Record<string, unknown>) => {
				updatedTodoProperties = updates
			},
		},
		wayfinderOrder: {
			get: async (identifier: string) =>
				identifier === 'todo-middle' ? existingWayfinderOrder : undefined,
			put: async () => {
				wayfinderOrderPutCalled = true
			},
			orderBy: () => ({
				first: async () => ({ todoId: 'todo-first', order: 'a' }),
			}),
		},
		asteroidFieldOrder: {
			where: () => ({
				delete: async () => {},
			}),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	await repository.edit(
		{
			id: 'todo-middle',
			title: 'Updated title',
			starPoints: 5,
			starRole: 'role-1',
		},
		ListType.wayfinder,
	)

	expect(updatedTodoProperties).toEqual({
		title: 'Updated title',
		starPoints: 5,
		starRole: 'role-1',
	})
	expect(wayfinderOrderPutCalled).toBe(false)
})

it('adds a database todo to the top of wayfinder when location changed to wayfinder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-first', createWayfinderOrder('todo-first', 'm')],
	])
	const todayEntries = new Map<string, TodayOrder>()

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.edit(
		{
			id: 'database-todo',
			title: 'Moving to wayfinder',
		},
		ListType.wayfinder,
	)

	const insertedWayfinderEntry = wayfinderEntries.get('database-todo')!
	expect(insertedWayfinderEntry).toBeDefined()
	expect(insertedWayfinderEntry.todoId).toBe('database-todo')
	expect(insertedWayfinderEntry.order < 'm').toBe(true)
	expect(todayEntries.has('database-todo')).toBe(false)
})

it('removes a wayfinder todo from both wayfinderOrder and todayOrder when location changed to database', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['wayfinder-todo', createWayfinderOrder('wayfinder-todo', 'a')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['wayfinder-todo', createTodayOrder('wayfinder-todo', '2026-11-29', 'n')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.edit(
		{
			id: 'wayfinder-todo',
			title: 'Moving to database',
		},
		ListType.database,
	)

	expect(wayfinderEntries.has('wayfinder-todo')).toBe(false)
	expect(todayEntries.has('wayfinder-todo')).toBe(false)
})

it('preserves Today selection when editing a Today-picked database todo without moving it to Wayfinder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>()
	const todayEntries = new Map<string, TodayOrder>([
		[
			'database-today-todo',
			createTodayOrder('database-today-todo', '2026-11-29', 'n'),
		],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.edit(
		{
			id: 'database-today-todo',
			title: 'Updated database todo',
		},
		ListType.database,
	)

	expect(wayfinderEntries.has('database-today-todo')).toBe(false)
	expect(todayEntries.get('database-today-todo')).toEqual({
		todoId: 'database-today-todo',
		pickedDate: '2026-11-29',
		todayOrder: 'n',
	})
})

it('adds a Wayfinder order when editing a Today-picked database todo and moving it to Wayfinder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-first', createWayfinderOrder('todo-first', 'm')],
	])
	const todayEntries = new Map<string, TodayOrder>([
		[
			'database-today-todo',
			createTodayOrder('database-today-todo', '2026-11-29', 'n'),
		],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.edit(
		{
			id: 'database-today-todo',
			title: 'Promoted to Wayfinder',
		},
		ListType.wayfinder,
	)

	const updated = wayfinderEntries.get('database-today-todo')!
	expect(updated.order < 'm').toBe(true)
	expect(todayEntries.get('database-today-todo')).toEqual({
		todoId: 'database-today-todo',
		pickedDate: '2026-11-29',
		todayOrder: 'n',
	})
})

it('throws a TypeError when editing a todo without a title', async () => {
	const fakeDatabase = {} as unknown as DexieStarfocus
	const repository = new TodoRepository(fakeDatabase)

	expect(
		repository.edit(
			{
				id: 'todo-without-title',
				title: '',
			},
			ListType.wayfinder,
		),
	).rejects.toThrow(new TypeError('Title is required'))
})

it('excludes completed todos from wayfinderTodos', async () => {
	const orderEntries: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('completed-todo', 'b'),
		createWayfinderOrder('todo-3', 'c'),
	]
	const todosById = new Map<string, Todo>([
		['todo-1', createTodo('todo-1')],
		[
			'completed-todo',
			{ ...createTodo('completed-todo'), completedAt: new Date() },
		],
		['todo-3', createTodo('todo-3')],
	])

	const fakeDatabase = {
		wayfinderOrder: {
			orderBy: () => ({
				toArray: async () => orderEntries,
			}),
		},
		todos: {
			bulkGet: async (identifiers: string[]) =>
				identifiers.map(identifier => todosById.get(identifier)),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const result = await repository.wayfinderTodos()

	expect(result.map(item => item.todoId)).toEqual(['todo-1', 'todo-3'])
})

it('prunes wayfinder entries whose todos are completed', async () => {
	const orderEntries: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('completed-todo', 'b'),
	]
	const todosById = new Map<string, Todo>([
		['todo-1', createTodo('todo-1')],
		[
			'completed-todo',
			{ ...createTodo('completed-todo'), completedAt: new Date() },
		],
	])
	let deletedIdentifiers: string[] = []

	const fakeDatabase = {
		wayfinderOrder: {
			toArray: async () => orderEntries,
			bulkDelete: async (identifiers: string[]) => {
				deletedIdentifiers = identifiers
			},
		},
		todos: {
			bulkGet: async (identifiers: string[]) =>
				identifiers.map(identifier => todosById.get(identifier)),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const prunedIdentifiers = await repository.pruneOrphanedWayfinderEntries()

	expect(prunedIdentifiers).toEqual(['completed-todo'])
	expect(deletedIdentifiers).toEqual(['completed-todo'])
})

it('prunes orphaned and completed todayOrder entries', async () => {
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'a')],
		['missing-todo', createTodayOrder('missing-todo', '2026-11-29', 'b')],
		['completed-todo', createTodayOrder('completed-todo', '2026-11-29', 'c')],
	])
	const todosById = new Map<string, Todo>([
		['todo-1', createTodo('todo-1')],
		[
			'completed-todo',
			{ ...createTodo('completed-todo'), completedAt: new Date() },
		],
	])
	const fakeDatabase = {
		...createFakeWayfinderDatabase(new Map(), todayEntries),
		todos: {
			bulkGet: async (identifiers: string[]) =>
				identifiers.map(identifier => todosById.get(identifier)),
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const prunedIdentifiers = await repository.pruneOrphanedTodayEntries()

	expect(prunedIdentifiers).toEqual(['missing-todo', 'completed-todo'])
	expect(Array.from(todayEntries.keys())).toEqual(['todo-1'])
})

it('does not update anything when reorderTodayWayfinder receives missing or identical todo identifiers', async () => {
	const originalEntry = createTodayOrder('todo-1', '2026-11-29', 'n')
	const todayEntries = new Map<string, TodayOrder>([['todo-1', originalEntry]])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(new Map(), todayEntries),
	)
	await repository.reorderTodayWayfinder('todo-1', 'todo-1', '2026-11-29')
	await repository.reorderTodayWayfinder('todo-1', 'missing-todo', '2026-11-29')

	expect(todayEntries.get('todo-1')).toBe(originalEntry)
})

it('does not change Today order when moving the first Today item to the top', async () => {
	const originalEntry = createTodayOrder('todo-1', '2026-11-29', 'n')
	const todayEntries = new Map<string, TodayOrder>([['todo-1', originalEntry]])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(new Map(), todayEntries),
	)
	await repository.moveToTopOfToday('todo-1', '2026-11-29')

	expect(todayEntries.get('todo-1')).toBe(originalEntry)
})

it('does not give a Today order to an item that is not picked for Today when moving it to the top', async () => {
	const unpickedEntry = createWayfinderOrder('todo-2', 'b')
	const wayfinderEntries = new Map<string, WayfinderOrder>([
		['todo-1', createWayfinderOrder('todo-1', 'a')],
		['todo-2', unpickedEntry],
	])
	const todayEntries = new Map<string, TodayOrder>([
		['todo-1', createTodayOrder('todo-1', '2026-11-29', 'n')],
	])

	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)
	await repository.moveToTopOfToday('todo-2', '2026-11-29')

	expect(todayEntries.has('todo-2')).toBe(false)
	expect(wayfinderEntries.get('todo-2')).toBe(unpickedEntry)
})

it('ignores empty todo identifiers and falls back to a valid calendar date when todayDate is malformed', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>()
	const todayEntries = new Map<string, TodayOrder>()
	const repository = new TodoRepository(
		createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
	)

	await repository.addToTopOfWayfinder('', '2026-11-29')
	expect(wayfinderEntries.size).toBe(0)
	expect(todayEntries.size).toBe(0)

	expect(await repository.toggleTodaySelection('', '2026-11-29')).toBe(false)
	expect(todayEntries.size).toBe(0)

	await repository.addToTopOfWayfinder('todo-fallback-date', 'not-a-date')
	expect(todayEntries.get('todo-fallback-date')?.pickedDate).toMatch(
		/^\d{4}-\d{2}-\d{2}$/,
	)

	wayfinderEntries.set(
		'empty-key-todo',
		createWayfinderOrder('empty-key-todo', ''),
	)
	todayEntries.set(
		'empty-key-todo',
		createTodayOrder('empty-key-todo', '2026-11-29', 'a'),
	)
	await repository.addToTopOfWayfinder('above-empty-key', '2026-11-29')
	expect(wayfinderEntries.get('above-empty-key')?.order).toBeTruthy()
	expect(todayEntries.get('above-empty-key')?.todayOrder).toBeTruthy()
	expect(
		wayfinderEntries.get('above-empty-key')!.order <
			wayfinderEntries.get('empty-key-todo')!.order,
	).toBe(true)
	expect(
		todayEntries.get('above-empty-key')!.todayOrder <
			todayEntries.get('empty-key-todo')!.todayOrder,
	).toBe(true)
})

it('does not create an orphaned today entry when toggling a todo that no longer exists', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>()
	const todayEntries = new Map<string, TodayOrder>()
	const fakeDatabase = {
		...createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
		todos: {
			get: async () => undefined,
			update: async () => {},
		},
	} as unknown as DexieStarfocus

	const repository = new TodoRepository(fakeDatabase)
	const picked = await repository.toggleTodaySelection(
		'deleted-todo',
		'2026-11-29',
	)

	expect(picked).toBe(false)
	expect(todayEntries.size).toBe(0)
	expect(wayfinderEntries.size).toBe(0)
})

it('migrates asteroid field entries to wayfinder without touching todayOrder', async () => {
	const wayfinderEntries = new Map<string, WayfinderOrder>()
	const todayEntries = new Map<string, TodayOrder>([
		['picked-todo', createTodayOrder('picked-todo', '2026-11-29', 'm')],
	])
	const asteroidItems = [{ todoId: 'picked-todo', order: 'a' }]
	let asteroidCleared = false
	const fakeDatabase = {
		...createFakeWayfinderDatabase(wayfinderEntries, todayEntries),
		asteroidFieldOrder: {
			orderBy: () => ({ toArray: async () => asteroidItems }),
			clear: async () => {
				asteroidCleared = true
			},
		},
	} as unknown as DexieStarfocus

	await new TodoRepository(fakeDatabase).migrateAsteroidFieldToWayfinder()

	expect(wayfinderEntries.get('picked-todo')?.order).toBeDefined()
	expect(todayEntries.get('picked-todo')).toEqual({
		todoId: 'picked-todo',
		pickedDate: '2026-11-29',
		todayOrder: 'm',
	})
	expect(asteroidCleared).toBe(true)
})
