import { Todo } from '../db'

export type StarRoleOrderMap = Map<string, number>

export function sortByStarPoints<T extends Pick<Todo, 'starPoints'>>(
	todos: T[],
): T[] {
	return [...todos].sort(
		(firstTodo, secondTodo) =>
			normalizeStarPoints(secondTodo.starPoints) -
			normalizeStarPoints(firstTodo.starPoints),
	)
}

export function starSort<T extends Pick<Todo, 'starPoints' | 'starRole'>>(
	todos: T[],
	starRoleOrderMap: StarRoleOrderMap,
): T[] {
	return [...todos].sort((firstTodo, secondTodo) => {
		const pointDifference =
			normalizeStarPoints(secondTodo.starPoints) -
			normalizeStarPoints(firstTodo.starPoints)
		if (pointDifference !== 0) {
			return pointDifference
		}

		return starRoleOrder(firstTodo, secondTodo, starRoleOrderMap)
	})
}

function normalizeStarPoints(starPoints: number | undefined): number {
	return typeof starPoints === 'number' &&
		Number.isFinite(starPoints) &&
		starPoints > 0
		? starPoints
		: 0
}

function starRoleOrder<T extends Pick<Todo, 'starRole'>>(
	firstTodo: T,
	secondTodo: T,
	starRoleOrderMap: StarRoleOrderMap,
): number {
	const firstOrder = firstTodo.starRole
		? starRoleOrderMap.get(firstTodo.starRole)
		: undefined
	const secondOrder = secondTodo.starRole
		? starRoleOrderMap.get(secondTodo.starRole)
		: undefined
	if (firstOrder === undefined && secondOrder === undefined) return 0
	if (firstOrder === undefined) return 1
	if (secondOrder === undefined) return -1
	return firstOrder - secondOrder
}
