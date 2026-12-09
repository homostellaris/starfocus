import { starMudder } from '../common/order'
import { TodayOrder, Todo, WayfinderOrder } from '../db'
import { matchesQuery } from '../search/matchesQuery'
import { starSort, StarRoleOrderMap } from '../todos/starSort'
import {
	compareTodayWayfinderOrder,
	compareWayfinderRoleOrder,
	isPickedForToday,
} from '../todos/wayfinder'

export function computeVisibleWayfinderStarSortUpdates(
	entries: WayfinderOrder[],
	todos: Array<Todo | undefined>,
	starRoleOrderMap: StarRoleOrderMap,
	query: string,
	inActiveStarRoles: (todo: Todo) => boolean,
): WayfinderOrder[] {
	const visiblePairs = entries
		.map((entry, index) => ({ entry, todo: todos[index] }))
		.filter(
			(pair): pair is { entry: WayfinderOrder; todo: Todo } =>
				pair.todo !== undefined &&
				!pair.todo.completedAt &&
				matchesQuery(query, {
					...pair.todo,
					snoozedUntil: pair.entry.snoozedUntil,
				}) &&
				(Boolean(query) || inActiveStarRoles(pair.todo)),
		)

	return computeSortedSlotUpdates<WayfinderOrder>(
		visiblePairs,
		compareWayfinderRoleOrder,
		entry => entry.order,
		starRoleOrderMap,
		(entry, todoId, slotKey) => ({
			...entry,
			todoId,
			order: slotKey,
		}),
	)
}

export function computeVisibleTodayStarSortUpdates(
	todayEntries: TodayOrder[],
	wayfinderEntries: Array<WayfinderOrder | undefined>,
	todos: Array<Todo | undefined>,
	starRoleOrderMap: StarRoleOrderMap,
	todayDate: string,
): TodayOrder[] {
	const visiblePairs = todayEntries
		.map((entry, index) => ({
			entry,
			todo: todos[index],
			wayfinderEntry: wayfinderEntries[index],
		}))
		.filter(
			(
				pair,
			): pair is {
				entry: TodayOrder
				todo: Todo
				wayfinderEntry: WayfinderOrder | undefined
			} =>
				pair.todo !== undefined &&
				!pair.todo.completedAt &&
				isPickedForToday(pair.entry, todayDate) &&
				matchesQuery('', {
					...pair.todo,
					snoozedUntil: pair.wayfinderEntry?.snoozedUntil,
				}),
		)

	return computeSortedSlotUpdates<TodayOrder>(
		visiblePairs,
		compareTodayWayfinderOrder,
		entry => entry.todayOrder,
		starRoleOrderMap,
		(entry, todoId, slotKey) => ({
			...entry,
			todoId,
			todayOrder: slotKey,
		}),
	)
}

function computeSortedSlotUpdates<EntryType>(
	visiblePairs: Array<{ entry: EntryType; todo: Todo }>,
	compareEntries: (firstEntry: EntryType, secondEntry: EntryType) => number,
	readSlotKey: (entry: EntryType) => string,
	starRoleOrderMap: StarRoleOrderMap,
	applySlotKey: (
		entry: EntryType,
		todoId: string,
		slotKey: string,
	) => EntryType,
): EntryType[] {
	const orderedPairs = [...visiblePairs].sort((firstPair, secondPair) =>
		compareEntries(firstPair.entry, secondPair.entry),
	)
	const visibleOrderSlots = resolveStrictlyAscendingSlots(
		orderedPairs.map(({ entry }) => readSlotKey(entry)),
	)
	const sortedTodos = starSort(
		orderedPairs.map(({ todo }) => todo),
		starRoleOrderMap,
	)
	const entryByTodoId = new Map(
		orderedPairs.map(({ entry, todo }) => [todo.id, entry]),
	)

	return sortedTodos.map((todo, index) =>
		applySlotKey(
			entryByTodoId.get(todo.id)!,
			todo.id,
			visibleOrderSlots[index],
		),
	)
}

function resolveStrictlyAscendingSlots(rawSlots: string[]): string[] {
	const hasStrictlyAscendingSlots = rawSlots.every(
		(slot, index) =>
			Boolean(slot) && (index === 0 || rawSlots[index - 1] < slot),
	)
	return hasStrictlyAscendingSlots ? rawSlots : starMudder(rawSlots.length)
}
