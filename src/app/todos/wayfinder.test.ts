import { expect, it } from 'bun:test'
import {
	TodayOrder,
	Todo,
	Visit,
	WayfinderOrder,
	WayfinderTodoListItem,
} from '../db'
import {
	attachTodayMetadata,
	attachWayfinderMetadata,
	formatLocalCalendarDate,
	formatPreviousDayGroupLabels,
	groupPreviousDayWayfinderItems,
	indexActiveTodosById,
	isPickedForToday,
	isValidCalendarDate,
	resolveCalendarDate,
	selectDatabaseExcludedTodoIds,
	selectPermanentWayfinderItems,
	selectPreviousDayWayfinderItems,
	selectTodayWayfinderItems,
	shouldShowDatabaseSection,
	shouldShowWayfinderPlanButton,
} from './wayfinder'

function createTodo(identifier: string, title = identifier): Todo {
	return {
		id: identifier,
		title,
	}
}

function createVisit(todoIdentifier: string, date = new Date()): Visit {
	return {
		todoId: todoIdentifier,
		date,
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

function createWayfinderItem(
	identifier: string,
	overrides: Partial<WayfinderTodoListItem> = {},
): WayfinderTodoListItem {
	return {
		id: identifier,
		title: identifier,
		order: 'a',
		...overrides,
	}
}

const allowAllStarRoles = () => true

it('attaches visits, order, snooze, pickedDate, and todayOrder data to existing todos', () => {
	const todos: (Todo | undefined)[] = [
		createTodo('todo-1', 'First Todo'),
		createTodo('todo-2', 'Second Todo'),
	]
	const visits: Visit[] = [createVisit('todo-1'), createVisit('todo-1')]
	const wayfinderOrder: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'order-1'),
		createWayfinderOrder('todo-2', 'order-2'),
	]
	const todayOrder: TodayOrder[] = [
		createTodayOrder('todo-1', '2026-11-29', 'b'),
	]

	const result = attachWayfinderMetadata(
		todos,
		visits,
		wayfinderOrder,
		'',
		allowAllStarRoles,
		todayOrder,
	)

	expect(result).toHaveLength(2)
	expect(result[0].id).toBe('todo-1')
	expect(result[0].order).toBe('order-1')
	expect(result[0].pickedDate).toBe('2026-11-29')
	expect(result[0].todayOrder).toBe('b')
	expect(result[0].visits).toHaveLength(2)
	expect(result[1].id).toBe('todo-2')
	expect(result[1].order).toBe('order-2')
	expect(result[1].pickedDate).toBeUndefined()
	expect(result[1].todayOrder).toBeUndefined()
	expect(result[1].visits).toBeUndefined()
})

it('formats a local Date as YYYY-MM-DD', () => {
	const date = new Date(2026, 10, 29, 14, 30, 0)
	expect(formatLocalCalendarDate(date)).toBe('2026-11-29')
})

it('identifies whether an item is picked for todayDate', () => {
	expect(isPickedForToday({ pickedDate: '2026-11-29' }, '2026-11-29')).toBe(
		true,
	)
	expect(isPickedForToday({ pickedDate: '2026-11-30' }, '2026-11-29')).toBe(
		false,
	)
	expect(isPickedForToday({ pickedDate: '2026-11-28' }, '2026-11-29')).toBe(
		false,
	)
	expect(isPickedForToday({}, '2026-11-29')).toBe(false)
})

it('excludes items with a future pickedDate from Today', () => {
	const items: WayfinderTodoListItem[] = [
		createWayfinderItem('same-day-todo', {
			order: 'a',
			pickedDate: '2026-11-29',
			todayOrder: 'a',
		}),
		createWayfinderItem('future-date-todo', {
			order: 'b',
			pickedDate: '2026-11-30',
			todayOrder: 'b',
		}),
		createWayfinderItem('yesterday-todo', {
			order: 'c',
			pickedDate: '2026-11-28',
			todayOrder: 'c',
		}),
	]

	const todayItems = selectTodayWayfinderItems(items, '2026-11-29')

	expect(todayItems.map(item => item.id)).toEqual(['same-day-todo'])
})

it('selects only unfinished items picked for todayDate ordered by todayOrder falling back to role order', () => {
	const items: WayfinderTodoListItem[] = [
		createWayfinderItem('todo-role-first', {
			order: 'a',
			pickedDate: '2026-11-29',
			todayOrder: 'z',
		}),
		createWayfinderItem('todo-unpicked', {
			order: 'b',
		}),
		createWayfinderItem('todo-today-first', {
			order: 'm',
			pickedDate: '2026-11-29',
			todayOrder: 'c',
		}),
		createWayfinderItem('todo-today-fallback-order', {
			order: 'g',
			pickedDate: '2026-11-29',
		}),
		createWayfinderItem('todo-yesterday', {
			order: 'd',
			pickedDate: '2026-11-28',
			todayOrder: 'a',
		}),
	]

	const todayItems = selectTodayWayfinderItems(items, '2026-11-29')

	expect(todayItems.map(item => item.id)).toEqual([
		'todo-today-first',
		'todo-today-fallback-order',
		'todo-role-first',
	])
})

it('clears Today automatically when the date advances to a new day while preserving items for previous-day log', () => {
	const items: WayfinderTodoListItem[] = [
		createWayfinderItem('todo-1', {
			order: 'a',
			pickedDate: '2026-11-28',
			todayOrder: 'b',
		}),
		createWayfinderItem('todo-2', {
			order: 'b',
			pickedDate: '2026-11-28',
			todayOrder: 'a',
		}),
	]

	expect(selectTodayWayfinderItems(items, '2026-11-29')).toEqual([])
	expect(
		selectPreviousDayWayfinderItems(items, '2026-11-29').map(item => item.id),
	).toEqual(['todo-2', 'todo-1'])
})

it('selects all unfinished picks from previous days regardless of age ordered oldest date first then todayOrder', () => {
	const items: WayfinderTodoListItem[] = [
		createWayfinderItem('older-month-pick', {
			order: 'f',
			pickedDate: '2026-10-15',
			todayOrder: 'a',
		}),
		createWayfinderItem('two-weeks-ago-pick', {
			order: 'a',
			pickedDate: '2026-11-15',
			todayOrder: 'a',
		}),
		createWayfinderItem('two-days-ago-second', {
			order: 'b',
			pickedDate: '2026-11-27',
			todayOrder: 'm',
		}),
		createWayfinderItem('two-days-ago-first', {
			order: 'c',
			pickedDate: '2026-11-27',
			todayOrder: 'd',
		}),
		createWayfinderItem('yesterday-todo', {
			order: 'd',
			pickedDate: '2026-11-28',
			todayOrder: 'z',
		}),
		createWayfinderItem('today-todo', {
			order: 'e',
			pickedDate: '2026-11-29',
			todayOrder: 'a',
		}),
	]

	const previousDayItems = selectPreviousDayWayfinderItems(items, '2026-11-29')

	expect(previousDayItems.map(item => item.id)).toEqual([
		'older-month-pick',
		'two-weeks-ago-pick',
		'two-days-ago-first',
		'two-days-ago-second',
		'yesterday-todo',
	])
})

it('groups previous-day picks chronologically with short and long Journey labels', () => {
	const items: WayfinderTodoListItem[] = [
		createWayfinderItem('nov-19-item', {
			order: 'a',
			pickedDate: '2026-11-19',
			todayOrder: 'a',
		}),
		createWayfinderItem('three-days-ago-item', {
			order: 'b',
			pickedDate: '2026-11-26',
			todayOrder: 'a',
		}),
		createWayfinderItem('yesterday-item-b', {
			order: 'c',
			pickedDate: '2026-11-28',
			todayOrder: 'b',
		}),
		createWayfinderItem('yesterday-item-a', {
			order: 'd',
			pickedDate: '2026-11-28',
			todayOrder: 'a',
		}),
	]

	const groups = groupPreviousDayWayfinderItems(items, '2026-11-29')

	expect(
		groups.map(group => ({
			date: group.date,
			shortLabel: group.shortLabel,
			longLabel: group.longLabel,
			todoIdentifiers: group.todos.map(todo => todo.id),
		})),
	).toEqual([
		{
			date: '2026-11-19',
			shortLabel: 'Nov 19',
			longLabel: 'Nov 19',
			todoIdentifiers: ['nov-19-item'],
		},
		{
			date: '2026-11-26',
			shortLabel: '3d ago',
			longLabel: '3 days ago',
			todoIdentifiers: ['three-days-ago-item'],
		},
		{
			date: '2026-11-28',
			shortLabel: 'Yester',
			longLabel: 'Yesterday',
			todoIdentifiers: ['yesterday-item-a', 'yesterday-item-b'],
		},
	])
})

it('formats relative labels for previous-day groups including previous years', () => {
	expect(formatPreviousDayGroupLabels('2026-11-28', '2026-11-29')).toEqual({
		shortLabel: 'Yester',
		longLabel: 'Yesterday',
	})
	expect(formatPreviousDayGroupLabels('2026-11-26', '2026-11-29')).toEqual({
		shortLabel: '3d ago',
		longLabel: '3 days ago',
	})
	expect(formatPreviousDayGroupLabels('2026-11-19', '2026-11-29')).toEqual({
		shortLabel: 'Nov 19',
		longLabel: 'Nov 19',
	})
	expect(formatPreviousDayGroupLabels('2025-12-20', '2026-11-29')).toEqual({
		shortLabel: 'Dec 20',
		longLabel: 'Dec 20, 2025',
	})
	expect(formatPreviousDayGroupLabels('2026-11-29', '2026-11-29')).toBeNull()
})

it('filters by query and star role', () => {
	const todos: (Todo | undefined)[] = [
		createTodo('todo-1', 'Alpha Task'),
		createTodo('todo-2', 'Beta Task'),
	]
	const wayfinderOrder: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('todo-2', 'b'),
	]

	const result = attachWayfinderMetadata(
		todos,
		[],
		wayfinderOrder,
		'alpha',
		allowAllStarRoles,
	)

	expect(result).toHaveLength(1)
	expect(result[0].id).toBe('todo-1')
})

it('excludes completed todos from Today and previous-day log lists', () => {
	const items: WayfinderTodoListItem[] = [
		createWayfinderItem('completed-today', {
			order: 'a',
			pickedDate: '2026-11-29',
			completedAt: new Date(),
		}),
		createWayfinderItem('completed-yesterday', {
			order: 'b',
			pickedDate: '2026-11-28',
			completedAt: new Date(),
		}),
	]

	expect(selectTodayWayfinderItems(items, '2026-11-29')).toEqual([])
	expect(selectPreviousDayWayfinderItems(items, '2026-11-29')).toEqual([])
})

it('returns empty array for previous-day picks when no items have a pickedDate before todayDate', () => {
	const items: WayfinderTodoListItem[] = [
		createWayfinderItem('unpicked', { order: 'a' }),
		createWayfinderItem('picked-today', {
			order: 'b',
			pickedDate: '2026-11-29',
		}),
	]

	expect(selectPreviousDayWayfinderItems(items, '2026-11-29')).toEqual([])
	expect(groupPreviousDayWayfinderItems(items, '2026-11-29')).toEqual([])
})

it('excludes completed todos even when they still have wayfinder order entries', () => {
	const todos: (Todo | undefined)[] = [
		createTodo('todo-1', 'Uncompleted First'),
		{ ...createTodo('todo-2', 'Completed Middle'), completedAt: new Date() },
		createTodo('todo-3', 'Uncompleted Last'),
	]
	const wayfinderOrder: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('todo-2', 'b'),
		createWayfinderOrder('todo-3', 'c'),
	]

	const result = attachWayfinderMetadata(
		todos,
		[],
		wayfinderOrder,
		'',
		allowAllStarRoles,
	)

	expect(result.map(item => item.id)).toEqual(['todo-1', 'todo-3'])
})

it('handles undefined todos without throwing when orphaned entries exist', () => {
	const todos: (Todo | undefined)[] = [
		createTodo('todo-1', 'Existing Todo'),
		undefined,
		createTodo('todo-3', 'Another Existing Todo'),
	]
	const wayfinderOrder: WayfinderOrder[] = [
		createWayfinderOrder('todo-1', 'a'),
		createWayfinderOrder('deleted-todo-2', 'b'),
		createWayfinderOrder('todo-3', 'c'),
	]

	const result = attachWayfinderMetadata(
		todos,
		[],
		wayfinderOrder,
		'',
		allowAllStarRoles,
	)

	expect(result).toHaveLength(2)
	expect(result.map(item => item.id)).toEqual(['todo-1', 'todo-3'])
	expect(result.map(item => item.order)).toEqual(['a', 'c'])
})

it('returns empty array when all todos are undefined', () => {
	const todos: (Todo | undefined)[] = [undefined, undefined]
	const wayfinderOrder: WayfinderOrder[] = [
		createWayfinderOrder('orphan-1', 'a'),
		createWayfinderOrder('orphan-2', 'b'),
	]

	const result = attachWayfinderMetadata(
		todos,
		[],
		wayfinderOrder,
		'',
		allowAllStarRoles,
	)

	expect(result).toEqual([])
})

it('returns empty array when given empty inputs', () => {
	const result = attachWayfinderMetadata([], [], [], '', allowAllStarRoles)
	expect(result).toEqual([])
})

it('ignores malformed pickedDate values and handles invalid Date or mismatched array lengths safely', () => {
	expect(formatLocalCalendarDate(new Date(Number.NaN))).toMatch(
		/^\d{4}-\d{2}-\d{2}$/,
	)
	expect(isPickedForToday({ pickedDate: '' }, '')).toBe(false)
	expect(isPickedForToday({ pickedDate: 'not-a-date' }, '2026-11-29')).toBe(
		false,
	)
	expect(isValidCalendarDate('2026-02-31')).toBe(false)
	expect(isValidCalendarDate('2026-99-99')).toBe(false)
	expect(resolveCalendarDate('2026-11-29')).toBe('2026-11-29')
	expect(resolveCalendarDate('2026-99-99')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
	expect(resolveCalendarDate('')).toMatch(/^\d{4}-\d{2}-\d{2}$/)

	const malformedItems: WayfinderTodoListItem[] = [
		createWayfinderItem('empty-picked-date', {
			order: 'a',
			pickedDate: '',
		}),
		createWayfinderItem('invalid-picked-date', {
			order: 'b',
			pickedDate: 'invalid',
		}),
		createWayfinderItem('impossible-calendar-date', {
			order: 'c',
			pickedDate: '2026-02-31',
		}),
	]
	expect(selectTodayWayfinderItems(malformedItems, '2026-02-31')).toEqual([])
	expect(selectTodayWayfinderItems(malformedItems, '2026-11-29')).toEqual([])
	expect(selectPreviousDayWayfinderItems(malformedItems, '2026-11-29')).toEqual(
		[],
	)
	expect(selectPreviousDayWayfinderItems(malformedItems, 'invalid')).toEqual([])
	expect(formatPreviousDayGroupLabels('invalid', '2026-11-29')).toBeNull()
	expect(formatPreviousDayGroupLabels('2026-02-31', '2026-11-29')).toBeNull()

	const mismatchedResult = attachWayfinderMetadata(
		[createTodo('todo-1'), createTodo('todo-2')],
		[],
		[createWayfinderOrder('todo-1', 'a')],
		'',
		allowAllStarRoles,
	)
	expect(mismatchedResult.map(item => item.id)).toEqual(['todo-1'])
})

it('shows the database section on Today during planning mode, on star role and All views, and during search', () => {
	expect(
		shouldShowDatabaseSection({
			isTodayView: true,
			isPlanningMode: true,
			query: '',
		}),
	).toBe(true)
	expect(
		shouldShowDatabaseSection({
			isTodayView: false,
			isPlanningMode: false,
			query: '',
		}),
	).toBe(true)
	expect(
		shouldShowDatabaseSection({
			isTodayView: false,
			isPlanningMode: true,
			query: '',
		}),
	).toBe(true)
	expect(
		shouldShowDatabaseSection({
			isTodayView: true,
			isPlanningMode: false,
			query: 'bins',
		}),
	).toBe(true)
})

it('hides the database section on the normal Today view when planning mode is off', () => {
	expect(
		shouldShowDatabaseSection({
			isTodayView: true,
			isPlanningMode: false,
			query: '',
		}),
	).toBe(false)
})

it('shows the wayfinder Plan button only on Today when nothing is planned', () => {
	expect(
		shouldShowWayfinderPlanButton({
			isTodayView: true,
			isTodaySelectionLoaded: true,
			hasPlannedForToday: false,
			isPlanningMode: false,
			query: '',
		}),
	).toBe(true)
})

it('hides the wayfinder Plan button on other views, when something is planned, during planning mode, during search, or before Today selection loads', () => {
	expect(
		shouldShowWayfinderPlanButton({
			isTodayView: false,
			isTodaySelectionLoaded: true,
			hasPlannedForToday: false,
			isPlanningMode: false,
			query: '',
		}),
	).toBe(false)
	expect(
		shouldShowWayfinderPlanButton({
			isTodayView: true,
			isTodaySelectionLoaded: true,
			hasPlannedForToday: true,
			isPlanningMode: false,
			query: '',
		}),
	).toBe(false)
	expect(
		shouldShowWayfinderPlanButton({
			isTodayView: true,
			isTodaySelectionLoaded: true,
			hasPlannedForToday: false,
			isPlanningMode: true,
			query: '',
		}),
	).toBe(false)
	expect(
		shouldShowWayfinderPlanButton({
			isTodayView: true,
			isTodaySelectionLoaded: true,
			hasPlannedForToday: false,
			isPlanningMode: false,
			query: 'bins',
		}),
	).toBe(false)
	expect(
		shouldShowWayfinderPlanButton({
			isTodayView: true,
			isTodaySelectionLoaded: false,
			hasPlannedForToday: false,
			isPlanningMode: false,
			query: '',
		}),
	).toBe(false)
})

it('attaches Today order metadata to both Wayfinder and Database todos while preserving snooze state', () => {
	const expiredSnooze = new Date('2020-01-01')
	const todos: (Todo | undefined)[] = [
		createTodo('wayfinder-todo', 'Wayfinder Task'),
		createTodo('database-todo', 'Database Task'),
	]
	const todayOrder: TodayOrder[] = [
		createTodayOrder('wayfinder-todo', '2026-11-29', 'b'),
		createTodayOrder('database-todo', '2026-11-29', 'a'),
	]
	const wayfinderOrder: WayfinderOrder[] = [
		createWayfinderOrder('wayfinder-todo', 'role-1', {
			snoozedUntil: expiredSnooze,
		}),
	]

	const result = attachTodayMetadata(
		todos,
		[],
		todayOrder,
		wayfinderOrder,
		'',
		allowAllStarRoles,
	)

	expect(result).toHaveLength(2)
	expect(result[0]).toMatchObject({
		id: 'wayfinder-todo',
		order: 'role-1',
		snoozedUntil: expiredSnooze,
		pickedDate: '2026-11-29',
		todayOrder: 'b',
	})
	expect(result[1]).toMatchObject({
		id: 'database-todo',
		pickedDate: '2026-11-29',
		todayOrder: 'a',
	})
	expect(result[1].order).toBeUndefined()
})

it('keeps database-only Today picks out of permanent Wayfinder lists while preserving them on Today', () => {
	const wayfinderTodos: Todo[] = [
		createTodo('wayfinder-unpicked'),
		createTodo('wayfinder-picked'),
	]
	const todayTodos: Todo[] = [
		createTodo('wayfinder-picked'),
		createTodo('database-picked'),
	]
	const wayfinderEntries: WayfinderOrder[] = [
		createWayfinderOrder('wayfinder-unpicked', 'a'),
		createWayfinderOrder('wayfinder-picked', 'b'),
	]
	const todayEntries: TodayOrder[] = [
		createTodayOrder('wayfinder-picked', '2026-11-29', 'm'),
		createTodayOrder('database-picked', '2026-11-29', 'a'),
	]

	const todayItems = attachTodayMetadata(
		todayTodos,
		[],
		todayEntries,
		wayfinderEntries,
		'',
		allowAllStarRoles,
	)
	const permanentItems = attachWayfinderMetadata(
		wayfinderTodos,
		[],
		wayfinderEntries,
		'',
		allowAllStarRoles,
		todayEntries,
	)

	expect(
		selectTodayWayfinderItems(todayItems, '2026-11-29').map(item => item.id),
	).toEqual(['database-picked', 'wayfinder-picked'])
	expect(
		selectPermanentWayfinderItems(permanentItems).map(item => item.id),
	).toEqual(['wayfinder-unpicked', 'wayfinder-picked'])

	const exclusionTodayEntries: TodayOrder[] = [
		createTodayOrder('database-picked-today', '2026-11-29', 'a'),
		createTodayOrder('database-picked-yesterday', '2026-11-28', 'a'),
	]
	expect(
		selectDatabaseExcludedTodoIds(
			wayfinderEntries,
			exclusionTodayEntries,
			false,
		),
	).toEqual(['wayfinder-unpicked', 'wayfinder-picked'])
	expect(
		selectDatabaseExcludedTodoIds(
			wayfinderEntries,
			exclusionTodayEntries,
			true,
		),
	).toEqual([
		'wayfinder-unpicked',
		'wayfinder-picked',
		'database-picked-today',
		'database-picked-yesterday',
	])
})

it('skips todos whose order entries are misaligned by todo id', () => {
	const wayfinderResult = attachWayfinderMetadata(
		[createTodo('todo-1')],
		[],
		[createWayfinderOrder('other-todo', 'a')],
		'',
		allowAllStarRoles,
	)
	const todayResult = attachTodayMetadata(
		[createTodo('todo-1')],
		[],
		[createTodayOrder('other-todo', '2026-11-29', 'a')],
		[],
		'',
		allowAllStarRoles,
	)

	expect(wayfinderResult).toEqual([])
	expect(todayResult).toEqual([])
})

it('indexes every active todo by identifier', () => {
	const result = indexActiveTodosById(
		['first', 'second'],
		[createTodo('first'), createTodo('second')],
	)

	expect(Array.from(result.keys())).toEqual(['first', 'second'])
})

it('skips missing and completed todos while indexing the rest', () => {
	const result = indexActiveTodosById(
		['missing', 'completed', 'active'],
		[
			undefined,
			{ ...createTodo('completed'), completedAt: new Date() },
			createTodo('active'),
		],
	)

	expect(Array.from(result.keys())).toEqual(['active'])
})

it('returns an empty index for empty inputs', () => {
	const result = indexActiveTodosById([], [])

	expect(result.size).toBe(0)
})
