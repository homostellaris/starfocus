import type { StarRole, Todo } from '../db'
import {
	type StarPointsThemeId,
	resolveStarPointCelestialPalette,
} from '../theme/starPointsThemes'
import {
	type RgbTuple,
	buildHueShiftedRamp,
	createCanvasFromPixelBuffer,
	createSeededRandom,
	hashStringToSeed,
	mixRgb,
	parseHexToRgbTuple,
	sampleFractalNoise2D,
	upscaleNearest2x,
} from './math'

export type CelestialClass =
	| 'asteroid'
	| 'dwarf_planet'
	| 'terrestrial'
	| 'gas_giant'
	| 'star'
	| 'black_hole'

export type EmissiveSubType = 'cryo' | 'bioluminescent' | 'volcanic'

export type BiomePaletteId = 'engineering' | 'urgent' | 'growth' | 'strategy'

export interface BiomePalette {
	id: BiomePaletteId
	label: string
	categoryDescription: string
	deepShadow: string
	midtone: string
	highlight: string
	emissiveOrAtmos: string
}

export interface CraterStamp {
	centerX: number
	centerY: number
	radius: number
	depth: number
}

export interface ProceduralPlanetSpec {
	todoId: string
	title: string
	seed: number
	starPoints: number
	celestialClass: CelestialClass
	emissiveSubType: EmissiveSubType
	biomeId: BiomePaletteId
	palette: BiomePalette
	craterCount: number
	craters: CraterStamp[]
	continentFrequency: number
	cloudCoverage: number
	ringTiltDegrees: number
	hasRings: boolean
}

export interface PlanetBakeMetrics {
	cacheKey: string
	cacheHit: boolean
	bakeDurationMilliseconds: number
	resolution: number
}

const VIRTUAL_GRID_SIZE = 64
const OUTPUT_RESOLUTION = 128

const BAYER_2X2 = [
	[-0.28, 0.18],
	[0.28, -0.18],
]

const DARK_COSMIC_OUTLINE: RgbTuple = [20, 14, 42]

export const PLANET_BITMAP_RESOLUTION = 128
const MAX_PLANET_CACHE_ENTRIES = 128
const MAX_GLOW_CACHE_ENTRIES = 64

export const BIOME_PALETTES: Record<BiomePaletteId, BiomePalette> = {
	engineering: {
		id: 'engineering',
		label: 'Cryo Cyan & Deep Indigo',
		categoryDescription: 'Deep Work / Engineering',
		deepShadow: '#0B1D3A',
		midtone: '#1E5F74',
		highlight: '#45D9FD',
		emissiveOrAtmos: '#E0FBFC',
	},
	urgent: {
		id: 'urgent',
		label: 'Volcanic Basalt & Magma Amber',
		categoryDescription: 'Urgent / Admin / Bugs',
		deepShadow: '#1F1A24',
		midtone: '#3D2C2E',
		highlight: '#E63946',
		emissiveOrAtmos: '#FFB703',
	},
	growth: {
		id: 'growth',
		label: 'Terran Emerald & Atmos Gold',
		categoryDescription: 'Health / Personal / Growth',
		deepShadow: '#102A23',
		midtone: '#2D6A4F',
		highlight: '#74C69D',
		emissiveOrAtmos: '#F4A261',
	},
	strategy: {
		id: 'strategy',
		label: 'Nebula Violet & Jovian Cream',
		categoryDescription: 'Strategy / Planning',
		deepShadow: '#241634',
		midtone: '#5A3E7A',
		highlight: '#C77DFF',
		emissiveOrAtmos: '#F8EDEB',
	},
}

export const CELESTIAL_POINT_TIERS = [1, 2, 3, 5, 8, 13] as const

export const CELESTIAL_CLASS_LABELS: Record<CelestialClass, string> = {
	asteroid: 'Asteroid',
	dwarf_planet: 'Dwarf Planet',
	terrestrial: 'Medium Planet',
	gas_giant: 'Gas Giant',
	star: 'Star',
	black_hole: 'Black Hole',
}

interface CachedPlanetEntry {
	canvas: HTMLCanvasElement | null
	pixelBuffer: Uint8ClampedArray
	bakeDurationMilliseconds: number
}

const planetBitmapCache = new Map<string, CachedPlanetEntry>()
const additiveGlowCache = new Map<string, HTMLCanvasElement>()

export function resolveCelestialClass(starPoints?: number): CelestialClass {
	if (
		starPoints === undefined ||
		!Number.isFinite(starPoints) ||
		starPoints <= 1
	) {
		return 'asteroid'
	}
	const clampedPoints = Math.min(13, Math.max(1, Math.round(starPoints)))
	if (clampedPoints === 2) {
		return 'dwarf_planet'
	}
	if (clampedPoints <= 4) {
		return 'terrestrial'
	}
	if (clampedPoints <= 7) {
		return 'gas_giant'
	}
	if (clampedPoints <= 12) {
		return 'star'
	}
	return 'black_hole'
}

export function resolveBiomePalette(
	todo: Pick<Todo, 'id' | 'starPoints' | 'starRole'>,
	_starRole?: StarRole,
	_starRoleGroupTitle?: string,
	themeId?: StarPointsThemeId,
): BiomePalette {
	return resolveStarPointCelestialPalette(todo?.starPoints, themeId)
}

export function generateProceduralPlanetSpec({
	todo,
	celestialClassOverride,
	biomeOverride,
	themeId,
}: {
	todo: Pick<Todo, 'id' | 'title' | 'starPoints' | 'starRole'>
	starRole?: StarRole
	starRoleGroupTitle?: string
	celestialClassOverride?: CelestialClass
	biomeOverride?: BiomePaletteId
	themeId?: StarPointsThemeId
}): ProceduralPlanetSpec {
	const safeId = todo?.id || todo?.title || 'starfocus-planet'
	const seed = hashStringToSeed(safeId)
	const randomGenerator = createSeededRandom(seed)

	const safeStarPoints =
		typeof todo?.starPoints === 'number' && Number.isFinite(todo.starPoints)
			? Math.max(1, Math.min(13, Math.round(todo.starPoints)))
			: 1

	const celestialClass =
		celestialClassOverride ?? resolveCelestialClass(safeStarPoints)

	const palette =
		biomeOverride &&
		Object.prototype.hasOwnProperty.call(BIOME_PALETTES, biomeOverride)
			? BIOME_PALETTES[biomeOverride]
			: resolveStarPointCelestialPalette(safeStarPoints, themeId)

	const emissiveSubType = resolveEmissiveSubType(palette.id, randomGenerator)
	const craterCount =
		celestialClass === 'asteroid'
			? 5 + Math.floor(randomGenerator() * 4)
			: celestialClass === 'dwarf_planet'
				? 6 + Math.floor(randomGenerator() * 4)
				: 2 + Math.floor(randomGenerator() * 3)

	const maxCraterRadialOffset =
		celestialClass === 'asteroid'
			? 11
			: celestialClass === 'dwarf_planet'
				? 16
				: 22

	const craters: CraterStamp[] = Array.from({ length: craterCount }, () => {
		const angle = randomGenerator() * Math.PI * 2
		const distance = randomGenerator() * maxCraterRadialOffset
		return {
			centerX: Math.cos(angle) * distance,
			centerY: Math.sin(angle) * distance,
			radius:
				celestialClass === 'asteroid'
					? 2.5 + randomGenerator() * 3.5
					: celestialClass === 'dwarf_planet'
						? 3 + randomGenerator() * 4.5
						: 3.5 + randomGenerator() * 6,
			depth: 0.45 + randomGenerator() * 0.45,
		}
	})

	const continentFrequency = 2.1 + randomGenerator() * 1.8
	const cloudCoverage = 0.25 + randomGenerator() * 0.45
	const ringTiltDegrees =
		Math.round((randomGenerator() * 32 - 16 || 14) * 10) / 10
	const hasRings =
		celestialClass === 'gas_giant' || celestialClass === 'black_hole'

	return {
		todoId: todo?.id || 'unassigned',
		title: todo?.title || 'Untitled Objective',
		seed,
		starPoints: safeStarPoints,
		celestialClass,
		emissiveSubType,
		biomeId: palette.id,
		palette,
		craterCount,
		craters,
		continentFrequency,
		cloudCoverage,
		ringTiltDegrees,
		hasRings,
	}
}

export function bakePlanetBitmap(
	spec: ProceduralPlanetSpec,
	options?: { enableDithering?: boolean },
): {
	canvas: HTMLCanvasElement | null
	pixelBuffer: Uint8ClampedArray
	rgbaPixels: Uint8ClampedArray
	metrics: PlanetBakeMetrics
} {
	const enableDithering = options?.enableDithering ?? true
	const cacheKey = `${spec.seed}:${spec.celestialClass}:${spec.palette.deepShadow}:${spec.palette.midtone}:${spec.palette.highlight}:${spec.palette.emissiveOrAtmos}:${spec.ringTiltDegrees}:${enableDithering ? 1 : 0}`

	const existingEntry = planetBitmapCache.get(cacheKey)
	if (existingEntry) {
		if (!existingEntry.canvas && typeof document !== 'undefined') {
			existingEntry.canvas = createCanvasFromPixelBuffer(
				existingEntry.pixelBuffer,
				PLANET_BITMAP_RESOLUTION,
			)
		}
		planetBitmapCache.delete(cacheKey)
		planetBitmapCache.set(cacheKey, existingEntry)
		return {
			canvas: existingEntry.canvas,
			pixelBuffer: existingEntry.pixelBuffer,
			rgbaPixels: existingEntry.pixelBuffer,
			metrics: {
				cacheKey,
				cacheHit: true,
				bakeDurationMilliseconds: existingEntry.bakeDurationMilliseconds,
				resolution: PLANET_BITMAP_RESOLUTION,
			},
		}
	}

	const startTimestamp =
		typeof performance !== 'undefined' ? performance.now() : Date.now()
	const pixelBuffer = renderRetroPixelPlanet128(spec, enableDithering)
	const offscreenCanvas = createCanvasFromPixelBuffer(
		pixelBuffer,
		PLANET_BITMAP_RESOLUTION,
	)
	const endTimestamp =
		typeof performance !== 'undefined' ? performance.now() : Date.now()
	const bakeDurationMilliseconds =
		Math.round(Math.max(0.01, endTimestamp - startTimestamp) * 100) / 100

	if (planetBitmapCache.size >= MAX_PLANET_CACHE_ENTRIES) {
		const oldestKey = planetBitmapCache.keys().next().value
		if (oldestKey) {
			planetBitmapCache.delete(oldestKey)
		}
	}

	planetBitmapCache.set(cacheKey, {
		canvas: offscreenCanvas,
		pixelBuffer,
		bakeDurationMilliseconds,
	})

	return {
		canvas: offscreenCanvas,
		pixelBuffer,
		rgbaPixels: pixelBuffer,
		metrics: {
			cacheKey,
			cacheHit: false,
			bakeDurationMilliseconds,
			resolution: PLANET_BITMAP_RESOLUTION,
		},
	}
}

export function getAdditiveGlowBitmap(
	hexColor: string,
	size = 64,
): HTMLCanvasElement | null {
	if (typeof document === 'undefined' || !Number.isFinite(size) || size <= 0) {
		return null
	}
	const safeSize = Math.max(1, Math.trunc(size))
	const cacheKey = `${hexColor}:${safeSize}`
	const cachedCanvas = additiveGlowCache.get(cacheKey)
	if (cachedCanvas) {
		additiveGlowCache.delete(cacheKey)
		additiveGlowCache.set(cacheKey, cachedCanvas)
		return cachedCanvas
	}

	const canvas = document.createElement('canvas')
	canvas.width = safeSize
	canvas.height = safeSize
	const context = canvas.getContext('2d')
	if (!context) {
		return null
	}

	const center = safeSize / 2
	const [red, green, blue] = parseHexToRgbTuple(hexColor, [69, 217, 253])
	const gradient = context.createRadialGradient(
		center,
		center,
		safeSize * 0.06,
		center,
		center,
		center,
	)
	gradient.addColorStop(0, `rgba(${red}, ${green}, ${blue}, 0.55)`)
	gradient.addColorStop(0.45, `rgba(${red}, ${green}, ${blue}, 0.22)`)
	gradient.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`)

	context.fillStyle = gradient
	context.fillRect(0, 0, safeSize, safeSize)

	if (additiveGlowCache.size >= MAX_GLOW_CACHE_ENTRIES) {
		const oldestKey = additiveGlowCache.keys().next().value
		if (oldestKey) {
			additiveGlowCache.delete(oldestKey)
		}
	}
	additiveGlowCache.set(cacheKey, canvas)
	return canvas
}

function resolveEmissiveSubType(
	biomeId: BiomePaletteId,
	randomGenerator: () => number,
): EmissiveSubType {
	if (biomeId === 'urgent') {
		return 'volcanic'
	}
	if (biomeId === 'engineering') {
		return 'cryo'
	}
	if (biomeId === 'growth') {
		return 'bioluminescent'
	}
	const roll = randomGenerator()
	if (roll < 0.34) return 'cryo'
	if (roll < 0.67) return 'bioluminescent'
	return 'volcanic'
}

export function renderRetroPixelPlanet128(
	spec: ProceduralPlanetSpec,
	enableDithering = true,
): Uint8ClampedArray {
	const virtualRgba = new Uint8ClampedArray(
		VIRTUAL_GRID_SIZE * VIRTUAL_GRID_SIZE * 4,
	)
	const centerX = VIRTUAL_GRID_SIZE * 0.5
	const centerY = VIRTUAL_GRID_SIZE * 0.5

	const primaryRgb = parseHexToRgbTuple(spec.palette.highlight)
	const midtoneRgb = parseHexToRgbTuple(spec.palette.midtone)
	const deepShadowRgb = parseHexToRgbTuple(spec.palette.deepShadow)
	const emissiveRgb = parseHexToRgbTuple(spec.palette.emissiveOrAtmos)

	const primaryRamp = buildHueShiftedRamp(primaryRgb, deepShadowRgb)
	const secondaryRamp = buildHueShiftedRamp(
		mixRgb(midtoneRgb, primaryRgb, 0.35),
		deepShadowRgb,
	)
	const accentRamp = buildHueShiftedRamp(emissiveRgb, midtoneRgb)

	const oceanRamp: RgbTuple[] = [
		mixRgb([186, 248, 255], emissiveRgb, 0.25),
		mixRgb([88, 198, 238], primaryRgb, 0.22),
		mixRgb([46, 128, 192], midtoneRgb, 0.3),
		mixRgb([26, 74, 134], deepShadowRgb, 0.45),
		mixRgb([16, 38, 84], deepShadowRgb, 0.65),
	]

	const cloudRamp: RgbTuple[] = [
		[244, 252, 255],
		[198, 234, 250],
		[142, 184, 220],
		[92, 126, 172],
		[56, 78, 122],
	]

	const random = createSeededRandom(spec.seed)
	const celestialClass = spec.celestialClass
	const radius = resolveVirtualPlanetRadius(celestialClass)
	const hasRing =
		celestialClass === 'gas_giant' || celestialClass === 'black_hole'
	const ringTiltRadians =
		((spec.ringTiltDegrees || -22) * Math.PI) / 180
	const ringOuterRadius =
		celestialClass === 'black_hole' ? radius * 1.98 : radius * 1.72
	const ringInnerRadius =
		celestialClass === 'black_hole' ? radius * 1.14 : radius * 1.22
	const ringVerticalSquash = celestialClass === 'black_hole' ? 0.32 : 0.35

	const solidMask = new Uint8Array(VIRTUAL_GRID_SIZE * VIRTUAL_GRID_SIZE)
	const harmonicPhaseA = random() * Math.PI * 2
	const harmonicPhaseB = random() * Math.PI * 2

	const craters: Array<{
		offsetX: number
		offsetY: number
		craterRadius: number
	}> = []
	if (celestialClass === 'asteroid' || celestialClass === 'dwarf_planet') {
		const craterCount = Math.max(3, Math.min(5, spec.craterCount || 4))
		for (let index = 0; index < craterCount; index += 1) {
			const angle = (index / craterCount) * Math.PI * 2 + random() * 0.85
			const distance = radius * (0.22 + random() * 0.38)
			craters.push({
				offsetX: Math.cos(angle) * distance,
				offsetY: Math.sin(angle) * distance,
				craterRadius: Math.max(1.8, radius * (0.17 + random() * 0.11)),
			})
		}
	}

	const lightX = -0.58
	const lightY = -0.54
	const lightZ = 0.61
	const cosTilt = Math.cos(ringTiltRadians)
	const sinTilt = Math.sin(ringTiltRadians)

	const evaluateRingAt = (
		deltaX: number,
		deltaY: number,
	): { inRing: boolean; isFront: boolean; normalizedBand: number } => {
		const rotatedX = deltaX * cosTilt - deltaY * sinTilt
		const rotatedY = deltaX * sinTilt + deltaY * cosTilt
		const unSquashedY = rotatedY / ringVerticalSquash
		const radialDistance = Math.hypot(rotatedX, unSquashedY)
		const inRing =
			radialDistance >= ringInnerRadius && radialDistance <= ringOuterRadius
		const normalizedBand =
			(radialDistance - ringInnerRadius) /
			Math.max(1, ringOuterRadius - ringInnerRadius)
		return {
			inRing,
			isFront: rotatedY > 0,
			normalizedBand,
		}
	}

	const computeEffectiveRadius = (angle: number): number => {
		if (celestialClass !== 'asteroid') {
			return radius
		}
		const wobble =
			1 +
			Math.sin(angle * 3 + harmonicPhaseA) * 0.13 +
			Math.cos(angle * 5 + harmonicPhaseB) * 0.08 +
			Math.sin(angle * 2 - harmonicPhaseA) * 0.07
		return radius * wobble
	}

	// Pass 1: Stepped pixel corona for stars and gravitational lensing halo for black holes
	if (celestialClass === 'star' || celestialClass === 'black_hole') {
		for (let pixelY = 0; pixelY < VIRTUAL_GRID_SIZE; pixelY += 1) {
			const deltaY = pixelY + 0.5 - centerY
			for (let pixelX = 0; pixelX < VIRTUAL_GRID_SIZE; pixelX += 1) {
				const deltaX = pixelX + 0.5 - centerX
				const distance = Math.hypot(deltaX, deltaY)
				const angle = Math.atan2(deltaY, deltaX)
				const offset = (pixelY * VIRTUAL_GRID_SIZE + pixelX) * 4

				if (celestialClass === 'star') {
					const absX = Math.abs(deltaX)
					const absY = Math.abs(deltaY)
					// Crisp 4-point cardinal solar diffraction rays + 4 medium diagonal rays
					const cardinalLength = radius * 2.02
					const cardinalBeamWidth = Math.max(
						1.05,
						(1 - distance / cardinalLength) * 3.6,
					)
					const onHorizontalRay =
						absX <= cardinalLength && absY <= cardinalBeamWidth
					const onVerticalRay =
						absY <= cardinalLength && absX <= cardinalBeamWidth

					const diagonalLength = radius * 1.54
					const diagonalOffset = Math.abs(absX - absY) * 0.7071
					const diagonalWidth = Math.max(
						0.85,
						(1 - distance / diagonalLength) * 2.4,
					)
					const onDiagonalRay =
						distance <= diagonalLength && diagonalOffset <= diagonalWidth

					if (onHorizontalRay || onVerticalRay || onDiagonalRay) {
						const maxReach =
							onDiagonalRay && !onHorizontalRay && !onVerticalRay
								? diagonalLength
								: cardinalLength
						const rayProgress = Math.max(
							0,
							Math.min(
								1,
								(distance - radius * 0.65) /
									Math.max(1, maxReach - radius * 0.65),
							),
						)
						const isCoreSpine =
							(onHorizontalRay && absY <= 1.1) ||
							(onVerticalRay && absX <= 1.1) ||
							(onDiagonalRay && diagonalOffset <= 0.8)

						const rayRgb: RgbTuple =
							rayProgress < 0.45 && isCoreSpine
								? [255, 255, 248]
								: rayProgress < 0.72
									? mixRgb([255, 252, 238], primaryRgb, 0.36)
									: primaryRgb
						virtualRgba[offset] = rayRgb[0]
						virtualRgba[offset + 1] = rayRgb[1]
						virtualRgba[offset + 2] = rayRgb[2]
						virtualRgba[offset + 3] = Math.round(
							255 * Math.max(0.72, 1 - rayProgress * 0.28),
						)
						continue
					}

					// Solar prominence flames erupting just past the stellar rim
					const flareReach =
						radius *
						(1.24 +
							0.16 * Math.max(0, Math.sin(angle * 6 + harmonicPhaseA)) +
							0.12 * Math.max(0, Math.cos(angle * 4 + harmonicPhaseB)))
					if (distance > radius && distance <= flareReach) {
						const fraction =
							(distance - radius) / Math.max(1, flareReach - radius)
						const bayer = enableDithering
							? BAYER_2X2[pixelY & 1][pixelX & 1] * 0.16
							: 0
						if (fraction + bayer < 0.74) {
							const rgb =
								fraction < 0.42
									? mixRgb([255, 250, 224], primaryRgb, 0.5)
									: primaryRgb
							virtualRgba[offset] = rgb[0]
							virtualRgba[offset + 1] = rgb[1]
							virtualRgba[offset + 2] = rgb[2]
							virtualRgba[offset + 3] = fraction < 0.45 ? 235 : 155
						}
					}
				} else {
					const lensingOuter = radius * 1.44
					if (distance >= radius * 0.96 && distance <= lensingOuter) {
						const band =
							(distance - radius * 0.96) / Math.max(1, lensingOuter - radius * 0.96)
						const bayer = enableDithering
							? BAYER_2X2[pixelY & 1][pixelX & 1] * 0.16
							: 0
						if (band < 0.34) {
							const rgb = mixRgb([255, 252, 240], primaryRgb, 0.35)
							virtualRgba[offset] = rgb[0]
							virtualRgba[offset + 1] = rgb[1]
							virtualRgba[offset + 2] = rgb[2]
							virtualRgba[offset + 3] = 255
							solidMask[pixelY * VIRTUAL_GRID_SIZE + pixelX] = 1
						} else if (band + bayer < 0.8) {
							const rgb = band < 0.56 ? primaryRamp[1] : primaryRamp[2]
							virtualRgba[offset] = rgb[0]
							virtualRgba[offset + 1] = rgb[1]
							virtualRgba[offset + 2] = rgb[2]
							virtualRgba[offset + 3] = band < 0.58 ? 220 : 135
						}
					}
				}
			}
		}
	}

	// Pass 2: Back ring arc behind gas giant or black hole
	if (hasRing) {
		for (let pixelY = 0; pixelY < VIRTUAL_GRID_SIZE; pixelY += 1) {
			const deltaY = pixelY + 0.5 - centerY
			for (let pixelX = 0; pixelX < VIRTUAL_GRID_SIZE; pixelX += 1) {
				const deltaX = pixelX + 0.5 - centerX
				const ringInfo = evaluateRingAt(deltaX, deltaY)
				if (!ringInfo.inRing || ringInfo.isFront) {
					continue
				}
				if (
					celestialClass === 'gas_giant' &&
					ringInfo.normalizedBand > 0.44 &&
					ringInfo.normalizedBand < 0.53
				) {
					continue
				}
				const cell = pixelY * VIRTUAL_GRID_SIZE + pixelX
				const offset = cell * 4
				if (celestialClass === 'black_hole') {
					const rgb =
						ringInfo.normalizedBand < 0.36
							? accentRamp[0]
							: ringInfo.normalizedBand < 0.72
								? primaryRamp[1]
								: primaryRamp[2]
					virtualRgba[offset] = rgb[0]
					virtualRgba[offset + 1] = rgb[1]
					virtualRgba[offset + 2] = rgb[2]
					virtualRgba[offset + 3] = 255
				} else {
					const inPlanetShadow =
						deltaX > 0 && Math.abs(deltaY) < radius * 0.85
					const ramp =
						ringInfo.normalizedBand < 0.45 ? accentRamp : primaryRamp
					const rgb = inPlanetShadow ? ramp[3] : ramp[1]
					virtualRgba[offset] = rgb[0]
					virtualRgba[offset + 1] = rgb[1]
					virtualRgba[offset + 2] = rgb[2]
					virtualRgba[offset + 3] = 255
				}
				solidMask[cell] = 1
			}
		}
	}

	// Pass 3: Main celestial sphere pixels
	for (let pixelY = 0; pixelY < VIRTUAL_GRID_SIZE; pixelY += 1) {
		const deltaY = pixelY + 0.5 - centerY
		for (let pixelX = 0; pixelX < VIRTUAL_GRID_SIZE; pixelX += 1) {
			const deltaX = pixelX + 0.5 - centerX
			const distance = Math.hypot(deltaX, deltaY)
			const angle = Math.atan2(deltaY, deltaX)
			const effectiveRadius = computeEffectiveRadius(angle)
			if (distance > effectiveRadius) {
				continue
			}

			const cell = pixelY * VIRTUAL_GRID_SIZE + pixelX
			const offset = cell * 4

			if (celestialClass === 'black_hole') {
				const edgeFraction = distance / Math.max(1, effectiveRadius)
				if (edgeFraction > 0.86) {
					const photonRgb = mixRgb([255, 250, 236], emissiveRgb, 0.45)
					virtualRgba[offset] = photonRgb[0]
					virtualRgba[offset + 1] = photonRgb[1]
					virtualRgba[offset + 2] = photonRgb[2]
					virtualRgba[offset + 3] = 255
				} else {
					virtualRgba[offset] = 10
					virtualRgba[offset + 1] = 8
					virtualRgba[offset + 2] = 20
					virtualRgba[offset + 3] = 255
				}
				solidMask[cell] = 1
				continue
			}

			const normalizedX = deltaX / Math.max(1, effectiveRadius)
			const normalizedY = deltaY / Math.max(1, effectiveRadius)
			const normalizedZ = Math.sqrt(
				Math.max(
					0.01,
					1 - normalizedX * normalizedX - normalizedY * normalizedY,
				),
			)

			let shade = Math.max(
				0,
				normalizedX * lightX + normalizedY * lightY + normalizedZ * lightZ,
			)
			const bayerBias = enableDithering
				? BAYER_2X2[pixelY & 1][pixelX & 1] * 0.1
				: 0

			let chosenRamp: RgbTuple[] = primaryRamp

			if (celestialClass === 'asteroid' || celestialClass === 'dwarf_planet') {
				const surfaceNoise = sampleFractalNoise2D(
					normalizedX * 3.1 + spec.seed * 0.13,
					normalizedY * 3.1 + spec.seed * 0.21,
					spec.seed,
					2,
				)
				chosenRamp =
					celestialClass === 'dwarf_planet' && surfaceNoise > 0.58
						? accentRamp
						: primaryRamp
				shade = Math.max(
					0.05,
					Math.min(0.98, shade + (surfaceNoise - 0.5) * 0.18),
				)

				for (const crater of craters) {
					const craterDeltaX = deltaX - crater.offsetX
					const craterDeltaY = deltaY - crater.offsetY
					const craterDistance = Math.hypot(craterDeltaX, craterDeltaY)
					if (craterDistance < crater.craterRadius) {
						const towardLight =
							(craterDeltaX * lightX + craterDeltaY * lightY) /
							Math.max(1, crater.craterRadius)
						shade = Math.max(
							0.04,
							Math.min(0.98, shade - 0.25 - towardLight * 0.22),
						)
					} else if (
						craterDistance < crater.craterRadius + 1.2 &&
						craterDeltaX * lightX + craterDeltaY * lightY < 0
					) {
						shade = Math.min(1, shade + 0.18)
					}
				}
			} else if (celestialClass === 'gas_giant') {
				const latitude = normalizedY + normalizedX * 0.22
				const wave =
					sampleFractalNoise2D(
						normalizedX * 2.2 + spec.seed * 0.17,
						latitude * 4.8 + spec.seed * 0.11,
						spec.seed,
						2,
					) * 0.22
				const bandSelector =
					Math.abs(Math.floor((latitude + wave + 1.5) * 3.2)) % 3
				chosenRamp =
					bandSelector === 0
						? accentRamp
						: bandSelector === 1
							? primaryRamp
							: secondaryRamp

				const stormDistance = Math.hypot(
					(normalizedX + 0.18) * 1.4,
					(normalizedY - 0.14) * 2.4,
				)
				if (stormDistance < 0.34) {
					chosenRamp = accentRamp
					shade = Math.min(1, shade + 0.14)
				}
			} else if (celestialClass === 'star') {
				chosenRamp = [
					[255, 255, 248],
					mixRgb([255, 252, 232], primaryRgb, 0.28),
					mixRgb([255, 246, 214], primaryRgb, 0.62),
					primaryRgb,
					mixRgb(primaryRgb, midtoneRgb, 0.48),
				]
				const plasmaNoise = sampleFractalNoise2D(
					normalizedX * 4.2 + spec.seed * 0.19,
					normalizedY * 4.2 + spec.seed * 0.27,
					spec.seed,
					3,
				)
				const radialCore = Math.max(
					0,
					1 - Math.hypot(normalizedX, normalizedY) * 0.88,
				)
				shade = Math.max(
					0.1,
					Math.min(1, radialCore * 0.8 + plasmaNoise * 0.36),
				)
			} else {
				const continentNoise = sampleFractalNoise2D(
					normalizedX * 2.4 + spec.seed * 0.17,
					normalizedY * 2.4 + spec.seed * 0.29,
					spec.seed,
					3,
				)
				const cloudNoise = sampleFractalNoise2D(
					normalizedX * 3.6 + 14.3,
					normalizedY * 5.2 + spec.seed * 0.13,
					spec.seed + 91,
					2,
				)
				const isPolarCap = Math.abs(normalizedY) > 0.8
				if (isPolarCap || cloudNoise > 0.76) {
					chosenRamp = cloudRamp
				} else if (continentNoise > 0.42) {
					chosenRamp = primaryRamp
				} else {
					chosenRamp = oceanRamp
				}
			}

			// 1px bright atmospheric rim highlight along lit upper-left edge
			const edgeProximity = distance / Math.max(1, effectiveRadius)
			if (
				celestialClass !== 'star' &&
				edgeProximity > 0.82 &&
				normalizedX * lightX + normalizedY * lightY > 0.35
			) {
				shade = Math.min(1, shade + 0.28)
			}

			const rampFloat = (1 - Math.max(0, Math.min(1, shade + bayerBias))) * 4
			const rampIndex = Math.max(0, Math.min(4, Math.round(rampFloat)))
			const rgb = chosenRamp[rampIndex]

			virtualRgba[offset] = rgb[0]
			virtualRgba[offset + 1] = rgb[1]
			virtualRgba[offset + 2] = rgb[2]
			virtualRgba[offset + 3] = 255
			solidMask[cell] = 1
		}
	}

	// Pass 4: Front ring arc crossing cleanly in front of gas giant / black hole
	if (hasRing) {
		for (let pixelY = 0; pixelY < VIRTUAL_GRID_SIZE; pixelY += 1) {
			const deltaY = pixelY + 0.5 - centerY
			for (let pixelX = 0; pixelX < VIRTUAL_GRID_SIZE; pixelX += 1) {
				const deltaX = pixelX + 0.5 - centerX
				const ringInfo = evaluateRingAt(deltaX, deltaY)
				if (!ringInfo.inRing || !ringInfo.isFront) {
					continue
				}
				if (
					celestialClass === 'gas_giant' &&
					ringInfo.normalizedBand > 0.44 &&
					ringInfo.normalizedBand < 0.53
				) {
					continue
				}
				const cell = pixelY * VIRTUAL_GRID_SIZE + pixelX
				const offset = cell * 4
				if (celestialClass === 'black_hole') {
					const rgb =
						ringInfo.normalizedBand < 0.38
							? [255, 250, 232]
							: ringInfo.normalizedBand < 0.72
								? accentRamp[0]
								: primaryRamp[1]
					virtualRgba[offset] = rgb[0]
					virtualRgba[offset + 1] = rgb[1]
					virtualRgba[offset + 2] = rgb[2]
					virtualRgba[offset + 3] = 255
				} else {
					const ramp =
						ringInfo.normalizedBand < 0.45 ? accentRamp : primaryRamp
					const rgb = deltaX < 0 ? ramp[0] : ramp[1]
					virtualRgba[offset] = rgb[0]
					virtualRgba[offset + 1] = rgb[1]
					virtualRgba[offset + 2] = rgb[2]
					virtualRgba[offset + 3] = 255
				}
				solidMask[cell] = 1
			}
		}
	}

	// Pass 5: Crisp 1px dark cosmic outline around planet + ring silhouette
	if (celestialClass !== 'star') {
		const outlinedRgba = new Uint8ClampedArray(virtualRgba)
		for (let pixelY = 0; pixelY < VIRTUAL_GRID_SIZE; pixelY += 1) {
			for (let pixelX = 0; pixelX < VIRTUAL_GRID_SIZE; pixelX += 1) {
				const cell = pixelY * VIRTUAL_GRID_SIZE + pixelX
				if (solidMask[cell] === 1) {
					continue
				}
				const touchesSolid =
					(pixelX > 0 && solidMask[cell - 1] === 1) ||
					(pixelX < VIRTUAL_GRID_SIZE - 1 && solidMask[cell + 1] === 1) ||
					(pixelY > 0 && solidMask[cell - VIRTUAL_GRID_SIZE] === 1) ||
					(pixelY < VIRTUAL_GRID_SIZE - 1 &&
						solidMask[cell + VIRTUAL_GRID_SIZE] === 1)
				if (touchesSolid) {
					const offset = cell * 4
					outlinedRgba[offset] = DARK_COSMIC_OUTLINE[0]
					outlinedRgba[offset + 1] = DARK_COSMIC_OUTLINE[1]
					outlinedRgba[offset + 2] = DARK_COSMIC_OUTLINE[2]
					outlinedRgba[offset + 3] = 255
				}
			}
		}
		return upscaleNearest2x(outlinedRgba, VIRTUAL_GRID_SIZE, OUTPUT_RESOLUTION)
	}

	return upscaleNearest2x(virtualRgba, VIRTUAL_GRID_SIZE, OUTPUT_RESOLUTION)
}

function resolveVirtualPlanetRadius(
	celestialClass: ProceduralPlanetSpec['celestialClass'],
): number {
	switch (celestialClass) {
		case 'asteroid':
			return 20
		case 'dwarf_planet':
			return 22
		case 'terrestrial':
			return 25
		case 'gas_giant':
			return 17
		case 'star':
			return 15
		case 'black_hole':
			return 15
	}
}
