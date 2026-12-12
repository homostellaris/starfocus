import dayjs from 'dayjs'
import { readEnvironment } from '../../readEnvironment'
import { starMudder } from '../common/order'
import {
	db,
	type DexieStarfocus,
	type StarRole,
	type StarRoleGroup,
	type TodayOrder,
	type Todo,
	type WayfinderOrder,
} from '../db'
import { formatLocalCalendarDate } from '../todos/wayfinder'

export interface SeedEnvironmentContext {
	nodeEnvironment?: string
	vercelEnvironment?: string
	hostname?: string
	currentUserId?: string
}

export interface SeedDevDataOptions {
	clearExisting?: boolean
	referenceDate?: Date
	environment?: SeedEnvironmentContext
}

export interface SeedDevDataSummary {
	starRoleGroupsCount: number
	starRolesCount: number
	todosCount: number
	todayCount: number
	wayfinderCount: number
	completedCount: number
}

interface DemoRoleDefinition {
	key: string
	title: string
	description: string
	iconName: string
	groupTitle?: string
}

interface DemoTodoDefinition {
	title: string
	roleKey?: string
	starPoints?: number
	inWayfinder?: boolean
	pickedFor?: 'today' | 'yesterday'
	completedHoursAgo?: number
}

const DEMO_ROLE_GROUPS: string[] = ['Family', 'Craft']

const DEMO_ROLES: DemoRoleDefinition[] = [
	{
		key: 'father',
		title: 'Father',
		description: 'Present, patient, and playful',
		iconName: 'homeSharp',
		groupTitle: 'Family',
	},
	{
		key: 'partner',
		title: 'Partner',
		description: 'Shared adventures and small kindnesses',
		iconName: 'heartSharp',
		groupTitle: 'Family',
	},
	{
		key: 'engineer',
		title: 'Engineer',
		description: 'Build resilient systems with care',
		iconName: 'rocketSharp',
		groupTitle: 'Craft',
	},
	{
		key: 'writer',
		title: 'Writer',
		description: 'Think clearly in public',
		iconName: 'bookSharp',
		groupTitle: 'Craft',
	},
	{
		key: 'athlete',
		title: 'Athlete',
		description: 'Move every day and recover well',
		iconName: 'bicycleSharp',
	},
]

const DEMO_TODOS: DemoTodoDefinition[] = [
	{
		title: 'Build blanket fort in the living room',
		roleKey: 'father',
		starPoints: 3,
		inWayfinder: true,
		pickedFor: 'today',
	},
	{
		title: 'Pack science museum snacks and water bottles',
		roleKey: 'father',
		starPoints: 2,
		inWayfinder: true,
	},
	{
		title: 'Read two chapters of bedtime space story',
		roleKey: 'father',
		starPoints: 1,
		inWayfinder: true,
	},
	{
		title: 'Research summer astronomy camp dates',
		roleKey: 'father',
		starPoints: 5,
	},
	{
		title: 'Fix wobbly pedal on balance bike',
		roleKey: 'father',
		starPoints: 2,
		completedHoursAgo: 3,
	},
	{
		title: 'Book Friday table at the harbour bistro',
		roleKey: 'partner',
		starPoints: 2,
		inWayfinder: true,
		pickedFor: 'today',
	},
	{
		title: 'Plan weekend coastal train route',
		roleKey: 'partner',
		starPoints: 3,
		inWayfinder: true,
		pickedFor: 'yesterday',
	},
	{
		title: 'Pick up fresh sourdough and coffee beans',
		roleKey: 'partner',
		starPoints: 1,
		inWayfinder: true,
	},
	{
		title: 'Print framed photos from autumn trip',
		roleKey: 'partner',
		starPoints: 5,
	},
	{
		title: 'Record feature walkthrough demo clip',
		roleKey: 'engineer',
		starPoints: 5,
		inWayfinder: true,
		pickedFor: 'today',
	},
	{
		title: 'Polish haptic feedback timing on release',
		roleKey: 'engineer',
		starPoints: 3,
		inWayfinder: true,
		pickedFor: 'today',
	},
	{
		title: 'Audit Dexie Cloud sync reconnect edge cases',
		roleKey: 'engineer',
		starPoints: 8,
		inWayfinder: true,
	},
	{
		title: 'Benchmark offline list rendering with 500 todos',
		roleKey: 'engineer',
		starPoints: 8,
	},
	{
		title: 'Trim unused bundle dependencies',
		roleKey: 'engineer',
		starPoints: 3,
		completedHoursAgo: 2,
	},
	{
		title: 'Draft launch post on calm daily planning',
		roleKey: 'writer',
		starPoints: 5,
		inWayfinder: true,
		pickedFor: 'yesterday',
	},
	{
		title: 'Outline gesture choreography notes',
		roleKey: 'writer',
		starPoints: 3,
		inWayfinder: true,
	},
	{
		title: 'Edit changelog highlights for beta release',
		roleKey: 'writer',
		starPoints: 2,
		inWayfinder: true,
	},
	{
		title: 'Collect reader quotes for landing page',
		roleKey: 'writer',
		starPoints: 2,
	},
	{
		title: 'Evening 5k tempo run along the canal',
		roleKey: 'athlete',
		starPoints: 5,
		inWayfinder: true,
		pickedFor: 'today',
	},
	{
		title: '20-minute hip and shoulder mobility session',
		roleKey: 'athlete',
		starPoints: 2,
		inWayfinder: true,
	},
	{
		title: 'Check tire pressure before Sunday ride',
		roleKey: 'athlete',
		starPoints: 1,
		inWayfinder: true,
	},
	{
		title: 'Schedule gait analysis at running shop',
		roleKey: 'athlete',
		starPoints: 3,
	},
	{
		title: 'Morning kettlebell warm-up',
		roleKey: 'athlete',
		starPoints: 2,
		completedHoursAgo: 5,
	},
	{
		title: 'Drop off parcel at corner post office',
		starPoints: 1,
		inWayfinder: true,
	},
	{
		title: 'Renew passport photo appointment',
		starPoints: 2,
		inWayfinder: true,
	},
	{
		title: 'Replace kitchen smoke alarm battery',
		starPoints: 1,
		inWayfinder: true,
	},
	{
		title: 'Sort cables in desk drawer',
		starPoints: 2,
	},
]

export function isDevelopmentEnvironment(
	environment: SeedEnvironmentContext = readRuntimeEnvironmentContext(),
): boolean {
	if (environment.vercelEnvironment === 'production') {
		return false
	}
	if (isProductionHostname(environment.hostname)) {
		return false
	}
	return environment.nodeEnvironment === 'development'
}

export function assertDevelopmentSeedAllowed(
	database: DexieStarfocus = db,
	environment: SeedEnvironmentContext = readRuntimeEnvironmentContext(database),
): void {
	if (environment.vercelEnvironment === 'production') {
		throw new Error('Dev data seeder cannot run in Vercel production.')
	}
	if (isProductionHostname(environment.hostname)) {
		throw new Error(
			`Dev data seeder cannot run on production host "${environment.hostname}".`,
		)
	}
	if (
		environment.nodeEnvironment !== 'development' &&
		environment.nodeEnvironment !== 'test'
	) {
		throw new Error(
			`Dev data seeder requires development mode (received NODE_ENV="${environment.nodeEnvironment ?? 'unset'}").`,
		)
	}
	if (
		environment.currentUserId &&
		environment.currentUserId !== 'unauthorized'
	) {
		throw new Error(
			'Dev data seeder cannot run while signed into a Dexie Cloud account. Sign out first to avoid wiping synced data.',
		)
	}
}

export async function clearLocalDatabase(
	database: DexieStarfocus = db,
	environment?: SeedEnvironmentContext,
): Promise<void> {
	assertDevelopmentSeedAllowed(
		database,
		environment ?? readRuntimeEnvironmentContext(database),
	)

	await database.transaction(
		'rw',
		[
			database.todos,
			database.wayfinderOrder,
			database.todayOrder,
			database.asteroidFieldOrder,
			database.starRoles,
			database.starRoleGroups,
			database.starRolesOrder,
			database.visits,
		],
		async () => {
			await clearTaskAndRoleTables(database)
		},
	)
}

export async function seedDevData(
	database: DexieStarfocus = db,
	options: SeedDevDataOptions = {},
): Promise<SeedDevDataSummary> {
	assertDevelopmentSeedAllowed(
		database,
		options.environment ?? readRuntimeEnvironmentContext(database),
	)

	const clearExisting = options.clearExisting ?? true
	const referenceDate = resolveReferenceDate(options.referenceDate)
	const todayDate = formatLocalCalendarDate(referenceDate)
	const yesterdayDate = dayjs(referenceDate)
		.subtract(1, 'day')
		.format('YYYY-MM-DD')

	const summary = await database.transaction(
		'rw',
		[
			database.todos,
			database.wayfinderOrder,
			database.todayOrder,
			database.asteroidFieldOrder,
			database.starRoles,
			database.starRoleGroups,
			database.starRolesOrder,
			database.visits,
		],
		async () => {
			if (clearExisting) {
				await clearTaskAndRoleTables(database)
			}

			const groupIdentifierByTitle = await seedStarRoleGroups(database)
			const roleIdentifierByKey = await seedStarRoles(
				database,
				groupIdentifierByTitle,
			)

			return seedDemoTodos(
				database,
				roleIdentifierByKey,
				referenceDate,
				todayDate,
				yesterdayDate,
			)
		},
	)

	console.info('[Starfocus Dev] Seeded local database:', summary)
	return summary
}

async function clearTaskAndRoleTables(database: DexieStarfocus): Promise<void> {
	await Promise.all([
		database.todos.clear(),
		database.wayfinderOrder.clear(),
		database.todayOrder.clear(),
		database.asteroidFieldOrder.clear(),
		database.starRoles.clear(),
		database.starRoleGroups.clear(),
		database.starRolesOrder.clear(),
		database.visits.clear(),
	])
}

async function seedStarRoleGroups(
	database: DexieStarfocus,
): Promise<Map<string, string>> {
	const groupIdentifierByTitle = new Map<string, string>()

	for (const groupTitle of DEMO_ROLE_GROUPS) {
		const groupIdentifier = (await database.starRoleGroups.add({
			title: groupTitle,
		} as StarRoleGroup)) as string
		groupIdentifierByTitle.set(groupTitle, groupIdentifier)
	}

	return groupIdentifierByTitle
}

async function seedStarRoles(
	database: DexieStarfocus,
	groupIdentifierByTitle: Map<string, string>,
): Promise<Map<string, string>> {
	const roleIdentifierByKey = new Map<string, string>()
	const roleOrderEntries: { starRoleId: string; order: number }[] = []

	for (let index = 0; index < DEMO_ROLES.length; index += 1) {
		const roleDefinition = DEMO_ROLES[index]
		const starRoleGroupId = roleDefinition.groupTitle
			? groupIdentifierByTitle.get(roleDefinition.groupTitle)
			: undefined

		const roleIdentifier = (await database.starRoles.add({
			title: roleDefinition.title,
			description: roleDefinition.description,
			icon: { type: 'ionicon', name: roleDefinition.iconName },
			...(starRoleGroupId ? { starRoleGroupId } : {}),
		} as StarRole)) as string

		roleIdentifierByKey.set(roleDefinition.key, roleIdentifier)
		roleOrderEntries.push({ starRoleId: roleIdentifier, order: index })
	}

	await database.starRolesOrder.bulkAdd(roleOrderEntries)
	return roleIdentifierByKey
}

async function seedDemoTodos(
	database: DexieStarfocus,
	roleIdentifierByKey: Map<string, string>,
	referenceDate: Date,
	todayDate: string,
	yesterdayDate: string,
): Promise<SeedDevDataSummary> {
	const wayfinderTodoIdentifiers: string[] = []
	const todayTodoIdentifiers: string[] = []
	const yesterdayTodoIdentifiers: string[] = []
	let completedCount = 0

	for (let index = 0; index < DEMO_TODOS.length; index += 1) {
		const todoDefinition = DEMO_TODOS[index]
		const starRole = todoDefinition.roleKey
			? roleIdentifierByKey.get(todoDefinition.roleKey)
			: undefined
		const createdAt = dayjs(referenceDate)
			.subtract(DEMO_TODOS.length - index, 'hour')
			.toDate()
		const completedAt =
			todoDefinition.completedHoursAgo !== undefined
				? dayjs(referenceDate)
						.subtract(todoDefinition.completedHoursAgo, 'hour')
						.toDate()
				: undefined

		const todoIdentifier = (await database.todos.add({
			title: todoDefinition.title,
			createdAt,
			...(starRole ? { starRole } : {}),
			...(todoDefinition.starPoints !== undefined
				? { starPoints: todoDefinition.starPoints }
				: {}),
			...(completedAt ? { completedAt } : {}),
		} as Todo)) as string

		if (completedAt) {
			completedCount += 1
			continue
		}

		if (todoDefinition.inWayfinder) {
			wayfinderTodoIdentifiers.push(todoIdentifier)
		}
		if (todoDefinition.pickedFor === 'today') {
			todayTodoIdentifiers.push(todoIdentifier)
		}
		if (todoDefinition.pickedFor === 'yesterday') {
			yesterdayTodoIdentifiers.push(todoIdentifier)
		}
	}

	const wayfinderOrderKeys = starMudder(wayfinderTodoIdentifiers.length)
	const wayfinderEntries: WayfinderOrder[] = wayfinderTodoIdentifiers.map(
		(todoId, index) => ({
			todoId,
			order: wayfinderOrderKeys[index],
		}),
	)
	if (wayfinderEntries.length > 0) {
		await database.wayfinderOrder.bulkAdd(wayfinderEntries)
	}

	const todayOrderEntries: TodayOrder[] = [
		...buildTodayOrderEntries(todayTodoIdentifiers, todayDate),
		...buildTodayOrderEntries(yesterdayTodoIdentifiers, yesterdayDate),
	]
	if (todayOrderEntries.length > 0) {
		await database.todayOrder.bulkAdd(todayOrderEntries)
	}

	return {
		starRoleGroupsCount: DEMO_ROLE_GROUPS.length,
		starRolesCount: DEMO_ROLES.length,
		todosCount: DEMO_TODOS.length,
		todayCount: todayTodoIdentifiers.length,
		wayfinderCount: wayfinderTodoIdentifiers.length,
		completedCount,
	}
}

function buildTodayOrderEntries(
	todoIdentifiers: string[],
	pickedDate: string,
): TodayOrder[] {
	if (todoIdentifiers.length === 0) {
		return []
	}

	const orderKeys = starMudder(todoIdentifiers.length)
	return todoIdentifiers.map((todoId, index) => ({
		todoId,
		pickedDate,
		todayOrder: orderKeys[index],
	}))
}

function resolveReferenceDate(referenceDate?: Date): Date {
	if (
		referenceDate instanceof Date &&
		Number.isFinite(referenceDate.getTime())
	) {
		return referenceDate
	}
	return new Date()
}

function readRuntimeEnvironmentContext(
	database?: DexieStarfocus,
): SeedEnvironmentContext {
	const nodeEnvironment = readEnvironment(() => process.env.NODE_ENV)
	const vercelEnvironment = readEnvironment(() => process.env.PUBLIC_VERCEL_ENV)
	const hostname =
		typeof window !== 'undefined' ? window.location?.hostname : undefined
	const currentUserId = database?.cloud?.currentUserId

	return {
		nodeEnvironment,
		vercelEnvironment,
		hostname,
		currentUserId,
	}
}

function isProductionHostname(hostname?: string): boolean {
	if (!hostname) return false
	const normalizedHostname = hostname.trim().toLowerCase()
	return (
		normalizedHostname === 'starfocus.app' ||
		normalizedHostname.endsWith('.starfocus.app')
	)
}
