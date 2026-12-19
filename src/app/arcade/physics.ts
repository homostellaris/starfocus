import type { StarRole, Todo } from '../db'
import type { StarPointsThemeId } from '../theme/starPointsThemes'
import {
	createSeededRandom,
	hashStringToSeed,
	normalizeAngleDegrees,
} from '../renderer/math'
import {
	type ProceduralPlanetSpec,
	generateProceduralPlanetSpec,
} from '../renderer/celestial'

export const MIN_SLINGSHOT_PULL_DISTANCE_PX = 18
export const MAX_SLINGSHOT_PULL_DISTANCE_PX = 140

export function stepShipPhysics(
	state: ArcadeShipState,
	controls: {
		thrustForward: boolean
		turnLeft: boolean
		turnRight: boolean
	},
	deltaSeconds: number,
	bounds: { width: number; height: number },
): ArcadeShipState {
	const clampedDelta = Number.isFinite(deltaSeconds)
		? Math.max(0, Math.min(0.1, deltaSeconds))
		: 0
	const safeWidth =
		Number.isFinite(bounds.width) && bounds.width > 0 ? bounds.width : 800
	const safeHeight =
		Number.isFinite(bounds.height) && bounds.height > 0 ? bounds.height : 600

	let angleDegrees = Number.isFinite(state.angleDegrees)
		? state.angleDegrees
		: 0
	const turnRateDegreesPerSecond = 220
	if (controls.turnLeft) {
		angleDegrees -= turnRateDegreesPerSecond * clampedDelta
	}
	if (controls.turnRight) {
		angleDegrees += turnRateDegreesPerSecond * clampedDelta
	}
	angleDegrees = normalizeAngleDegrees(angleDegrees)

	const angleRadians = (angleDegrees * Math.PI) / 180
	const headingX = Math.sin(angleRadians)
	const headingY = -Math.cos(angleRadians)

	let velocityX = Number.isFinite(state.velocityX) ? state.velocityX : 0
	let velocityY = Number.isFinite(state.velocityY) ? state.velocityY : 0

	if (controls.thrustForward) {
		const thrustAcceleration = 380
		velocityX += headingX * thrustAcceleration * clampedDelta
		velocityY += headingY * thrustAcceleration * clampedDelta
	}

	const dampingFactor = Math.pow(0.96, clampedDelta * 60)
	velocityX *= dampingFactor
	velocityY *= dampingFactor

	const maxSpeed = 420
	const speed = Math.hypot(velocityX, velocityY)
	if (speed > maxSpeed) {
		velocityX = (velocityX / speed) * maxSpeed
		velocityY = (velocityY / speed) * maxSpeed
	}

	const rawX = (Number.isFinite(state.x) ? state.x : safeWidth / 2) + velocityX * clampedDelta
	const rawY = (Number.isFinite(state.y) ? state.y : safeHeight / 2) + velocityY * clampedDelta

	const wrappedX = ((rawX % safeWidth) + safeWidth) % safeWidth
	const wrappedY = ((rawY % safeHeight) + safeHeight) % safeHeight

	const currentRecoil = Number.isFinite(state.recoilOffsetPx)
		? state.recoilOffsetPx
		: 0
	const nextRecoil = Math.max(0, Number((currentRecoil - 14 * clampedDelta).toFixed(3)))

	return {
		x: wrappedX,
		y: wrappedY,
		velocityX,
		velocityY,
		angleDegrees,
		recoilOffsetPx: nextRecoil,
		shotsFired: state.shotsFired,
	}
}

export function stepShipTowardTarget(
	state: ArcadeShipState,
	target: { x: number; y: number } | null,
	deltaSeconds: number,
	bounds: { width: number; height: number },
): ArcadeShipState {
	const clampedDelta = Number.isFinite(deltaSeconds)
		? Math.max(0, Math.min(0.1, deltaSeconds))
		: 0
	const safeWidth =
		Number.isFinite(bounds.width) && bounds.width > 0 ? bounds.width : 800
	const safeHeight =
		Number.isFinite(bounds.height) && bounds.height > 0 ? bounds.height : 600
	const safeX = Number.isFinite(state.x) ? state.x : safeWidth / 2
	const safeY = Number.isFinite(state.y) ? state.y : safeHeight / 2

	let angleDegrees = normalizeAngleDegrees(state.angleDegrees)
	let velocityX = Number.isFinite(state.velocityX) ? state.velocityX : 0
	let velocityY = Number.isFinite(state.velocityY) ? state.velocityY : 0

	if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
		const deltaX = target.x - safeX
		const deltaY = target.y - safeY
		const distance = Math.hypot(deltaX, deltaY)

		if (distance > 6) {
			const desiredAngle = normalizeAngleDegrees(
				(Math.atan2(deltaX, -deltaY) * 180) / Math.PI,
			)
			let angleDifference = desiredAngle - angleDegrees
			if (angleDifference > 180) angleDifference -= 360
			if (angleDifference < -180) angleDifference += 360

			const maximumTurnStep = 440 * clampedDelta
			const turnStep = Math.max(
				-maximumTurnStep,
				Math.min(maximumTurnStep, angleDifference),
			)
			angleDegrees = normalizeAngleDegrees(angleDegrees + turnStep)

			const throttle = Math.max(0, Math.min(1, (distance - 14) / 64))
			const alignment = Math.max(
				0.25,
				Math.cos((angleDifference * Math.PI) / 180),
			)
			const acceleration = 960 * throttle * alignment
			const headingRadians = (angleDegrees * Math.PI) / 180
			velocityX += Math.sin(headingRadians) * acceleration * clampedDelta
			velocityY += -Math.cos(headingRadians) * acceleration * clampedDelta
		}
	}

	const dampingBase = target ? 0.935 : 0.945
	const dampingFactor = Math.pow(dampingBase, clampedDelta * 60)
	velocityX *= dampingFactor
	velocityY *= dampingFactor

	if (Math.hypot(velocityX, velocityY) < 4 && !target) {
		velocityX = 0
		velocityY = 0
	}

	const maxSpeed = 360
	const speed = Math.hypot(velocityX, velocityY)
	if (speed > maxSpeed) {
		velocityX = (velocityX / speed) * maxSpeed
		velocityY = (velocityY / speed) * maxSpeed
	}

	const edgeMargin = 24
	const nextX = Math.max(
		edgeMargin,
		Math.min(safeWidth - edgeMargin, safeX + velocityX * clampedDelta),
	)
	const nextY = Math.max(
		edgeMargin,
		Math.min(safeHeight - edgeMargin, safeY + velocityY * clampedDelta),
	)

	const currentRecoil = Number.isFinite(state.recoilOffsetPx)
		? state.recoilOffsetPx
		: 0
	const nextRecoil = Math.max(
		0,
		Number((currentRecoil - 14 * clampedDelta).toFixed(3)),
	)

	return {
		x: nextX,
		y: nextY,
		velocityX,
		velocityY,
		angleDegrees,
		recoilOffsetPx: nextRecoil,
		shotsFired: state.shotsFired,
	}
}

export function calculateSlingshotImpulse(
	origin: { startX: number; startY: number },
	current: { currentX: number; currentY: number },
): {
	vx: number
	vy: number
	angleDegrees: number
	pullDistance: number
} | null {
	const pullDeltaX = current.currentX - origin.startX
	const pullDeltaY = current.currentY - origin.startY
	const pullDistance = Math.hypot(pullDeltaX, pullDeltaY)

	if (
		!Number.isFinite(pullDistance) ||
		pullDistance < MIN_SLINGSHOT_PULL_DISTANCE_PX
	) {
		return null
	}

	const effectiveDistance = Math.min(
		MAX_SLINGSHOT_PULL_DISTANCE_PX,
		pullDistance,
	)
	const launchSpeed = effectiveDistance * 3.4
	const unitX = -pullDeltaX / pullDistance
	const unitY = -pullDeltaY / pullDistance
	const vx = unitX * launchSpeed
	const vy = unitY * launchSpeed
	const angleDegrees = normalizeAngleDegrees(
		(Math.atan2(vx, -vy) * 180) / Math.PI,
	)

	return {
		vx,
		vy,
		angleDegrees,
		pullDistance,
	}
}

export function spawnHardpointProjectiles(
	shipState: ArcadeShipState,
	boltColor = '#45D9FD',
): {
	projectiles: ArcadeProjectile[]
	nextShipState: ArcadeShipState
} {
	const safeAngleDegrees = Number.isFinite(shipState.angleDegrees)
		? shipState.angleDegrees
		: 0
	const safeX = Number.isFinite(shipState.x) ? shipState.x : 0
	const safeY = Number.isFinite(shipState.y) ? shipState.y : 0
	const safeVelocityX = Number.isFinite(shipState.velocityX)
		? shipState.velocityX
		: 0
	const safeVelocityY = Number.isFinite(shipState.velocityY)
		? shipState.velocityY
		: 0
	const angleRadians = (safeAngleDegrees * Math.PI) / 180
	const forwardX = Math.sin(angleRadians)
	const forwardY = -Math.cos(angleRadians)
	const rightX = Math.cos(angleRadians)
	const rightY = Math.sin(angleRadians)

	const muzzleSpeed = 480
	const wingSpanOffset = 14
	const forwardMuzzleOffset = 10
	const safeShotsFired = Number.isFinite(shipState.shotsFired)
		? Math.max(0, Math.trunc(shipState.shotsFired))
		: 0
	const nextShotNumber = safeShotsFired + 1

	const leftBolt: ArcadeProjectile = {
		id: `bolt-${nextShotNumber}-left`,
		x: safeX - rightX * wingSpanOffset + forwardX * forwardMuzzleOffset,
		y: safeY - rightY * wingSpanOffset + forwardY * forwardMuzzleOffset,
		velocityX: safeVelocityX + forwardX * muzzleSpeed,
		velocityY: safeVelocityY + forwardY * muzzleSpeed,
		radius: 3.5,
		color: boltColor,
		remainingLifeSeconds: 1.4,
	}

	const rightBolt: ArcadeProjectile = {
		id: `bolt-${nextShotNumber}-right`,
		x: safeX + rightX * wingSpanOffset + forwardX * forwardMuzzleOffset,
		y: safeY + rightY * wingSpanOffset + forwardY * forwardMuzzleOffset,
		velocityX: safeVelocityX + forwardX * muzzleSpeed,
		velocityY: safeVelocityY + forwardY * muzzleSpeed,
		radius: 3.5,
		color: boltColor,
		remainingLifeSeconds: 1.4,
	}

	return {
		projectiles: [leftBolt, rightBolt],
		nextShipState: {
			...shipState,
			x: safeX,
			y: safeY,
			velocityX: safeVelocityX,
			velocityY: safeVelocityY,
			angleDegrees: safeAngleDegrees,
			recoilOffsetPx: 2,
			shotsFired: nextShotNumber,
		},
	}
}

export function detectProjectileCollisions(
	projectiles: ArcadeProjectile[],
	planets: ArcadePlanetNode[],
): {
	hitTodoIds: string[]
	survivingProjectiles: ArcadeProjectile[]
	updatedPlanets: ArcadePlanetNode[]
} {
	const hitTodoIds: string[] = []
	const survivingProjectiles: ArcadeProjectile[] = []
	const updatedPlanets = planets.map(planet => ({ ...planet }))

	for (const projectile of projectiles) {
		let didCollide = false
		for (const planet of updatedPlanets) {
			const distance = Math.hypot(
				projectile.x - planet.x,
				projectile.y - planet.y,
			)
			const safeProjectileRadius = Number.isFinite(projectile.radius)
				? Math.max(0, projectile.radius)
				: 0
			const safePlanetRadius = Number.isFinite(planet.radius)
				? Math.max(0, planet.radius)
				: 0
			if (
				Number.isFinite(distance) &&
				distance <= safeProjectileRadius + safePlanetRadius
			) {
				didCollide = true
				const currentHitPoints = Number.isFinite(planet.hitPoints)
					? planet.hitPoints
					: 0
				if (currentHitPoints > 0) {
					planet.hitPoints = Math.max(0, currentHitPoints - 1)
					planet.destroyedSubtasks =
						(Number.isFinite(planet.destroyedSubtasks)
							? planet.destroyedSubtasks
							: 0) + 1
				} else {
					planet.hitPoints = 0
				}
				if (!hitTodoIds.includes(planet.todoId)) {
					hitTodoIds.push(planet.todoId)
				}
				break
			}
		}
		if (!didCollide) {
			survivingProjectiles.push(projectile)
		}
	}

	return {
		hitTodoIds,
		survivingProjectiles,
		updatedPlanets,
	}
}

export function buildArcadePlanetNodes({
	todos,
	starRoles = [],
	anchoredPositions = {},
	bounds = { width: 900, height: 560 },
	themeId,
}: {
	todos: Todo[]
	starRoles?: StarRole[]
	anchoredPositions?: Record<string, { x: number; y: number }>
	bounds?: { width: number; height: number }
	themeId?: StarPointsThemeId
}): ArcadePlanetNode[] {
	const safeWidth = Number.isFinite(bounds.width)
		? Math.max(280, bounds.width)
		: 900
	const safeHeight = Number.isFinite(bounds.height)
		? Math.max(260, bounds.height)
		: 560
	const safeTodos = Array.isArray(todos) ? todos.slice(0, 18) : []
	const cappedCount = safeTodos.length
	const isPortrait = safeHeight > safeWidth * 1.1
	const columnCount = isPortrait
		? Math.min(2, Math.max(1, Math.ceil(Math.sqrt(cappedCount))))
		: Math.min(4, Math.max(2, Math.ceil(Math.sqrt(cappedCount))))
	const rowCount = Math.max(1, Math.ceil(cappedCount / columnCount))
	const horizontalMargin = Math.min(96, Math.max(52, safeWidth * 0.14))
	const topMargin = 88
	const bottomMargin = 64
	const usableWidth = Math.max(120, safeWidth - horizontalMargin * 2)
	const usableHeight = Math.max(120, safeHeight - topMargin - bottomMargin)
	const starRoleById = new Map(
		(Array.isArray(starRoles) ? starRoles : []).map(role => [role.id, role]),
	)

	return safeTodos.map((todo, index) => {
		const role = todo.starRole ? starRoleById.get(todo.starRole) : undefined
		const spec = generateProceduralPlanetSpec({
			todo,
			starRole: role,
			themeId,
		})
		const anchored = anchoredPositions[todo.id]
		const hasValidAnchor =
			Boolean(anchored) &&
			Number.isFinite(anchored.x) &&
			Number.isFinite(anchored.y)
		const seededRandom = createSeededRandom(hashStringToSeed(`${todo.id}:${index}`))

		const columnIndex = index % columnCount
		const rowIndex = Math.floor(index / columnCount)

		const defaultX =
			horizontalMargin +
			((columnIndex + 0.5) / columnCount) * usableWidth +
			(seededRandom() - 0.5) * Math.min(34, usableWidth * 0.12)
		const defaultY =
			topMargin +
			((rowIndex + 0.5) / rowCount) * usableHeight +
			(seededRandom() - 0.5) * Math.min(26, usableHeight * 0.12)

		const radius =
			spec.celestialClass === 'black_hole'
				? 36
				: spec.celestialClass === 'star'
					? 33
					: spec.celestialClass === 'gas_giant'
						? 30
						: spec.celestialClass === 'terrestrial'
							? 25
							: spec.celestialClass === 'dwarf_planet'
								? 21
								: 18
		const rawPoints =
			typeof todo.starPoints === 'number' && Number.isFinite(todo.starPoints)
				? todo.starPoints
				: 1
		const clampedPoints = Math.min(13, Math.max(1, rawPoints))
		const maxHitPoints = Math.max(1, Math.min(7, Math.ceil(clampedPoints / 2)))

		return {
			todoId: todo.id,
			title: todo.title,
			starPoints: clampedPoints,
			x: hasValidAnchor ? anchored.x : defaultX,
			y: hasValidAnchor ? anchored.y : defaultY,
			radius,
			spec,
			hitPoints: maxHitPoints,
			maxHitPoints,
			destroyedSubtasks: 0,
		}
	})
}

export type BatteryPerformanceTier = 'active' | 'battery_saver' | 'idle'

export interface BatteryTickerTelemetry {
	tier: BatteryPerformanceTier
	targetFps: number
	measuredFps: number
	idleMilliseconds: number
	activeParticleCount: number
	maxParticlePoolSize: number
}

export interface PooledParticle {
	active: boolean
	x: number
	y: number
	velocityX: number
	velocityY: number
	lifeRemaining: number
	maxLife: number
	size: number
	color: string
}

export interface ArcadePlanetNode {
	todoId: string
	title: string
	starPoints: number
	x: number
	y: number
	radius: number
	spec: ProceduralPlanetSpec
	hitPoints: number
	maxHitPoints: number
	destroyedSubtasks: number
}

export interface ArcadeProjectile {
	id: string
	x: number
	y: number
	velocityX: number
	velocityY: number
	radius: number
	color: string
	remainingLifeSeconds: number
}

export interface ArcadeShipState {
	x: number
	y: number
	velocityX: number
	velocityY: number
	angleDegrees: number
	recoilOffsetPx: number
	shotsFired: number
}

export const MAX_PARTICLE_POOL_SIZE = 40
export const DEFAULT_IDLE_SLEEP_THRESHOLD_MS = 4000

export function determineBatteryTier({
	isArcadeActive,
	batterySaverEnabled,
	idleElapsedMs,
	idleThresholdMs = DEFAULT_IDLE_SLEEP_THRESHOLD_MS,
}: {
	isArcadeActive: boolean
	batterySaverEnabled: boolean
	idleElapsedMs: number
	idleThresholdMs?: number
}): BatteryPerformanceTier {
	if (batterySaverEnabled) {
		return 'battery_saver'
	}
	const safeIdleElapsed = Number.isFinite(idleElapsedMs)
		? Math.max(0, idleElapsedMs)
		: 0
	const safeThreshold = Number.isFinite(idleThresholdMs)
		? Math.max(500, idleThresholdMs)
		: DEFAULT_IDLE_SLEEP_THRESHOLD_MS

	if (!isArcadeActive && safeIdleElapsed >= safeThreshold) {
		return 'idle'
	}
	return 'active'
}

export function resolveTargetFrameIntervalMs(
	tier: BatteryPerformanceTier,
): number {
	if (tier === 'active') {
		return 1000 / 60
	}
	if (tier === 'battery_saver') {
		return 1000 / 30
	}
	return 0
}

export function resolveTargetFps(tier: BatteryPerformanceTier): number {
	if (tier === 'active') return 60
	if (tier === 'battery_saver') return 30
	return 0
}

export interface ParticleRingPool {
	getCapacity: () => number
	getActiveCount: () => number
	getParticles: () => PooledParticle[]
	spawn: (params: {
		x: number
		y: number
		velocityX: number
		velocityY: number
		maxLife: number
		size: number
		color: string
	}) => void
	step: (deltaSeconds: number) => void
	clear: () => void
}

export function createParticleRingPool(
	capacity = MAX_PARTICLE_POOL_SIZE,
): ParticleRingPool {
	const safeCapacity = Number.isFinite(capacity)
		? Math.max(1, Math.min(MAX_PARTICLE_POOL_SIZE, Math.trunc(capacity)))
		: MAX_PARTICLE_POOL_SIZE
	const slots: PooledParticle[] = Array.from({ length: safeCapacity }, () => ({
		active: false,
		x: 0,
		y: 0,
		velocityX: 0,
		velocityY: 0,
		lifeRemaining: 0,
		maxLife: 1,
		size: 2,
		color: '#38bdf8',
	}))
	let writeCursor = 0

	return {
		getCapacity() {
			return safeCapacity
		},
		getActiveCount() {
			let activeCount = 0
			for (let index = 0; index < safeCapacity; index++) {
				if (slots[index].active) {
					activeCount++
				}
			}
			return activeCount
		},
		getParticles() {
			return slots
		},
		spawn({ x, y, velocityX, velocityY, maxLife, size, color }) {
			if (writeCursor < 0 || writeCursor >= safeCapacity) {
				writeCursor = 0
			}
			const slot = slots[writeCursor]
			writeCursor = (writeCursor + 1) % safeCapacity

			const safeMaxLife =
				Number.isFinite(maxLife) && maxLife > 0.01 ? maxLife : 0.5
			slot.active = true
			slot.x = Number.isFinite(x) ? x : 0
			slot.y = Number.isFinite(y) ? y : 0
			slot.velocityX = Number.isFinite(velocityX) ? velocityX : 0
			slot.velocityY = Number.isFinite(velocityY) ? velocityY : 0
			slot.maxLife = safeMaxLife
			slot.lifeRemaining = safeMaxLife
			slot.size = Number.isFinite(size) && size > 0 ? size : 2
			slot.color = color || '#38bdf8'
		},
		step(deltaSeconds: number) {
			if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) {
				return
			}
			const clampedDelta = Math.min(1.0, deltaSeconds)
			for (let index = 0; index < safeCapacity; index++) {
				const slot = slots[index]
				if (!slot.active) continue
				slot.lifeRemaining -= clampedDelta
				if (slot.lifeRemaining <= 0) {
					slot.active = false
					slot.lifeRemaining = 0
					continue
				}
				slot.x += slot.velocityX * clampedDelta
				slot.y += slot.velocityY * clampedDelta
			}
		},
		clear() {
			for (let index = 0; index < safeCapacity; index++) {
				slots[index].active = false
				slots[index].lifeRemaining = 0
			}
			writeCursor = 0
		},
	}
}
