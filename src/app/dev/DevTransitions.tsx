import { IonContent, IonPage } from '@ionic/react'
import React, {
	forwardRef,
	useEffect,
	useImperativeHandle,
	useRef,
	useState,
} from 'react'
import ErrorBoundary from '../ErrorBoundary'
import ModularStarship from '../renderer/StarshipCanvas'
import PlanetAsset from '../renderer/CelestialCanvas'
import {
	SHIP_ARCHETYPE_IDS,
	SHIP_SOCKET_MANIFESTS,
} from '../renderer/ships'
import type { ShipArchetypeId } from '../renderer/ships'
import { Header } from '../shared/Header'
import { PixelStarfieldBackdrop } from '../renderer/StarfieldBackdrop'
import {
	TURNTABLE_ORBIT_STEP_COUNT,
	TURNTABLE_ORBIT_STEP_SECONDS,
	computeOrbitalState,
} from '../home/journey/motion'
import {
	PLANET_TRANSITION_MODES,
	type PlanetTransitionMode,
	computePlanetTransitionFrame,
	getPlanetTransitionDefinition,
} from '../home/journey/motion'
import { useStarshipCustomization } from '../loadout/customization'
import {
	STAR_POINTS_THEME_IDS,
	type StarPointsThemeId,
	getStarPointsTheme,
	useStarPointsTheme,
} from '../theme/starPointsThemes'

interface StudyTodo {
	id: string
	title: string
	starPoints: number
}

interface ActiveTransitionState {
	fromY: number
	toY: number
	startOffsetX: number
	startOffsetY: number
	startYawDegrees: number
	harvestColor: string
	startedAtMilliseconds: number
	durationMilliseconds: number
}

interface TransitionLaneHandle {
	stepNext: () => void
	reset: () => void
}

const STUDY_TODOS: StudyTodo[] = [
	{ id: 'orbit-1', title: 'Review navigation charts', starPoints: 1 },
	{ id: 'orbit-2', title: 'Calibrate thruster manifold', starPoints: 2 },
	{ id: 'orbit-3', title: 'Survey habitable moon', starPoints: 3 },
	{ id: 'orbit-4', title: 'Stabilize ring relay beacon', starPoints: 5 },
	{ id: 'orbit-5', title: 'Harvest solar corona data', starPoints: 8 },
]

const ROW_HEIGHT_PIXELS = 64
const ROW_CENTER_OFFSET_PIXELS = 4
const TURNTABLE_ORBIT_CYCLE_SECONDS =
	TURNTABLE_ORBIT_STEP_COUNT * TURNTABLE_ORBIT_STEP_SECONDS

export default function DevTransitions() {
	const { themeId: activeThemeId } = useStarPointsTheme()
	const { loadout: activeLoadout } = useStarshipCustomization()
	const [selectedShipId, setSelectedShipId] = useState<ShipArchetypeId>(
		activeLoadout.hullArchetype ?? 'interceptor_vanguard_mk1',
	)
	const [selectedThemeId, setSelectedThemeId] =
		useState<StarPointsThemeId>(activeThemeId)
	const [enableChartedFeedback, setEnableChartedFeedback] = useState(true)
	const laneHandlesRef = useRef<
		Partial<Record<PlanetTransitionMode, TransitionLaneHandle | null>>
	>({})
	const rapidTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([])

	useEffect(() => {
		return () => {
			rapidTimersRef.current.forEach(timer => clearTimeout(timer))
		}
	}, [])

	const clearRapidTimers = () => {
		rapidTimersRef.current.forEach(timer => clearTimeout(timer))
		rapidTimersRef.current = []
	}

	const stepAllLanes = () => {
		for (const modeDefinition of PLANET_TRANSITION_MODES) {
			laneHandlesRef.current[modeDefinition.id]?.stepNext()
		}
	}

	const handleGlobalCompleteNext = () => {
		clearRapidTimers()
		stepAllLanes()
	}

	const handleGlobalRapidBurst = () => {
		clearRapidTimers()
		stepAllLanes()
		rapidTimersRef.current = [
			setTimeout(stepAllLanes, 220),
			setTimeout(stepAllLanes, 440),
		]
	}

	const handleGlobalReset = () => {
		clearRapidTimers()
		for (const modeDefinition of PLANET_TRANSITION_MODES) {
			laneHandlesRef.current[modeDefinition.id]?.reset()
		}
	}

	return (
		<IonPage
			id="dev-transitions-page"
			data-testid="dev-transitions-page"
			className="bg-[#09090d]"
		>
			<PixelStarfieldBackdrop />
			<Header
				title="Transitions"
				backHref="/home"
				hideActions
			/>
			<IonContent className="relative z-[1] [--background:transparent]">
				<div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 pt-4 pb-16">
					<section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d101b]/90 px-4 py-3 backdrop-blur-sm">
						<div className="flex flex-wrap items-center gap-2">
							<button
								type="button"
								data-testid="transitions-complete-all"
								onClick={handleGlobalCompleteNext}
								className="rounded-lg bg-white px-3.5 py-2 font-mono text-xs font-semibold tracking-wider text-neutral-950 uppercase transition hover:bg-neutral-200 active:scale-[0.98]"
							>
								Complete Next
							</button>
							<button
								type="button"
								data-testid="transitions-rapid-burst"
								onClick={handleGlobalRapidBurst}
								className="rounded-lg border border-white/20 bg-white/[0.06] px-3 py-2 font-mono text-xs font-semibold tracking-wider text-white uppercase transition hover:bg-white/[0.12] active:scale-[0.98]"
							>
								Rapid ×3
							</button>
							<button
								type="button"
								data-testid="transitions-reset-all"
								onClick={handleGlobalReset}
								className="rounded-lg border border-white/10 bg-transparent px-3 py-2 font-mono text-xs font-semibold tracking-wider text-neutral-300 uppercase transition hover:border-white/25 hover:text-white"
							>
								Reset
							</button>
						</div>

						<div className="flex flex-wrap items-center gap-2.5">
							<button
								type="button"
								role="switch"
								aria-checked={enableChartedFeedback}
								data-testid="transitions-charted-toggle"
								onClick={() => setEnableChartedFeedback(previous => !previous)}
								className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider uppercase transition ${
									enableChartedFeedback
										? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
										: 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
								}`}
							>
								Charted FX: {enableChartedFeedback ? 'ON' : 'OFF'}
							</button>

							<select
								aria-label="Starship model"
								data-testid="transitions-ship-select"
								value={selectedShipId}
								onChange={event =>
									setSelectedShipId(event.target.value as ShipArchetypeId)
								}
								className="rounded-lg border border-white/15 bg-[#121626] px-2.5 py-1.5 text-xs font-medium text-white outline-none focus:border-white/40"
							>
								{SHIP_ARCHETYPE_IDS.map(shipIdentifier => (
									<option
										key={shipIdentifier}
										value={shipIdentifier}
									>
										{SHIP_SOCKET_MANIFESTS[shipIdentifier].name}
									</option>
								))}
							</select>

							<select
								aria-label="Theme palette"
								data-testid="transitions-theme-select"
								value={selectedThemeId}
								onChange={event =>
									setSelectedThemeId(event.target.value as StarPointsThemeId)
								}
								className="rounded-lg border border-white/15 bg-[#121626] px-2.5 py-1.5 text-xs font-medium text-white outline-none focus:border-white/40"
							>
								{STAR_POINTS_THEME_IDS.map(themeIdentifier => (
									<option
										key={themeIdentifier}
										value={themeIdentifier}
									>
										{getStarPointsTheme(themeIdentifier).name}
									</option>
								))}
							</select>
						</div>
					</section>

					<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
						{PLANET_TRANSITION_MODES.map(modeDefinition => (
							<TransitionStudyLane
								key={modeDefinition.id}
								ref={handle => {
									laneHandlesRef.current[modeDefinition.id] = handle
								}}
								mode={modeDefinition.id}
								shipId={selectedShipId}
								themeId={selectedThemeId}
								enableChartedFeedback={enableChartedFeedback}
							/>
						))}
					</div>
				</div>
			</IonContent>
		</IonPage>
	)
}

const TransitionStudyLane = forwardRef<
	TransitionLaneHandle,
	{
		mode: PlanetTransitionMode
		shipId: ShipArchetypeId
		themeId: StarPointsThemeId
		enableChartedFeedback: boolean
	}
>(function TransitionStudyLane(
	{ mode, shipId, themeId, enableChartedFeedback },
	ref,
) {
	const definition = getPlanetTransitionDefinition(mode)
	const activeTheme = getStarPointsTheme(themeId)
	const [activeIndex, setActiveIndex] = useState(0)
	const [completedIds, setCompletedIds] = useState<string[]>([])
	const [orbitElapsedSeconds, setOrbitElapsedSeconds] = useState(0)
	const [activeTransition, setActiveTransition] =
		useState<ActiveTransitionState | null>(null)
	const [transitionProgress, setTransitionProgress] = useState(0)

	const isTransitioning = activeTransition !== null

	useEffect(() => {
		if (isTransitioning) return

		const stepMilliseconds = Math.round(TURNTABLE_ORBIT_STEP_SECONDS * 1000)
		const intervalIdentifier = window.setInterval(() => {
			if (!document.hidden) {
				setOrbitElapsedSeconds(
					previous =>
						(previous + TURNTABLE_ORBIT_STEP_SECONDS) %
						TURNTABLE_ORBIT_CYCLE_SECONDS,
				)
			}
		}, stepMilliseconds)

		return () => window.clearInterval(intervalIdentifier)
	}, [isTransitioning])

	useEffect(() => {
		if (!activeTransition) return

		let animationFrameIdentifier: number

		const stepTransition = (nowMilliseconds: number) => {
			const rawProgress =
				(nowMilliseconds - activeTransition.startedAtMilliseconds) /
				activeTransition.durationMilliseconds

			if (rawProgress >= 1) {
				setActiveTransition(null)
				setTransitionProgress(0)
				return
			}

			setTransitionProgress(Math.max(0, rawProgress))
			animationFrameIdentifier = requestAnimationFrame(stepTransition)
		}

		animationFrameIdentifier = requestAnimationFrame(stepTransition)
		return () => cancelAnimationFrame(animationFrameIdentifier)
	}, [activeTransition])

	const orbitalState = computeOrbitalState({
		mode: 'turntable_orbit',
		elapsedSeconds: orbitElapsedSeconds,
		isLandscape: false,
	})

	const triggerTransitionToIndex = (
		nextIndex: number,
		completedTodo?: StudyTodo,
	) => {
		const nextY = computeRowTopY(nextIndex)
		const nowMilliseconds = performance.now()

		let startY = computeRowTopY(activeIndex)
		let startOffsetX = orbitalState.offsetX
		let startOffsetY = orbitalState.offsetY
		let startYawDegrees = orbitalState.turntableYawDegrees ?? 0

		if (activeTransition) {
			const elapsedRatio = Math.max(
				0,
				Math.min(
					1,
					(nowMilliseconds - activeTransition.startedAtMilliseconds) /
						activeTransition.durationMilliseconds,
				),
			)
			const liveFrame = computePlanetTransitionFrame({
				mode,
				progress: elapsedRatio,
				fromY: activeTransition.fromY,
				toY: activeTransition.toY,
				startOffsetX: activeTransition.startOffsetX,
				startOffsetY: activeTransition.startOffsetY,
				startYawDegrees: activeTransition.startYawDegrees,
				includeHarvest: enableChartedFeedback,
			})
			startY = liveFrame.y
			startOffsetX = liveFrame.x
			startOffsetY = 0
			startYawDegrees = liveFrame.turntableYawDegrees
		}

		const harvestTier =
			(completedTodo?.starPoints as 1 | 2 | 3 | 5 | 8 | 13) ?? 3
		const harvestColor =
			activeTheme.starColors[harvestTier] ??
			activeTheme.shipPalette.accentStripe

		setTransitionProgress(0.001)
		setActiveTransition({
			fromY: startY,
			toY: nextY,
			startOffsetX,
			startOffsetY,
			startYawDegrees,
			harvestColor,
			startedAtMilliseconds: nowMilliseconds,
			durationMilliseconds: definition.durationMilliseconds,
		})
	}

	const completeTodoAtIndex = (indexToComplete: number) => {
		const todoToComplete = STUDY_TODOS[indexToComplete]
		if (!todoToComplete) return

		const nextCompletedIds = completedIds.includes(todoToComplete.id)
			? completedIds
			: [...completedIds, todoToComplete.id]
		const nextIncompleteIndex = STUDY_TODOS.findIndex(
			candidate => !nextCompletedIds.includes(candidate.id),
		)

		if (nextIncompleteIndex === -1) {
			setCompletedIds([])
			setActiveIndex(0)
			triggerTransitionToIndex(0, todoToComplete)
			return
		}

		setCompletedIds(nextCompletedIds)
		setActiveIndex(nextIncompleteIndex)
		if (nextIncompleteIndex !== activeIndex) {
			triggerTransitionToIndex(nextIncompleteIndex, todoToComplete)
		}
	}

	const resetLane = () => {
		setActiveTransition(null)
		setTransitionProgress(0)
		setCompletedIds([])
		setActiveIndex(0)
	}

	useImperativeHandle(ref, () => ({
		stepNext: () => completeTodoAtIndex(activeIndex),
		reset: resetLane,
	}))

	const transitionFrame = activeTransition
		? computePlanetTransitionFrame({
				mode,
				progress: transitionProgress,
				fromY: activeTransition.fromY,
				toY: activeTransition.toY,
				startOffsetX: activeTransition.startOffsetX,
				startOffsetY: activeTransition.startOffsetY,
				startYawDegrees: activeTransition.startYawDegrees,
				includeHarvest: enableChartedFeedback,
			})
		: null

	const activeRowY = computeRowTopY(activeIndex)
	const shipX = transitionFrame ? transitionFrame.x : orbitalState.offsetX
	const shipY = transitionFrame
		? transitionFrame.y
		: activeRowY + orbitalState.offsetY
	const shipScale = transitionFrame ? transitionFrame.scale : orbitalState.scale
	const shipScaleY = transitionFrame ? transitionFrame.scaleY : 1
	const shipOpacity = transitionFrame
		? transitionFrame.opacity
		: orbitalState.opacity
	const shipYawDegrees = transitionFrame
		? transitionFrame.turntableYawDegrees
		: orbitalState.turntableYawDegrees
	const shipPitchDegrees = transitionFrame
		? transitionFrame.turntablePitchDegrees
		: 30
	const shipRotationDegrees = transitionFrame
		? transitionFrame.rotationDegrees
		: 0
	const shipThrusterFrame = transitionFrame
		? transitionFrame.thrusterFrame
		: (orbitalState.stopFrameIndex ?? 0) % 3
	const shipThrusterActive = transitionFrame
		? transitionFrame.thrusterActive
		: true
	const isBehindPlanet = transitionFrame
		? transitionFrame.isBehindPlanet
		: orbitalState.isBehind
	const flashIntensity = transitionFrame ? transitionFrame.flashIntensity : 0

	const listHeightPixels = STUDY_TODOS.length * ROW_HEIGHT_PIXELS
	const warpColor = activeTheme.shipPalette.cockpitGlow
	const emberColor = activeTheme.shipPalette.thrusterPlume

	return (
		<section
			data-testid={`transition-lane-${mode}`}
			className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0e17]/90 shadow-xl"
		>
			<div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
				<div className="min-w-0">
					<div className="flex items-center gap-2">
						<h2 className="text-sm font-bold tracking-tight text-white">
							{definition.name}
						</h2>
						<span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-neutral-300">
							{definition.durationMilliseconds}ms
						</span>
					</div>
					<p className="mt-0.5 text-xs text-neutral-400">
						{definition.tagline}
					</p>
				</div>
				<button
					type="button"
					data-testid={`transition-step-${mode}`}
					onClick={() => completeTodoAtIndex(activeIndex)}
					className="shrink-0 rounded-lg border border-white/15 bg-white/[0.07] px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-white uppercase transition hover:bg-white/[0.15] active:scale-95"
				>
					Step
				</button>
			</div>

			<div
				className="relative flex w-full"
				style={{ height: `${listHeightPixels}px` }}
			>
				<div className="relative h-full w-[56px] shrink-0 overflow-hidden bg-[#060810]/70">
					<div
						className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-white/10"
						aria-hidden="true"
					/>
					<div
						className="pointer-events-none absolute top-0 left-1/2 w-[2px] -translate-x-1/2 transition-all duration-300"
						style={{
							height: `${Math.max(0, shipY + 28)}px`,
							backgroundColor: activeTheme.shipPalette.hullPrimary,
							opacity: 0.45,
						}}
						aria-hidden="true"
					/>

					{transitionFrame?.warpBeam && (
						<div
							data-testid={`warp-beam-${mode}`}
							className="pointer-events-none absolute left-1/2 z-[8] -translate-x-1/2"
							style={{
								top: `${transitionFrame.warpBeam.topY + 28}px`,
								height: `${transitionFrame.warpBeam.height}px`,
								width: `${transitionFrame.warpBeam.widthPixels}px`,
								opacity: transitionFrame.warpBeam.opacity,
								backgroundColor: warpColor,
								boxShadow: `0 0 0 1px ${activeTheme.shipPalette.accentStripe}`,
							}}
							aria-hidden="true"
						>
							<div className="mx-auto h-full w-[1px] bg-white" />
						</div>
					)}

					{transitionFrame?.arrivalRing && (
						<div
							data-testid={`arrival-ring-${mode}`}
							className="pointer-events-none absolute left-1/2 z-[9] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed"
							style={{
								top: `${transitionFrame.arrivalRing.centerY + 28}px`,
								width: `${transitionFrame.arrivalRing.radiusPixels * 2}px`,
								height: `${transitionFrame.arrivalRing.radiusPixels * 2}px`,
								borderColor: warpColor,
								opacity: transitionFrame.arrivalRing.opacity,
							}}
							aria-hidden="true"
						/>
					)}

					{activeTransition &&
						transitionFrame?.harvestParticles.map((particle, index) => (
							<div
								key={index}
								className="pointer-events-none absolute z-[12]"
								style={{
									left: `${28 + particle.x}px`,
									top: `${28 + particle.y}px`,
									width: `${particle.sizePixels}px`,
									height: `${particle.sizePixels}px`,
									backgroundColor: activeTransition.harvestColor,
									opacity: particle.opacity,
									transform: 'translate(-50%, -50%)',
								}}
								aria-hidden="true"
							/>
						))}

					{transitionFrame?.exhaustEmbers.map((ember, index) => (
						<div
							key={index}
							className="pointer-events-none absolute z-[9]"
							style={{
								left: `${28 + shipX + ember.offsetX}px`,
								top: `${28 + shipY + ember.offsetY}px`,
								width: `${ember.sizePixels}px`,
								height: `${ember.sizePixels}px`,
								backgroundColor: index === 0 ? '#ffffff' : emberColor,
								opacity: ember.opacity,
								transform: 'translate(-50%, -50%)',
							}}
							aria-hidden="true"
						/>
					))}

					{STUDY_TODOS.map((todo, index) => {
						const isCompleted = completedIds.includes(todo.id)
						const isActive = index === activeIndex
						const isChartedVisual = enableChartedFeedback && isCompleted

						return (
							<div
								key={todo.id}
								data-testid={`study-planet-${mode}-${todo.id}`}
								data-charted={String(isChartedVisual)}
								className="pointer-events-none absolute right-0 z-[2] flex h-[56px] w-[56px] items-center justify-center transition-all duration-300"
								style={{
									transform: `translateY(${computeRowTopY(index)}px) scale(${isChartedVisual ? 0.82 : 1})`,
									opacity: isChartedVisual ? 0.42 : 1,
									filter: isChartedVisual ? 'saturate(0.45)' : undefined,
								}}
							>
								<ErrorBoundary fallback={null}>
									<PlanetAsset
										size={isActive ? 32 : 34}
										themeId={themeId}
										enableAtmosphereGlow={false}
										todo={{
											id: `${mode}-${todo.id}`,
											title: todo.title,
											starPoints: todo.starPoints,
										}}
									/>
								</ErrorBoundary>
							</div>
						)
					})}

					<div
						data-testid={`study-ship-${mode}`}
						className={`pointer-events-none absolute right-0 flex h-[56px] w-[56px] items-center justify-center ${
							isBehindPlanet ? 'z-[1]' : 'z-[10]'
						}`}
						style={{
							transform: `translate(${shipX}px, ${shipY}px)`,
							opacity: shipOpacity,
						}}
					>
						<div
							className="flex h-full w-full items-center justify-center"
							style={{
								transform: `scale(${shipScale}, ${shipScale * shipScaleY})`,
								filter:
									flashIntensity > 0
										? `brightness(${1 + flashIntensity * 1.6}) contrast(${1 + flashIntensity * 0.4})`
										: undefined,
							}}
						>
							<ErrorBoundary fallback={null}>
								<ModularStarship
									loadout={{ hullArchetype: shipId }}
									themeId={themeId}
									size={56}
									turntableYawDegrees={shipYawDegrees}
									turntablePitchDegrees={shipPitchDegrees}
									rotationDegrees={shipRotationDegrees}
									thrusterFrame={shipThrusterFrame}
									thrusterActive={shipThrusterActive}
								/>
							</ErrorBoundary>
						</div>
					</div>
				</div>

				<div className="flex min-w-0 flex-1 flex-col divide-y divide-white/[0.06] bg-[#16171d]">
					{STUDY_TODOS.map((todo, index) => {
						const isCompleted = completedIds.includes(todo.id)
						const isActive = index === activeIndex
						const tierColor =
							activeTheme.starColors[
								todo.starPoints as 1 | 2 | 3 | 5 | 8 | 13
							] ?? '#ffffff'

						return (
							<button
								key={todo.id}
								type="button"
								data-testid={`study-todo-${mode}-${todo.id}`}
								onClick={() => completeTodoAtIndex(index)}
								className={`flex h-[64px] w-full items-center gap-3 px-3.5 text-left transition ${
									isActive
										? 'bg-[#1f212b]'
										: isCompleted
											? 'bg-[#121318] opacity-55'
											: 'bg-[#16171d] hover:bg-[#1c1e27]'
								}`}
							>
								<span
									className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[11px] font-bold transition ${
										isCompleted
											? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
											: isActive
												? 'border-white/50 bg-white/[0.05] text-transparent'
												: 'border-white/20 bg-transparent text-transparent'
									}`}
								>
									✓
								</span>
								<span
									className="w-5 shrink-0 font-mono text-sm font-bold"
									style={{ color: tierColor }}
								>
									{todo.starPoints}
								</span>
								<span
									className={`min-w-0 flex-1 truncate text-sm ${
										isCompleted
											? 'text-neutral-400 line-through'
											: isActive
												? 'font-medium text-white'
												: 'text-neutral-200'
									}`}
								>
									{todo.title}
								</span>
							</button>
						)
					})}
				</div>
			</div>
		</section>
	)
})

function computeRowTopY(index: number): number {
	return index * ROW_HEIGHT_PIXELS + ROW_CENTER_OFFSET_PIXELS
}
