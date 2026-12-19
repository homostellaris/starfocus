import {
	type StarPointsThemeId,
	getActiveStarPointsTheme,
	getStarPointsTheme,
	isValidStarPointsThemeId,
} from '../theme/starPointsThemes'
import {
	type RgbTuple,
	clampNumber,
	createCanvasFromPixelBuffer,
	mixRgb,
	parseHexToRgbTuple,
	quantizeAngleDegrees,
} from './math'
import { getAdditiveGlowBitmap } from './celestial'
import {
	type IsometricCamera,
	type PixelRamp,
	type Vector3D,
	createIsometricCamera,
	createTopDownCamera,
	projectPoint,
	rasterizeMeshToPixelArt,
} from './rasteriser'
import {
	type MuzzleGlowAnchor,
	type ThrusterNozzleAnchor,
	buildDistinctPixelShipMesh,
} from './shipMeshes'

export type ShipArchetypeId =
	| 'interceptor_vanguard_mk1'
	| 'striker_wraith_mk1'
	| 'science_helios_mk1'
	| 'hauler_atlas_mk1'
	| 'valkyrie_crescent_mk1'
	| 'retro_rocket_mk1'
	| 'corsair_hammerhead_mk1'
	| 'seraph_needle_mk1'

export type ShipSkinId =
	| 'vanguard_cyan'
	| 'solar_ember'
	| 'terran_sage'
	| 'nebula_violet'
	| 'stealth_obsidian'

export type ThrusterPlumeType =
	| 'cyan_ion'
	| 'heavy_plasma'
	| 'violet_ring'
	| 'crimson_afterburner'

export interface SocketCoordinate {
	x: number
	y: number
}

export interface WingSocket extends SocketCoordinate {
	mirrorX: boolean
	hardpoint: SocketCoordinate
}

export interface ThrusterSocket extends SocketCoordinate {
	scale: number
	type: ThrusterPlumeType
}

export interface ShipSocketManifest {
	hull_id: ShipArchetypeId
	name: string
	roleLabel: string
	description: string
	dimensions: { width: number; height: number }
	sockets: {
		cockpit: SocketCoordinate
		dorsal_cargo: SocketCoordinate[]
		wing_left: WingSocket
		wing_right: WingSocket
		thrusters: ThrusterSocket[]
	}
}

export interface ShipColorPalette {
	id: ShipSkinId
	name: string
	tagline: string
	primaryHullRed: string
	secondaryTrimGreen: string
	emissiveCockpitBlue: string
	outlineDark: string
	hullPrimary: string
	hullSecondary: string
	hullHighlight: string
	accentStripe: string
	cockpitGlow: string
	thrusterPlume: string
}

export interface ShipLoadoutConfig {
	hullArchetype: ShipArchetypeId
	wingArchetype: ShipArchetypeId
	cockpitArchetype: ShipArchetypeId
	hardpointArchetype: ShipArchetypeId
	thrusterType: ThrusterPlumeType
	palette: ShipColorPalette
	skinId: ShipSkinId
}

export interface AssembledShipLayer {
	zIndex: 0 | 1 | 2 | 3 | 4
	layerKey:
		| 'thrusters'
		| 'wings'
		| 'hardpoints'
		| 'hull'
		| 'cockpit_and_dorsal'
	archetypeId: ShipArchetypeId
	offsetX: number
	offsetY: number
	mirrorX: boolean
	scale: number
	blendMode: 'source-over' | 'lighter'
}

const OUTPUT_RESOLUTION = 128
const DARK_COSMIC_CREASE: RgbTuple = [36, 22, 62]

export const STARSHIP_BITMAP_RESOLUTION = 128
const MAX_STARSHIP_CACHE_ENTRIES = 160

export interface BakedStarshipBitmap {
	cacheKey: string
	pixelBuffer: Uint8ClampedArray
	canvas: HTMLCanvasElement | null
}

const starshipBitmapCache = new Map<string, BakedStarshipBitmap>()

export const DEFAULT_SHIP_ARCHETYPE_ID: ShipArchetypeId =
	'interceptor_vanguard_mk1'

export const SHIP_ARCHETYPE_IDS: ShipArchetypeId[] = [
	'interceptor_vanguard_mk1',
	'science_helios_mk1',
	'hauler_atlas_mk1',
	'corsair_hammerhead_mk1',
	'retro_rocket_mk1',
	'striker_wraith_mk1',
	'seraph_needle_mk1',
	'valkyrie_crescent_mk1',
]

export const RETIRED_SHIP_ALIASES: Record<string, ShipArchetypeId> = {}

export const SHIP_ARCHETYPE_LIST = SHIP_ARCHETYPE_IDS

export const SHIP_SKIN_IDS: ShipSkinId[] = [
	'vanguard_cyan',
	'solar_ember',
	'terran_sage',
	'nebula_violet',
	'stealth_obsidian',
]

export const SHIP_SKIN_LIST = SHIP_SKIN_IDS

export const THRUSTER_PLUME_TYPES: ThrusterPlumeType[] = [
	'cyan_ion',
	'heavy_plasma',
	'violet_ring',
	'crimson_afterburner',
]

export const SHIP_COLOR_PALETTES: ShipColorPalette[] = [
	{
		id: 'vanguard_cyan',
		name: 'Aegis Command',
		tagline: 'Titanium-white fleet armor with electric cyan ion core',
		primaryHullRed: '#e2e8f0',
		secondaryTrimGreen: '#0ea5e9',
		emissiveCockpitBlue: '#38bdf8',
		outlineDark: '#09090b',
		hullPrimary: '#1e293b',
		hullSecondary: '#475569',
		hullHighlight: '#f1f5f9',
		accentStripe: '#0284c7',
		cockpitGlow: '#38bdf8',
		thrusterPlume: '#38bdf8',
	},
	{
		id: 'solar_ember',
		name: 'Crimson Vanguard',
		tagline: 'Obsidian strike plating with crimson livery & solar plasma',
		primaryHullRed: '#f8fafc',
		secondaryTrimGreen: '#ef4444',
		emissiveCockpitBlue: '#f59e0b',
		outlineDark: '#09090b',
		hullPrimary: '#18181b',
		hullSecondary: '#3f3f46',
		hullHighlight: '#e4e4e7',
		accentStripe: '#dc2626',
		cockpitGlow: '#fbbf24',
		thrusterPlume: '#f97316',
	},
	{
		id: 'terran_sage',
		name: 'Emerald Horizon',
		tagline: 'Deep forest composite armor with bioluminescent teal drive',
		primaryHullRed: '#ecfdf5',
		secondaryTrimGreen: '#10b981',
		emissiveCockpitBlue: '#2dd4bf',
		outlineDark: '#09090b',
		hullPrimary: '#0f2922',
		hullSecondary: '#1f4d3d',
		hullHighlight: '#d1fae5',
		accentStripe: '#10b981',
		cockpitGlow: '#5eead4',
		thrusterPlume: '#34d399',
	},
	{
		id: 'nebula_violet',
		name: 'Nebula Royal',
		tagline: 'Astral indigo hull with burnished gold & orchid plasma',
		primaryHullRed: '#f3e8ff',
		secondaryTrimGreen: '#a855f7',
		emissiveCockpitBlue: '#e879f9',
		outlineDark: '#09090b',
		hullPrimary: '#1e1b4b',
		hullSecondary: '#3730a3',
		hullHighlight: '#ede9fe',
		accentStripe: '#c084fc',
		cockpitGlow: '#f0abfc',
		thrusterPlume: '#d946ef',
	},
	{
		id: 'stealth_obsidian',
		name: 'Void Spec-Ops',
		tagline: 'Matte carbon stealth facets with tactical chartreuse optics',
		primaryHullRed: '#334155',
		secondaryTrimGreen: '#84cc16',
		emissiveCockpitBlue: '#a3e635',
		outlineDark: '#050507',
		hullPrimary: '#090d16',
		hullSecondary: '#1e293b',
		hullHighlight: '#475569',
		accentStripe: '#84cc16',
		cockpitGlow: '#bef264',
		thrusterPlume: '#84cc16',
	},
]

export const SHIP_SOCKET_MANIFESTS: Record<
	ShipArchetypeId,
	ShipSocketManifest
> = {
	interceptor_vanguard_mk1: {
		hull_id: 'interceptor_vanguard_mk1',
		name: 'Vanguard Interceptor',
		roleLabel: 'Agile Fleet Fighter',
		description:
			'Sleek swept-blade starfighter with twin intake strakes, panoramic faceted canopy, and dual vector ion afterburners.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -6 },
			dorsal_cargo: [],
			wing_left: {
				x: -14,
				y: 2,
				mirrorX: false,
				hardpoint: { x: -6, y: -8 },
			},
			wing_right: {
				x: 14,
				y: 2,
				mirrorX: true,
				hardpoint: { x: 6, y: -8 },
			},
			thrusters: [
				{ x: -6, y: 24, scale: 1.0, type: 'cyan_ion' },
				{ x: 6, y: 24, scale: 1.0, type: 'cyan_ion' },
			],
		},
	},
	striker_wraith_mk1: {
		hull_id: 'striker_wraith_mk1',
		name: 'The Stealth Fighter',
		roleLabel: 'Assassin · Infiltrator',
		description:
			'Obsidian-charcoal razor delta interceptor traced with neon-violet circuits, canted twin tail fins, and shadow-plasma thrusters.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -2 },
			dorsal_cargo: [],
			wing_left: {
				x: -13,
				y: 4,
				mirrorX: false,
				hardpoint: { x: -5, y: -11 },
			},
			wing_right: {
				x: 13,
				y: 4,
				mirrorX: true,
				hardpoint: { x: 5, y: -11 },
			},
			thrusters: [
				{ x: -5, y: 23, scale: 0.95, type: 'crimson_afterburner' },
				{ x: 5, y: 23, scale: 0.95, type: 'crimson_afterburner' },
			],
		},
	},
	science_helios_mk1: {
		hull_id: 'science_helios_mk1',
		name: 'The Explorer',
		roleLabel: 'Mage · Science Vessel',
		description:
			'Layered pearly saucer hull with a central cyan observatory dome, lower deflector bay, and twin elevated warp nacelles.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -4 },
			dorsal_cargo: [{ x: 0, y: 8 }],
			wing_left: {
				x: -15,
				y: -2,
				mirrorX: false,
				hardpoint: { x: -7, y: -6 },
			},
			wing_right: {
				x: 15,
				y: -2,
				mirrorX: true,
				hardpoint: { x: 7, y: -6 },
			},
			thrusters: [{ x: 0, y: 24, scale: 1.15, type: 'violet_ring' }],
		},
	},
	hauler_atlas_mk1: {
		hull_id: 'hauler_atlas_mk1',
		name: 'The Smuggler',
		roleLabel: 'Rogue · Freighter',
		description:
			'Asymmetrical weathered-tan disc freighter with twin forward mandibles, offset cockpit tube, colorful deck cargo pods, and triple thrusters.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -12 },
			dorsal_cargo: [
				{ x: -6, y: 0 },
				{ x: 6, y: 0 },
				{ x: -6, y: 8 },
				{ x: 6, y: 8 },
			],
			wing_left: {
				x: -16,
				y: 0,
				mirrorX: false,
				hardpoint: { x: -4, y: -10 },
			},
			wing_right: {
				x: 16,
				y: 0,
				mirrorX: true,
				hardpoint: { x: 4, y: -10 },
			},
			thrusters: [
				{ x: -9, y: 25, scale: 1.25, type: 'heavy_plasma' },
				{ x: 9, y: 25, scale: 1.25, type: 'heavy_plasma' },
			],
		},
	},
	valkyrie_crescent_mk1: {
		hull_id: 'valkyrie_crescent_mk1',
		name: 'The Support Frigate',
		roleLabel: 'Cleric · Healer',
		description:
			'Circular magenta medical halo ring marked with glowing cyan crosses, radial struts, and a central bioluminescent sanctuary dome.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -5 },
			dorsal_cargo: [],
			wing_left: {
				x: -15,
				y: 0,
				mirrorX: false,
				hardpoint: { x: -8, y: -9 },
			},
			wing_right: {
				x: 15,
				y: 0,
				mirrorX: true,
				hardpoint: { x: 8, y: -9 },
			},
			thrusters: [
				{ x: -7, y: 23, scale: 0.9, type: 'cyan_ion' },
				{ x: 0, y: 25, scale: 1.2, type: 'violet_ring' },
				{ x: 7, y: 23, scale: 0.9, type: 'cyan_ion' },
			],
		},
	},
	retro_rocket_mk1: {
		hull_id: 'retro_rocket_mk1',
		name: 'The Miner',
		roleLabel: 'Crafter · Industrial',
		description:
			'Rugged crimson-and-steel industrial rig armed with twin massive spiral bow drills, hazard stripes, armored cab, and quad work thrusters.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -8 },
			dorsal_cargo: [],
			wing_left: {
				x: -12,
				y: 10,
				mirrorX: false,
				hardpoint: { x: -6, y: 4 },
			},
			wing_right: {
				x: 12,
				y: 10,
				mirrorX: true,
				hardpoint: { x: 6, y: 4 },
			},
			thrusters: [{ x: 0, y: 24, scale: 1.25, type: 'heavy_plasma' }],
		},
	},
	corsair_hammerhead_mk1: {
		hull_id: 'corsair_hammerhead_mk1',
		name: 'The Destroyer',
		roleLabel: 'Warrior · Combat',
		description:
			'Heavy crimson split-prow battlecruiser bristling with dual-barrel steel turrets, a stepped command bridge tower, and triple rear drives.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -12 },
			dorsal_cargo: [],
			wing_left: {
				x: -14,
				y: -12,
				mirrorX: false,
				hardpoint: { x: -8, y: -8 },
			},
			wing_right: {
				x: 14,
				y: -12,
				mirrorX: true,
				hardpoint: { x: 8, y: -8 },
			},
			thrusters: [
				{ x: -10, y: 20, scale: 1.0, type: 'heavy_plasma' },
				{ x: 10, y: 20, scale: 1.0, type: 'heavy_plasma' },
			],
		},
	},
	seraph_needle_mk1: {
		hull_id: 'seraph_needle_mk1',
		name: 'The Luxury Liner',
		roleLabel: 'Bard · Luxury',
		description:
			'Sleek pearly-lavender luxury star yacht with wrap-around panoramic cyan windows, champagne-gold trim, curved wings, and twin tail fins.',
		dimensions: { width: 64, height: 64 },
		sockets: {
			cockpit: { x: 0, y: -6 },
			dorsal_cargo: [],
			wing_left: {
				x: -14,
				y: 4,
				mirrorX: false,
				hardpoint: { x: -6, y: -6 },
			},
			wing_right: {
				x: 14,
				y: 4,
				mirrorX: true,
				hardpoint: { x: 6, y: -6 },
			},
			thrusters: [{ x: 0, y: 23, scale: 0.95, type: 'cyan_ion' }],
		},
	},
}

export const SHIP_CATALOG = SHIP_SOCKET_MANIFESTS

export const SHIP_SKINS: Record<ShipSkinId, ShipColorPalette> = {
	vanguard_cyan: SHIP_COLOR_PALETTES[0],
	solar_ember: SHIP_COLOR_PALETTES[1],
	terran_sage: SHIP_COLOR_PALETTES[2],
	nebula_violet: SHIP_COLOR_PALETTES[3],
	stealth_obsidian: SHIP_COLOR_PALETTES[4],
}

const DEFAULT_THRUSTER_BY_ARCHETYPE: Record<
	ShipArchetypeId,
	ThrusterPlumeType
> = {
	interceptor_vanguard_mk1: 'cyan_ion',
	striker_wraith_mk1: 'crimson_afterburner',
	science_helios_mk1: 'violet_ring',
	hauler_atlas_mk1: 'heavy_plasma',
	valkyrie_crescent_mk1: 'violet_ring',
	retro_rocket_mk1: 'heavy_plasma',
	corsair_hammerhead_mk1: 'heavy_plasma',
	seraph_needle_mk1: 'cyan_ion',
}

const DEFAULT_SKIN_BY_ARCHETYPE: Record<ShipArchetypeId, ShipSkinId> = {
	interceptor_vanguard_mk1: 'vanguard_cyan',
	striker_wraith_mk1: 'solar_ember',
	science_helios_mk1: 'terran_sage',
	hauler_atlas_mk1: 'vanguard_cyan',
	valkyrie_crescent_mk1: 'nebula_violet',
	retro_rocket_mk1: 'solar_ember',
	corsair_hammerhead_mk1: 'vanguard_cyan',
	seraph_needle_mk1: 'nebula_violet',
}

export function resolveShipArchetypeId(
	candidate: unknown,
	retiredAliases: Record<string, ShipArchetypeId> = RETIRED_SHIP_ALIASES,
): ShipArchetypeId {
	if (isValidArchetypeId(candidate)) {
		return candidate
	}
	if (
		typeof candidate === 'string' &&
		Object.prototype.hasOwnProperty.call(retiredAliases, candidate)
	) {
		const mappedArchetype = retiredAliases[candidate]
		if (isValidArchetypeId(mappedArchetype)) {
			return mappedArchetype
		}
	}
	return DEFAULT_SHIP_ARCHETYPE_ID
}

export function resolveShipLoadout(
	partial?: Partial<ShipLoadoutConfig>,
	themeId?: StarPointsThemeId,
): ShipLoadoutConfig {
	const hullArchetype = resolveShipArchetypeId(partial?.hullArchetype)
	const wingArchetype = hullArchetype
	const cockpitArchetype = hullArchetype
	const hardpointArchetype = hullArchetype

	const thrusterType = isValidThrusterType(partial?.thrusterType)
		? partial.thrusterType
		: DEFAULT_THRUSTER_BY_ARCHETYPE[hullArchetype]

	const activeTheme =
		themeId && isValidStarPointsThemeId(themeId)
			? getStarPointsTheme(themeId)
			: getActiveStarPointsTheme()

	const hasExplicitSkin =
		isValidSkinId(partial?.skinId) || isValidSkinId(partial?.palette?.id)

	const requestedSkinId =
		partial?.skinId ??
		(isValidSkinId(partial?.palette?.id) ? partial.palette.id : undefined) ??
		activeTheme.shipSkinId ??
		DEFAULT_SKIN_BY_ARCHETYPE[hullArchetype]

	const skinId: ShipSkinId = isValidSkinId(requestedSkinId)
		? requestedSkinId
		: DEFAULT_SKIN_BY_ARCHETYPE[hullArchetype]

	const matchedSkin = hasExplicitSkin
		? (SHIP_COLOR_PALETTES.find(candidate => candidate.id === skinId) ??
			activeTheme.shipPalette)
		: activeTheme.shipPalette

	const palette: ShipColorPalette = partial?.palette
		? sanitizeShipColorPalette(partial.palette, matchedSkin, skinId)
		: matchedSkin

	return {
		hullArchetype,
		wingArchetype,
		cockpitArchetype,
		hardpointArchetype,
		thrusterType,
		palette,
		skinId,
	}
}

export function assembleShipLayers(
	loadout: ShipLoadoutConfig,
	state: { recoilOffsetPx: number; thrusterFrame: number },
): AssembledShipLayer[] {
	const resolved = resolveShipLoadout(loadout)
	const manifest = SHIP_SOCKET_MANIFESTS[resolved.hullArchetype]
	const clampedRecoilOffset = clampNumber(state.recoilOffsetPx, 0, 6)
	const safeThrusterFrame =
		Math.abs(
			Math.trunc(
				Number.isFinite(state.thrusterFrame) ? state.thrusterFrame : 0,
			),
		) % 3
	const frameScaleBoost = 1 + safeThrusterFrame * 0.08

	const layers: AssembledShipLayer[] = []

	for (const thruster of manifest.sockets.thrusters) {
		layers.push({
			zIndex: 0,
			layerKey: 'thrusters',
			archetypeId: resolved.hullArchetype,
			offsetX: thruster.x,
			offsetY: thruster.y,
			mirrorX: false,
			scale: Number((thruster.scale * frameScaleBoost).toFixed(3)),
			blendMode: 'lighter',
		})
	}

	layers.push({
		zIndex: 1,
		layerKey: 'wings',
		archetypeId: resolved.hullArchetype,
		offsetX: manifest.sockets.wing_left.x,
		offsetY: manifest.sockets.wing_left.y,
		mirrorX: manifest.sockets.wing_left.mirrorX,
		scale: 1,
		blendMode: 'source-over',
	})

	layers.push({
		zIndex: 1,
		layerKey: 'wings',
		archetypeId: resolved.hullArchetype,
		offsetX: manifest.sockets.wing_right.x,
		offsetY: manifest.sockets.wing_right.y,
		mirrorX: manifest.sockets.wing_right.mirrorX,
		scale: 1,
		blendMode: 'source-over',
	})

	layers.push({
		zIndex: 2,
		layerKey: 'hardpoints',
		archetypeId: resolved.hullArchetype,
		offsetX:
			manifest.sockets.wing_left.x + manifest.sockets.wing_left.hardpoint.x,
		offsetY:
			manifest.sockets.wing_left.y +
			manifest.sockets.wing_left.hardpoint.y +
			clampedRecoilOffset,
		mirrorX: false,
		scale: 1,
		blendMode: 'source-over',
	})

	layers.push({
		zIndex: 2,
		layerKey: 'hardpoints',
		archetypeId: resolved.hullArchetype,
		offsetX:
			manifest.sockets.wing_right.x + manifest.sockets.wing_right.hardpoint.x,
		offsetY:
			manifest.sockets.wing_right.y +
			manifest.sockets.wing_right.hardpoint.y +
			clampedRecoilOffset,
		mirrorX: true,
		scale: 1,
		blendMode: 'source-over',
	})

	layers.push({
		zIndex: 3,
		layerKey: 'hull',
		archetypeId: resolved.hullArchetype,
		offsetX: 0,
		offsetY: 0,
		mirrorX: false,
		scale: 1,
		blendMode: 'source-over',
	})

	layers.push({
		zIndex: 4,
		layerKey: 'cockpit_and_dorsal',
		archetypeId: resolved.hullArchetype,
		offsetX: manifest.sockets.cockpit.x,
		offsetY: manifest.sockets.cockpit.y,
		mirrorX: false,
		scale: 1,
		blendMode: 'source-over',
	})

	return layers.sort((first, second) => first.zIndex - second.zIndex)
}

export function applyRgbMaskPalette(
	maskGrid: number[][],
	palette: ShipColorPalette,
): (string | null)[][] {
	const safeOutline = sanitizeHexColor(palette?.outlineDark, '#09090b')
	const safePrimary = sanitizeHexColor(palette?.primaryHullRed, '#dbeafe')
	const safeSecondary = sanitizeHexColor(palette?.secondaryTrimGreen, '#f97316')
	const safeEmissive = sanitizeHexColor(palette?.emissiveCockpitBlue, '#38bdf8')

	return maskGrid.map(row =>
		row.map(channelValue => {
			switch (channelValue) {
				case 1:
					return safeOutline
				case 2:
					return safePrimary
				case 3:
					return safeSecondary
				case 4:
					return safeEmissive
				case 5:
					return '#ffffff'
				default:
					return null
			}
		}),
	)
}

export function bakeStarshipBitmap(
	loadout: Partial<ShipLoadoutConfig>,
	options?: {
		recoilOffsetPx?: number
		thrusterFrame?: number
		thrusterActive?: boolean
		enableDithering?: boolean
		themeId?: StarPointsThemeId
		turntableYawDegrees?: number
		turntablePitchDegrees?: number
	},
): BakedStarshipBitmap {
	const resolved = resolveShipLoadout(loadout, options?.themeId)
	const safeRecoil = Math.round(clampNumber(options?.recoilOffsetPx ?? 0, 0, 6))
	const rawThrusterFrame = options?.thrusterFrame
	const safeFrame =
		Math.abs(
			Math.trunc(
				typeof rawThrusterFrame === 'number' &&
					Number.isFinite(rawThrusterFrame)
					? rawThrusterFrame
					: 0,
			),
		) % 3
	const thrusterActive = options?.thrusterActive ?? true
	const enableDithering = options?.enableDithering ?? true
	const quantizedYaw =
		typeof options?.turntableYawDegrees === 'number' &&
		Number.isFinite(options.turntableYawDegrees)
			? quantizeTurntableYawDegrees(options.turntableYawDegrees)
			: undefined
	const safePitch =
		quantizedYaw !== undefined &&
		typeof options?.turntablePitchDegrees === 'number' &&
		Number.isFinite(options.turntablePitchDegrees)
			? Math.round(options.turntablePitchDegrees)
			: undefined

	const cacheKey = [
		resolved.hullArchetype,
		resolved.palette.outlineDark,
		resolved.palette.hullPrimary,
		resolved.palette.hullSecondary,
		resolved.palette.hullHighlight,
		resolved.palette.accentStripe,
		resolved.palette.cockpitGlow,
		resolved.palette.thrusterPlume,
		safeRecoil,
		thrusterActive ? safeFrame : 'off',
		enableDithering ? 'dither' : 'smooth',
		quantizedYaw !== undefined ? `yaw${quantizedYaw}` : 'topdown',
		safePitch !== undefined ? `pitch${safePitch}` : '',
	].join(':')

	const cached = starshipBitmapCache.get(cacheKey)
	if (cached) {
		if (!cached.canvas && typeof document !== 'undefined') {
			cached.canvas = createCanvasFromPixelBuffer(
				cached.pixelBuffer,
				STARSHIP_BITMAP_RESOLUTION,
			)
		}
		starshipBitmapCache.delete(cacheKey)
		starshipBitmapCache.set(cacheKey, cached)
		return cached
	}

	const pixelBuffer = renderRetroPixelStarship128(resolved, {
		recoilOffsetPx: safeRecoil,
		thrusterFrame: safeFrame,
		thrusterActive,
		enableDithering,
		turntableYawDegrees: quantizedYaw,
		turntablePitchDegrees: safePitch,
	})

	const canvas = createCanvasFromPixelBuffer(
		pixelBuffer,
		STARSHIP_BITMAP_RESOLUTION,
	)

	const entry: BakedStarshipBitmap = {
		cacheKey,
		pixelBuffer,
		canvas,
	}

	if (starshipBitmapCache.size >= MAX_STARSHIP_CACHE_ENTRIES) {
		const oldestKey = starshipBitmapCache.keys().next().value
		if (oldestKey) {
			starshipBitmapCache.delete(oldestKey)
		}
	}
	starshipBitmapCache.set(cacheKey, entry)

	return entry
}

export function paintModularShipToContext({
	context,
	loadout,
	recoilOffsetPx = 0,
	thrusterFrame = 0,
	thrusterActive = true,
}: {
	context: CanvasRenderingContext2D
	loadout: ShipLoadoutConfig
	recoilOffsetPx?: number
	thrusterFrame?: number
	thrusterActive?: boolean
}): void {
	const resolvedLoadout = resolveShipLoadout(loadout)
	const baked = bakeStarshipBitmap(resolvedLoadout, {
		recoilOffsetPx,
		thrusterFrame,
		thrusterActive,
		enableDithering: true,
	})

	if (thrusterActive) {
		const glowBitmap = getAdditiveGlowBitmap(
			resolvedLoadout.palette.thrusterPlume,
			64,
		)
		if (glowBitmap) {
			context.save()
			context.globalCompositeOperation = 'lighter'
			context.drawImage(glowBitmap, 8, 22, 48, 42)
			context.restore()
		}
	}

	if (baked.canvas) {
		context.save()
		context.imageSmoothingEnabled = false
		context.drawImage(baked.canvas, 0, 0, 64, 64)
		context.restore()
	}
}

const SHIP_PALETTE_COLOR_FIELDS = [
	'primaryHullRed',
	'secondaryTrimGreen',
	'emissiveCockpitBlue',
	'outlineDark',
	'hullPrimary',
	'hullSecondary',
	'hullHighlight',
	'accentStripe',
	'cockpitGlow',
	'thrusterPlume',
] as const

function sanitizeShipColorPalette(
	partialPalette: Partial<ShipColorPalette>,
	fallbackPalette: ShipColorPalette,
	skinId: ShipSkinId,
): ShipColorPalette {
	const sanitizedPalette: ShipColorPalette = {
		...fallbackPalette,
		...partialPalette,
		id: skinId,
	}
	for (const colorField of SHIP_PALETTE_COLOR_FIELDS) {
		sanitizedPalette[colorField] = sanitizeHexColor(
			partialPalette[colorField],
			fallbackPalette[colorField],
		)
	}
	return sanitizedPalette
}

const VALID_ARCHETYPE_ID_SET = new Set<string>(SHIP_ARCHETYPE_IDS)
const VALID_SKIN_ID_SET = new Set<string>(SHIP_SKIN_IDS)
const VALID_THRUSTER_TYPE_SET = new Set<string>(THRUSTER_PLUME_TYPES)

function isValidArchetypeId(value: unknown): value is ShipArchetypeId {
	return typeof value === 'string' && VALID_ARCHETYPE_ID_SET.has(value)
}

function isValidSkinId(value: unknown): value is ShipSkinId {
	return typeof value === 'string' && VALID_SKIN_ID_SET.has(value)
}

function isValidThrusterType(value: unknown): value is ThrusterPlumeType {
	return typeof value === 'string' && VALID_THRUSTER_TYPE_SET.has(value)
}

function sanitizeHexColor(value: unknown, fallback: string): string {
	if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
		return value.trim()
	}
	return fallback
}

export const TURNTABLE_STOP_FRAME_COUNT = 12
export const SHOWCASE_TURNTABLE_STEP_COUNT = 24

export function quantizeTurntableYawDegrees(rawYawDegrees: number): number {
	return quantizeAngleDegrees(rawYawDegrees, 360 / TURNTABLE_STOP_FRAME_COUNT)
}

export function quantizeShowcaseYawDegrees(rawYawDegrees: number): number {
	return quantizeAngleDegrees(rawYawDegrees, 360 / SHOWCASE_TURNTABLE_STEP_COUNT)
}

export function renderRetroPixelStarship128(
	loadout: ShipLoadoutConfig,
	options: {
		recoilOffsetPx: number
		thrusterFrame: number
		thrusterActive: boolean
		enableDithering: boolean
		turntableYawDegrees?: number
		turntablePitchDegrees?: number
	},
): Uint8ClampedArray {
	const isTurntableView =
		typeof options.turntableYawDegrees === 'number' &&
		Number.isFinite(options.turntableYawDegrees)

	const camera: IsometricCamera = isTurntableView
		? createIsometricCamera({
				yawDegrees: quantizeTurntableYawDegrees(
					options.turntableYawDegrees ?? 0,
				),
				pitchDegrees: options.turntablePitchDegrees ?? 30,
				scale: 10.1,
				originX: OUTPUT_RESOLUTION * 0.5,
				originY: OUTPUT_RESOLUTION * 0.54,
			})
		: createTopDownCamera({
				tiltDegrees: -10,
				scale: 10.2,
				originX: OUTPUT_RESOLUTION * 0.5,
				originY: OUTPUT_RESOLUTION * 0.48,
			})

	return rasterizeShipWithEffects({
		loadout,
		camera,
		width: OUTPUT_RESOLUTION,
		height: OUTPUT_RESOLUTION,
		recoilOffsetPixels: options.recoilOffsetPx,
		thrusterFrame: options.thrusterFrame,
		thrusterActive: options.thrusterActive,
		isTurntableView,
		rearNozzleForwardThreshold: -0.25,
	})
}

const SHOWCASE_FRAME_CACHE = new Map<string, Uint8ClampedArray>()
const MAX_SHOWCASE_CACHE_ENTRIES = 240

export function renderRetroPixelStarshipShowcase(
	loadout: ShipLoadoutConfig,
	options: {
		width?: number
		height?: number
		yawDegrees: number
		pitchDegrees?: number
		thrusterFrame: number
		thrusterActive?: boolean
		scale?: number
	},
): { width: number; height: number; rgba: Uint8ClampedArray } {
	const width = Math.max(64, Math.round(options.width ?? 288))
	const height = Math.max(48, Math.round(options.height ?? 208))
	const quantizedYaw = quantizeShowcaseYawDegrees(options.yawDegrees)
	const pitchDegrees = clampNumber(options.pitchDegrees ?? 34, 14, 58)
	const thrusterFrame = ((Math.trunc(options.thrusterFrame) % 3) + 3) % 3
	const thrusterActive = options.thrusterActive ?? true
	const cameraScale = options.scale ?? 18.6

	const cacheKey = [
		loadout.hullArchetype,
		loadout.palette.id,
		loadout.palette.outlineDark,
		loadout.palette.hullPrimary,
		loadout.palette.hullSecondary,
		loadout.palette.hullHighlight,
		loadout.palette.accentStripe,
		loadout.palette.cockpitGlow,
		loadout.palette.thrusterPlume,
		width,
		height,
		quantizedYaw,
		Math.round(pitchDegrees),
		thrusterFrame,
		thrusterActive ? '1' : '0',
		cameraScale.toFixed(2),
	].join('|')

	const cached = SHOWCASE_FRAME_CACHE.get(cacheKey)
	if (cached) {
		SHOWCASE_FRAME_CACHE.delete(cacheKey)
		SHOWCASE_FRAME_CACHE.set(cacheKey, cached)
		return { width, height, rgba: cached }
	}

	const camera = createIsometricCamera({
		yawDegrees: quantizedYaw,
		pitchDegrees,
		scale: cameraScale,
		originX: width * 0.5,
		originY: height * 0.55,
	})

	const rgba = rasterizeShipWithEffects({
		loadout,
		camera,
		width,
		height,
		recoilOffsetPixels: 0,
		thrusterFrame,
		thrusterActive,
		isTurntableView: true,
		rearNozzleForwardThreshold: -0.22,
	})

	if (SHOWCASE_FRAME_CACHE.size >= MAX_SHOWCASE_CACHE_ENTRIES) {
		const oldestKey = SHOWCASE_FRAME_CACHE.keys().next().value
		if (oldestKey !== undefined) {
			SHOWCASE_FRAME_CACHE.delete(oldestKey)
		}
	}
	SHOWCASE_FRAME_CACHE.set(cacheKey, rgba)

	return { width, height, rgba }
}

function rasterizeShipWithEffects({
	loadout,
	camera,
	width,
	height,
	recoilOffsetPixels,
	thrusterFrame,
	thrusterActive,
	isTurntableView,
	rearNozzleForwardThreshold,
}: {
	loadout: ShipLoadoutConfig
	camera: IsometricCamera
	width: number
	height: number
	recoilOffsetPixels: number
	thrusterFrame: number
	thrusterActive: boolean
	isTurntableView: boolean
	rearNozzleForwardThreshold: number
}): Uint8ClampedArray {
	const palettes = buildShipPixelPalettes(loadout.palette)
	const recoilWorldShift = clampNumber(recoilOffsetPixels, 0, 6) * 0.16
	const { builder, thrusters, muzzles } = buildDistinctPixelShipMesh(
		loadout.hullArchetype,
		recoilWorldShift,
		isTurntableView,
	)

	const outlineRgb = parseHexToRgbTuple(loadout.palette.outlineDark)
	const darkOutline: RgbTuple = [
		Math.min(outlineRgb[0], 26),
		Math.min(outlineRgb[1], 20),
		Math.min(Math.max(outlineRgb[2], 32), 54),
	]

	const keyLightDirection: Vector3D = isTurntableView
		? {
				forward:
					-camera.cameraRight.forward * 0.45 +
					camera.cameraUp.forward * 0.65 +
					camera.viewDirection.forward * 0.6,
				right:
					-camera.cameraRight.right * 0.45 +
					camera.cameraUp.right * 0.65 +
					camera.viewDirection.right * 0.6,
				up:
					-camera.cameraRight.up * 0.45 +
					camera.cameraUp.up * 0.65 +
					camera.viewDirection.up * 0.6,
			}
		: { forward: 0.36, right: -0.46, up: 0.82 }

	const rasterized = rasterizeMeshToPixelArt({
		faces: builder.faces,
		camera,
		width,
		height,
		palettes,
		keyLightDirection,
		outlineRgb: darkOutline,
		creaseRgb: DARK_COSMIC_CREASE,
		detailMode: 'high',
	})

	const shipRgba = new Uint8ClampedArray(rasterized.rgba)

	if (thrusterActive) {
		paintShipThrusterPlumes({
			rgba: shipRgba,
			width,
			height,
			camera,
			thrusters,
			thrusterFrame,
			thrusterHex: loadout.palette.thrusterPlume,
			allowOverRearNozzles:
				isTurntableView && camera.viewDirection.forward < rearNozzleForwardThreshold,
		})
	}

	if (!isTurntableView || camera.viewDirection.forward > -0.25) {
		paintShipMuzzleDots({
			rgba: shipRgba,
			width,
			height,
			camera,
			muzzles,
			recoilOffsetPx: recoilOffsetPixels,
		})
	}

	return shipRgba
}

function buildShipPixelPalettes(
	palette: ShipColorPalette,
): Record<string, PixelRamp> {
	const primaryBase = parseHexToRgbTuple(palette.hullPrimary)
	const secondaryBase = parseHexToRgbTuple(palette.hullSecondary)
	const highlightBase = parseHexToRgbTuple(palette.hullHighlight)
	const accentBase = parseHexToRgbTuple(palette.accentStripe)
	const cockpitBase = parseHexToRgbTuple(palette.cockpitGlow)
	const thrusterBase = parseHexToRgbTuple(palette.thrusterPlume)
	const outlineBase = parseHexToRgbTuple(palette.outlineDark)
	const shadowAnchor: RgbTuple = [
		Math.min(48, Math.max(16, outlineBase[0] + 18)),
		Math.min(42, Math.max(12, outlineBase[1] + 10)),
		Math.min(72, Math.max(28, outlineBase[2] + 24)),
	]

	const isDarkHull =
		primaryBase[0] * 0.3 + primaryBase[1] * 0.59 + primaryBase[2] * 0.11 < 68
	const hullMid: RgbTuple = isDarkHull
		? mixRgb(secondaryBase, accentBase, 0.52)
		: primaryBase
	const hullHighlight: RgbTuple = mixRgb(highlightBase, [255, 242, 224], 0.32)
	const armorMid: RgbTuple = isDarkHull
		? mixRgb(primaryBase, secondaryBase, 0.55)
		: secondaryBase

	const buildMaterialRamp = (
		midRgb: RgbTuple,
		brightRgb: RgbTuple,
		shadowTint: RgbTuple = shadowAnchor,
	): PixelRamp => ({
		stops: [
			brightRgb,
			midRgb,
			mixRgb(midRgb, shadowTint, 0.28),
			mixRgb(midRgb, shadowTint, 0.56),
			mixRgb(midRgb, shadowTint, 0.78),
		],
	})

	// Theme-driven distinct hull finishes:
	// - linerPearl: luminous pearl tint of the theme primary (Explorer, Luxury Liner)
	// - sandTan: warm weathered freighter hull strongly shifted by theme primary (Smuggler)
	// - crimsonHull: deep saturated heavy battlecruiser armor of theme primary (Destroyer, Miner)
	// - obsidianStealth: matte dark stealth plating tinted with theme secondary (Stealth Fighter)
	const pearlMid = mixRgb(hullMid, [246, 244, 252], 0.42)
	const pearlBright = mixRgb(hullHighlight, [255, 252, 255], 0.52)
	const freighterMid = mixRgb(hullMid, [218, 186, 146], 0.44)
	const freighterBright = mixRgb(hullHighlight, [248, 226, 194], 0.46)
	const heavyArmorMid = mixRgb(hullMid, armorMid, 0.18)
	const heavyArmorBright = mixRgb(hullHighlight, hullMid, 0.3)
	const stealthMid = mixRgb([68, 72, 98], armorMid, 0.38)
	const stealthBright = mixRgb([124, 130, 162], hullHighlight, 0.36)
	const trimMetallicMid = mixRgb(accentBase, [246, 206, 108], 0.36)
	const trimMetallicBright = mixRgb(accentBase, [255, 246, 204], 0.62)
	const neonMid = mixRgb(accentBase, thrusterBase, 0.45)

	return {
		pinkHull: buildMaterialRamp(hullMid, hullHighlight),
		coralEdge: buildMaterialRamp(
			mixRgb(hullHighlight, hullMid, 0.36),
			mixRgb(hullHighlight, [255, 244, 220], 0.48),
		),
		violetArmor: buildMaterialRamp(
			armorMid,
			mixRgb(armorMid, [242, 232, 255], 0.45),
		),
		cyanTrim: buildMaterialRamp(
			accentBase,
			mixRgb(accentBase, [244, 255, 255], 0.56),
		),
		cyanGlass: {
			stops: [
				mixRgb(cockpitBase, [248, 255, 255], 0.68),
				cockpitBase,
				mixRgb(cockpitBase, shadowAnchor, 0.34),
				mixRgb(cockpitBase, shadowAnchor, 0.62),
				mixRgb(cockpitBase, shadowAnchor, 0.82),
			],
		},
		canopyFrame: {
			stops: [
				[214, 226, 242],
				[166, 184, 208],
				[118, 134, 162],
				[74, 86, 114],
				[42, 50, 74],
			],
		},
		steel: {
			stops: [
				[188, 206, 228],
				[138, 156, 182],
				[94, 108, 136],
				[58, 68, 92],
				[34, 40, 58],
			],
		},
		darkRecess: {
			stops: [
				[76, 84, 112],
				[52, 58, 82],
				[36, 38, 60],
				[24, 24, 42],
				[16, 14, 30],
			],
		},
		orangeMuzzle: {
			stops: [
				[255, 250, 206],
				mixRgb(accentBase, [255, 198, 88], 0.58),
				mixRgb(accentBase, [255, 126, 54], 0.62),
				mixRgb(hullMid, [206, 62, 58], 0.65),
				mixRgb(shadowAnchor, [118, 28, 52], 0.6),
			],
			isEmissive: true,
		},
		cyanGlow: {
			stops: [
				[246, 255, 255],
				mixRgb(cockpitBase, [238, 255, 255], 0.42),
				cockpitBase,
				mixRgb(cockpitBase, shadowAnchor, 0.42),
				mixRgb(cockpitBase, shadowAnchor, 0.68),
			],
			isEmissive: true,
		},
		linerPearl: buildMaterialRamp(pearlMid, pearlBright),
		sandTan: buildMaterialRamp(freighterMid, freighterBright),
		cargoBlue: buildMaterialRamp(
			mixRgb([78, 152, 232], cockpitBase, 0.45),
			mixRgb([164, 222, 255], cockpitBase, 0.35),
		),
		cargoOrange: buildMaterialRamp(
			mixRgb([242, 148, 64], hullMid, 0.38),
			mixRgb([255, 218, 154], hullHighlight, 0.35),
		),
		cargoGreen: buildMaterialRamp(
			mixRgb([108, 182, 108], accentBase, 0.42),
			mixRgb([184, 236, 174], accentBase, 0.32),
		),
		crimsonHull: buildMaterialRamp(heavyArmorMid, heavyArmorBright),
		hazardYellow: buildMaterialRamp(
			mixRgb([248, 206, 66], accentBase, 0.34),
			mixRgb([255, 246, 174], accentBase, 0.25),
		),
		obsidianStealth: buildMaterialRamp(stealthMid, stealthBright),
		violetNeon: {
			stops: [
				mixRgb(neonMid, [255, 248, 255], 0.72),
				mixRgb(neonMid, [255, 238, 255], 0.36),
				neonMid,
				mixRgb(neonMid, shadowAnchor, 0.44),
				mixRgb(neonMid, shadowAnchor, 0.72),
			],
			isEmissive: true,
		},
		goldTrim: buildMaterialRamp(trimMetallicMid, trimMetallicBright),
	}
}

function paintShipThrusterPlumes({
	rgba,
	width,
	height,
	camera,
	thrusters,
	thrusterFrame,
	thrusterHex,
	allowOverRearNozzles = false,
}: {
	rgba: Uint8ClampedArray
	width: number
	height: number
	camera: IsometricCamera
	thrusters: ThrusterNozzleAnchor[]
	thrusterFrame: number
	thrusterHex: string
	allowOverRearNozzles?: boolean
}): void {
	const outerTint = parseHexToRgbTuple(thrusterHex)
	const frameScale =
		thrusterFrame === 1 ? 1.12 : thrusterFrame === 2 ? 0.92 : 1.0

	for (let index = 0; index < thrusters.length; index += 1) {
		const thruster = thrusters[index]
		const plumeColors = resolveThrusterPlumeColors(thruster.plumeColor, outerTint)
		const nozzle = projectPoint(camera, thruster.position)
		const tip = projectPoint(camera, {
			forward: thruster.position.forward - thruster.plumeLength * frameScale,
			right: thruster.position.right,
			up: thruster.position.up,
		})

		const deltaX = tip.x - nozzle.x
		const deltaY = tip.y - nozzle.y
		const lengthPixels = Math.hypot(deltaX, deltaY)
		if (lengthPixels < 1.2) {
			if (allowOverRearNozzles) {
				const coreRadius = Math.max(1.4, thruster.plumeRadius * camera.scale * 0.9)
				const minX = Math.max(0, Math.floor(nozzle.x - coreRadius - 1))
				const maxX = Math.min(width - 1, Math.ceil(nozzle.x + coreRadius + 1))
				const minY = Math.max(0, Math.floor(nozzle.y - coreRadius - 1))
				const maxY = Math.min(height - 1, Math.ceil(nozzle.y + coreRadius + 1))
				for (let pixelY = minY; pixelY <= maxY; pixelY += 1) {
					for (let pixelX = minX; pixelX <= maxX; pixelX += 1) {
						const distance = Math.hypot(
							pixelX + 0.5 - nozzle.x,
							pixelY + 0.5 - nozzle.y,
						)
						if (distance > coreRadius) continue
						const offset = (pixelY * width + pixelX) * 4
						const rgb: RgbTuple =
							distance < coreRadius * 0.52
								? plumeColors.core
								: distance < coreRadius * 0.8
									? plumeColors.mid
									: plumeColors.outer
						rgba[offset] = rgb[0]
						rgba[offset + 1] = rgb[1]
						rgba[offset + 2] = rgb[2]
						rgba[offset + 3] = 255
					}
				}
			}
			continue
		}
		const axisX = deltaX / lengthPixels
		const axisY = deltaY / lengthPixels
		const perpX = -axisY
		const perpY = axisX

		const maxRadius = thruster.plumeRadius * camera.scale * 1.15
		const minX = Math.max(
			0,
			Math.floor(Math.min(nozzle.x, tip.x) - maxRadius - 2),
		)
		const maxX = Math.min(
			width - 1,
			Math.ceil(Math.max(nozzle.x, tip.x) + maxRadius + 2),
		)
		const minY = Math.max(
			0,
			Math.floor(Math.min(nozzle.y, tip.y) - maxRadius - 2),
		)
		const maxY = Math.min(
			height - 1,
			Math.ceil(Math.max(nozzle.y, tip.y) + maxRadius + 2),
		)

		for (let pixelY = minY; pixelY <= maxY; pixelY += 1) {
			for (let pixelX = minX; pixelX <= maxX; pixelX += 1) {
				const offset = (pixelY * width + pixelX) * 4
				if (!allowOverRearNozzles && rgba[offset + 3] > 220) {
					continue
				}

				const relX = pixelX + 0.5 - nozzle.x
				const relY = pixelY + 0.5 - nozzle.y
				const along = relX * axisX + relY * axisY
				if (along < -0.5 || along > lengthPixels + 1.5) {
					continue
				}
				const progress = Math.max(0, along / lengthPixels)
				const across = Math.abs(relX * perpX + relY * perpY)

				const envelope =
					progress < 0.22
						? 0.72 + progress * 1.28
						: Math.max(0, 1 - (progress - 0.22) / 0.8)
				const effectiveRadius = maxRadius * envelope
				if (across > effectiveRadius) {
					continue
				}

				const radialFraction = across / Math.max(0.5, effectiveRadius)
				const heat = progress * 0.72 + radialFraction * 0.45

				let rgb: RgbTuple = plumeColors.tail
				let alpha = 205

				if (heat < 0.28) {
					rgb = plumeColors.core
					alpha = 255
				} else if (heat < 0.52) {
					rgb = plumeColors.mid
					alpha = 255
				} else if (heat < 0.76) {
					rgb = plumeColors.outer
					alpha = 245
				} else {
					const sparkHash =
						(pixelX * 29 + pixelY * 43 + thrusterFrame * 11 + index * 5) & 3
					if (sparkHash !== 0) {
						continue
					}
					rgb = plumeColors.tail
					alpha = 155
				}

				rgba[offset] = rgb[0]
				rgba[offset + 1] = rgb[1]
				rgba[offset + 2] = rgb[2]
				rgba[offset + 3] = alpha
			}
		}
	}
}

function resolveThrusterPlumeColors(
	plumeColor: ThrusterNozzleAnchor['plumeColor'],
	themeTint: RgbTuple,
): { core: RgbTuple; mid: RgbTuple; outer: RgbTuple; tail: RgbTuple } {
	const blendWithTheme = (base: RgbTuple, ratio: number): RgbTuple =>
		mixRgb(base, themeTint, ratio)
	switch (plumeColor) {
		case 'cyan':
			return {
				core: [244, 255, 255],
				mid: blendWithTheme([132, 236, 255], 0.55),
				outer: blendWithTheme([62, 178, 248], 0.7),
				tail: blendWithTheme([38, 108, 214], 0.65),
			}
		case 'orange':
			return {
				core: [255, 250, 212],
				mid: blendWithTheme([255, 188, 72], 0.45),
				outer: blendWithTheme([242, 102, 48], 0.6),
				tail: blendWithTheme([186, 48, 42], 0.55),
			}
		case 'violet':
			return {
				core: [255, 240, 255],
				mid: blendWithTheme([232, 134, 255], 0.55),
				outer: blendWithTheme([182, 72, 246], 0.7),
				tail: blendWithTheme([112, 42, 192], 0.65),
			}
		case 'gold':
			return {
				core: [255, 252, 218],
				mid: blendWithTheme([252, 212, 104], 0.5),
				outer: blendWithTheme([228, 148, 62], 0.65),
				tail: blendWithTheme([164, 88, 42], 0.6),
			}
		default:
			return {
				core: [255, 250, 216],
				mid: mixRgb([255, 210, 128], themeTint, 0.55),
				outer: themeTint,
				tail: mixRgb(themeTint, [36, 42, 92], 0.45),
			}
	}
}

function paintShipMuzzleDots({
	rgba,
	width,
	height,
	camera,
	muzzles,
	recoilOffsetPx,
}: {
	rgba: Uint8ClampedArray
	width: number
	height: number
	camera: IsometricCamera
	muzzles: MuzzleGlowAnchor[]
	recoilOffsetPx: number
}): void {
	const boost = recoilOffsetPx > 0 ? 1.45 : 1.0
	for (const muzzle of muzzles) {
		const center = projectPoint(camera, muzzle.position)
		const radius = muzzle.radius * boost
		const minX = Math.max(0, Math.floor(center.x - radius - 1))
		const maxX = Math.min(width - 1, Math.ceil(center.x + radius + 1))
		const minY = Math.max(0, Math.floor(center.y - radius - 1))
		const maxY = Math.min(height - 1, Math.ceil(center.y + radius + 1))

		for (let pixelY = minY; pixelY <= maxY; pixelY += 1) {
			for (let pixelX = minX; pixelX <= maxX; pixelX += 1) {
				const distance = Math.hypot(
					pixelX + 0.5 - center.x,
					pixelY + 0.5 - center.y,
				)
				if (distance > radius + 0.4) {
					continue
				}
				const offset = (pixelY * width + pixelX) * 4
				if (distance < radius * 0.6) {
					rgba[offset] = 255
					rgba[offset + 1] = 244
					rgba[offset + 2] = 180
					rgba[offset + 3] = 255
				} else if (rgba[offset + 3] < 240) {
					rgba[offset] = 255
					rgba[offset + 1] = 132
					rgba[offset + 2] = 62
					rgba[offset + 3] = 220
				}
			}
		}
	}
}


