import Dexie, { Table } from 'dexie'

import dexieCloud, { DexieCloudTable } from 'dexie-cloud-addon'
import { assertValidDatabaseUrl } from '../databaseUrl'
import { readEnvironment } from '../readEnvironment'
import type { clearLocalDatabase, seedDevData } from './dev/seedDevData'
import { TodoRepository } from './todos/repository'

// Plain old todo
export interface Potodo {
	title: string
	starRole?: string
	starPoints?: number
}

export interface Todo {
	completedAt?: Date
	createdAt?: Date
	id: string
	starRole?: StarRole['id'] // TODO: How do we delete this when the star role is deleted? Need to add associative table and compute ID of association from todo ID and starRoleID, then delete entries when star roles gets deleted.
	starPoints?: number
	title: string
	noteInitialContent?: string
}

export type TodoInput = Pick<
	Todo,
	'title' | 'starRole' | 'starPoints' | 'noteInitialContent'
>

export type AsteroidFieldOrder = {
	todoId: string
} & WayfinderMeta

export type WayfinderOrder = {
	todoId: string
} & WayfinderMeta

export interface WayfinderMeta {
	order: string
	snoozedUntil?: Date
}

export interface TodayMeta {
	pickedDate: string
	todayOrder: string
}

export type TodayOrder = {
	todoId: string
} & TodayMeta

export type TodoListItemBase = Todo & {
	/* Array means its a todo with visits
	 * undefined means its a todo that's not meant to have visits
	 * true means its actually a visit itself */
	visits?: Visit[] | true
}

export type LogTodoListItem = TodoListItemBase

export type WayfinderTodoListItem = TodoListItemBase &
	Partial<WayfinderMeta & TodayMeta>

export interface StarRole {
	id: string
	description?: string
	icon: Icon
	starRoleGroupId?: string
	title: string
}

export interface StarRoleGroup {
	id: string
	title: string
}

export interface Icon {
	type: 'ionicon'
	name: string
}

export interface List {
	order: string[] // Todo IDs
	type: '#important'
}

export enum ListType {
	wayfinder,
	database,
}

export interface Setting {
	key: string
	value: any
}

export interface Visit {
	todoId: string
	date: Date
}

export interface Loadout {
	id: string
	shipId: string
	themeId: string
	updatedAt: Date
	owner?: string
	realmId?: string
}

export function resolveDatabaseUrl(): string {
	return assertValidDatabaseUrl(
		readEnvironment(() => process.env.PUBLIC_DATABASE_URL),
	)
}

export class DexieStarfocus extends Dexie {
	visits: DexieCloudTable<Visit, 'todoId'>
	asteroidFieldOrder: DexieCloudTable<AsteroidFieldOrder, 'todoId'>
	todayOrder!: DexieCloudTable<TodayOrder, 'todoId'>
	wayfinderOrder!: DexieCloudTable<WayfinderOrder, 'todoId'>
	lists!: Table<List>
	loadout!: DexieCloudTable<Loadout, 'id'>
	settings!: DexieCloudTable<Setting, 'key'>
	starRoles: DexieCloudTable<StarRole, 'id'>
	starRoleGroups: DexieCloudTable<StarRoleGroup, 'id'>
	starRolesOrder!: DexieCloudTable<
		{ starRoleId: string; order: number },
		'starRoleId'
	>
	todos!: DexieCloudTable<Todo, 'id'>

	constructor() {
		super('starfocus', {
			addons: [dexieCloud],
		})

		this.on.ready.subscribe(async (_db: DexieStarfocus) => {
			console.debug('Database ready')
		}, false)
		this.on.populate.subscribe(() => {
			this.on.ready.subscribe((_db: DexieStarfocus) => {
				console.debug('Database ready for population')
			}, false)
		})

		this.version(3).stores({
			todos: '@id, createdAt, completedAt, starRole, title',
			lists: 'type',
			settings: '&key',
			starRoles: '@id, title',
		})
		this.version(4).stores({
			lists: 'type',
			wayfinderOrder: '&todoId, &order',
			settings: '&key',
			starRoles: '@id, title',
			starRolesOrder: '&starRoleId, &order',
			todos: '@id, createdAt, completedAt, starRole, title',
		})
		this.version(5).stores({
			lists: 'type',
			wayfinderOrder: '&todoId, order',
			settings: '&key',
			starRoles: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
		})
		this.version(6).stores({
			lists: 'type',
			wayfinderOrder: '&todoId, order, snoozedUntil',
			settings: '&key',
			starRoles: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
		})
		this.version(7).stores({
			checkins: '&todoId, date',
			lists: 'type',
			wayfinderOrder: '&todoId, order, snoozedUntil',
			settings: '&key',
			starRoles: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
		})
		this.version(8).stores({
			checkins: '&todoId, date',
			lists: 'type',
			wayfinderOrder: '&todoId, order, snoozedUntil',
			settings: '&key',
			starRoles: '@id, starRoleGroupId, title',
			starRoleGroups: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
		})
		this.version(9).stores({
			checkins: null,
			lists: 'type',
			wayfinderOrder: '&todoId, order, snoozedUntil',
			settings: '&key',
			starRoles: '@id, starRoleGroupId, title',
			starRoleGroups: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
			visits: '@id, todoId, date',
		})
		this.version(10).stores({
			asteroidFieldOrder: '&todoId, order, snoozedUntil',
			lists: 'type',
			wayfinderOrder: '&todoId, order, snoozedUntil',
			settings: '&key',
			starRoles: '@id, starRoleGroupId, title',
			starRoleGroups: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
			visits: '@id, todoId, date',
		})
		this.version(11).stores({
			asteroidFieldOrder: '&todoId, order, snoozedUntil',
			lists: 'type',
			todayOrder: '&todoId, pickedDate',
			wayfinderOrder: '&todoId, order, snoozedUntil',
			settings: '&key',
			starRoles: '@id, starRoleGroupId, title',
			starRoleGroups: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
			visits: '@id, todoId, date',
		})
		this.version(12).stores({
			asteroidFieldOrder: '&todoId, order, snoozedUntil',
			lists: 'type',
			loadout: '&id, updatedAt',
			todayOrder: '&todoId, pickedDate',
			wayfinderOrder: '&todoId, order, snoozedUntil',
			settings: '&key',
			starRoles: '@id, starRoleGroupId, title',
			starRoleGroups: '@id, title',
			starRolesOrder: '&starRoleId, order',
			todos: '@id, createdAt, completedAt, starRole, title',
			visits: '@id, todoId, date',
		})
		this.cloud.configure({
			customLoginGui: true,
			databaseUrl: resolveDatabaseUrl(),
			requireAuth: false,
		})
	}
}

export const db = new DexieStarfocus()

// Helpful for inspecting the database to debug errors in production
declare global {
	interface Window {
		db: DexieStarfocus
		todoRepository: TodoRepository
		seedDevData?: typeof seedDevData
		clearLocalDatabase?: typeof clearLocalDatabase
	}
}
