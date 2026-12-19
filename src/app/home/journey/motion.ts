import {
	clampUnit,
	easeInCubic,
	easeInOutCubic,
	easeOutCubic,
	interpolateShortestAngleDegrees,
	linearInterpolate,
	normalizeAngleDegrees,
	quantizeAngleDegrees,
} from '../../renderer/math'

export const DEFAULT_HERO_YAW_DEGREES = 45
const DEFAULT_DRAG_DEGREES_PER_PIXEL = 0.65

export function normalizeYawDegrees(rawYawDegrees: number): number {
	return normalizeAngleDegrees(rawYawDegrees, DEFAULT_HERO_YAW_DEGREES)
}

export function applySwipeYawDelta(
	startYawDegrees: number,
	deltaXPixels: number,
	degreesPerPixel = DEFAULT_DRAG_DEGREES_PER_PIXEL,
): number {
	if (!Number.isFinite(deltaXPixels)) {
		return normalizeYawDegrees(startYawDegrees)
	}
	return normalizeYawDegrees(startYawDegrees - deltaXPixels * degreesPerPixel)
}

export type FlightStagingMode =
	| 'turntable_orbit'
	| 'kepler_orbit'
	| 'lagrange_parking'
	| 'gravity_flyby'
	| 'dual_staging'

export const TURNTABLE_ORBIT_STEP_COUNT = 12
export const TURNTABLE_ORBIT_STEP_SECONDS = 0.34

export interface FlightStagingDefinition {
	id: FlightStagingMode
	name: string
	tagline: string
	description: string
}

export const FLIGHT_STAGING_MODES: FlightStagingDefinition[] = [
	{
		id: 'turntable_orbit',
		name: 'Stop-Frame Orbit',
		tagline: '12-Angle Pseudo-3D Gutter Orbit',
		description:
			'Steps through 12 pre-rendered pseudo-3D angles as the starship orbits tightly inside the 50px gutter — large across the front of the planet, shrinking and slipping behind on the far side.',
	},
	{
		id: 'lagrange_parking',
		name: 'Lagrange Station',
		tagline: 'Stationary Shoulder Parking',
		description:
			'Maintains a stationary post alongside the celestial body with zero idle movement, animating smoothly only during task transitions and user inputs.',
	},
	{
		id: 'dual_staging',
		name: 'Dual Staging',
		tagline: 'Portrait Shoulder / Landscape Flight Bay',
		description:
			'Stationary shoulder parking in portrait and companion flight bay in landscape orientation.',
	},
	{
		id: 'gravity_flyby',
		name: 'Hyperbolic Flyby',
		tagline: 'Static Approach Vector',
		description:
			'Static approach vector tangent to the celestial body.',
	},
	{
		id: 'kepler_orbit',
		name: 'Kepler Orbit',
		tagline: 'Dynamic Elliptical Orbit',
		description:
			'Tilted 2.5D elliptical orbit around the planet.',
	},
]

export interface OrbitalState {
	offsetX: number
	offsetY: number
	scale: number
	headingDegrees: number
	turntableYawDegrees?: number
	isStopFrame?: boolean
	stopFrameIndex?: number
	isBehind: boolean
	opacity: number
	scannerBeamTarget: { x: number; y: number } | null
	showOrbitGuide: boolean
}

export function computeOrbitalState({
	mode,
	elapsedSeconds,
	isLandscape = false,
	isDragging = false,
}: {
	mode: FlightStagingMode
	elapsedSeconds: number
	isLandscape?: boolean
	isDragging?: boolean
}): OrbitalState {
	if (isDragging) {
		return {
			offsetX: 0,
			offsetY: 0,
			scale: 1,
			headingDegrees: 180,
			isBehind: false,
			opacity: 1,
			scannerBeamTarget: null,
			showOrbitGuide: false,
		}
	}

	const safeElapsedSeconds = Number.isFinite(elapsedSeconds)
		? Math.max(0, elapsedSeconds)
		: 0

	switch (mode) {
		case 'turntable_orbit': {
			// Tiny epsilon prevents IEEE-754 drift (e.g. 7 * 0.34 / 0.34 === 6.999999999999999) from repeating frame 6.
			const rawStep = Math.floor(
				safeElapsedSeconds / TURNTABLE_ORBIT_STEP_SECONDS + 1e-6,
			)
			const stopFrameIndex =
				((rawStep % TURNTABLE_ORBIT_STEP_COUNT) + TURNTABLE_ORBIT_STEP_COUNT) %
				TURNTABLE_ORBIT_STEP_COUNT
			const phase = (stopFrameIndex / TURNTABLE_ORBIT_STEP_COUNT) * Math.PI * 2
			const semiMajorAxis = 11.5
			const semiMinorAxis = 7.4
			const tiltRadians = (-11 * Math.PI) / 180

			const orbitX = -semiMajorAxis * Math.cos(phase)
			const depth = Math.sin(phase)
			const orbitY = semiMinorAxis * depth

			const offsetX = Number(
				(orbitX * Math.cos(tiltRadians) - orbitY * Math.sin(tiltRadians)).toFixed(
					2,
				),
			)
			const offsetY = Number(
				(orbitX * Math.sin(tiltRadians) + orbitY * Math.cos(tiltRadians)).toFixed(
					2,
				),
			)

			const isBehind = depth < -0.05
			const scale = Number(
				(0.56 + depth * (depth >= 0 ? 0.4 : 0.16)).toFixed(3),
			)
			const turntableYawDegrees = normalizeAngleDegrees(
				-stopFrameIndex * (360 / TURNTABLE_ORBIT_STEP_COUNT),
			)

			return {
				offsetX,
				offsetY,
				scale,
				headingDegrees: 0,
				turntableYawDegrees,
				isStopFrame: true,
				stopFrameIndex,
				isBehind,
				opacity: isBehind ? 0.86 : 1,
				scannerBeamTarget: null,
				showOrbitGuide: false,
			}
		}

		case 'lagrange_parking':
		case 'dual_staging': {
			const offsetX = isLandscape
				? mode === 'dual_staging'
					? -42
					: -40
				: -24
			const offsetY = isLandscape ? 0 : -16

			return {
				offsetX,
				offsetY,
				scale: 0.92,
				headingDegrees: 180,
				isBehind: false,
				opacity: 1,
				scannerBeamTarget: null,
				showOrbitGuide: false,
			}
		}

		case 'gravity_flyby': {
			const orbitalPeriod = 5.0
			const meanAnomaly = ((safeElapsedSeconds % orbitalPeriod) / orbitalPeriod) * Math.PI * 2
			const eccentricity = 0.55
			const semiMajorAxis = 22
			const radius =
				(semiMajorAxis * (1 - eccentricity * eccentricity)) /
				(1 + eccentricity * Math.cos(meanAnomaly))

			const tiltRadians = (-18 * Math.PI) / 180
			const rawX = radius * Math.cos(meanAnomaly)
			const rawY = radius * Math.sin(meanAnomaly) * 0.65

			const offsetX = rawX * Math.cos(tiltRadians) - rawY * Math.sin(tiltRadians)
			const offsetY = rawX * Math.sin(tiltRadians) + rawY * Math.cos(tiltRadians)

			const derivativeX = -Math.sin(meanAnomaly) * semiMajorAxis
			const derivativeY = Math.cos(meanAnomaly) * semiMajorAxis * 0.65
			const tangentX =
				derivativeX * Math.cos(tiltRadians) - derivativeY * Math.sin(tiltRadians)
			const tangentY =
				derivativeX * Math.sin(tiltRadians) + derivativeY * Math.cos(tiltRadians)

			const flightAngleRad = Math.atan2(tangentY, tangentX)
			const headingDegrees = (flightAngleRad * 180) / Math.PI + 90
			const isBehind = offsetY < -2

			const normalizedRadius = (radius - semiMajorAxis * 0.45) / semiMajorAxis
			const scale = isBehind ? 0.72 + normalizedRadius * 0.1 : 0.88 + (1 - normalizedRadius) * 0.2

			return {
				offsetX,
				offsetY,
				scale,
				headingDegrees,
				isBehind,
				opacity: isBehind ? 0.82 : 1,
				scannerBeamTarget: null,
				showOrbitGuide: true,
			}
		}

		case 'kepler_orbit':
		default: {
			const orbitalPeriod = 5.6
			const phase = ((safeElapsedSeconds % orbitalPeriod) / orbitalPeriod) * Math.PI * 2
			const semiMajorAxis = 23.5
			const semiMinorAxis = 9.5
			const tiltRadians = (-14 * Math.PI) / 180

			const rawX = semiMajorAxis * Math.cos(phase)
			const rawY = semiMinorAxis * Math.sin(phase)

			const offsetX = rawX * Math.cos(tiltRadians) - rawY * Math.sin(tiltRadians)
			const offsetY = rawX * Math.sin(tiltRadians) + rawY * Math.cos(tiltRadians)

			const velocityX = -semiMajorAxis * Math.sin(phase)
			const velocityY = semiMinorAxis * Math.cos(phase)
			const tangentX =
				velocityX * Math.cos(tiltRadians) - velocityY * Math.sin(tiltRadians)
			const tangentY =
				velocityX * Math.sin(tiltRadians) + velocityY * Math.cos(tiltRadians)

			const flightAngleRad = Math.atan2(tangentY, tangentX)
			const headingDegrees = (flightAngleRad * 180) / Math.PI + 90
			const isBehind = Math.sin(phase) < 0

			const scale = isBehind
				? 0.75 + (Math.sin(phase) + 1) * 0.08
				: 0.86 + Math.sin(phase) * 0.22

			return {
				offsetX,
				offsetY,
				scale,
				headingDegrees,
				isBehind,
				opacity: isBehind ? 0.8 : 1,
				scannerBeamTarget: null,
				showOrbitGuide: true,
			}
		}
	}
}

export type PlanetTransitionMode =
	| 'hohmann_transfer'
	| 'micro_warp'
	| 'gravity_assist'

export interface PlanetTransitionDefinition {
	id: PlanetTransitionMode
	name: string
	tagline: string
	durationMilliseconds: number
}

export interface ExhaustEmber {
	offsetX: number
	offsetY: number
	sizePixels: number
	opacity: number
}

export interface HarvestParticle {
	x: number
	y: number
	sizePixels: number
	opacity: number
}

export interface PlanetTransitionFrame {
	x: number
	y: number
	scale: number
	scaleY: number
	opacity: number
	turntableYawDegrees: number
	turntablePitchDegrees: number
	rotationDegrees: number
	thrusterFrame: number
	thrusterActive: boolean
	isBehindPlanet: boolean
	flashIntensity: number
	warpBeam: {
		topY: number
		height: number
		opacity: number
		widthPixels: number
	} | null
	arrivalRing: {
		centerY: number
		radiusPixels: number
		opacity: number
	} | null
	exhaustEmbers: ExhaustEmber[]
	harvestParticles: HarvestParticle[]
}

export const PLANET_TRANSITION_MODES: PlanetTransitionDefinition[] = [
	{
		id: 'hohmann_transfer',
		name: 'Hohmann Transfer',
		tagline: '3D nose-down burn & capture',
		durationMilliseconds: 720,
	},
	{
		id: 'micro_warp',
		name: 'Retro Micro-Warp',
		tagline: '16-bit flash & slipstream beam',
		durationMilliseconds: 480,
	},
	{
		id: 'gravity_assist',
		name: 'Gravity Assist',
		tagline: 'Figure-8 slingshot S-curve',
		durationMilliseconds: 760,
	},
]

export function getPlanetTransitionDefinition(
	mode: PlanetTransitionMode,
): PlanetTransitionDefinition {
	return (
		PLANET_TRANSITION_MODES.find(definition => definition.id === mode) ??
		PLANET_TRANSITION_MODES[0]
	)
}

export function computePlanetTransitionFrame({
	mode,
	progress,
	fromY,
	toY,
	startOffsetX = 0,
	startOffsetY = 0,
	startYawDegrees = 0,
	includeHarvest = true,
}: {
	mode: PlanetTransitionMode
	progress: number
	fromY: number
	toY: number
	startOffsetX?: number
	startOffsetY?: number
	startYawDegrees?: number
	includeHarvest?: boolean
}): PlanetTransitionFrame {
	const safeProgress = clampUnit(progress)
	const safeFromY = Number.isFinite(fromY) ? fromY : 0
	const safeToY = Number.isFinite(toY) ? toY : 0
	const travelDirection = safeToY >= safeFromY ? 1 : -1

	const harvestParticles = includeHarvest
		? computeHarvestParticles({
				progress: safeProgress,
				originY: safeFromY,
				shipX: startOffsetX * (1 - Math.min(1, safeProgress * 4)),
				shipY: safeFromY + startOffsetY * (1 - Math.min(1, safeProgress * 4)),
			})
		: []

	switch (mode) {
		case 'hohmann_transfer':
			return computeHohmannTransferFrame({
				progress: safeProgress,
				fromY: safeFromY,
				toY: safeToY,
				startOffsetX,
				startOffsetY,
				startYawDegrees,
				travelDirection,
				harvestParticles,
			})

		case 'micro_warp':
			return computeMicroWarpFrame({
				progress: safeProgress,
				fromY: safeFromY,
				toY: safeToY,
				startOffsetX,
				startOffsetY,
				travelDirection,
				harvestParticles,
			})

		case 'gravity_assist':
			return computeGravityAssistFrame({
				progress: safeProgress,
				fromY: safeFromY,
				toY: safeToY,
				startOffsetX,
				startOffsetY,
				travelDirection,
				harvestParticles,
			})
	}
}

function computeHohmannTransferFrame({
	progress,
	fromY,
	toY,
	startOffsetX,
	startOffsetY,
	startYawDegrees,
	travelDirection,
	harvestParticles,
}: {
	progress: number
	fromY: number
	toY: number
	startOffsetX: number
	startOffsetY: number
	startYawDegrees: number
	travelDirection: 1 | -1
	harvestParticles: HarvestParticle[]
}): PlanetTransitionFrame {
	const targetYaw = travelDirection === 1 ? 0 : 180

	if (progress < 0.24) {
		const localProgress = progress / 0.24
		const eased = easeOutCubic(localProgress)
		const quantizedPitch = 30 + quantizeStep(linearInterpolate(0, 36, eased), 12)
		const quantizedYaw = quantizeAngleDegrees(
			interpolateShortestAngleDegrees(startYawDegrees, targetYaw, eased),
			30,
		)

		return {
			x: linearInterpolate(startOffsetX, 0, eased),
			y: fromY + linearInterpolate(startOffsetY, -travelDirection * 4, eased),
			scale: linearInterpolate(0.84, 0.96, eased),
			scaleY: 1,
			opacity: 1,
			turntableYawDegrees: quantizedYaw,
			turntablePitchDegrees: quantizedPitch,
			rotationDegrees: 0,
			thrusterFrame: localProgress > 0.5 ? 2 : 1,
			thrusterActive: true,
			isBehindPlanet: false,
			flashIntensity: localProgress > 0.7 ? 0.35 : 0,
			warpBeam: null,
			arrivalRing: null,
			exhaustEmbers: [],
			harvestParticles,
		}
	}

	if (progress < 0.74) {
		const localProgress = (progress - 0.24) / 0.5
		const eased = easeInOutCubic(localProgress)
		const steppedPosition = quantizeStep(eased, 1 / 12)
		const currentY = linearInterpolate(
			fromY - travelDirection * 4,
			toY - travelDirection * 6,
			steppedPosition,
		)
		const thrusterFrame = Math.floor(localProgress * 9) % 3

		const exhaustEmbers: ExhaustEmber[] = [
			{
				offsetX: 0,
				offsetY: -travelDirection * (16 + ((thrusterFrame * 3) % 6)),
				sizePixels: 3,
				opacity: 0.95,
			},
			{
				offsetX: thrusterFrame % 2 === 0 ? -3 : 3,
				offsetY: -travelDirection * (24 + ((thrusterFrame * 2) % 5)),
				sizePixels: 2,
				opacity: 0.7,
			},
			{
				offsetX: thrusterFrame % 2 === 0 ? 2 : -2,
				offsetY: -travelDirection * (32 + ((thrusterFrame * 3) % 6)),
				sizePixels: 2,
				opacity: 0.4,
			},
		]

		return {
			x: 0,
			y: currentY,
			scale: 0.94,
			scaleY: 1.05,
			opacity: 1,
			turntableYawDegrees: targetYaw,
			turntablePitchDegrees: 66,
			rotationDegrees: 0,
			thrusterFrame,
			thrusterActive: true,
			isBehindPlanet: false,
			flashIntensity: 0,
			warpBeam: null,
			arrivalRing: null,
			exhaustEmbers,
			harvestParticles,
		}
	}

	const localProgress = (progress - 0.74) / 0.26
	const eased = easeOutCubic(localProgress)
	const quantizedPitch = 30 + quantizeStep(linearInterpolate(36, 0, eased), 12)
	const entryOrbitX = -11.5 * Math.cos(0)
	const quantizedYaw = quantizeAngleDegrees(
		interpolateShortestAngleDegrees(targetYaw, 330, eased),
		30,
	)

	return {
		x: linearInterpolate(0, entryOrbitX, eased),
		y: linearInterpolate(toY - travelDirection * 6, toY + 2, eased),
		scale: linearInterpolate(0.94, 0.72, eased),
		scaleY: 1,
		opacity: 1,
		turntableYawDegrees: quantizedYaw,
		turntablePitchDegrees: quantizedPitch,
		rotationDegrees: 0,
		thrusterFrame: 1,
		thrusterActive: true,
		isBehindPlanet: false,
		flashIntensity: 0,
		warpBeam: null,
		arrivalRing: null,
		exhaustEmbers: [],
		harvestParticles: [],
	}
}

function computeMicroWarpFrame({
	progress,
	fromY,
	toY,
	startOffsetX,
	startOffsetY,
	travelDirection,
	harvestParticles,
}: {
	progress: number
	fromY: number
	toY: number
	startOffsetX: number
	startOffsetY: number
	travelDirection: 1 | -1
	harvestParticles: HarvestParticle[]
}): PlanetTransitionFrame {
	const targetYaw = travelDirection === 1 ? 0 : 180
	const topY = Math.min(fromY, toY)
	const spanHeight = Math.max(24, Math.abs(toY - fromY))

	if (progress < 0.26) {
		const localProgress = progress / 0.26
		const isFlashFrame = localProgress >= 0.45
		return {
			x: linearInterpolate(startOffsetX, 0, easeOutCubic(localProgress)),
			y: fromY + linearInterpolate(startOffsetY, 0, easeOutCubic(localProgress)),
			scale: isFlashFrame ? 0.78 : 0.9,
			scaleY: isFlashFrame ? 1.32 : 1.06,
			opacity: 1,
			turntableYawDegrees: targetYaw,
			turntablePitchDegrees: 66,
			rotationDegrees: 0,
			thrusterFrame: 2,
			thrusterActive: true,
			isBehindPlanet: false,
			flashIntensity: isFlashFrame ? 1 : 0.4,
			warpBeam: null,
			arrivalRing: null,
			exhaustEmbers: [],
			harvestParticles,
		}
	}

	if (progress < 0.58) {
		const localProgress = (progress - 0.26) / 0.32
		const beamReveal = Math.min(1, localProgress * 1.9)
		const beamFade = localProgress > 0.65 ? 1 - (localProgress - 0.65) / 0.35 : 1
		const beamHeight = Math.max(12, spanHeight * beamReveal)
		const beamTop =
			travelDirection === 1 ? topY : Math.max(topY, toY + spanHeight - beamHeight)

		return {
			x: 0,
			y: linearInterpolate(fromY, toY, localProgress),
			scale: 0.6,
			scaleY: 1.5,
			opacity: 0,
			turntableYawDegrees: targetYaw,
			turntablePitchDegrees: 66,
			rotationDegrees: 0,
			thrusterFrame: 2,
			thrusterActive: false,
			isBehindPlanet: false,
			flashIntensity: 0,
			warpBeam: {
				topY: beamTop,
				height: beamHeight,
				opacity: clampUnit(beamFade),
				widthPixels: localProgress < 0.5 ? 4 : 2,
			},
			arrivalRing:
				localProgress > 0.55
					? {
							centerY: toY,
							radiusPixels: Math.round(
								linearInterpolate(8, 18, (localProgress - 0.55) / 0.45),
							),
							opacity: clampUnit(1 - (localProgress - 0.55) / 0.45),
						}
					: null,
			exhaustEmbers: [],
			harvestParticles: [],
		}
	}

	const localProgress = (progress - 0.58) / 0.42
	const isArrivalFlash = localProgress < 0.35
	const eased = easeOutCubic(localProgress)
	const entryOrbitX = -11.5

	return {
		x: linearInterpolate(0, entryOrbitX, eased),
		y: toY,
		scale: linearInterpolate(1.06, 0.72, eased),
		scaleY: isArrivalFlash ? 1.24 : 1,
		opacity: 1,
		turntableYawDegrees: isArrivalFlash ? targetYaw : 330,
		turntablePitchDegrees: isArrivalFlash ? 54 : 30,
		rotationDegrees: 0,
		thrusterFrame: isArrivalFlash ? 2 : 1,
		thrusterActive: true,
		isBehindPlanet: false,
		flashIntensity: isArrivalFlash ? 1 - localProgress / 0.35 : 0,
		warpBeam: null,
		arrivalRing:
			localProgress < 0.65
				? {
						centerY: toY,
						radiusPixels: Math.round(
							linearInterpolate(12, 24, localProgress / 0.65),
						),
						opacity: clampUnit((1 - localProgress / 0.65) * 0.85),
					}
				: null,
		exhaustEmbers: [],
		harvestParticles: [],
	}
}

function computeGravityAssistFrame({
	progress,
	fromY,
	toY,
	startOffsetX,
	startOffsetY,
	travelDirection,
	harvestParticles,
}: {
	progress: number
	fromY: number
	toY: number
	startOffsetX: number
	startOffsetY: number
	travelDirection: 1 | -1
	harvestParticles: HarvestParticle[]
}): PlanetTransitionFrame {
	const steppedProgress = quantizeStep(progress, 1 / 14)
	const easedY = easeInOutCubic(steppedProgress)
	const baseTravelY = linearInterpolate(fromY + startOffsetY, toY, easedY)

	const sCurveAngle = steppedProgress * Math.PI * 2
	const swingOffsetX = Math.sin(sCurveAngle) * 9.5
	const blendedOffsetX =
		steppedProgress < 0.14
			? linearInterpolate(startOffsetX, swingOffsetX, steppedProgress / 0.14)
			: steppedProgress > 0.86
				? linearInterpolate(swingOffsetX, -11.5, (steppedProgress - 0.86) / 0.14)
				: swingOffsetX

	const lateralVelocity = Math.cos(sCurveAngle)
	const headingYawBase = travelDirection === 1 ? 0 : 180
	const rawYaw = headingYawBase - lateralVelocity * 42 * travelDirection
	const quantizedYaw = quantizeAngleDegrees(rawYaw, 30)
	const pitchDegrees =
		steppedProgress > 0.18 && steppedProgress < 0.82 ? 54 : 30
	const bankDegrees = Math.round(lateralVelocity * -12 * travelDirection)
	const depthWave = Math.sin(steppedProgress * Math.PI)
	const scale = Number((0.68 + depthWave * 0.16).toFixed(3))
	const thrusterFrame = Math.floor(progress * 12) % 3

	const exhaustEmbers: ExhaustEmber[] =
		progress > 0.15 && progress < 0.85
			? [
					{
						offsetX: Math.round(-lateralVelocity * 6),
						offsetY: -travelDirection * 15,
						sizePixels: 2,
						opacity: 0.85,
					},
					{
						offsetX: Math.round(-lateralVelocity * 11),
						offsetY: -travelDirection * 23,
						sizePixels: 2,
						opacity: 0.45,
					},
				]
			: []

	return {
		x: Number(blendedOffsetX.toFixed(2)),
		y: Number(baseTravelY.toFixed(2)),
		scale,
		scaleY: 1,
		opacity: 1,
		turntableYawDegrees: quantizedYaw,
		turntablePitchDegrees: pitchDegrees,
		rotationDegrees: bankDegrees,
		thrusterFrame,
		thrusterActive: true,
		isBehindPlanet: false,
		flashIntensity: 0,
		warpBeam: null,
		arrivalRing: null,
		exhaustEmbers,
		harvestParticles,
	}
}

function computeHarvestParticles({
	progress,
	originY,
	shipX,
	shipY,
}: {
	progress: number
	originY: number
	shipX: number
	shipY: number
}): HarvestParticle[] {
	if (progress >= 0.34) {
		return []
	}

	const localProgress = progress / 0.34
	const angles = [-2.4, -0.8, 0.7, 2.2]

	return angles.map((angle, index) => {
		const stagger = index * 0.08
		const particleProgress = clampUnit(
			(localProgress - stagger) / Math.max(0.1, 1 - stagger),
		)
		const burstRadius = Math.sin(particleProgress * Math.PI) * 16
		const targetX = linearInterpolate(
			Math.cos(angle) * burstRadius,
			shipX,
			easeInCubic(particleProgress),
		)
		const targetY = linearInterpolate(
			originY + Math.sin(angle) * burstRadius,
			shipY,
			easeInCubic(particleProgress),
		)
		const opacity =
			particleProgress < 0.15
				? particleProgress / 0.15
				: clampUnit(1 - (particleProgress - 0.65) / 0.35)

		return {
			x: Number(targetX.toFixed(2)),
			y: Number(targetY.toFixed(2)),
			sizePixels: index % 2 === 0 ? 3 : 2,
			opacity: Number(opacity.toFixed(2)),
		}
	})
}

function quantizeStep(value: number, step: number): number {
	if (step <= 0) return value
	return Math.round(value / step) * step
}
