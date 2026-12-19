import { afterEach, expect, it, spyOn } from 'bun:test'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import Dexie from 'dexie'
import App from './App'
import { db, Todo } from './db'
import todoRepository from './todos/repository'
import { formatLocalCalendarDate } from './todos/wayfinder'

const activeSpies: Array<{ mockRestore: () => void }> = []
const originalIndexedDatabase = Dexie.dependencies.indexedDB

afterEach(() => {
	while (activeSpies.length > 0) {
		activeSpies.pop()?.mockRestore()
	}
	Dexie.dependencies.indexedDB = originalIndexedDatabase
	;(window as any).happyDOM?.setURL('http://localhost/')
})

function stubDatabase(databaseTodos: Todo[] = []) {
	Dexie.dependencies.indexedDB = {} as IDBFactory
	const pruneWayfinderSpy = spyOn(
		todoRepository,
		'pruneOrphanedWayfinderEntries',
	).mockResolvedValue([])
	const pruneTodaySpy = spyOn(
		todoRepository,
		'pruneOrphanedTodayEntries',
	).mockResolvedValue([])
	activeSpies.push(
		pruneWayfinderSpy,
		pruneTodaySpy,
		spyOn(db.loadout, 'toArray').mockResolvedValue([]),
		spyOn(db.starRoles, 'toArray').mockResolvedValue([]),
		spyOn(db.starRoleGroups, 'toArray').mockResolvedValue([]),
		spyOn(db.starRolesOrder, 'toArray').mockResolvedValue([]),
		spyOn(db.asteroidFieldOrder, 'count').mockResolvedValue(0),
		spyOn(db.wayfinderOrder, 'toArray').mockResolvedValue([]),
		spyOn(db.wayfinderOrder, 'bulkGet').mockResolvedValue([]),
		spyOn(db.todayOrder, 'toArray').mockResolvedValue([]),
		spyOn(db.todayOrder, 'where').mockReturnValue({
			equals: () => ({
				toArray: async () => [],
			}),
		} as any),
		spyOn(db.todos, 'orderBy').mockReturnValue({
			reverse: () => ({
				filter: () => ({
					limit: () => ({
						toArray: async () => [],
					}),
				}),
			}),
		} as any),
		spyOn(db.todos, 'bulkGet').mockResolvedValue([]),
		spyOn(db.todos, 'where').mockReturnValue({
			aboveOrEqual: () => ({
				toArray: async () => [],
			}),
			noneOf: () => ({
				and: () => ({
					reverse: () => ({
						toArray: async () => databaseTodos,
					}),
				}),
			}),
		} as any),
		spyOn(db.visits, 'orderBy').mockReturnValue({
			reverse: () => ({
				limit: () => ({
					toArray: async () => [],
				}),
			}),
		} as any),
		spyOn(db.visits, 'where').mockReturnValue({
			anyOf: () => ({
				toArray: async () => [],
			}),
		} as any),
		spyOn(db.settings, 'get').mockResolvedValue(undefined),
	)
	return { pruneWayfinderSpy, pruneTodaySpy }
}

function renderAppAt(pathname: string) {
	document.dir = 'ltr'
	;(window as any).happyDOM?.setURL(`http://localhost${pathname}`)
	return render(<App />)
}

it('renders Home at /home without rendering the fallback route', async () => {
	stubDatabase()
	const warnSpy = spyOn(console, 'warn').mockImplementation(() => {})
	activeSpies.push(warnSpy)

	const { container } = renderAppAt('/home')

	await waitFor(() => {
		expect(container.querySelector('#log-and-wayfinder')).not.toBeNull()
	})
	expect(container.textContent).not.toContain('Fallback route')
	expect(warnSpy).not.toHaveBeenCalledWith(
		'Rendering fallback route',
		expect.anything(),
	)
})

it('does not render Fallback route when Home is in planning mode and supports plan, today picks, and finish', async () => {
	stubDatabase([{ id: 'todo-1', title: 'Review star chart' }])
	const warnSpy = spyOn(console, 'warn').mockImplementation(() => {})
	const toggleTodaySpy = spyOn(
		todoRepository,
		'toggleTodaySelection',
	).mockResolvedValue(true)
	activeSpies.push(warnSpy, toggleTodaySpy)

	const { container } = renderAppAt('/home')

	const planButton = await waitFor(() => {
		const button = container.querySelector(
			'#log-and-wayfinder [data-testid="toggle-planning-mode"]',
		)
		expect(button).not.toBeNull()
		return button!
	})

	fireEvent.click(planButton)

	expect(screen.getByTestId('planning-mode-header-controls')).toBeTruthy()
	expect(screen.getByTestId('planning-mode-tally').textContent).toContain(
		'0 selected',
	)
	expect(container.textContent).toContain('Planning')
	expect(container.textContent).not.toContain('Fallback route')

	const databaseTodoTitle = await waitFor(() => {
		const titleElement = container.querySelector(
			'#database [data-class="todo"] [data-class="title"]',
		)
		expect(titleElement?.textContent).toBe('Review star chart')
		return titleElement!
	})

	fireEvent.click(databaseTodoTitle)

	await waitFor(() => {
		expect(toggleTodaySpy).toHaveBeenCalledWith('todo-1', expect.any(String))
	})
	expect(container.textContent).not.toContain('Fallback route')

	fireEvent.click(screen.getByTestId('finish-planning-mode'))

	expect(screen.queryByTestId('planning-mode-header-controls')).toBeNull()
	expect(container.textContent).not.toContain('Fallback route')
	expect(warnSpy).not.toHaveBeenCalledWith(
		'Rendering fallback route',
		expect.anything(),
	)
})

it('does not delete a todayOrder row during a signed-in pull when its todo has not arrived yet', async () => {
	const { pruneWayfinderSpy, pruneTodaySpy } = stubDatabase()
	const todayBulkDeleteSpy = spyOn(
		db.todayOrder,
		'bulkDelete',
	).mockResolvedValue(undefined)
	const wayfinderBulkDeleteSpy = spyOn(
		db.wayfinderOrder,
		'bulkDelete',
	).mockResolvedValue(undefined)
	const todayDate = formatLocalCalendarDate()
	const pendingTodayEntry = {
		todoId: 'todo-not-arrived-yet',
		pickedDate: todayDate,
		todayOrder: 'n',
	}
	activeSpies.push(
		todayBulkDeleteSpy,
		wayfinderBulkDeleteSpy,
		spyOn(db.todayOrder, 'toArray').mockResolvedValue([pendingTodayEntry]),
		spyOn(db.todayOrder, 'where').mockReturnValue({
			equals: () => ({
				toArray: async () => [pendingTodayEntry],
			}),
		} as any),
		spyOn(db.todos, 'bulkGet').mockResolvedValue([undefined]),
	)

	const { container } = renderAppAt('/home')

	await waitFor(() => {
		expect(container.querySelector('#log-and-wayfinder')).not.toBeNull()
	})
	await new Promise(resolve => setTimeout(resolve, 25))

	expect(pruneTodaySpy).not.toHaveBeenCalled()
	expect(pruneWayfinderSpy).not.toHaveBeenCalled()
	expect(todayBulkDeleteSpy).not.toHaveBeenCalled()
	expect(wayfinderBulkDeleteSpy).not.toHaveBeenCalled()
})

it('does not display a todo with a future pickedDate on Today', async () => {
	stubDatabase()
	const todayDate = formatLocalCalendarDate()
	const tomorrow = new Date()
	tomorrow.setDate(tomorrow.getDate() + 1)
	const tomorrowDate = formatLocalCalendarDate(tomorrow)
	const todayTodo: Todo = {
		id: 'todo-today-pick',
		title: 'Planned for today',
		starRole: 'role-work',
	}
	const futureTodo: Todo = {
		id: 'todo-future-pick',
		title: 'Planned for tomorrow',
		starRole: 'role-work',
	}
	const todosById = new Map<string, Todo>([
		[todayTodo.id, todayTodo],
		[futureTodo.id, futureTodo],
	])
	activeSpies.push(
		spyOn(db.todayOrder, 'toArray').mockResolvedValue([
			{
				todoId: todayTodo.id,
				pickedDate: todayDate,
				todayOrder: 'a',
			},
			{
				todoId: futureTodo.id,
				pickedDate: tomorrowDate,
				todayOrder: 'n',
			},
		]),
		spyOn(db.todos, 'bulkGet').mockImplementation((async (
			identifiers: string[],
		) => identifiers.map(identifier => todosById.get(identifier))) as any),
	)

	const { container } = renderAppAt('/home')

	await waitFor(() => {
		const titles = Array.from(
			container.querySelectorAll('#wayfinder [data-class="title"]'),
		).map(element => element.textContent)
		expect(titles).toContain('Planned for today')
		expect(titles).not.toContain('Planned for tomorrow')
	})
})

it('redirects / to /home without rendering the fallback route', async () => {
	stubDatabase()
	const warnSpy = spyOn(console, 'warn').mockImplementation(() => {})
	activeSpies.push(warnSpy)

	const { container } = renderAppAt('/')

	await waitFor(() => {
		expect(window.location.pathname).toBe('/home')
		expect(container.querySelector('#log-and-wayfinder')).not.toBeNull()
	})
	expect(container.textContent).not.toContain('Fallback route')
})

it('renders the fallback route when no route matches', () => {
	stubDatabase()
	const warnSpy = spyOn(console, 'warn').mockImplementation(() => {})
	activeSpies.push(warnSpy)

	const { container } = renderAppAt('/definitely-not-a-route')

	expect(container.textContent).toContain('Fallback route')
	expect(warnSpy).toHaveBeenCalledWith(
		'Rendering fallback route',
		expect.anything(),
	)
})
