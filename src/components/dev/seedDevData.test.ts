import { expect, it } from 'bun:test'
import * as icons from 'ionicons/icons'
import type {
	AsteroidFieldOrder,
	DexieStarfocus,
	StarRole,
	StarRoleGroup,
	TodayOrder,
	Todo,
	Visit,
	WayfinderOrder,
} from '../db'
import { buildOrderedStarRoleTargets } from '../focus/starRoleSwipe'
import {
	assertDevelopmentSeedAllowed,
	clearLocalDatabase,
	isDevelopmentEnvironment,
	seedDevData,
} from './seedDevData'

it('seeds ordered star roles, groups, todos, wayfinder items, and today picks', async () => {
	const { database, tables } = createInMemoryDatabase()
	const referenceDate = new Date('2026-12-12T15:00:00Z')

	const summary = await seedDevData(database, { referenceDate })

	expect(summary.starRoleGroupsCount).toBe(2)
	expect(summary.starRolesCount).toBe(5)
	expect(summary.todosCount).toBe(tables.todos.length)
	expect(summary.todayCount).toBe(5)
	expect(summary.completedCount).toBe(3)

	const targets = buildOrderedStarRoleTargets(
		tables.starRoles,
		tables.starRolesOrder,
		tables.starRoleGroups,
	)
	expect(targets.map(target => target.title)).toEqual([
		'Today',
		'No star role',
		'Father',
		'Partner',
		'Engineer',
		'Writer',
		'Athlete',
		'All',
	])

	for (const starRole of tables.starRoles) {
		expect(
			Boolean((icons as Record<string, unknown>)[starRole.icon.name]),
		).toBe(true)
	}

	const todayEntries = tables.todayOrder.filter(
		entry => entry.pickedDate === '2026-12-12',
	)
	const yesterdayEntries = tables.todayOrder.filter(
		entry => entry.pickedDate === '2026-12-11',
	)
	expect(todayEntries).toHaveLength(5)
	expect(yesterdayEntries).toHaveLength(2)

	const unassignedWayfinderTodos = tables.todos.filter(
		todo =>
			!todo.starRole &&
			!todo.completedAt &&
			tables.wayfinderOrder.some(entry => entry.todoId === todo.id),
	)
	expect(unassignedWayfinderTodos.length).toBeGreaterThanOrEqual(2)
})

it('replaces existing task and role records on repeat runs while preserving settings', async () => {
	const { database, tables } = createInMemoryDatabase()
	tables.settings.push({ key: 'mood', value: 'hype' })

	const firstSummary = await seedDevData(database)
	const secondSummary = await seedDevData(database)

	expect(secondSummary).toEqual(firstSummary)
	expect(tables.todos).toHaveLength(firstSummary.todosCount)
	expect(tables.starRoles).toHaveLength(firstSummary.starRolesCount)
	expect(tables.settings).toEqual([{ key: 'mood', value: 'hype' }])
})

it('appends seed records without wiping existing data when clearExisting is false', async () => {
	const { database, tables } = createInMemoryDatabase()
	tables.todos.push({ id: 'existing-todo', title: 'Keep me' })

	const summary = await seedDevData(database, { clearExisting: false })

	expect(tables.todos).toHaveLength(summary.todosCount + 1)
	expect(tables.todos.some(todo => todo.title === 'Keep me')).toBe(true)
})

it('clears task and role tables without touching settings', async () => {
	const { database, tables } = createInMemoryDatabase()
	tables.settings.push({ key: 'theme', value: 'dark' })
	await seedDevData(database)

	await clearLocalDatabase(database)

	expect(tables.todos).toHaveLength(0)
	expect(tables.wayfinderOrder).toHaveLength(0)
	expect(tables.todayOrder).toHaveLength(0)
	expect(tables.starRoles).toHaveLength(0)
	expect(tables.starRoleGroups).toHaveLength(0)
	expect(tables.starRolesOrder).toHaveLength(0)
	expect(tables.settings).toEqual([{ key: 'theme', value: 'dark' }])
})

it('falls back to today when given an invalid referenceDate', async () => {
	const { database, tables } = createInMemoryDatabase()

	await seedDevData(database, { referenceDate: new Date('not-a-date') })

	expect(tables.todayOrder.length).toBeGreaterThan(0)
	for (const entry of tables.todayOrder) {
		expect(entry.pickedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
	}
})

it('refuses to run in production NODE_ENV without touching database tables', async () => {
	const { database, tables } = createInMemoryDatabase()
	tables.todos.push({ id: 'real-todo', title: 'Production task' })

	await expect(
		seedDevData(database, {
			environment: { nodeEnvironment: 'production', hostname: 'localhost' },
		}),
	).rejects.toThrow('requires development mode')

	await expect(
		clearLocalDatabase(database, {
			nodeEnvironment: 'production',
			hostname: 'localhost',
		}),
	).rejects.toThrow('requires development mode')

	expect(tables.todos).toEqual([{ id: 'real-todo', title: 'Production task' }])
	expect(
		isDevelopmentEnvironment({
			nodeEnvironment: 'production',
			hostname: 'localhost',
		}),
	).toBe(false)
})

it('refuses to run in Vercel production or on starfocus.app hostnames', async () => {
	const { database } = createInMemoryDatabase()

	expect(() =>
		assertDevelopmentSeedAllowed(database, {
			nodeEnvironment: 'development',
			vercelEnvironment: 'production',
			hostname: 'localhost',
		}),
	).toThrow('Vercel production')

	expect(() =>
		assertDevelopmentSeedAllowed(database, {
			nodeEnvironment: 'development',
			hostname: 'starfocus.app',
		}),
	).toThrow('production host')

	expect(() =>
		assertDevelopmentSeedAllowed(database, {
			nodeEnvironment: 'development',
			hostname: 'www.starfocus.app',
		}),
	).toThrow('production host')
})

it('refuses to run while signed into a Dexie Cloud account', async () => {
	const { database, tables } = createInMemoryDatabase()
	tables.todos.push({ id: 'synced-todo', title: 'Synced task' })

	await expect(
		seedDevData(database, {
			environment: {
				nodeEnvironment: 'development',
				hostname: 'localhost',
				currentUserId: 'dan@starfocus.app',
			},
		}),
	).rejects.toThrow('signed into a Dexie Cloud account')

	expect(tables.todos).toEqual([{ id: 'synced-todo', title: 'Synced task' }])
})

function createInMemoryDatabase() {
	let identifierCounter = 0
	const nextIdentifier = (prefix: string) => {
		identifierCounter += 1
		return `${prefix}-${identifierCounter}`
	}

	const tables = {
		todos: [] as Todo[],
		wayfinderOrder: [] as WayfinderOrder[],
		todayOrder: [] as TodayOrder[],
		asteroidFieldOrder: [] as AsteroidFieldOrder[],
		starRoles: [] as StarRole[],
		starRoleGroups: [] as StarRoleGroup[],
		starRolesOrder: [] as { starRoleId: string; order: number }[],
		visits: [] as Visit[],
		settings: [] as { key: string; value: unknown }[],
	}

	const createTable = <RecordType extends object>(
		records: RecordType[],
		prefix: string,
	) => ({
		add: async (record: RecordType) => {
			const recordWithId =
				'id' in record && (record as { id?: string }).id
					? record
					: { ...record, id: nextIdentifier(prefix) }
			records.push(recordWithId)
			return (recordWithId as { id: string }).id
		},
		bulkAdd: async (items: RecordType[]) => {
			records.push(...items)
		},
		clear: async () => {
			records.length = 0
		},
	})

	const database = {
		todos: createTable(tables.todos, 'todo'),
		wayfinderOrder: createTable(tables.wayfinderOrder, 'wayfinder'),
		todayOrder: createTable(tables.todayOrder, 'today'),
		asteroidFieldOrder: createTable(tables.asteroidFieldOrder, 'asteroid'),
		starRoles: createTable(tables.starRoles, 'role'),
		starRoleGroups: createTable(tables.starRoleGroups, 'group'),
		starRolesOrder: createTable(tables.starRolesOrder, 'role-order'),
		visits: createTable(tables.visits, 'visit'),
		settings: createTable(tables.settings, 'setting'),
		transaction: async (
			_mode: string,
			_tables: unknown[],
			callback: () => Promise<unknown>,
		) => callback(),
	} as unknown as DexieStarfocus

	return { database, tables }
}
