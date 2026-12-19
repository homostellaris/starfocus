import React, { type Dispatch, type RefObject, type SetStateAction, useEffect, useRef, useState } from 'react'
import PlanetCanvas from '../../renderer/CelestialCanvas'
import Starship from '../../loadout/Starship'
import { useWindowSize } from './useWindowResize'
import type { Todo } from '../../db'
import {
	getStarPointsTheme,
	useStarPointsTheme,
} from '../../theme/starPointsThemes'
import useTodoContext, { type TodoPosition } from '../../todos/context'
import {
	TURNTABLE_ORBIT_STEP_COUNT,
	TURNTABLE_ORBIT_STEP_SECONDS,
	computeOrbitalState,
	computePlanetTransitionFrame,
	getPlanetTransitionDefinition,
} from './motion'
import Tracjectory from './Trajectory'
import { useStarshipActionSheet } from './useStarshipActionSheet'
import { useStarshipCustomization } from '../../loadout/customization'

interface ActiveMicroWarpState {
	fromY: number
	toY: number
	startOffsetX: number
	startOffsetY: number
	startedAtMilliseconds: number
	durationMilliseconds: number
}

const MICRO_WARP_DEFINITION = getPlanetTransitionDefinition('micro_warp')
const TURNTABLE_ORBIT_CYCLE_SECONDS =
	TURNTABLE_ORBIT_STEP_COUNT * TURNTABLE_ORBIT_STEP_SECONDS

const EMPTY_JOURNEY_TODOS: Array<
	Pick<Todo, 'id' | 'title' | 'starPoints' | 'starRole'>
> = []

function areTodoPositionsEqual(
	left: Record<string, number>,
	right: Record<string, number>,
): boolean {
	const leftKeys = Object.keys(left)
	const rightKeys = Object.keys(right)
	if (leftKeys.length !== rightKeys.length) return false
	for (const key of leftKeys) {
		if (left[key] !== right[key]) return false
	}
	return true
}

export const Journey = ({
	commonAncestor,
	onLaunchArcade,
	todos = EMPTY_JOURNEY_TODOS,
	activeTodoId,
	hideStarship = false,
}: {
	commonAncestor: RefObject<HTMLElement | null>
	onLaunchArcade?: (initialVelocity?: { vx: number; vy: number }) => void
	todos?: Array<Pick<Todo, 'id' | 'title' | 'starPoints' | 'starRole'>>
	activeTodoId?: string
	hideStarship?: boolean
}) => {
	const { themeId } = useStarPointsTheme()
	const { stagingMode } = useStarshipCustomization()
	const [presentStarshipActionSheet, dismissStarshipActionSheet] =
		useStarshipActionSheet()
	const journeyContainer = useRef<HTMLDivElement>(null)
	const [todoPositions, setTodoPositions] = useState<Record<string, number>>({})
	const [elapsedSeconds, setElapsedSeconds] = useState(0)
	const [isLandscape, setIsLandscape] = useState(false)

	useEffect(() => {
		if (typeof window === 'undefined') return

		const updateOrientation = () => {
			setIsLandscape(window.innerWidth >= 840)
		}
		updateOrientation()
		window.addEventListener('resize', updateOrientation)

		return () => {
			window.removeEventListener('resize', updateOrientation)
		}
	}, [])

	const {
		nextTodo: {
			position: [nextTodoPosition],
		},
	} = useTodoContext()
	const starship = useRef<HTMLDivElement>(null)
	const [fallbackStarshipY] = useStarshipYPosition(
		starship,
		nextTodoPosition,
		commonAncestor,
	)

	useEffect(() => {
		if (typeof window === 'undefined') return

		const updatePositions = () => {
			if (!journeyContainer.current) return
			const containerRect = journeyContainer.current.getBoundingClientRect()
			const calculatedPositions: Record<string, number> = {}

			todos.forEach(todo => {
				const itemElement = document.getElementById(`todo-${todo.id}`)
				if (itemElement) {
					const itemRect = itemElement.getBoundingClientRect()
					const itemCenterY =
						itemRect.top - containerRect.top + itemRect.height / 2
					calculatedPositions[todo.id] = itemCenterY - 28
				}
			})

			todoPositionsRef.current = calculatedPositions
			setTodoPositions(previousPositions =>
				areTodoPositionsEqual(previousPositions, calculatedPositions)
					? previousPositions
					: calculatedPositions,
			)
		}

		updatePositions()
		const animationFrameIdentifier = requestAnimationFrame(updatePositions)
		const timerIdentifier = setTimeout(updatePositions, 150)
		window.addEventListener('resize', updatePositions)

		return () => {
			cancelAnimationFrame(animationFrameIdentifier)
			clearTimeout(timerIdentifier)
			window.removeEventListener('resize', updatePositions)
		}
	}, [todos])

	const starshipY =
		activeTodoId && todoPositions[activeTodoId] !== undefined
			? todoPositions[activeTodoId]
			: fallbackStarshipY

	const [activeWarp, setActiveWarp] = useState<ActiveMicroWarpState | null>(
		null,
	)
	const [warpProgress, setWarpProgress] = useState(0)
	const previousActiveAnchorRef = useRef<{
		todoId: string | undefined
		y: number
	}>({
		todoId: activeTodoId,
		y: starshipY,
	})
	const activeWarpRef = useRef<ActiveMicroWarpState | null>(null)
	const pendingWarpFrameRef = useRef<number>(0)
	const pendingWarpStartRef = useRef<{
		fromY: number
		startOffsetX: number
		startOffsetY: number
	} | null>(null)
	const latestOrbitalOffsetRef = useRef({ offsetX: 0, offsetY: 0 })
	const todoPositionsRef = useRef(todoPositions)
	const continuousOrbitOffsetRef = useRef(0)

	const isOrbitingActiveTodo =
		activeTodoId !== undefined && todoPositions[activeTodoId] !== undefined
	const isStaticStagingMode =
		stagingMode === 'lagrange_parking' || stagingMode === 'dual_staging'
	const isWarping = activeWarp !== null

	useEffect(() => {
		if (hideStarship) {
			void dismissStarshipActionSheet()
		}
	}, [dismissStarshipActionSheet, hideStarship])

	useEffect(() => {
		return () => {
			if (pendingWarpFrameRef.current && typeof window !== 'undefined') {
				cancelAnimationFrame(pendingWarpFrameRef.current)
				pendingWarpFrameRef.current = 0
			}
		}
	}, [])

	useEffect(() => {
		activeWarpRef.current = activeWarp
	}, [activeWarp])

	useEffect(() => {
		if (typeof window === 'undefined') return

		const cancelPendingWarpFrame = () => {
			if (pendingWarpFrameRef.current) {
				cancelAnimationFrame(pendingWarpFrameRef.current)
				pendingWarpFrameRef.current = 0
			}
			pendingWarpStartRef.current = null
		}

		const scheduleWarpClearIfActive = () => {
			if (!activeWarpRef.current) return
			pendingWarpFrameRef.current = requestAnimationFrame(() => {
				pendingWarpFrameRef.current = 0
				setActiveWarp(null)
				setWarpProgress(0)
			})
		}

		if (activeTodoId === undefined) {
			cancelPendingWarpFrame()
			previousActiveAnchorRef.current = { todoId: undefined, y: 0 }
			scheduleWarpClearIfActive()
			return
		}

		const nextActiveY =
			todoPositions[activeTodoId] ?? todoPositionsRef.current[activeTodoId]
		if (nextActiveY === undefined) {
			return
		}

		const previousAnchor = previousActiveAnchorRef.current

		if (
			previousAnchor.todoId === undefined ||
			previousAnchor.todoId === activeTodoId
		) {
			previousActiveAnchorRef.current = {
				todoId: activeTodoId,
				y: nextActiveY,
			}
			return
		}

		const previousTodoStillInJourney = todos.some(
			todo => todo.id === previousAnchor.todoId,
		)
		const existingWarp = activeWarpRef.current
		const pendingWarpStart = pendingWarpStartRef.current
		const nowMilliseconds = performance.now()

		let startY = previousAnchor.y
		let startOffsetX = latestOrbitalOffsetRef.current.offsetX
		let startOffsetY = latestOrbitalOffsetRef.current.offsetY

		if (pendingWarpStart) {
			startY = pendingWarpStart.fromY
			startOffsetX = pendingWarpStart.startOffsetX
			startOffsetY = pendingWarpStart.startOffsetY
		} else if (existingWarp) {
			const liveRatio = Math.max(
				0,
				Math.min(
					1,
					(nowMilliseconds - existingWarp.startedAtMilliseconds) /
						existingWarp.durationMilliseconds,
				),
			)
			const liveFrame = computePlanetTransitionFrame({
				mode: 'micro_warp',
				progress: liveRatio,
				fromY: existingWarp.fromY,
				toY: existingWarp.toY,
				startOffsetX: existingWarp.startOffsetX,
				startOffsetY: existingWarp.startOffsetY,
				includeHarvest: false,
			})
			startY = liveFrame.y
			startOffsetX = liveFrame.x
			startOffsetY = 0
		}

		previousActiveAnchorRef.current = {
			todoId: activeTodoId,
			y: nextActiveY,
		}

		cancelPendingWarpFrame()

		if (!previousTodoStillInJourney || Math.abs(nextActiveY - startY) <= 4) {
			scheduleWarpClearIfActive()
			return
		}

		pendingWarpStartRef.current = {
			fromY: startY,
			startOffsetX,
			startOffsetY,
		}
		pendingWarpFrameRef.current = requestAnimationFrame(() => {
			pendingWarpFrameRef.current = 0
			pendingWarpStartRef.current = null
			setWarpProgress(0.001)
			setActiveWarp({
				fromY: startY,
				toY: nextActiveY,
				startOffsetX,
				startOffsetY,
				startedAtMilliseconds: performance.now(),
				durationMilliseconds: MICRO_WARP_DEFINITION.durationMilliseconds,
			})
		})
	}, [activeTodoId, todoPositions, todos])

	useEffect(() => {
		if (!activeWarp) return

		let animationFrameIdentifier: number

		const stepWarp = (nowMilliseconds: number) => {
			const rawProgress =
				(nowMilliseconds - activeWarp.startedAtMilliseconds) /
				activeWarp.durationMilliseconds

			if (rawProgress >= 1) {
				setActiveWarp(null)
				setWarpProgress(0)
				return
			}

			setWarpProgress(Math.max(0, rawProgress))
			animationFrameIdentifier = requestAnimationFrame(stepWarp)
		}

		animationFrameIdentifier = requestAnimationFrame(stepWarp)
		return () => {
			cancelAnimationFrame(animationFrameIdentifier)
		}
	}, [activeWarp])

	useEffect(() => {
		if (
			typeof window === 'undefined' ||
			!isOrbitingActiveTodo ||
			isStaticStagingMode ||
			isWarping ||
			hideStarship
		) {
			return
		}

		if (stagingMode === 'turntable_orbit') {
			const stepMilliseconds = Math.round(TURNTABLE_ORBIT_STEP_SECONDS * 1000)
			const intervalIdentifier = window.setInterval(() => {
				if (!document.hidden) {
					setElapsedSeconds(
						previous =>
							(previous + TURNTABLE_ORBIT_STEP_SECONDS) %
							TURNTABLE_ORBIT_CYCLE_SECONDS,
					)
				}
			}, stepMilliseconds)

			return () => {
				window.clearInterval(intervalIdentifier)
			}
		}

		let animationFrameIdentifier: number
		const startTime = performance.now()
		const initialOffset = continuousOrbitOffsetRef.current

		const tick = (currentTime: number) => {
			if (!document.hidden) {
				const nextElapsed = initialOffset + (currentTime - startTime) / 1000
				continuousOrbitOffsetRef.current = nextElapsed
				setElapsedSeconds(nextElapsed)
			}
			animationFrameIdentifier = requestAnimationFrame(tick)
		}
		animationFrameIdentifier = requestAnimationFrame(tick)

		return () => {
			cancelAnimationFrame(animationFrameIdentifier)
		}
	}, [
		isOrbitingActiveTodo,
		isStaticStagingMode,
		isWarping,
		hideStarship,
		stagingMode,
	])

	const orbitalState = computeOrbitalState({
		mode: isOrbitingActiveTodo ? stagingMode : 'lagrange_parking',
		elapsedSeconds,
		isLandscape,
		isDragging: !isOrbitingActiveTodo,
	})

	useEffect(() => {
		latestOrbitalOffsetRef.current = {
			offsetX: orbitalState.offsetX,
			offsetY: orbitalState.offsetY,
		}
	}, [orbitalState.offsetX, orbitalState.offsetY])

	const liveWarpDestinationY =
		activeWarp && activeTodoId !== undefined && todoPositions[activeTodoId] !== undefined
			? todoPositions[activeTodoId]
			: activeWarp?.toY

	const warpFrame =
		activeWarp &&
		activeTodoId !== undefined &&
		!hideStarship &&
		liveWarpDestinationY !== undefined
			? computePlanetTransitionFrame({
					mode: 'micro_warp',
					progress: warpProgress,
					fromY: activeWarp.fromY,
					toY: liveWarpDestinationY,
					startOffsetX: activeWarp.startOffsetX,
					startOffsetY: activeWarp.startOffsetY,
					includeHarvest: false,
				})
			: null

	const activeTheme = getStarPointsTheme(themeId)
	const warpBeamColor = activeTheme.shipPalette.cockpitGlow
	const shipTranslateX = warpFrame ? warpFrame.x : orbitalState.offsetX
	const shipTranslateY = warpFrame
		? warpFrame.y
		: starshipY + orbitalState.offsetY
	const shipScaleX = warpFrame ? warpFrame.scale : orbitalState.scale
	const shipScaleY = warpFrame
		? warpFrame.scale * warpFrame.scaleY
		: orbitalState.scale
	const shipOpacity = warpFrame ? warpFrame.opacity : orbitalState.opacity
	const shipFlashIntensity = warpFrame ? warpFrame.flashIntensity : 0
	const shipIsBehind = warpFrame
		? warpFrame.isBehindPlanet
		: orbitalState.isBehind

	const maxTodoPosition = Object.values(todoPositions).reduce(
		(maximum, position) => Math.max(maximum, position),
		0,
	)

	return (
		<div
			ref={journeyContainer}
			className="relative h-full min-h-full min-w-[56px]"
			style={{
				minHeight: maxTodoPosition > 0 ? `${maxTodoPosition + 140}px` : '100%',
			}}
		>
			<Tracjectory
				className="absolute top-0 bottom-0 right-[27px] z-0 min-h-full"
				currentPosition={shipTranslateY}
			/>
			{warpFrame?.warpBeam && (
				<div
					data-testid="journey-warp-beam"
					className="pointer-events-none absolute right-[28px] z-[8] translate-x-1/2"
					style={{
						top: `${warpFrame.warpBeam.topY + 28}px`,
						height: `${warpFrame.warpBeam.height}px`,
						width: `${warpFrame.warpBeam.widthPixels}px`,
						opacity: warpFrame.warpBeam.opacity,
						backgroundColor: warpBeamColor,
						boxShadow: `0 0 0 1px ${activeTheme.shipPalette.accentStripe}`,
					}}
					aria-hidden="true"
				>
					<div className="mx-auto h-full w-[1px] bg-white" />
				</div>
			)}
			{warpFrame?.arrivalRing && (
				<div
					data-testid="journey-arrival-ring"
					className="pointer-events-none absolute right-[28px] z-[9] translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed"
					style={{
						top: `${warpFrame.arrivalRing.centerY + 28}px`,
						width: `${warpFrame.arrivalRing.radiusPixels * 2}px`,
						height: `${warpFrame.arrivalRing.radiusPixels * 2}px`,
						borderColor: warpBeamColor,
						opacity: warpFrame.arrivalRing.opacity,
					}}
					aria-hidden="true"
				/>
			)}
			{todos.map(todo => {
				const position = todoPositions[todo.id]
				if (position === undefined) return null
				const isActiveTodo = todo.id === activeTodoId

				return (
					<div
						key={todo.id}
						data-testid={`gutter-celestial-body-${todo.id}`}
						data-todo-id={todo.id}
						className="pointer-events-none absolute right-0 z-[2] flex h-[56px] w-[56px] items-center justify-center transition-transform duration-500 ease-in-out"
						style={{
							transform: `translateY(${position}px)`,
						}}
					>
						<PlanetCanvas
							size={isActiveTodo && stagingMode === 'turntable_orbit' ? 32 : 36}
							themeId={themeId}
							enableAtmosphereGlow={false}
							todo={{
								id: todo.id,
								title: todo.title,
								starPoints: todo.starPoints,
								starRole: todo.starRole,
							}}
						/>
					</div>
				)
			})}
			<div
				id="starship"
				data-testid="home-starship"
				data-orbit-behind={String(orbitalState.isBehind)}
				data-flight-staging={stagingMode}
				title="Tap for ship options & Arcade Mode (double-tap or press G for Arcade Mode)"
				onClick={() => {
					presentStarshipActionSheet({
						onLaunchArcade: onLaunchArcade ? () => onLaunchArcade() : undefined,
					})
				}}
				onDoubleClick={() => {
					void dismissStarshipActionSheet()
					onLaunchArcade?.()
				}}
				onDragStart={event => event.preventDefault()}
				className={`absolute right-0 h-[56px] w-[56px] cursor-pointer touch-none select-none ${
					warpFrame || orbitalState.isStopFrame
						? ''
						: 'transition-transform duration-500 ease-out'
				} ${shipIsBehind ? 'z-0' : 'z-10'}`}
				style={{
					transform: `translate(${shipTranslateX}px, ${shipTranslateY}px)`,
					opacity: hideStarship ? 0 : shipOpacity,
				}}
			>
				<div
					className="starship-idle-glow relative flex h-full w-full items-center justify-center pointer-events-none"
					style={{
						transform: `scale(${shipScaleX}, ${shipScaleY})`,
						transition:
							warpFrame || orbitalState.isStopFrame
								? 'none'
								: 'transform 100ms ease-out',
						filter:
							shipFlashIntensity > 0
								? `brightness(${1 + shipFlashIntensity * 1.6}) contrast(${1 + shipFlashIntensity * 0.4})`
								: undefined,
					}}
				>
					<Starship
						rotationDegrees={
							warpFrame
								? warpFrame.rotationDegrees
								: orbitalState.headingDegrees
						}
						turntableYawDegrees={
							warpFrame
								? warpFrame.turntableYawDegrees
								: orbitalState.turntableYawDegrees
						}
						turntablePitchDegrees={
							warpFrame ? warpFrame.turntablePitchDegrees : undefined
						}
						thrusterFrame={
							warpFrame
								? warpFrame.thrusterFrame
								: (orbitalState.stopFrameIndex ?? 0) % 3
						}
						thrusterActive={warpFrame ? warpFrame.thrusterActive : true}
						ref={starship}
					/>
					{!warpFrame && orbitalState.turntableYawDegrees === undefined && (
						<>
							<span
								className="pointer-events-none absolute top-[20px] left-[13px] h-[2px] w-[2px] rounded-full bg-red-400 nav-strobe-port"
								aria-hidden="true"
							/>
							<span
								className="pointer-events-none absolute top-[20px] right-[13px] h-[2px] w-[2px] rounded-full bg-emerald-400 nav-strobe-starboard"
								aria-hidden="true"
							/>
						</>
					)}
				</div>
			</div>
		</div>
	)
}

function useStarshipYPosition(
	starship: RefObject<HTMLElement | null>,
	nextTodoPosition: TodoPosition,
	commonAncestor: RefObject<HTMLElement | null>,
): [number, Dispatch<SetStateAction<number>>] {
	console.debug('Starship position render')
	const size = useWindowSize()
	const [starshipY, setStarshipY] = useState<number>(0)

	// TODO: This causes it to render a second time when a todo completion changes the scroll height. But maybe that doesn't matter and maybe we can move the starship into its own component hierarchy so it doesn't re-render other things unnecessarily.
	useEffect(() => {
		console.debug('Starship position effect')
		if (
			starship.current === null ||
			nextTodoPosition === null ||
			commonAncestor.current === null
		)
			// eslint-disable-next-line react-hooks/set-state-in-effect -- Derived from DOM measurements
			return setStarshipY(0)

		const starshipEl = starship.current
		const commonAncestorEl = commonAncestor.current
		const commonAncestorRect = commonAncestorEl.getBoundingClientRect()
		const todoDistanceFromCommonAncestor = nextTodoPosition.top
		const starshipHeightAdjustment =
			(nextTodoPosition.height - starshipEl.offsetHeight) / 2
		const additionalOffset = 32 // Hack to accommodate the 'load more' buttons, should calculate properly based on common ancestor.

		const y =
			todoDistanceFromCommonAncestor +
			starshipHeightAdjustment +
			additionalOffset
		console.debug(`Setting startship Y to ${y}`, {
			commonAncestorRect,
			nextTodoPosition,
			todoDistanceFromCommonAncestor,
			starshipHeightAdjustment,
		})
		setStarshipY(y)
	}, [commonAncestor, nextTodoPosition, size, starship])

	return [starshipY, setStarshipY]
}
