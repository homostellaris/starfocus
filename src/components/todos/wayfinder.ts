import dayjs from 'dayjs'
import _ from 'lodash'
import {
	TodayOrder,
	Todo,
	Visit,
	WayfinderOrder,
	WayfinderTodoListItem,
} from '../db'
import { matchesQuery } from '../search/matchesQuery'

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

export function formatLocalCalendarDate(date: Date = new Date()): string {
	const resolvedDate =
		date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date()
	return dayjs(resolvedDate).format('YYYY-MM-DD')
}

export function isValidCalendarDate(
	value: string | undefined,
): value is string {
	if (typeof value !== 'string' || !CALENDAR_DATE_PATTERN.test(value)) {
		return false
	}
	const [year, month, day] = parseCalendarDateParts(value)
	const candidateDate = new Date(Date.UTC(year, month - 1, day))
	return (
		candidateDate.getUTCFullYear() === year &&
		candidateDate.getUTCMonth() === month - 1 &&
		candidateDate.getUTCDate() === day
	)
}

export function resolveCalendarDate(todayDate?: string): string {
	return isValidCalendarDate(todayDate) ? todayDate : formatLocalCalendarDate()
}

type TodayOrderable = { todayOrder?: string; order?: string }

type PickableItem = TodayOrderable & {
	pickedDate?: string
	completedAt?: Date
}

export interface PreviousDayWayfinderGroup<
	ItemType extends PickableItem = WayfinderTodoListItem,
> {
	date: string
	shortLabel: string
	longLabel: string
	todos: ItemType[]
}

export function isPickedForToday(
	item: { pickedDate?: string },
	todayDate: string = formatLocalCalendarDate(),
): boolean {
	return (
		isValidCalendarDate(item.pickedDate) &&
		isValidCalendarDate(todayDate) &&
		item.pickedDate === todayDate
	)
}

export function shouldShowDatabaseSection({
	isTodayView,
	isPlanningMode,
	query,
}: {
	isTodayView: boolean
	isPlanningMode: boolean
	query: string
}): boolean {
	if (query) return true
	if (!isTodayView) return true
	return isPlanningMode
}

export function shouldShowWayfinderPlanButton({
	isTodayView,
	isTodaySelectionLoaded,
	hasPlannedForToday,
	isPlanningMode,
	query,
}: {
	isTodayView: boolean
	isTodaySelectionLoaded: boolean
	hasPlannedForToday: boolean
	isPlanningMode: boolean
	query: string
}): boolean {
	return (
		isTodayView &&
		isTodaySelectionLoaded &&
		!query &&
		!hasPlannedForToday &&
		!isPlanningMode
	)
}

// Entries picked before todayOrder existed (or via older clients) fall back to their role order key.
export function todayOrderKey(item: TodayOrderable): string {
	return item.todayOrder || item.order || ''
}

export function compareTodayWayfinderOrder(
	firstItem: TodayOrderable,
	secondItem: TodayOrderable,
): number {
	return (
		compareKeys(todayOrderKey(firstItem), todayOrderKey(secondItem)) ||
		compareWayfinderRoleOrder(firstItem, secondItem)
	)
}

export function selectTodayWayfinderItems<ItemType extends PickableItem>(
	items: ItemType[],
	todayDate: string = formatLocalCalendarDate(),
): ItemType[] {
	return items
		.filter(item => !item.completedAt && isPickedForToday(item, todayDate))
		.sort(compareTodayWayfinderOrder)
}

export function compareWayfinderRoleOrder(
	firstItem: { order?: string },
	secondItem: { order?: string },
): number {
	return compareKeys(firstItem.order ?? '', secondItem.order ?? '')
}

function compareKeys(firstKey: string, secondKey: string): number {
	if (firstKey < secondKey) return -1
	if (firstKey > secondKey) return 1
	return 0
}

export function selectPermanentWayfinderItems<
	ItemType extends { order?: string },
>(items: ItemType[]): ItemType[] {
	return [...items].sort(compareWayfinderRoleOrder)
}

export function selectDatabaseExcludedTodoIds(
	wayfinderEntries: WayfinderOrder[],
	todayEntries: TodayOrder[],
	isTodayScopedView: boolean,
): string[] {
	const wayfinderTodoIds = wayfinderEntries.map(({ todoId }) => todoId)
	if (!isTodayScopedView) return wayfinderTodoIds

	const todayTodoIds = todayEntries
		.filter(entry => isValidCalendarDate(entry.pickedDate))
		.map(({ todoId }) => todoId)
	return Array.from(new Set([...wayfinderTodoIds, ...todayTodoIds]))
}

export function selectPreviousDayWayfinderItems<ItemType extends PickableItem>(
	items: ItemType[],
	todayDate: string = formatLocalCalendarDate(),
): Array<ItemType & { pickedDate: string }> {
	if (!isValidCalendarDate(todayDate)) return []

	return items
		.filter(
			(item): item is ItemType & { pickedDate: string } =>
				!item.completedAt &&
				isValidCalendarDate(item.pickedDate) &&
				item.pickedDate < todayDate,
		)
		.sort(comparePreviousDayWayfinderOrder)
}

export function groupPreviousDayWayfinderItems<ItemType extends PickableItem>(
	items: ItemType[],
	todayDate: string = formatLocalCalendarDate(),
): PreviousDayWayfinderGroup<ItemType & { pickedDate: string }>[] {
	const previousItems = selectPreviousDayWayfinderItems(items, todayDate)
	const groups: PreviousDayWayfinderGroup<ItemType & { pickedDate: string }>[] =
		[]

	for (const item of previousItems) {
		const lastGroup = groups[groups.length - 1]
		if (lastGroup && lastGroup.date === item.pickedDate) {
			lastGroup.todos.push(item)
			continue
		}

		const labels = formatPreviousDayGroupLabels(item.pickedDate, todayDate)
		groups.push({
			date: item.pickedDate,
			shortLabel: labels?.shortLabel ?? item.pickedDate,
			longLabel: labels?.longLabel ?? item.pickedDate,
			todos: [item],
		})
	}

	return groups
}

export function formatPreviousDayGroupLabels(
	pickedDate: string | undefined,
	todayDate: string = formatLocalCalendarDate(),
): { shortLabel: string; longLabel: string } | null {
	if (!isValidCalendarDate(pickedDate) || !isValidCalendarDate(todayDate)) {
		return null
	}
	if (pickedDate >= todayDate) return null

	const daysAgo = calendarDaysBetween(pickedDate, todayDate)
	if (daysAgo === 1) {
		return { shortLabel: 'Yester', longLabel: 'Yesterday' }
	}
	if (daysAgo < 7) {
		return { shortLabel: `${daysAgo}d ago`, longLabel: `${daysAgo} days ago` }
	}

	const [pickedYear, pickedMonth, pickedDay] =
		parseCalendarDateParts(pickedDate)
	const [todayYear] = parseCalendarDateParts(todayDate)
	const localDate = new Date(pickedYear, pickedMonth - 1, pickedDay)
	const shortLabel = dayjs(localDate).format('MMM D')
	const longLabel =
		pickedYear === todayYear
			? shortLabel
			: dayjs(localDate).format('MMM D, YYYY')
	return { shortLabel, longLabel }
}

export function attachWayfinderMetadata(
	wayfinderTodos: (Todo | undefined)[],
	visits: Visit[],
	wayfinderOrder: WayfinderOrder[],
	query: string,
	inActiveStarRoles: (todo: Todo) => boolean,
	todayOrder: TodayOrder[] = [],
): WayfinderTodoListItem[] {
	const todayOrderByTodoId = new Map(
		todayOrder.map(entry => [entry.todoId, entry]),
	)

	return filterAndAttachOrderItems(
		wayfinderTodos,
		visits,
		(todo, index, todoVisits) => {
			const orderEntry = wayfinderOrder[index]
			if (!orderEntry || orderEntry.todoId !== todo.id) return null
			const todayEntry = todayOrderByTodoId.get(todo.id)
			return {
				...todo,
				visits: todoVisits,
				order: orderEntry.order,
				snoozedUntil: orderEntry.snoozedUntil,
				...(todayEntry
					? {
							pickedDate: todayEntry.pickedDate,
							todayOrder: todayEntry.todayOrder,
						}
					: {}),
			}
		},
		query,
		inActiveStarRoles,
	)
}

export function attachTodayMetadata(
	todayTodos: (Todo | undefined)[],
	visits: Visit[],
	todayOrder: TodayOrder[],
	wayfinderOrder: WayfinderOrder[],
	query: string,
	inActiveStarRoles: (todo: Todo) => boolean,
): WayfinderTodoListItem[] {
	const wayfinderOrderByTodoId = new Map(
		wayfinderOrder.map(entry => [entry.todoId, entry]),
	)

	return filterAndAttachOrderItems(
		todayTodos,
		visits,
		(todo, index, todoVisits) => {
			const todayEntry = todayOrder[index]
			if (!todayEntry || todayEntry.todoId !== todo.id) return null
			const wayfinderEntry = wayfinderOrderByTodoId.get(todo.id)
			return {
				...todo,
				visits: todoVisits,
				pickedDate: todayEntry.pickedDate,
				todayOrder: todayEntry.todayOrder,
				...(wayfinderEntry
					? {
							order: wayfinderEntry.order,
							snoozedUntil: wayfinderEntry.snoozedUntil,
						}
					: {}),
			}
		},
		query,
		inActiveStarRoles,
	)
}

export function indexActiveTodosById(
	todoIds: string[],
	todos: (Todo | undefined)[],
): { todoById: Map<string, Todo>; hasOrphanedEntries: boolean } {
	const todoById = new Map<string, Todo>()
	let hasOrphanedEntries = false

	todos.forEach((todo, index) => {
		if (todo === undefined || todo.completedAt) {
			hasOrphanedEntries = true
			return
		}
		todoById.set(todoIds[index], todo)
	})

	return { todoById, hasOrphanedEntries }
}

function filterAndAttachOrderItems(
	todos: (Todo | undefined)[],
	visits: Visit[],
	buildCandidate: (
		todo: Todo,
		index: number,
		todoVisits: Visit[] | undefined,
	) => WayfinderTodoListItem | null,
	query: string,
	inActiveStarRoles: (todo: Todo) => boolean,
): WayfinderTodoListItem[] {
	const visitsByTodoId = _.groupBy(visits, 'todoId')
	const items: WayfinderTodoListItem[] = []

	for (let index = 0; index < todos.length; index++) {
		const todo = todos[index]
		if (!todo || todo.completedAt) continue

		const candidateItem = buildCandidate(todo, index, visitsByTodoId[todo.id])
		if (!candidateItem) continue

		if (
			matchesQuery(query, candidateItem) &&
			(Boolean(query) || inActiveStarRoles(candidateItem))
		) {
			items.push(candidateItem)
		}
	}

	return items
}

function comparePreviousDayWayfinderOrder(
	firstItem: PickableItem & { pickedDate: string },
	secondItem: PickableItem & { pickedDate: string },
): number {
	if (firstItem.pickedDate < secondItem.pickedDate) return -1
	if (firstItem.pickedDate > secondItem.pickedDate) return 1
	return compareTodayWayfinderOrder(firstItem, secondItem)
}

function calendarDaysBetween(startDate: string, endDate: string): number {
	return Math.round(
		(calendarDateToUtcTimestamp(endDate) -
			calendarDateToUtcTimestamp(startDate)) /
			MILLISECONDS_PER_DAY,
	)
}

function calendarDateToUtcTimestamp(dateString: string): number {
	const [year, month, day] = parseCalendarDateParts(dateString)
	return Date.UTC(year, month - 1, day)
}

function parseCalendarDateParts(dateString: string): [number, number, number] {
	const [year, month, day] = dateString.split('-').map(Number)
	return [year, month, day]
}
