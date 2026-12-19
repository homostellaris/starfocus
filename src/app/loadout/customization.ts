'use client'

import { useLiveQuery, useObservable } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { db, type Loadout } from '../db'
import {
	getActiveStarPointsThemeId,
	isBuiltInStarPointsThemeId,
	resolveStarPointsThemeId,
	setActiveStarPointsThemeId,
	STAR_POINTS_THEME_EVENT_NAME,
	type StarPointsThemeId,
} from '../theme/starPointsThemes'
import {
	resolveShipArchetypeId,
	SHIP_SKIN_IDS,
} from '../renderer/ships'
import type {
	ShipArchetypeId,
	ShipLoadoutConfig,
	ShipSkinId,
} from '../renderer/ships'
import {
	FLIGHT_STAGING_MODES,
	type FlightStagingMode,
} from '../home/journey/motion'

export interface LoadoutDatabase {
	loadout: {
		toArray: () => Promise<Loadout[]>
		add: (loadout: Loadout) => Promise<unknown>
		update: (
			identifier: string,
			changes: Partial<Loadout>,
		) => Promise<unknown>
	}
	cloud?: {
		currentUser?: {
			value?: {
				userId?: string
			}
		}
	}
}

const ARCHETYPE_STORAGE_KEY = 'starfocus_starship_archetype'
const SKIN_STORAGE_KEY = 'starfocus_starship_skin'
const STAGING_STORAGE_KEY = 'starfocus_flight_staging_mode'
const CUSTOMIZATION_EVENT_NAME = 'starfocus-starship-change'

const VALID_SKIN_IDS = new Set<string>(SHIP_SKIN_IDS)
const VALID_STAGING_MODE_IDS = new Set<string>(
	FLIGHT_STAGING_MODES.map(mode => mode.id),
)
const CUSTOMIZATION_STORAGE_KEYS = new Set<string>([
	ARCHETYPE_STORAGE_KEY,
	SKIN_STORAGE_KEY,
	STAGING_STORAGE_KEY,
])

let pendingLoadoutWrite: Promise<void> = Promise.resolve()

function readStorageItem(key: string): string | null {
	if (typeof localStorage === 'undefined') {
		return null
	}
	try {
		return localStorage.getItem(key)
	} catch {
		return null
	}
}

function writeStorageItem(key: string, value: string | undefined): void {
	if (typeof localStorage === 'undefined') {
		return
	}
	try {
		if (value === undefined) {
			localStorage.removeItem(key)
		} else {
			localStorage.setItem(key, value)
		}
	} catch {
		// Ignore local storage errors
	}
}

function dispatchCustomizationEvent(detail: Record<string, unknown>): void {
	if (
		typeof window !== 'undefined' &&
		typeof window.dispatchEvent === 'function'
	) {
		window.dispatchEvent(new CustomEvent(CUSTOMIZATION_EVENT_NAME, { detail }))
	}
}

export function getStoredFlightStagingMode(): FlightStagingMode {
	const stored = readStorageItem(STAGING_STORAGE_KEY)
	if (stored && VALID_STAGING_MODE_IDS.has(stored)) {
		return stored as FlightStagingMode
	}
	return 'turntable_orbit'
}

export function setStoredFlightStagingMode(mode: FlightStagingMode): void {
	const safeMode: FlightStagingMode = VALID_STAGING_MODE_IDS.has(mode)
		? mode
		: 'turntable_orbit'
	writeStorageItem(STAGING_STORAGE_KEY, safeMode)
	dispatchCustomizationEvent({ stagingMode: safeMode })
}

export function getStoredStarshipArchetype(): ShipArchetypeId {
	return resolveShipArchetypeId(readStorageItem(ARCHETYPE_STORAGE_KEY))
}

export function getStoredStarshipSkin(): ShipSkinId | undefined {
	const stored = readStorageItem(SKIN_STORAGE_KEY)
	if (stored && VALID_SKIN_IDS.has(stored)) {
		return stored as ShipSkinId
	}
	return undefined
}

export function setStoredStarshipArchetype(
	archetypeId: ShipArchetypeId,
	options: { source?: 'user' | 'sync' } = {},
): void {
	const safeArchetypeId = resolveShipArchetypeId(archetypeId)
	const source = options.source ?? 'user'
	writeStorageItem(ARCHETYPE_STORAGE_KEY, safeArchetypeId)
	dispatchCustomizationEvent({ archetypeId: safeArchetypeId, source })
	if (source === 'user') {
		void queueLoadoutDatabaseWrite({ shipId: safeArchetypeId })
	}
}

export function setStoredStarshipSkin(skinId: ShipSkinId | undefined): void {
	const safeSkinId: ShipSkinId | undefined =
		skinId && VALID_SKIN_IDS.has(skinId) ? skinId : undefined
	writeStorageItem(SKIN_STORAGE_KEY, safeSkinId)
	dispatchCustomizationEvent({ skinId: safeSkinId })
}

export function selectCurrentUserLoadout(
	loadouts: Loadout[],
	currentUserId?: string,
): Loadout | undefined {
	const validLoadouts = loadouts.filter(
		candidate => candidate && typeof candidate.id === 'string',
	)
	if (validLoadouts.length === 0) {
		return undefined
	}

	const isSignedIn =
		typeof currentUserId === 'string' &&
		currentUserId.length > 0 &&
		currentUserId !== 'unauthorized'

	const isLocalUnclaimed = (candidate: Loadout) =>
		!candidate.owner || candidate.owner === 'unauthorized'

	let matchingLoadouts: Loadout[]
	if (isSignedIn) {
		const ownedByCurrentUser = validLoadouts.filter(
			candidate => candidate.owner === currentUserId,
		)
		matchingLoadouts =
			ownedByCurrentUser.length > 0
				? ownedByCurrentUser
				: validLoadouts.filter(isLocalUnclaimed)
	} else {
		matchingLoadouts = validLoadouts.filter(isLocalUnclaimed)
	}

	if (matchingLoadouts.length === 0) {
		return undefined
	}

	return [...matchingLoadouts].sort((first, second) => {
		const firstTime = parseLoadoutTimestamp(first.updatedAt)
		const secondTime = parseLoadoutTimestamp(second.updatedAt)
		if (secondTime !== firstTime) {
			return secondTime - firstTime
		}
		return second.id.localeCompare(first.id)
	})[0]
}

function parseLoadoutTimestamp(value: Date | string | undefined): number {
	if (value instanceof Date) {
		const timestamp = value.getTime()
		return Number.isFinite(timestamp) ? timestamp : 0
	}
	if (typeof value === 'string') {
		const timestamp = Date.parse(value)
		return Number.isFinite(timestamp) ? timestamp : 0
	}
	return 0
}

export async function saveLoadoutToDatabase(
	patch: {
		shipId?: ShipArchetypeId
		themeId?: StarPointsThemeId
	},
	database: LoadoutDatabase = db,
	now: Date = new Date(),
): Promise<void> {
	try {
		const currentUserId = database.cloud?.currentUser?.value?.userId
		const existingLoadouts = await database.loadout.toArray()
		const existingLoadout = selectCurrentUserLoadout(
			existingLoadouts,
			currentUserId,
		)

		const nextShipId =
			patch.shipId !== undefined
				? resolveShipArchetypeId(patch.shipId)
				: existingLoadout
					? resolveShipArchetypeId(existingLoadout.shipId)
					: getStoredStarshipArchetype()

		const fallbackThemeCandidate = existingLoadout
			? existingLoadout.themeId
			: getActiveStarPointsThemeId()
		const nextThemeId =
			patch.themeId !== undefined
				? resolveStarPointsThemeId(patch.themeId)
				: resolveStarPointsThemeId(fallbackThemeCandidate)

		if (existingLoadout) {
			await database.loadout.update(existingLoadout.id, {
				shipId: nextShipId,
				themeId: nextThemeId,
				updatedAt: now,
			})
			return
		}

		await database.loadout.add({
			id: createLoadoutId(),
			shipId: nextShipId,
			themeId: nextThemeId,
			updatedAt: now,
		})
	} catch {
		// Ignore storage errors when IndexedDB is unavailable
	}
}

function createLoadoutId(): string {
	if (
		typeof crypto !== 'undefined' &&
		typeof crypto.randomUUID === 'function'
	) {
		return `ldt_${crypto.randomUUID()}`
	}
	return `ldt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function queueLoadoutDatabaseWrite(patch: {
	shipId?: ShipArchetypeId
	themeId?: StarPointsThemeId
}): Promise<void> {
	pendingLoadoutWrite = pendingLoadoutWrite
		.then(() => saveLoadoutToDatabase(patch, db))
		.catch(() => {})
	return pendingLoadoutWrite
}

export function useLoadoutSync(): void {
	const currentUser = useObservable(db.cloud.currentUser)
	const loadouts = useLiveQuery(async () => {
		try {
			return await db.loadout.toArray()
		} catch {
			return undefined
		}
	}, [])

	useEffect(() => {
		if (!loadouts) {
			return
		}
		const syncedLoadout = selectCurrentUserLoadout(
			loadouts,
			currentUser?.userId,
		)
		if (!syncedLoadout) {
			return
		}

		const resolvedShipId = resolveShipArchetypeId(syncedLoadout.shipId)
		if (resolvedShipId !== getStoredStarshipArchetype()) {
			setStoredStarshipArchetype(resolvedShipId, { source: 'sync' })
		}

		const resolvedThemeId = resolveStarPointsThemeId(syncedLoadout.themeId)
		if (resolvedThemeId !== getActiveStarPointsThemeId()) {
			setActiveStarPointsThemeId(resolvedThemeId, { source: 'sync' })
		}
	}, [loadouts, currentUser?.userId])

	useEffect(() => {
		if (typeof window === 'undefined') {
			return
		}

		const handleThemeChange = (event: Event) => {
			const customEvent = event as CustomEvent<{
				themeId?: StarPointsThemeId
				source?: 'user' | 'sync'
			}>
			if (customEvent.detail?.source === 'sync') {
				return
			}
			const nextThemeId = customEvent.detail?.themeId
			if (isBuiltInStarPointsThemeId(nextThemeId)) {
				void queueLoadoutDatabaseWrite({ themeId: nextThemeId })
			}
		}

		window.addEventListener(STAR_POINTS_THEME_EVENT_NAME, handleThemeChange)
		return () => {
			window.removeEventListener(
				STAR_POINTS_THEME_EVENT_NAME,
				handleThemeChange,
			)
		}
	}, [])
}

export function useStarshipCustomization(): {
	archetypeId: ShipArchetypeId
	skinId: ShipSkinId | undefined
	stagingMode: FlightStagingMode
	setArchetypeId: (id: ShipArchetypeId) => void
	setSkinId: (id: ShipSkinId | undefined) => void
	setStagingMode: (mode: FlightStagingMode) => void
	loadout: Partial<ShipLoadoutConfig>
} {
	const [archetypeId, setArchetypeIdState] = useState<ShipArchetypeId>(() =>
		getStoredStarshipArchetype(),
	)
	const [skinId, setSkinIdState] = useState<ShipSkinId | undefined>(() =>
		getStoredStarshipSkin(),
	)
	const [stagingMode, setStagingModeState] = useState<FlightStagingMode>(() =>
		getStoredFlightStagingMode(),
	)

	useEffect(() => {
		if (typeof window === 'undefined') return

		const syncFromStorage = () => {
			setArchetypeIdState(getStoredStarshipArchetype())
			setSkinIdState(getStoredStarshipSkin())
			setStagingModeState(getStoredFlightStagingMode())
		}

		const handleStorageEvent = (event: StorageEvent) => {
			if (event.key === null || CUSTOMIZATION_STORAGE_KEYS.has(event.key)) {
				syncFromStorage()
			}
		}

		window.addEventListener(CUSTOMIZATION_EVENT_NAME, syncFromStorage)
		window.addEventListener('storage', handleStorageEvent)

		return () => {
			window.removeEventListener(CUSTOMIZATION_EVENT_NAME, syncFromStorage)
			window.removeEventListener('storage', handleStorageEvent)
		}
	}, [])

	const handleSetArchetypeId = useCallback((id: ShipArchetypeId) => {
		setStoredStarshipArchetype(id)
		setArchetypeIdState(getStoredStarshipArchetype())
	}, [])

	const handleSetSkinId = useCallback((id: ShipSkinId | undefined) => {
		setStoredStarshipSkin(id)
		setSkinIdState(getStoredStarshipSkin())
	}, [])

	const handleSetStagingMode = useCallback((mode: FlightStagingMode) => {
		setStoredFlightStagingMode(mode)
		setStagingModeState(getStoredFlightStagingMode())
	}, [])

	const loadout = useMemo<Partial<ShipLoadoutConfig>>(
		() => ({
			hullArchetype: archetypeId,
			...(skinId ? { skinId } : {}),
		}),
		[archetypeId, skinId],
	)

	return {
		archetypeId,
		skinId,
		stagingMode,
		setArchetypeId: handleSetArchetypeId,
		setSkinId: handleSetSkinId,
		setStagingMode: handleSetStagingMode,
		loadout,
	}
}

export type LoadoutPickerTab = 'ship' | 'theme'

export const CELESTIAL_SHOWCASE_TIERS: Array<{
	tier: 1 | 2 | 3 | 5 | 8 | 13
	name: string
	typeLabel: string
}> = [
	{ tier: 1, name: 'Asteroid', typeLabel: 'Rocky Body' },
	{ tier: 2, name: 'Dwarf Planet', typeLabel: 'Cratered Moon' },
	{ tier: 3, name: 'Terrestrial', typeLabel: 'Biome World' },
	{ tier: 5, name: 'Gas Giant', typeLabel: 'Ringed Giant' },
	{ tier: 8, name: 'Star', typeLabel: 'Solar Star' },
	{ tier: 13, name: 'Black Hole', typeLabel: 'Singularity' },
]

export function resolveInitialLoadoutTab(search: string): LoadoutPickerTab {
	const focusTarget = new URLSearchParams(search).get('focus')
	return focusTarget === 'theme' ? 'theme' : 'ship'
}
