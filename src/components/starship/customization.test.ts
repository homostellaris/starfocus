import { afterEach, beforeEach, expect, test } from 'bun:test'
import type { Loadout } from '../db'
import {
	getStoredFlightStagingMode,
	getStoredStarshipArchetype,
	getStoredStarshipSkin,
	type LoadoutDatabase,
	saveLoadoutToDatabase,
	selectCurrentUserLoadout,
	setStoredFlightStagingMode,
	setStoredStarshipArchetype,
	setStoredStarshipSkin,
} from './customization'

function createInMemoryLoadoutDatabase(
	initialRows: Loadout[] = [],
	currentUserId?: string,
): {
	database: LoadoutDatabase
	rows: Loadout[]
	addCalls: Loadout[]
	updateCalls: Array<{ identifier: string; changes: Partial<Loadout> }>
} {
	const rows = [...initialRows]
	const addCalls: Loadout[] = []
	const updateCalls: Array<{ identifier: string; changes: Partial<Loadout> }> =
		[]

	const database: LoadoutDatabase = {
		loadout: {
			toArray: async () => [...rows],
			add: async entry => {
				addCalls.push(entry)
				const createdRow: Loadout = {
					...entry,
					...(currentUserId ? { owner: currentUserId } : {}),
				}
				rows.push(createdRow)
				return createdRow.id
			},
			update: async (identifier, changes) => {
				updateCalls.push({ identifier, changes })
				const targetIndex = rows.findIndex(row => row.id === identifier)
				if (targetIndex >= 0) {
					rows[targetIndex] = { ...rows[targetIndex], ...changes }
				}
				return 1
			},
		},
		cloud: {
			currentUser: {
				value: currentUserId ? { userId: currentUserId } : undefined,
			},
		},
	}

	return { database, rows, addCalls, updateCalls }
}

beforeEach(() => {
	globalThis.localStorage?.clear()
})

afterEach(() => {
	globalThis.localStorage?.clear()
})

test('persists and retrieves selected starship archetype', () => {
	setStoredStarshipArchetype('hauler_atlas_mk1')
	expect(getStoredStarshipArchetype()).toBe('hauler_atlas_mk1')

	setStoredStarshipArchetype('striker_wraith_mk1')
	expect(getStoredStarshipArchetype()).toBe('striker_wraith_mk1')
})

test('persists and retrieves selected ship skin', () => {
	expect(getStoredStarshipSkin()).toBeUndefined()

	setStoredStarshipSkin('solar_ember')
	expect(getStoredStarshipSkin()).toBe('solar_ember')

	setStoredStarshipSkin(undefined)
	expect(getStoredStarshipSkin()).toBeUndefined()
})

test('selectCurrentUserLoadout picks the current user newest row and ignores other pilots', () => {
	const olderOwnRow: Loadout = {
		id: 'ldt-1',
		shipId: 'hauler_atlas_mk1',
		themeId: 'redshift',
		updatedAt: new Date('2026-12-18T10:00:00Z'),
		owner: 'dan@starfocus.app',
	}
	const newerOwnRow: Loadout = {
		id: 'ldt-2',
		shipId: 'seraph_needle_mk1',
		themeId: 'outrun_synthwave',
		updatedAt: new Date('2026-12-19T00:00:00Z'),
		owner: 'dan@starfocus.app',
	}
	const squadronMateRow: Loadout = {
		id: 'ldt-3',
		shipId: 'retro_rocket_mk1',
		themeId: 'solar_forge',
		updatedAt: new Date('2026-12-20T00:00:00Z'),
		owner: 'friend@starfocus.app',
	}

	const selected = selectCurrentUserLoadout(
		[olderOwnRow, squadronMateRow, newerOwnRow],
		'dan@starfocus.app',
	)
	expect(selected?.id).toBe('ldt-2')
	expect(selected?.shipId).toBe('seraph_needle_mk1')
})

test('saveLoadoutToDatabase inserts once and updates in place preserving untouched fields', async () => {
	const { database, rows, addCalls, updateCalls } =
		createInMemoryLoadoutDatabase([], 'dan@starfocus.app')

	await saveLoadoutToDatabase(
		{ shipId: 'valkyrie_crescent_mk1' },
		database,
		new Date('2026-12-19T00:00:00Z'),
	)
	expect(addCalls).toHaveLength(1)
	expect(rows).toHaveLength(1)
	expect(rows[0].shipId).toBe('valkyrie_crescent_mk1')

	await saveLoadoutToDatabase(
		{ themeId: 'bioluminescent_abyss' },
		database,
		new Date('2026-12-19T00:05:00Z'),
	)
	expect(addCalls).toHaveLength(1)
	expect(updateCalls).toHaveLength(1)
	expect(rows).toHaveLength(1)
	expect(rows[0].shipId).toBe('valkyrie_crescent_mk1')
	expect(rows[0].themeId).toBe('bioluminescent_abyss')
})

test('returns default archetype when localStorage is empty and falls back to local rows before login', () => {
	expect(getStoredStarshipArchetype()).toBe('interceptor_vanguard_mk1')

	const localRow: Loadout = {
		id: 'ldt-local',
		shipId: 'science_helios_mk1',
		themeId: 'stellar_spectrum',
		updatedAt: new Date('2026-12-19T00:00:00Z'),
	}
	const otherPilotRow: Loadout = {
		id: 'ldt-friend',
		shipId: 'retro_rocket_mk1',
		themeId: 'solar_forge',
		updatedAt: new Date('2026-12-20T00:00:00Z'),
		owner: 'friend@starfocus.app',
	}

	expect(
		selectCurrentUserLoadout([otherPilotRow], 'dan@starfocus.app'),
	).toBeUndefined()
	expect(selectCurrentUserLoadout([otherPilotRow], undefined)).toBeUndefined()
	expect(selectCurrentUserLoadout([localRow, otherPilotRow], undefined)?.id).toBe(
		'ldt-local',
	)
	expect(
		selectCurrentUserLoadout([localRow, otherPilotRow], 'dan@starfocus.app')
			?.id,
	).toBe('ldt-local')
})

test('sanitizes unknown archetypes, skins, failing databases, and malformed timestamps safely', async () => {
	globalThis.localStorage.setItem(
		'starfocus_starship_archetype',
		'alien_saucer_999',
	)
	expect(getStoredStarshipArchetype()).toBe('interceptor_vanguard_mk1')

	globalThis.localStorage.setItem('starfocus_starship_skin', 'invalid_skin_xyz')
	expect(getStoredStarshipSkin()).toBeUndefined()

	setStoredStarshipArchetype('invalid_ship' as any)
	expect(getStoredStarshipArchetype()).toBe('interceptor_vanguard_mk1')

	setStoredStarshipSkin('invalid_skin' as any)
	expect(getStoredStarshipSkin()).toBeUndefined()

	setStoredFlightStagingMode('invalid_mode' as any)
	expect(getStoredFlightStagingMode()).toBe('turntable_orbit')

	const brokenDatabase: LoadoutDatabase = {
		loadout: {
			toArray: async () => {
				throw new Error('IndexedDB unavailable')
			},
			add: async () => {
				throw new Error('IndexedDB unavailable')
			},
			update: async () => {
				throw new Error('IndexedDB unavailable')
			},
		},
	}
	await expect(
		saveLoadoutToDatabase({ shipId: 'hauler_atlas_mk1' }, brokenDatabase),
	).resolves.toBeUndefined()

	const malformedRow: Loadout = {
		id: 'ldt-bad-date',
		shipId: 'hauler_atlas_mk1',
		themeId: 'redshift',
		updatedAt: new Date('not-a-date'),
	}
	expect(selectCurrentUserLoadout([malformedRow])?.id).toBe('ldt-bad-date')
})
