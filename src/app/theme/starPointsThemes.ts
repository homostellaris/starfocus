'use client'

import { useEffect, useState } from 'react'
import { formatRgbToHex, parseHexToRgbTuple } from '../renderer/math'
import type { BiomePalette, BiomePaletteId } from '../renderer/celestial'
import type { ShipColorPalette, ShipSkinId } from '../renderer/ships'

export type BuiltInStarPointsThemeId =
	| 'redshift'
	| 'stellar_spectrum'
	| 'outrun_synthwave'
	| 'bioluminescent_abyss'
	| 'solar_forge'

export type StarPointsThemeId = BuiltInStarPointsThemeId | (string & {})

export type StarPointTier = 1 | 2 | 3 | 5 | 8 | 13

export interface StarPointsThemeDefinition {
	id: StarPointsThemeId
	name: string
	subtitle: string
	description: string
	starColors: Record<StarPointTier, string>
	shipSkinId: ShipSkinId
	shipPalette: ShipColorPalette
}

export const DEFAULT_STAR_POINTS_THEME_ID: BuiltInStarPointsThemeId = 'redshift'

export const STAR_POINTS_THEME_IDS: StarPointsThemeId[] = [
	'redshift',
	'stellar_spectrum',
	'outrun_synthwave',
	'bioluminescent_abyss',
	'solar_forge',
]

export const RETIRED_THEME_ALIASES: Record<string, StarPointsThemeId> = {}

export const STAR_POINT_TIERS: StarPointTier[] = [1, 2, 3, 5, 8, 13]

const STORAGE_KEY = 'starfocus:star-points-theme'
export const STAR_POINTS_THEME_EVENT_NAME = 'starfocus-theme-change'
const FORBIDDEN_THEME_IDS = new Set(['__proto__', 'constructor', 'prototype'])

export const STAR_POINTS_THEMES: Record<
	BuiltInStarPointsThemeId,
	StarPointsThemeDefinition
> &
	Record<string, StarPointsThemeDefinition | undefined> = {
	redshift: {
		id: 'redshift',
		name: 'Redshift Classic',
		subtitle: 'Rose Coral → Fuchsia Nebula → Celestial Blue',
		description:
			'Signature StarFocus cosmological redshift spectrum: warm rose-coral entry tasks shifting through magenta and violet into high-energy indigo and celestial blue.',
		starColors: {
			1: '#fb7185',
			2: '#f472b6',
			3: '#e879f9',
			5: '#a78bfa',
			8: '#60a5fa',
			13: '#38bdf8',
		},
		shipSkinId: 'vanguard_cyan',
		shipPalette: {
			id: 'vanguard_cyan',
			name: 'Redshift Command',
			tagline: 'Vibrant magenta-coral fleet hull with violet armor & celestial cyan canopy',
			primaryHullRed: '#f85692',
			secondaryTrimGreen: '#a460d6',
			emissiveCockpitBlue: '#6cd7f2',
			outlineDark: '#140e2a',
			hullPrimary: '#ee428a',
			hullSecondary: '#9c58ce',
			hullHighlight: '#ffa686',
			accentStripe: '#6cd7f2',
			cockpitGlow: '#7ce2f7',
			thrusterPlume: '#52d4ff',
		},
	},
	stellar_spectrum: {
		id: 'stellar_spectrum',
		name: 'Stellar OBAFGKM',
		subtitle: 'M-Class Crimson → Solar Gold → O-Class Violet',
		description:
			'Astrophysical Harvard stellar classification scale: cool M-class red dwarfs for 1pt tasks ascending through solar gold and emerald into supergiant cyan and relativistic violet.',
		starColors: {
			1: '#ef4444',
			2: '#f97316',
			3: '#eab308',
			5: '#10b981',
			8: '#06b6d4',
			13: '#8b5cf6',
		},
		shipSkinId: 'solar_ember',
		shipPalette: {
			id: 'solar_ember',
			name: 'Helios Observatory',
			tagline: 'Solar gold plating with crimson armor, emerald accents & cyan optics',
			primaryHullRed: '#f59e0b',
			secondaryTrimGreen: '#dc2626',
			emissiveCockpitBlue: '#06b6d4',
			outlineDark: '#160c14',
			hullPrimary: '#f59e0b',
			hullSecondary: '#dc2626',
			hullHighlight: '#fef08a',
			accentStripe: '#10b981',
			cockpitGlow: '#22d3ee',
			thrusterPlume: '#a78bfa',
		},
	},
	outrun_synthwave: {
		id: 'outrun_synthwave',
		name: 'Outrun Synthwave',
		subtitle: 'Arcade Gold → Laser Magenta → Hyper Grid Cyan',
		description:
			'High-contrast 80s arcade horizon palette: sunset gold and tangerine stepping into hot laser rose, neon magenta, ultraviolet, and electric cyan.',
		starColors: {
			1: '#facc15',
			2: '#fb923c',
			3: '#f43f5e',
			5: '#d946ef',
			8: '#8b5cf6',
			13: '#00f5d4',
		},
		shipSkinId: 'nebula_violet',
		shipPalette: {
			id: 'nebula_violet',
			name: 'Outrun Interceptor',
			tagline: 'Ultraviolet synth hull with laser rose armor & hyper-mint cyan glow',
			primaryHullRed: '#9333ea',
			secondaryTrimGreen: '#d946ef',
			emissiveCockpitBlue: '#00f5d4',
			outlineDark: '#120826',
			hullPrimary: '#8b5cf6',
			hullSecondary: '#e11d48',
			hullHighlight: '#f5d0fe',
			accentStripe: '#facc15',
			cockpitGlow: '#00f5d4',
			thrusterPlume: '#f43f5e',
		},
	},
	bioluminescent_abyss: {
		id: 'bioluminescent_abyss',
		name: 'Bioluminescent Abyss',
		subtitle: 'Spore Lime → Abyssal Teal → Void Orchid',
		description:
			'Deep-space xenobiology palette: glowing chartreuse and emerald flora transitioning into Cerenkov azure, deep sapphire, and luminous orchid.',
		starColors: {
			1: '#a3e635',
			2: '#34d399',
			3: '#2dd4bf',
			5: '#38bdf8',
			8: '#818cf8',
			13: '#e879f9',
		},
		shipSkinId: 'terran_sage',
		shipPalette: {
			id: 'terran_sage',
			name: 'Xenobiology Explorer',
			tagline: 'Bioluminescent emerald hull with sapphire armor, spore-lime trim & orchid core',
			primaryHullRed: '#10b981',
			secondaryTrimGreen: '#2dd4bf',
			emissiveCockpitBlue: '#e879f9',
			outlineDark: '#071a1a',
			hullPrimary: '#10b981',
			hullSecondary: '#2563eb',
			hullHighlight: '#a7f3d0',
			accentStripe: '#a3e635',
			cockpitGlow: '#f0abfc',
			thrusterPlume: '#2dd4bf',
		},
	},
	solar_forge: {
		id: 'solar_forge',
		name: 'Solar Forge',
		subtitle: 'Smelted Bronze → Molten Amber → White-Hot Gold',
		description:
			'Industrial stellar forge palette: warm copper and smelted bronze igniting through molten amber, crimson plasma, and blinding white-gold singularity.',
		starColors: {
			1: '#d97706',
			2: '#f97316',
			3: '#fbbf24',
			5: '#ef4444',
			8: '#fb7185',
			13: '#fef08a',
		},
		shipSkinId: 'stealth_obsidian',
		shipPalette: {
			id: 'stealth_obsidian',
			name: 'Obsidian Forge',
			tagline: 'Molten copper-crimson plating with bronze armor & white-hot solar gold core',
			primaryHullRed: '#ea580c',
			secondaryTrimGreen: '#f59e0b',
			emissiveCockpitBlue: '#fef08a',
			outlineDark: '#1a0a08',
			hullPrimary: '#ea580c',
			hullSecondary: '#991b1b',
			hullHighlight: '#fed7aa',
			accentStripe: '#fbbf24',
			cockpitGlow: '#fef08a',
			thrusterPlume: '#f97316',
		},
	},
}

let activeThemeIdMemory: StarPointsThemeId = 'redshift'

const BUILT_IN_STAR_POINTS_THEME_ID_SET = new Set<string>([
	'redshift',
	'stellar_spectrum',
	'outrun_synthwave',
	'bioluminescent_abyss',
	'solar_forge',
])

export function isBuiltInStarPointsThemeId(
	candidate: unknown,
): candidate is BuiltInStarPointsThemeId {
	return (
		typeof candidate === 'string' &&
		BUILT_IN_STAR_POINTS_THEME_ID_SET.has(candidate)
	)
}

export function isValidStarPointsThemeId(
	candidate: unknown,
): candidate is StarPointsThemeId {
	return (
		typeof candidate === 'string' &&
		candidate.length > 0 &&
		!FORBIDDEN_THEME_IDS.has(candidate) &&
		Object.prototype.hasOwnProperty.call(STAR_POINTS_THEMES, candidate) &&
		STAR_POINTS_THEMES[candidate] !== undefined
	)
}

export function resolveStarPointsThemeId(
	candidate: unknown,
	retiredAliases: Record<string, StarPointsThemeId> = RETIRED_THEME_ALIASES,
): StarPointsThemeId {
	if (isValidStarPointsThemeId(candidate)) {
		return candidate
	}
	if (
		typeof candidate === 'string' &&
		!FORBIDDEN_THEME_IDS.has(candidate) &&
		Object.prototype.hasOwnProperty.call(retiredAliases, candidate)
	) {
		const mappedTheme = retiredAliases[candidate]
		if (isValidStarPointsThemeId(mappedTheme)) {
			return mappedTheme
		}
	}
	return DEFAULT_STAR_POINTS_THEME_ID
}

export function getStarPointsTheme(
	themeId?: StarPointsThemeId,
): StarPointsThemeDefinition {
	const resolvedThemeId = resolveStarPointsThemeId(themeId)
	return STAR_POINTS_THEMES[resolvedThemeId] ?? STAR_POINTS_THEMES.redshift
}

export function registerRuntimeStarPointsTheme(
	theme: StarPointsThemeDefinition,
): void {
	if (!theme || typeof theme.id !== 'string') {
		return
	}
	const trimmedId = theme.id.trim()
	if (trimmedId.length === 0 || FORBIDDEN_THEME_IDS.has(trimmedId)) {
		return
	}
	STAR_POINTS_THEMES[trimmedId] = {
		...theme,
		id: trimmedId,
	}
	if (!STAR_POINTS_THEME_IDS.includes(trimmedId)) {
		STAR_POINTS_THEME_IDS.push(trimmedId)
	}
}

export function getActiveStarPointsThemeId(): StarPointsThemeId {
	if (typeof window !== 'undefined') {
		try {
			if (typeof document !== 'undefined') {
				const attribute = document.documentElement.getAttribute('data-star-theme')
				if (
					attribute &&
					(isValidStarPointsThemeId(attribute) ||
						Object.prototype.hasOwnProperty.call(RETIRED_THEME_ALIASES, attribute))
				) {
					const resolvedFromAttribute = resolveStarPointsThemeId(attribute)
					activeThemeIdMemory = resolvedFromAttribute
					return resolvedFromAttribute
				}
			}
			const stored = window.localStorage.getItem(STORAGE_KEY)
			if (stored) {
				const resolvedFromStorage = resolveStarPointsThemeId(stored)
				activeThemeIdMemory = resolvedFromStorage
				return resolvedFromStorage
			}
		} catch {}
	}
	return activeThemeIdMemory
}

export function getActiveStarPointsTheme(): StarPointsThemeDefinition {
	return getStarPointsTheme(getActiveStarPointsThemeId())
}

export function setActiveStarPointsThemeId(
	themeId: StarPointsThemeId,
	options: { source?: 'user' | 'sync' } = {},
): void {
	const resolvedId = resolveStarPointsThemeId(themeId)
	const source = options.source ?? 'user'
	activeThemeIdMemory = resolvedId

	if (typeof window !== 'undefined') {
		try {
			window.localStorage.setItem(STORAGE_KEY, resolvedId)
		} catch {}
		applyStarPointsThemeToDocument(resolvedId)
		window.dispatchEvent(
			new CustomEvent(STAR_POINTS_THEME_EVENT_NAME, {
				detail: { themeId: resolvedId, source },
			}),
		)
	}
}

export function applyStarPointsThemeToDocument(
	themeId: StarPointsThemeId = getActiveStarPointsThemeId(),
): void {
	if (typeof document === 'undefined') return
	const resolvedId = resolveStarPointsThemeId(themeId)
	const theme = STAR_POINTS_THEMES[resolvedId]
	if (!theme) return
	applyThemeColorsToDocument(theme.starColors, resolvedId)
}

export function applyThemeColorsToDocument(
	starColors: Record<StarPointTier, string>,
	themeId: string = 'custom',
): void {
	if (typeof document === 'undefined') return
	const root = document.documentElement
	root.setAttribute('data-star-theme', themeId)
	root.style.setProperty('--star-1', starColors[1])
	root.style.setProperty('--star-2', starColors[2])
	root.style.setProperty('--star-3', starColors[3])
	root.style.setProperty('--star-5', starColors[5])
	root.style.setProperty('--star-8', starColors[8])
	root.style.setProperty('--star-13', starColors[13])
}

export function snapToStarPointTier(starPoints?: number): StarPointTier {
	if (
		starPoints === undefined ||
		!Number.isFinite(starPoints) ||
		starPoints <= 1
	) {
		return 1
	}
	const clamped = Math.min(13, Math.max(1, Math.round(starPoints)))
	if (clamped === 2) return 2
	if (clamped <= 4) return 3
	if (clamped <= 7) return 5
	if (clamped <= 10) return 8
	return 13
}

export function resolveStarPointsColor(
	starPoints?: number,
	themeId?: StarPointsThemeId,
): string {
	const resolvedThemeId =
		themeId && isValidStarPointsThemeId(themeId)
			? themeId
			: getActiveStarPointsThemeId()
	const tier = snapToStarPointTier(starPoints)
	return getStarPointsTheme(resolvedThemeId).starColors[tier]
}

export function resolveStarPointCelestialPalette(
	starPoints?: number,
	themeId?: StarPointsThemeId,
): BiomePalette {
	const resolvedThemeId =
		themeId && isValidStarPointsThemeId(themeId)
			? themeId
			: getActiveStarPointsThemeId()
	const theme = getStarPointsTheme(resolvedThemeId)
	const tier = snapToStarPointTier(starPoints)
	const primaryHex = theme.starColors[tier]
	const [red, green, blue] = parseHexToRgbTuple(primaryHex, [56, 189, 248])

	const deepShadow = formatRgbToHex(
		Math.round(red * 0.16 + 7),
		Math.round(green * 0.16 + 9),
		Math.round(blue * 0.2 + 19),
	)
	const midtone = formatRgbToHex(
		Math.round(red * 0.56 + 12),
		Math.round(green * 0.54 + 14),
		Math.round(blue * 0.58 + 24),
	)
	const highlight = primaryHex
	const emissiveOrAtmos = formatRgbToHex(
		Math.min(255, Math.round(red * 0.48 + 255 * 0.52)),
		Math.min(255, Math.round(green * 0.48 + 252 * 0.52)),
		Math.min(255, Math.round(blue * 0.48 + 255 * 0.52)),
	)

	const legacyBiomeMap: Record<StarPointTier, BiomePaletteId> = {
		1: 'urgent',
		2: 'urgent',
		3: 'growth',
		5: 'strategy',
		8: 'engineering',
		13: 'engineering',
	}

	return {
		id: legacyBiomeMap[tier],
		label: `${tier} ${tier === 1 ? 'pt' : 'pts'} (${theme.name})`,
		categoryDescription: `${theme.name} • ${tier} Star ${tier === 1 ? 'Point' : 'Points'}`,
		deepShadow,
		midtone,
		highlight,
		emissiveOrAtmos,
	}
}

export function useStarPointsTheme(): {
	themeId: StarPointsThemeId
	theme: StarPointsThemeDefinition
	setThemeId: (nextThemeId: StarPointsThemeId) => void
} {
	const [themeId, setThemeIdState] = useState<StarPointsThemeId>(() =>
		getActiveStarPointsThemeId(),
	)

	useEffect(() => {
		const initialTheme = getActiveStarPointsThemeId()
		if (
			typeof document !== 'undefined' &&
			!document.documentElement.getAttribute('data-star-theme')
		) {
			applyStarPointsThemeToDocument(initialTheme)
		}

		const handleThemeChange = (event: Event) => {
			const customEvent = event as CustomEvent<{ themeId?: StarPointsThemeId }>
			const nextId = resolveStarPointsThemeId(
				customEvent.detail?.themeId ?? getActiveStarPointsThemeId(),
			)
			setThemeIdState(nextId)
		}

		const handleStorageChange = (event: StorageEvent) => {
			if (event.key === null || event.key === STORAGE_KEY) {
				const nextId = resolveStarPointsThemeId(event.newValue)
				activeThemeIdMemory = nextId
				applyStarPointsThemeToDocument(nextId)
				setThemeIdState(nextId)
			}
		}

		window.addEventListener(STAR_POINTS_THEME_EVENT_NAME, handleThemeChange)
		window.addEventListener('storage', handleStorageChange)
		return () => {
			window.removeEventListener(
				STAR_POINTS_THEME_EVENT_NAME,
				handleThemeChange,
			)
			window.removeEventListener('storage', handleStorageChange)
		}
	}, [])

	return {
		themeId,
		theme: getStarPointsTheme(themeId),
		setThemeId: setActiveStarPointsThemeId,
	}
}
