import order, {
	calculateReorderIndices,
	MAX_ORDER_KEY_LENGTH,
	starMudder,
} from '../common/order'
import {
	db,
	DexieStarfocus,
	ListType,
	TodayOrder,
	Todo,
	WayfinderMeta,
	WayfinderOrder,
} from '../db'
import posthog from 'posthog-js'
import {
	compareTodayWayfinderOrder,
	formatLocalCalendarDate,
	resolveCalendarDate,
	todayOrderKey,
} from './wayfinder'

export class TodoRepository {
	constructor(private readonly db: DexieStarfocus) {}

	async addToTopOfWayfinder(todoId: string, todayDate?: string): Promise<void> {
		if (!todoId) return
		const resolvedTodayDate =
			todayDate !== undefined ? resolveCalendarDate(todayDate) : undefined

		await this.db.transaction(
			'rw',
			this.db.wayfinderOrder,
			this.db.todayOrder,
			async () => {
				const existingEntry = await this.db.wayfinderOrder.get(todoId)
				const newOrder = await this.allocateTopWayfinderOrder('add_to_top')
				await this.db.wayfinderOrder.put({
					...(existingEntry ?? {}),
					todoId,
					order: newOrder,
				})
				if (newOrder.length > MAX_ORDER_KEY_LENGTH) {
					await this.rebalanceWayfinderOrder(newOrder, 'add_to_top')
				}

				if (resolvedTodayDate) {
					const newTodayOrder = await this.allocateTodayOrderAtBoundary(
						resolvedTodayDate,
						'top',
						'add_to_top',
						todoId,
					)
					await this.db.todayOrder.put({
						todoId,
						pickedDate: resolvedTodayDate,
						todayOrder: newTodayOrder,
					})
					if (newTodayOrder.length > MAX_ORDER_KEY_LENGTH) {
						await this.rebalanceTodayOrder(
							resolvedTodayDate,
							newTodayOrder,
							'add_to_top',
						)
					}
				}
			},
		)
	}

	async toggleTodaySelection(
		todoId: string,
		todayDate: string = formatLocalCalendarDate(),
	): Promise<boolean> {
		if (!todoId) return false
		const resolvedTodayDate = resolveCalendarDate(todayDate)

		return this.db.transaction(
			'rw',
			this.db.todos,
			this.db.todayOrder,
			async () => {
				const existingTodo = await this.db.todos.get(todoId)
				if (!existingTodo) return false
				const wasCompleted = Boolean(existingTodo.completedAt)
				if (wasCompleted) {
					await this.db.todos.update(todoId, { completedAt: undefined })
				}

				const existingTodayEntry = await this.db.todayOrder.get(todoId)

				if (!wasCompleted && existingTodayEntry?.pickedDate === resolvedTodayDate) {
					await this.db.todayOrder.delete(todoId)
					return false
				}

				const newTodayOrder = await this.allocateTodayOrderAtBoundary(
					resolvedTodayDate,
					'bottom',
					'toggle_today',
					todoId,
				)

				await this.db.todayOrder.put({
					todoId,
					pickedDate: resolvedTodayDate,
					todayOrder: newTodayOrder,
				})

				if (newTodayOrder.length > MAX_ORDER_KEY_LENGTH) {
					await this.rebalanceTodayOrder(
						resolvedTodayDate,
						newTodayOrder,
						'toggle_today',
					)
				}

				return true
			},
		)
	}

	async moveToTopOfToday(
		todoId: string,
		todayDate: string = formatLocalCalendarDate(),
	): Promise<void> {
		if (!todoId) return
		const resolvedTodayDate = resolveCalendarDate(todayDate)

		await this.db.transaction('rw', this.db.todayOrder, async () => {
			const todayEntries = await this.sortedTodayEntries(resolvedTodayDate)
			const [firstTodayEntry] = todayEntries
			const isPickedForToday = todayEntries.some(
				entry => entry.todoId === todoId,
			)
			if (!isPickedForToday || firstTodayEntry.todoId === todoId) return

			const newTodayOrder = await this.allocateTodayOrderAtBoundary(
				resolvedTodayDate,
				'top',
				'move_to_top',
				todoId,
			)
			await this.db.todayOrder.update(todoId, {
				todayOrder: newTodayOrder,
			})
			if (newTodayOrder.length > MAX_ORDER_KEY_LENGTH) {
				await this.rebalanceTodayOrder(
					resolvedTodayDate,
					newTodayOrder,
					'move_to_top',
				)
			}
		})
	}

	async moveToTopOfWayfinder(todoId: string): Promise<void> {
		if (!todoId) return

		await this.db.transaction('rw', this.db.wayfinderOrder, async () => {
			const existingEntry = await this.db.wayfinderOrder.get(todoId)
			if (!existingEntry) return

			const firstItem = await this.db.wayfinderOrder.orderBy('order').first()
			if (!firstItem || firstItem.todoId === todoId) return

			const newOrder = await this.allocateTopWayfinderOrder('move_to_top')
			await this.db.wayfinderOrder.update(todoId, {
				order: newOrder,
			})
			if (newOrder.length > MAX_ORDER_KEY_LENGTH) {
				await this.rebalanceWayfinderOrder(newOrder, 'move_to_top')
			}
		})
	}

	async reorderTodayWayfinder(
		fromTodoId: string,
		toTodoId: string,
		todayDate: string = formatLocalCalendarDate(),
	): Promise<void> {
		if (!fromTodoId || !toTodoId || fromTodoId === toTodoId) return
		const resolvedTodayDate = resolveCalendarDate(todayDate)

		await this.db.transaction('rw', this.db.todayOrder, async () => {
			const newTodayOrder = await this.allocateOrderWithRebalanceFallback(
				() => this.todayNeighbourKeys(fromTodoId, toTodoId, resolvedTodayDate),
				triggerKey =>
					this.rebalanceTodayOrder(
						resolvedTodayDate,
						triggerKey,
						'unordered_today_keys',
					),
			)
			if (newTodayOrder === null) return

			await this.db.todayOrder.update(fromTodoId, {
				todayOrder: newTodayOrder,
			})

			if (newTodayOrder.length > MAX_ORDER_KEY_LENGTH) {
				await this.rebalanceTodayOrder(
					resolvedTodayDate,
					newTodayOrder,
					'drag_and_drop',
				)
			}
		})
	}

	async reorderWayfinder(fromTodoId: string, toTodoId: string): Promise<void> {
		if (!fromTodoId || !toTodoId || fromTodoId === toTodoId) return

		await this.db.transaction('rw', this.db.wayfinderOrder, async () => {
			const newOrder = await this.allocateOrderWithRebalanceFallback(
				() => this.wayfinderNeighbourKeys(fromTodoId, toTodoId),
				triggerKey =>
					this.rebalanceWayfinderOrder(triggerKey, 'unordered_wayfinder_keys'),
			)
			if (newOrder === null) return

			await this.db.wayfinderOrder.update(fromTodoId, {
				order: newOrder,
			})

			if (newOrder.length > MAX_ORDER_KEY_LENGTH) {
				await this.rebalanceWayfinderOrder(newOrder, 'drag_and_drop')
			}
		})
	}

	async rebalanceTodayOrder(
		todayDate: string = formatLocalCalendarDate(),
		triggerKey?: string,
		triggerSource?: string,
	): Promise<void> {
		const resolvedTodayDate = resolveCalendarDate(todayDate)
		await this.db.transaction('rw', this.db.todayOrder, async () => {
			const todayEntries = await this.sortedTodayEntries(resolvedTodayDate)
			if (todayEntries.length === 0) return

			console.info(
				`[TodoRepository] Rebalancing Today order keys (Trigger key: "${triggerKey || ''}", source: ${triggerSource || 'unknown'}). Total items: ${todayEntries.length}`,
			)
			posthog.capture('todo_database_rebalanced', {
				list_type: 'today_wayfinder',
				item_count: todayEntries.length,
				trigger_key: triggerKey,
				trigger_key_length: triggerKey?.length,
				trigger_source: triggerSource,
			})
			const newOrderKeys = starMudder(todayEntries.length)
			await Promise.all(
				todayEntries.map((item, index) =>
					this.db.todayOrder.update(item.todoId, {
						todayOrder: newOrderKeys[index],
					}),
				),
			)
		})
	}

	async migrateAsteroidFieldToWayfinder(): Promise<void> {
		await this.db.transaction(
			'rw',
			this.db.asteroidFieldOrder,
			this.db.wayfinderOrder,
			async () => {
				const asteroidItems = await this.db.asteroidFieldOrder
					.orderBy('order')
					.toArray()
				if (asteroidItems.length === 0) return

				const wayfinderItems = await this.sortedWayfinderEntries()
				const asteroidTodoIds = new Set(asteroidItems.map(item => item.todoId))
				const existingEntries = await this.db.wayfinderOrder.bulkGet(
					Array.from(asteroidTodoIds),
				)
				const existingEntryByTodoId = new Map<string, WayfinderMeta>()
				for (const entry of existingEntries) {
					if (entry) existingEntryByTodoId.set(entry.todoId, entry)
				}

				const remainingWayfinderItems = wayfinderItems.filter(
					item => !asteroidTodoIds.has(item.todoId),
				)

				const combinedItems = [...asteroidItems, ...remainingWayfinderItems]
				const newOrderKeys = starMudder(combinedItems.length)

				const updatedWayfinderEntries = combinedItems.map((item, index) => {
					const source = {
						...existingEntryByTodoId.get(item.todoId),
						...item,
					}
					return {
						todoId: item.todoId,
						order: newOrderKeys[index],
						...(source.snoozedUntil
							? { snoozedUntil: source.snoozedUntil }
							: {}),
					}
				})

				await this.db.wayfinderOrder.bulkPut(updatedWayfinderEntries)
				await this.db.asteroidFieldOrder.clear()
			},
		)
	}

	async rebalanceWayfinderOrder(
		triggerKey?: string,
		triggerSource?: string,
	): Promise<void> {
		await this.db.transaction('rw', this.db.wayfinderOrder, async () => {
			const items = await this.sortedWayfinderEntries()
			if (items.length === 0) return
			console.info(
				`[TodoRepository] Rebalancing Wayfinder order keys (Trigger key: "${triggerKey || ''}", source: ${triggerSource || 'unknown'}). Total items: ${items.length}`,
			)
			posthog.capture('todo_database_rebalanced', {
				list_type: 'wayfinder',
				item_count: items.length,
				trigger_key: triggerKey,
				trigger_key_length: triggerKey?.length,
				trigger_source: triggerSource,
			})
			const newOrderKeys = starMudder(items.length)
			await Promise.all(
				items.map((item, index) =>
					this.db.wayfinderOrder.update(item.todoId, {
						order: newOrderKeys[index],
					}),
				),
			)
		})
	}

	async complete(todo: Todo): Promise<void> {
		await this.db.transaction(
			'rw',
			this.db.todos,
			this.db.asteroidFieldOrder,
			this.db.wayfinderOrder,
			this.db.todayOrder,
			async () => {
				await Promise.all([
					this.db.todos.update(todo.id, {
						completedAt: new Date(),
					}),
					this.db.asteroidFieldOrder.delete(todo.id),
					this.db.wayfinderOrder.delete(todo.id),
					this.db.todayOrder.delete(todo.id),
				])
			},
		)
	}

	async uncomplete(todo: Todo, todayDate?: string): Promise<void> {
		await this.db.transaction(
			'rw',
			this.db.todos,
			this.db.wayfinderOrder,
			this.db.todayOrder,
			async () => {
				await this.db.todos.update(todo.id, { completedAt: undefined })
				await this.addToTopOfWayfinder(todo.id, todayDate)
			},
		)
	}

	async edit(
		updatedTodo: {
			id: string
			title: string
			starPoints?: number
			starRole?: string
		},
		location: ListType,
		todayDate?: string,
	): Promise<void> {
		if (!updatedTodo.title) throw new TypeError('Title is required')

		await this.db.transaction(
			'rw',
			this.db.asteroidFieldOrder,
			this.db.wayfinderOrder,
			this.db.todayOrder,
			this.db.todos,
			async () => {
				await this.db.todos.update(updatedTodo.id, {
					starPoints: updatedTodo.starPoints,
					starRole: updatedTodo.starRole,
					title: updatedTodo.title,
				})
				if (location === ListType.wayfinder) {
					const existingWayfinderOrder = await this.db.wayfinderOrder.get(
						updatedTodo.id,
					)
					if (!existingWayfinderOrder) {
						await this.addToTopOfWayfinder(updatedTodo.id, todayDate)
					}
					await this.db.asteroidFieldOrder
						.where({ todoId: updatedTodo.id })
						.delete()
				} else if (location === ListType.database) {
					const existingWayfinderOrder = await this.db.wayfinderOrder.get(
						updatedTodo.id,
					)
					await this.db.asteroidFieldOrder
						.where({ todoId: updatedTodo.id })
						.delete()
					if (existingWayfinderOrder) {
						await Promise.all([
							this.db.wayfinderOrder
								.where({ todoId: updatedTodo.id })
								.delete(),
							this.db.todayOrder.delete(updatedTodo.id),
						])
					}
				}
			},
		)
	}

	async wayfinderTodos() {
		const wayfinderOrder = await this.sortedWayfinderEntries()
		const todoIds = wayfinderOrder.map(item => item.todoId)
		const todos = await this.db.todos.bulkGet(todoIds)
		return todos
			.map((todo, index) => {
				if (!todo || todo.completedAt) return null
				return {
					...wayfinderOrder[index],
					...todo,
				}
			})
			.filter((todo): todo is NonNullable<typeof todo> => todo !== null)
	}

	async pruneOrphanedWayfinderEntries(): Promise<string[]> {
		return this.pruneOrphanedEntries(this.db.wayfinderOrder)
	}

	async pruneOrphanedTodayEntries(): Promise<string[]> {
		return this.pruneOrphanedEntries(this.db.todayOrder)
	}

	private async pruneOrphanedEntries<
		EntryType extends { todoId: string },
	>(table: {
		toArray: () => Promise<EntryType[]>
		bulkDelete: (keys: string[]) => Promise<void>
	}): Promise<string[]> {
		const entries = await table.toArray()
		if (entries.length === 0) return []

		const todoIds = entries.map(entry => entry.todoId)
		const todos = await this.db.todos.bulkGet(todoIds)
		const orphanedTodoIds = entries
			.filter(
				(_, index) =>
					todos[index] === undefined || Boolean(todos[index]?.completedAt),
			)
			.map(entry => entry.todoId)

		if (orphanedTodoIds.length > 0) {
			await table.bulkDelete(orphanedTodoIds)
		}

		return orphanedTodoIds
	}

	private async allocateTopWayfinderOrder(
		triggerSource: string,
	): Promise<string> {
		const allocatedOrder = await this.allocateOrderWithRebalanceFallback(
			async () => {
				const firstItem = await this.db.wayfinderOrder.orderBy('order').first()
				return { endKey: firstItem?.order }
			},
			triggerKey => this.rebalanceWayfinderOrder(triggerKey, triggerSource),
		)
		return allocatedOrder ?? order(undefined, undefined)
	}

	private async allocateTodayOrderAtBoundary(
		todayDate: string,
		position: 'top' | 'bottom',
		triggerSource: string,
		excludeTodoId?: string,
	): Promise<string> {
		const allocatedOrder = await this.allocateOrderWithRebalanceFallback(
			async () => {
				const todayEntries = (await this.sortedTodayEntries(todayDate)).filter(
					entry => entry.todoId !== excludeTodoId,
				)
				const boundaryEntry =
					position === 'top'
						? todayEntries[0]
						: todayEntries[todayEntries.length - 1]
				const boundaryKey = boundaryEntry && todayOrderKey(boundaryEntry)
				return position === 'top'
					? { endKey: boundaryKey }
					: { startKey: boundaryKey }
			},
			triggerKey =>
				this.rebalanceTodayOrder(todayDate, triggerKey, triggerSource),
		)
		return allocatedOrder ?? order(undefined, undefined)
	}

	private async allocateOrderWithRebalanceFallback(
		resolveBounds: () => Promise<{ startKey?: string; endKey?: string } | null>,
		rebalance: (triggerKey?: string) => Promise<void>,
	): Promise<string | null> {
		let bounds = await resolveBounds()
		if (!bounds) return null

		const candidateOrder = tryOrderBetween(bounds.startKey, bounds.endKey)
		if (candidateOrder !== null) return candidateOrder

		await rebalance(bounds.startKey ?? bounds.endKey)
		bounds = await resolveBounds()
		if (!bounds) return null

		return order(bounds.startKey, bounds.endKey)
	}

	private async todayNeighbourKeys(
		fromTodoId: string,
		toTodoId: string,
		todayDate: string,
	): Promise<{ startKey?: string; endKey?: string } | null> {
		const todayEntries = await this.sortedTodayEntries(todayDate)
		const fromIndex = todayEntries.findIndex(
			entry => entry.todoId === fromTodoId,
		)
		const toIndex = todayEntries.findIndex(entry => entry.todoId === toTodoId)
		if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return null

		const [startIndex, endIndex] = calculateReorderIndices(fromIndex, toIndex)
		const startEntry = todayEntries[startIndex]
		const endEntry = todayEntries[endIndex]
		return {
			startKey: startEntry && todayOrderKey(startEntry),
			endKey: endEntry && todayOrderKey(endEntry),
		}
	}

	private async wayfinderNeighbourKeys(
		fromTodoId: string,
		toTodoId: string,
	): Promise<{ startKey?: string; endKey?: string } | null> {
		const wayfinderEntries = await this.sortedWayfinderEntries()
		const fromIndex = wayfinderEntries.findIndex(
			entry => entry.todoId === fromTodoId,
		)
		const toIndex = wayfinderEntries.findIndex(
			entry => entry.todoId === toTodoId,
		)
		if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return null

		const [startIndex, endIndex] = calculateReorderIndices(fromIndex, toIndex)
		return {
			startKey: wayfinderEntries[startIndex]?.order,
			endKey: wayfinderEntries[endIndex]?.order,
		}
	}

	private async sortedWayfinderEntries(): Promise<WayfinderOrder[]> {
		return this.db.wayfinderOrder.orderBy('order').toArray()
	}

	private async sortedTodayEntries(todayDate: string): Promise<TodayOrder[]> {
		const todayEntries = await this.db.todayOrder
			.where('pickedDate')
			.equals(todayDate)
			.toArray()
		return todayEntries.sort(compareTodayWayfinderOrder)
	}
}

const todoRepository = new TodoRepository(db)

export default todoRepository

function tryOrderBetween(startKey?: string, endKey?: string): string | null {
	if (startKey === '' || endKey === '') {
		return null
	}
	if (startKey !== undefined && endKey !== undefined && startKey >= endKey) {
		return null
	}
	try {
		const candidateKey = order(startKey, endKey)
		if (!candidateKey) return null
		if (startKey !== undefined && candidateKey <= startKey) return null
		if (endKey !== undefined && candidateKey >= endKey) return null
		return candidateKey
	} catch {
		return null
	}
}
