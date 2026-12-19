'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { StarRole, Todo } from '../db'
import { useStarshipCustomization } from '../loadout/customization'
import {
	type StarPointsThemeId,
	useStarPointsTheme,
} from '../theme/starPointsThemes'
import { bakePlanetBitmap } from '../renderer/celestial'
import {
	type ShipLoadoutConfig,
	paintModularShipToContext,
	resolveShipLoadout,
} from '../renderer/ships'
import {
	type ArcadePlanetNode,
	type ArcadeProjectile,
	type ArcadeShipState,
	type BatteryPerformanceTier,
	type BatteryTickerTelemetry,
	DEFAULT_IDLE_SLEEP_THRESHOLD_MS,
	MAX_PARTICLE_POOL_SIZE,
	buildArcadePlanetNodes,
	createParticleRingPool,
	detectProjectileCollisions,
	determineBatteryTier,
	resolveTargetFps,
	resolveTargetFrameIntervalMs,
	spawnHardpointProjectiles,
	stepShipPhysics,
	stepShipTowardTarget,
} from './physics'
import {
	type ArcadeTransitionPhase,
	type ViewportPoint,
	computeHudOpacity,
	computeTransitionPlanetPose,
	computeTransitionShipReturnPose,
	isEditableKeyboardTarget,
} from './transition'

export interface SpaceArcadeCanvasProps {
	active: boolean
	todos: Todo[]
	starRoles?: StarRole[]
	anchoredPositions?: Record<string, { x: number; y: number }>
	gutterPlanetAnchors?: Record<string, ViewportPoint>
	initialShipPosition?: { x: number; y: number; rotationDegrees?: number }
	shipDockPosition?: ViewportPoint
	initialVelocity?: { vx: number; vy: number }
	shipLoadout?: Partial<ShipLoadoutConfig>
	themeId?: StarPointsThemeId
	transitionPhase?: ArcadeTransitionPhase
	transitionProgress?: number
	transparentBackground?: boolean
	showPlanets?: boolean
	initialBounds?: { width: number; height: number }
	batteryTierOverride?: BatteryPerformanceTier
	onExitArcade?: () => void
	onSelectTodoPlanet?: (todoId: string) => void
	className?: string
}

const EMPTY_STAR_ROLES: StarRole[] = []
const EMPTY_ANCHORED_POSITIONS: Record<string, { x: number; y: number }> = {}
const DEFAULT_STAGE_BOUNDS = { width: 920, height: 540 }

export default function SpaceArcadeCanvas(props: SpaceArcadeCanvasProps) {
	if (typeof document === 'undefined') {
		const bounds = props.initialBounds ?? DEFAULT_STAGE_BOUNDS
		const showPlanets = props.showPlanets ?? true
		const initialNodes = showPlanets
			? buildArcadePlanetNodes({
					todos: props.todos,
					starRoles: props.starRoles,
					anchoredPositions: props.anchoredPositions,
					bounds,
					themeId: props.themeId,
				})
			: []
		const tier = props.batteryTierOverride ?? 'active'
		const shipX = Math.round(props.initialShipPosition?.x ?? 160)
		const shipY = Math.round(props.initialShipPosition?.y ?? 260)
		const shipAngle = Math.round(
			props.initialShipPosition?.rotationDegrees ?? 0,
		)

		return (
			<div
				data-testid="space-arcade-canvas"
				data-arcade-active={String(props.active)}
				data-arcade-phase={
					props.transitionPhase ?? (props.active ? 'active' : 'inactive')
				}
				data-battery-tier={tier}
				data-planet-count={initialNodes.length}
				data-ship-x={shipX}
				data-ship-y={shipY}
				data-ship-angle={shipAngle}
				data-shots-fired={0}
				data-recoil-offset={0}
				className={`relative overflow-hidden ${
					props.transparentBackground
						? 'bg-transparent'
						: 'rounded-xl border border-white/10 bg-[#09090d]/95'
				} ${props.className ?? ''}`}
			/>
		)
	}

	return <SpaceArcadeInteractiveCanvas {...props} />
}

function SpaceArcadeInteractiveCanvas({
	active,
	todos,
	starRoles = EMPTY_STAR_ROLES,
	anchoredPositions = EMPTY_ANCHORED_POSITIONS,
	gutterPlanetAnchors = EMPTY_ANCHORED_POSITIONS,
	initialShipPosition,
	shipDockPosition,
	initialVelocity,
	shipLoadout,
	themeId: providedThemeId,
	transitionPhase: providedTransitionPhase,
	transitionProgress = 1,
	transparentBackground = false,
	showPlanets = true,
	initialBounds,
	batteryTierOverride,
	onExitArcade,
	onSelectTodoPlanet,
	className = '',
}: SpaceArcadeCanvasProps) {
	const { themeId: activeThemeId } = useStarPointsTheme()
	const { loadout: userLoadout } = useStarshipCustomization()
	const resolvedThemeId = providedThemeId ?? activeThemeId
	const resolvedLoadout = useMemo(
		() =>
			resolveShipLoadout(
				{
					...userLoadout,
					...shipLoadout,
				},
				resolvedThemeId,
			),
		[resolvedThemeId, shipLoadout, userLoadout],
	)

	const transitionPhase: ArcadeTransitionPhase =
		providedTransitionPhase ?? (active ? 'active' : 'inactive')
	const isInteractive =
		transitionPhase === 'entering' || transitionPhase === 'active'

	const containerRef = useRef<HTMLDivElement | null>(null)
	const [stageBounds, setStageBounds] = useState<{
		width: number
		height: number
	}>(() => ({
		width: Math.max(
			280,
			Math.round(initialBounds?.width ?? DEFAULT_STAGE_BOUNDS.width),
		),
		height: Math.max(
			260,
			Math.round(initialBounds?.height ?? DEFAULT_STAGE_BOUNDS.height),
		),
	}))

	useEffect(() => {
		const containerElement = containerRef.current
		if (!containerElement || typeof ResizeObserver === 'undefined') return

		const syncSize = () => {
			const rect = containerElement.getBoundingClientRect()
			const nextWidth = Math.round(rect.width)
			const nextHeight = Math.round(rect.height)
			if (nextWidth > 0 && nextHeight > 0) {
				setStageBounds(previous =>
					previous.width === nextWidth && previous.height === nextHeight
						? previous
						: { width: nextWidth, height: nextHeight },
				)
			}
		}

		syncSize()
		const resizeObserver = new ResizeObserver(syncSize)
		resizeObserver.observe(containerElement)

		return () => {
			resizeObserver.disconnect()
		}
	}, [])

	const { telemetry, thrusterFrame } = useBatteryTierTicker({
		isArcadeActive: active || transitionPhase !== 'inactive',
		tierOverride: batteryTierOverride,
	})

	const sectorNodes = useMemo(
		() =>
			showPlanets
				? buildArcadePlanetNodes({
						todos,
						starRoles,
						anchoredPositions,
						bounds: stageBounds,
						themeId: resolvedThemeId,
					})
				: [],
		[
			anchoredPositions,
			resolvedThemeId,
			showPlanets,
			stageBounds,
			starRoles,
			todos,
		],
	)

	const [shipState, setShipState] = useState<ArcadeShipState>(() => ({
		x:
			initialShipPosition?.x ??
			shipDockPosition?.x ??
			Math.round(stageBounds.width * 0.2),
		y:
			initialShipPosition?.y ??
			shipDockPosition?.y ??
			Math.round(stageBounds.height * 0.45),
		velocityX: initialVelocity?.vx ?? 0,
		velocityY: initialVelocity?.vy ?? 0,
		angleDegrees: initialShipPosition?.rotationDegrees ?? 0,
		recoilOffsetPx: 0,
		shotsFired: 0,
	}))
	const planetNodesRef = useRef<ArcadePlanetNode[]>(sectorNodes)
	const showPlanetsRef = useRef(showPlanets)
	const shipStateRef = useRef<ArcadeShipState>(shipState)
	const stageBoundsRef = useRef(stageBounds)
	const transitionPhaseRef = useRef<ArcadeTransitionPhase>(transitionPhase)
	const transitionProgressRef = useRef(transitionProgress)
	const exitShipOriginRef = useRef<{
		x: number
		y: number
		angleDegrees: number
	} | null>(null)
	const gutterPlanetAnchorsRef = useRef(gutterPlanetAnchors)
	const shipDockPositionRef = useRef<ViewportPoint>(
		shipDockPosition ?? {
			x: initialShipPosition?.x ?? 28,
			y: initialShipPosition?.y ?? 180,
		},
	)
	const steerTargetRef = useRef<ViewportPoint | null>(null)
	const activePointerIdRef = useRef<number | null>(null)
	const onSelectTodoPlanetRef = useRef(onSelectTodoPlanet)
	const projectilesRef = useRef<ArcadeProjectile[]>([])
	const [particlePool] = useState(() => createParticleRingPool())
	const controlsRef = useRef({
		thrustForward: false,
		turnLeft: false,
		turnRight: false,
	})
	const thrusterFrameRef = useRef(thrusterFrame)
	const resolvedLoadoutRef = useRef(resolvedLoadout)
	const canvasRef = useRef<HTMLCanvasElement | null>(null)

	useEffect(() => {
		planetNodesRef.current = sectorNodes
	}, [sectorNodes])

	useEffect(() => {
		showPlanetsRef.current = showPlanets
	}, [showPlanets])

	useEffect(() => {
		shipStateRef.current = shipState
	}, [shipState])

	useEffect(() => {
		stageBoundsRef.current = stageBounds
	}, [stageBounds])

	useEffect(() => {
		transitionPhaseRef.current = transitionPhase
		if (transitionPhase === 'exiting') {
			if (!exitShipOriginRef.current) {
				exitShipOriginRef.current = {
					x: shipStateRef.current.x,
					y: shipStateRef.current.y,
					angleDegrees: shipStateRef.current.angleDegrees,
				}
			}
		} else {
			exitShipOriginRef.current = null
		}
	}, [transitionPhase])

	useEffect(() => {
		transitionProgressRef.current = transitionProgress
	}, [transitionProgress])

	useEffect(() => {
		gutterPlanetAnchorsRef.current = gutterPlanetAnchors
	}, [gutterPlanetAnchors])

	useEffect(() => {
		shipDockPositionRef.current = shipDockPosition ?? {
			x: initialShipPosition?.x ?? 28,
			y: initialShipPosition?.y ?? 180,
		}
	}, [initialShipPosition?.x, initialShipPosition?.y, shipDockPosition])

	useEffect(() => {
		onSelectTodoPlanetRef.current = onSelectTodoPlanet
	}, [onSelectTodoPlanet])

	useEffect(() => {
		thrusterFrameRef.current = thrusterFrame
	}, [thrusterFrame])

	useEffect(() => {
		resolvedLoadoutRef.current = resolvedLoadout
	}, [resolvedLoadout])

	const resolveCanvasPoint = useCallback(
		(clientX: number, clientY: number): ViewportPoint | null => {
			const canvasElement = canvasRef.current
			if (!canvasElement) return null
			const rect = canvasElement.getBoundingClientRect()
			if (rect.width <= 0 || rect.height <= 0) return null
			return {
				x: ((clientX - rect.left) / rect.width) * canvasElement.width,
				y: ((clientY - rect.top) / rect.height) * canvasElement.height,
			}
		},
		[],
	)

	const triggerFireHardpoints = useCallback(() => {
		if (transitionPhaseRef.current === 'exiting') return
		const { projectiles, nextShipState } = spawnHardpointProjectiles(
			shipStateRef.current,
			resolvedLoadoutRef.current.palette.cockpitGlow,
		)
		const combined = [...projectilesRef.current, ...projectiles]
		projectilesRef.current =
			combined.length > 60 ? combined.slice(combined.length - 60) : combined
		shipStateRef.current = nextShipState
		setShipState(nextShipState)
	}, [])

	const triggerThrustStep = useCallback(
		(direction: 'thrust' | 'left' | 'right') => {
			if (transitionPhaseRef.current === 'exiting') return
			const stepped = stepShipPhysics(
				shipStateRef.current,
				{
					thrustForward: direction === 'thrust',
					turnLeft: direction === 'left',
					turnRight: direction === 'right',
				},
				0.06,
				stageBoundsRef.current,
			)
			shipStateRef.current = stepped
			setShipState(stepped)
		},
		[],
	)

	useEffect(() => {
		if (!isInteractive) {
			steerTargetRef.current = null
			activePointerIdRef.current = null
			projectilesRef.current = []
			controlsRef.current = {
				thrustForward: false,
				turnLeft: false,
				turnRight: false,
			}
		}
		if (transitionPhase === 'inactive') {
			particlePool.clear()
		}
	}, [isInteractive, particlePool, transitionPhase])

	useEffect(() => {
		if (!isInteractive || typeof window === 'undefined') return

		const handleWindowPointerMove = (event: PointerEvent) => {
			if (
				activePointerIdRef.current === null ||
				event.pointerId !== activePointerIdRef.current
			) {
				return
			}
			const point = resolveCanvasPoint(event.clientX, event.clientY)
			if (point) {
				steerTargetRef.current = point
			}
		}

		const handleWindowPointerEnd = (event: PointerEvent) => {
			if (
				activePointerIdRef.current === null ||
				event.pointerId !== activePointerIdRef.current
			) {
				return
			}
			activePointerIdRef.current = null
			steerTargetRef.current = null
		}

		window.addEventListener('pointermove', handleWindowPointerMove)
		window.addEventListener('pointerup', handleWindowPointerEnd)
		window.addEventListener('pointercancel', handleWindowPointerEnd)

		return () => {
			window.removeEventListener('pointermove', handleWindowPointerMove)
			window.removeEventListener('pointerup', handleWindowPointerEnd)
			window.removeEventListener('pointercancel', handleWindowPointerEnd)
		}
	}, [isInteractive, resolveCanvasPoint])

	useEffect(() => {
		if (!isInteractive || typeof window === 'undefined') return

		const clearAllActiveInputs = () => {
			activePointerIdRef.current = null
			steerTargetRef.current = null
			controlsRef.current = {
				thrustForward: false,
				turnLeft: false,
				turnRight: false,
			}
		}

		const handleKeyDown = (event: KeyboardEvent) => {
			if (isEditableKeyboardTarget(event.target)) {
				return
			}
			if (event.key === 'Escape') {
				event.preventDefault()
				onExitArcade?.()
				return
			}
			if (
				event.key === 'ArrowUp' ||
				event.key === 'ArrowDown' ||
				event.key === 'ArrowLeft' ||
				event.key === 'ArrowRight'
			) {
				event.preventDefault()
			}
			if (event.key === 'w' || event.key === 'W' || event.key === 'ArrowUp') {
				controlsRef.current.thrustForward = true
				if (!event.repeat) {
					triggerThrustStep('thrust')
				}
			}
			if (event.key === 'a' || event.key === 'A' || event.key === 'ArrowLeft') {
				controlsRef.current.turnLeft = true
				if (!event.repeat) {
					triggerThrustStep('left')
				}
			}
			if (
				event.key === 'd' ||
				event.key === 'D' ||
				event.key === 'ArrowRight'
			) {
				controlsRef.current.turnRight = true
				if (!event.repeat) {
					triggerThrustStep('right')
				}
			}
			if (event.key === ' ') {
				event.preventDefault()
				triggerFireHardpoints()
			}
		}

		const handleKeyUp = (event: KeyboardEvent) => {
			if (event.key === 'w' || event.key === 'W' || event.key === 'ArrowUp') {
				controlsRef.current.thrustForward = false
			}
			if (event.key === 'a' || event.key === 'A' || event.key === 'ArrowLeft') {
				controlsRef.current.turnLeft = false
			}
			if (
				event.key === 'd' ||
				event.key === 'D' ||
				event.key === 'ArrowRight'
			) {
				controlsRef.current.turnRight = false
			}
		}

		const handleVisibilityChange = () => {
			if (document.hidden) {
				clearAllActiveInputs()
			}
		}

		window.addEventListener('keydown', handleKeyDown)
		window.addEventListener('keyup', handleKeyUp)
		window.addEventListener('blur', clearAllActiveInputs)
		document.addEventListener('visibilitychange', handleVisibilityChange)
		return () => {
			window.removeEventListener('keydown', handleKeyDown)
			window.removeEventListener('keyup', handleKeyUp)
			window.removeEventListener('blur', clearAllActiveInputs)
			document.removeEventListener('visibilitychange', handleVisibilityChange)
		}
	}, [isInteractive, onExitArcade, triggerFireHardpoints, triggerThrustStep])

	const isArcadeMounted = transitionPhase !== 'inactive'

	useEffect(() => {
		if (!isArcadeMounted || typeof window === 'undefined') return
		if (telemetry.tier === 'idle') return

		let animationFrameIdentifier: number
		let lastTimestamp = performance.now()

		const frameLoop = (nowTimestamp: number) => {
			const deltaSeconds = Math.min(
				0.05,
				Math.max(0.001, (nowTimestamp - lastTimestamp) / 1000),
			)
			lastTimestamp = nowTimestamp

			const currentPhase = transitionPhaseRef.current
			const currentProgress = transitionProgressRef.current
			const currentBounds = stageBoundsRef.current
			const currentLoadout = resolvedLoadoutRef.current

			if (currentPhase === 'exiting' && !exitShipOriginRef.current) {
				exitShipOriginRef.current = {
					x: shipStateRef.current.x,
					y: shipStateRef.current.y,
					angleDegrees: shipStateRef.current.angleDegrees,
				}
			}

			if (currentPhase === 'entering' || currentPhase === 'active') {
				const previousShip = shipStateRef.current
				const hasKeyboardControls =
					controlsRef.current.thrustForward ||
					controlsRef.current.turnLeft ||
					controlsRef.current.turnRight
				const activeTarget = steerTargetRef.current

				const steppedShip = hasKeyboardControls
					? stepShipPhysics(
							previousShip,
							controlsRef.current,
							deltaSeconds,
							currentBounds,
						)
					: stepShipTowardTarget(
							previousShip,
							activeTarget,
							deltaSeconds,
							currentBounds,
						)
				shipStateRef.current = steppedShip

				const speed = Math.hypot(steppedShip.velocityX, steppedShip.velocityY)
				const isThrusting =
					controlsRef.current.thrustForward ||
					Boolean(activeTarget) ||
					speed > 40

				if (isThrusting && telemetry.tier === 'active') {
					const angleRad = (steppedShip.angleDegrees * Math.PI) / 180
					particlePool.spawn({
						x: steppedShip.x - Math.sin(angleRad) * 18,
						y: steppedShip.y + Math.cos(angleRad) * 18,
						velocityX: -Math.sin(angleRad) * 70 + (Math.random() - 0.5) * 24,
						velocityY: Math.cos(angleRad) * 70 + (Math.random() - 0.5) * 24,
						maxLife: 0.35,
						size: 2,
						color: currentLoadout.palette.thrusterPlume,
					})
				}

				if (projectilesRef.current.length > 0) {
					const movedProjectiles = projectilesRef.current
						.map(bolt => ({
							...bolt,
							x: bolt.x + bolt.velocityX * deltaSeconds,
							y: bolt.y + bolt.velocityY * deltaSeconds,
							remainingLifeSeconds: bolt.remainingLifeSeconds - deltaSeconds,
						}))
						.filter(bolt => bolt.remainingLifeSeconds > 0)

					if (showPlanetsRef.current && planetNodesRef.current.length > 0) {
						const collisionOutcome = detectProjectileCollisions(
							movedProjectiles,
							planetNodesRef.current,
						)
						projectilesRef.current = collisionOutcome.survivingProjectiles

						if (collisionOutcome.hitTodoIds.length > 0) {
							planetNodesRef.current = collisionOutcome.updatedPlanets
							onSelectTodoPlanetRef.current?.(collisionOutcome.hitTodoIds[0])
						}
					} else {
						projectilesRef.current = movedProjectiles
					}
				}

				const shipMoved =
					Math.round(steppedShip.x) !== Math.round(previousShip.x) ||
					Math.round(steppedShip.y) !== Math.round(previousShip.y) ||
					Math.round(steppedShip.angleDegrees) !==
						Math.round(previousShip.angleDegrees) ||
					steppedShip.recoilOffsetPx !== previousShip.recoilOffsetPx ||
					steppedShip.shotsFired !== previousShip.shotsFired

				if (shipMoved) {
					setShipState(steppedShip)
				}
			}

			particlePool.step(deltaSeconds)

			const canvasElement = canvasRef.current
			if (canvasElement) {
				const context = canvasElement.getContext('2d')
				if (context) {
					renderArcadeFrame({
						context,
						width: canvasElement.width,
						height: canvasElement.height,
						planetNodes: showPlanetsRef.current ? planetNodesRef.current : [],
						gutterPlanetAnchors: gutterPlanetAnchorsRef.current,
						phase: currentPhase,
						progress: currentProgress,
						shipState: shipStateRef.current,
						exitShipOrigin: exitShipOriginRef.current,
						shipDockPosition: shipDockPositionRef.current,
						steerTarget: steerTargetRef.current,
						projectiles: projectilesRef.current,
						particlePool,
						loadout: currentLoadout,
						thrusterFrame: thrusterFrameRef.current,
					})
				}
			}

			animationFrameIdentifier = requestAnimationFrame(frameLoop)
		}

		animationFrameIdentifier = requestAnimationFrame(frameLoop)
		return () => cancelAnimationFrame(animationFrameIdentifier)
	}, [isArcadeMounted, particlePool, telemetry.tier])

	const hudOpacity = computeHudOpacity({
		phase: transitionPhase,
		progress: transitionProgress,
	})

	return (
		<div
			ref={containerRef}
			data-testid="space-arcade-canvas"
			data-arcade-active={String(active)}
			data-arcade-phase={transitionPhase}
			data-battery-tier={telemetry.tier}
			data-planet-count={sectorNodes.length}
			data-ship-x={Math.round(shipState.x)}
			data-ship-y={Math.round(shipState.y)}
			data-ship-angle={Math.round(shipState.angleDegrees)}
			data-shots-fired={shipState.shotsFired}
			data-recoil-offset={Math.round(shipState.recoilOffsetPx)}
			className={`relative overflow-hidden ${
				transparentBackground
					? 'bg-transparent'
					: 'rounded-xl border border-white/10 bg-[#09090d]/95'
			} ${className}`}
		>
			<canvas
				ref={canvasRef}
				width={stageBounds.width}
				height={stageBounds.height}
				onPointerDown={event => {
					if (
						!isInteractive ||
						(event.pointerType === 'mouse' && event.button !== 0) ||
						(activePointerIdRef.current !== null &&
							activePointerIdRef.current !== event.pointerId)
					) {
						return
					}
					const point = resolveCanvasPoint(event.clientX, event.clientY)
					if (!point) return
					activePointerIdRef.current = event.pointerId
					steerTargetRef.current = point
				}}
				className="block h-full w-full cursor-crosshair touch-none select-none"
			/>
			{hudOpacity > 0 && onExitArcade && (
				<div
					data-testid="arcade-hud"
					style={{ opacity: hudOpacity }}
					onPointerDown={event => event.stopPropagation()}
					className="pointer-events-auto absolute top-4 right-4 z-10"
				>
					<button
						type="button"
						data-testid="arcade-exit-button"
						onClick={onExitArcade}
						className="rounded-full border border-white/15 bg-[#090b12]/75 px-3.5 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-white uppercase backdrop-blur-md transition hover:border-white/35 hover:bg-white/15 active:scale-95"
					>
						Exit
					</button>
				</div>
			)}
		</div>
	)
}

function renderArcadeFrame({
	context,
	width,
	height,
	planetNodes,
	gutterPlanetAnchors,
	phase,
	progress,
	shipState,
	exitShipOrigin,
	shipDockPosition,
	steerTarget,
	projectiles,
	particlePool,
	loadout,
	thrusterFrame,
}: {
	context: CanvasRenderingContext2D
	width: number
	height: number
	planetNodes: ArcadePlanetNode[]
	gutterPlanetAnchors: Record<string, ViewportPoint>
	phase: ArcadeTransitionPhase
	progress: number
	shipState: ArcadeShipState
	exitShipOrigin: { x: number; y: number; angleDegrees: number } | null
	shipDockPosition: ViewportPoint
	steerTarget: ViewportPoint | null
	projectiles: ArcadeProjectile[]
	particlePool: ReturnType<typeof createParticleRingPool>
	loadout: ShipLoadoutConfig
	thrusterFrame: number
}) {
	context.clearRect(0, 0, width, height)

	for (const node of planetNodes) {
		const baked = bakePlanetBitmap(node.spec, { enableDithering: true })
		const targetDiameter = node.radius * 2.1
		const pose = computeTransitionPlanetPose({
			anchor: gutterPlanetAnchors[node.todoId],
			sector: { x: node.x, y: node.y },
			sectorDiameter: targetDiameter,
			phase,
			progress,
		})

		if (pose.opacity <= 0.01) continue

		if (baked.canvas) {
			context.save()
			context.globalAlpha = pose.opacity
			context.imageSmoothingEnabled = false
			context.drawImage(
				baked.canvas,
				Math.round(pose.x - pose.diameter / 2),
				Math.round(pose.y - pose.diameter / 2),
				Math.round(pose.diameter),
				Math.round(pose.diameter),
			)
			context.restore()
		}

		if (pose.labelOpacity > 0.02) {
			context.save()
			context.globalAlpha = pose.labelOpacity * 0.85
			context.fillStyle = '#e2e8f0'
			context.font = '600 11px ui-monospace, SFMono-Regular, monospace'
			context.textAlign = 'center'
			const truncatedTitle =
				node.title.length > 22 ? `${node.title.slice(0, 20)}…` : node.title
			context.fillText(
				truncatedTitle,
				Math.round(pose.x),
				Math.round(pose.y + pose.diameter / 2 + 14),
			)
			context.restore()
		}
	}

	if (steerTarget && phase !== 'exiting') {
		const targetX = Math.round(steerTarget.x)
		const targetY = Math.round(steerTarget.y)
		context.save()
		context.fillStyle = loadout.palette.cockpitGlow
		context.globalAlpha = 0.75
		context.fillRect(targetX - 1, targetY - 7, 2, 3)
		context.fillRect(targetX - 1, targetY + 4, 2, 3)
		context.fillRect(targetX - 7, targetY - 1, 3, 2)
		context.fillRect(targetX + 4, targetY - 1, 3, 2)
		context.fillStyle = '#ffffff'
		context.globalAlpha = 0.9
		context.fillRect(targetX - 1, targetY - 1, 2, 2)
		context.restore()
	}

	for (const particle of particlePool.getParticles()) {
		if (!particle.active) continue
		context.save()
		context.fillStyle = particle.color
		context.globalAlpha = Math.max(
			0.15,
			particle.lifeRemaining / particle.maxLife,
		)
		const pixelSize = Math.max(2, Math.round(particle.size))
		context.fillRect(
			Math.round(particle.x - pixelSize / 2),
			Math.round(particle.y - pixelSize / 2),
			pixelSize,
			pixelSize,
		)
		context.restore()
	}

	for (const projectile of projectiles) {
		context.save()
		context.fillStyle = projectile.color
		const boltSize = Math.max(3, Math.round(projectile.radius * 1.4))
		context.fillRect(
			Math.round(projectile.x - boltSize / 2),
			Math.round(projectile.y - boltSize / 2),
			boltSize,
			boltSize,
		)
		context.fillStyle = '#ffffff'
		context.fillRect(
			Math.round(projectile.x - 1),
			Math.round(projectile.y - 1),
			2,
			2,
		)
		context.restore()
	}

	const visibleShipPose = (() => {
		if (phase === 'exiting') {
			const origin = exitShipOrigin ?? {
				x: shipState.x,
				y: shipState.y,
				angleDegrees: shipState.angleDegrees,
			}
			return computeTransitionShipReturnPose({
				from: origin,
				dock: shipDockPosition,
				progress,
			})
		}

		return {
			x: shipState.x,
			y: shipState.y,
			angleDegrees: shipState.angleDegrees,
			scale: 1,
		}
	})()

	const speed = Math.hypot(shipState.velocityX, shipState.velocityY)
	const showThruster =
		phase !== 'exiting' && (Boolean(steerTarget) || speed > 35)

	context.save()
	context.translate(
		Math.round(visibleShipPose.x),
		Math.round(visibleShipPose.y),
	)
	context.rotate((visibleShipPose.angleDegrees * Math.PI) / 180)
	context.scale(visibleShipPose.scale, visibleShipPose.scale)
	context.translate(-32, -32)
	paintModularShipToContext({
		context,
		loadout,
		recoilOffsetPx: phase === 'exiting' ? 0 : shipState.recoilOffsetPx,
		thrusterFrame,
		thrusterActive: showThruster,
	})
	context.restore()
}

function useBatteryTierTicker({
	isArcadeActive = false,
	batterySaverEnabled = false,
	tierOverride,
	idleThresholdMs = DEFAULT_IDLE_SLEEP_THRESHOLD_MS,
}: {
	isArcadeActive?: boolean
	batterySaverEnabled?: boolean
	tierOverride?: BatteryPerformanceTier
	idleThresholdMs?: number
} = {}): {
	telemetry: BatteryTickerTelemetry
	thrusterFrame: number
	wakeUp: () => void
} {
	const lastActivityTimestampRef = useRef<number>(0)
	const [idleMilliseconds, setIdleMilliseconds] = useState(0)
	const [thrusterFrame, setThrusterFrame] = useState(0)

	const safeIdleThresholdMs = Number.isFinite(idleThresholdMs)
		? Math.max(500, idleThresholdMs)
		: DEFAULT_IDLE_SLEEP_THRESHOLD_MS

	const computedTier =
		tierOverride ??
		determineBatteryTier({
			isArcadeActive,
			batterySaverEnabled,
			idleElapsedMs: idleMilliseconds,
			idleThresholdMs: safeIdleThresholdMs,
		})

	const wakeUp = useCallback(() => {
		lastActivityTimestampRef.current = Date.now()
		setIdleMilliseconds(0)
	}, [])

	const shouldTrackIdle =
		tierOverride === undefined && !batterySaverEnabled && !isArcadeActive

	useEffect(() => {
		if (typeof window === 'undefined' || !shouldTrackIdle) return
		lastActivityTimestampRef.current = Date.now()
		const handleUserActivity = () => {
			lastActivityTimestampRef.current = Date.now()
			setIdleMilliseconds(previous =>
				previous >= safeIdleThresholdMs ? 0 : previous,
			)
		}

		window.addEventListener('pointermove', handleUserActivity, {
			passive: true,
		})
		window.addEventListener('pointerdown', handleUserActivity, {
			passive: true,
		})
		window.addEventListener('wheel', handleUserActivity, { passive: true })
		window.addEventListener('keydown', handleUserActivity, { passive: true })

		const activityMonitor = window.setInterval(() => {
			const elapsed = Date.now() - lastActivityTimestampRef.current
			setIdleMilliseconds(previous => {
				const wasIdle = previous >= safeIdleThresholdMs
				const isNowIdle = elapsed >= safeIdleThresholdMs
				return wasIdle !== isNowIdle ? elapsed : previous
			})
		}, 250)

		return () => {
			window.removeEventListener('pointermove', handleUserActivity)
			window.removeEventListener('pointerdown', handleUserActivity)
			window.removeEventListener('wheel', handleUserActivity)
			window.removeEventListener('keydown', handleUserActivity)
			window.clearInterval(activityMonitor)
		}
	}, [safeIdleThresholdMs, shouldTrackIdle])

	useEffect(() => {
		if (typeof window === 'undefined') return
		const intervalMs = resolveTargetFrameIntervalMs(computedTier)
		if (intervalMs <= 0) {
			return
		}
		const tickerInterval = window.setInterval(
			() => {
				setThrusterFrame(previous => (previous + 1) % 3)
			},
			computedTier === 'battery_saver' ? 110 : 65,
		)
		return () => window.clearInterval(tickerInterval)
	}, [computedTier])

	const targetFps = resolveTargetFps(computedTier)

	return {
		telemetry: {
			tier: computedTier,
			targetFps,
			measuredFps: targetFps,
			idleMilliseconds,
			activeParticleCount:
				computedTier === 'active' ? (isArcadeActive ? 18 : 6) : 0,
			maxParticlePoolSize: MAX_PARTICLE_POOL_SIZE,
		},
		thrusterFrame,
		wakeUp,
	}
}
