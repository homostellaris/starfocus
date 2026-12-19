import { menuController } from '@ionic/core/components'
import {
	IonButton,
	IonCol,
	IonContent,
	IonFab,
	IonFabButton,
	IonGrid,
	IonIcon,
	IonItemDivider,
	IonItemGroup,
	IonLabel,
	IonList,
	IonNote,
	IonPage,
	IonReorderGroup,
	IonRow,
	IonSpinner,
} from '@ionic/react'
import dayjs from 'dayjs'
import { useLiveQuery } from 'dexie-react-hooks'
import {
	add,
	analyticsSharp,
	arrowUpSharp,
	checkmarkSharp,
	chevronDownOutline,
	chevronUpOutline,
	filterSharp,
	rocketSharp,
	searchSharp,
	snowSharp,
	timeSharp,
} from 'ionicons/icons'
import { usePostHog } from 'posthog-js/react'
import React, {
	ComponentProps,
	PropsWithChildren,
	RefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react'
import { cn } from '../common/cn'
import { Header } from '../common/Header'
import { PixelStarfieldBackdrop } from '../visuals/StarfieldBackdrop'
import Placeholder from '../common/Placeholder'
import { StarRoleIcon } from '../common/StarRoleIcon'
import {
	db,
	ListType,
	LogTodoListItem,
	StarRole,
	Todo,
	TodoListItemBase,
	WayfinderTodoListItem,
} from '../db'
import ErrorBoundary from '../ErrorBoundary'
import { markdownExportService } from '../export/markdownExportService'
import { PlanningHeaderControls } from '../focus/PlanningHeaderControls'
import { ViewMenu } from '../focus/ViewMenu'
import StarRoleSwitcherOverlay from '../focus/StarRoleSwitcherOverlay'
import { useStarRoleSwipe } from '../focus/useStarRoleSwipe'
import useView, { ViewProvider } from '../focus/view'
import Mood from '../mood'
import { MoodProvider } from '../mood/MoodContext'
import { matchesQuery } from '../search/matchesQuery'
import { DatabaseCards, TodoListItem } from '../todos'
import PulseGraph from '../todos/PulseGraph'
import { useTodoActionSheet } from '../todos/TodoActionSheet'
import { useToggleTodaySelection } from '../todos/useToggleTodaySelection'
import useTodoContext, { TodoContextProvider } from '../todos/TodoContext'
import { useCreateTodoModal } from '../todos/create/useCreateTodoModal'
import { groupByCompletedAt } from '../todos/groupTodosByCompletedAt'
import todoRepository from '../todos/repository'
import { sortByStarPoints, starSort, StarRoleOrderMap } from '../todos/starSort'
import {
	attachTodayMetadata,
	attachWayfinderMetadata,
	formatLocalCalendarDate,
	groupPreviousDayWayfinderItems,
	indexActiveTodosById,
	isPickedForToday,
	type PreviousDayWayfinderGroup,
	selectDatabaseExcludedTodoIds,
	selectPermanentWayfinderItems,
	selectTodayWayfinderItems,
	shouldShowDatabaseSection,
	shouldShowWayfinderPlanButton,
} from '../todos/wayfinder'
import { useSnoozeTodoModal } from '../todos/snooze/useSnoozeTodoModal'
import { useTodoPopover } from '../todos/useTodoPopover'
import { SettingsMenu } from '../settings/SettingsMenu'
import useSettings from '../settings/useSettings'
import { PEEK_BREAKPOINT, Search } from '../search'
import { Journey } from '../starship/Journey'
import { useHelp } from '../common/HelpContext'
import SpaceArcadeCanvas from '../arcade/SpaceArcadeCanvas'
import {
	ARCADE_ENTER_DURATION_MS,
	ARCADE_EXIT_DURATION_MS,
	type ArcadeStageSnapshot,
	type ArcadeTransitionPhase,
	computeChromeSlideRatio,
	computeProductivityOverlayOpacity,
	isEditableKeyboardTarget,
	resolveVisibleStarshipDock,
} from '../arcade/transition'
import { clampUnit, normalizeAngleDegrees } from '../visuals/math'

const Home = () => {
	const searchModalRef = useRef<HTMLIonModalElement>(null)
	const openSearchRef = useRef<
		| ((
				focus?: boolean,
				breakpoint?: number,
				initialQuery?: string,
		  ) => Promise<void>)
		| null
	>(null)
	useGlobalKeyboardShortcuts()

	return (
		<>
			<MoodProvider>
				<ViewProvider>
					<TodoContextProvider>
						<ViewMenu />
						<SettingsMenu />
						<HomeShell
							openSearchRef={openSearchRef}
							searchModalRef={searchModalRef}
						/>
					</TodoContextProvider>
				</ViewProvider>
			</MoodProvider>
		</>
	)
}

function HomeShell({
	openSearchRef,
	searchModalRef,
}: {
	openSearchRef: RefObject<
		| ((
				focus?: boolean,
				breakpoint?: number,
				initialQuery?: string,
		  ) => Promise<void>)
		| null
	>
	searchModalRef: RefObject<HTMLIonModalElement | null>
}) {
	const starRoles = useLiveQuery(() => db.starRoles.toArray())
	const { isPlanningMode, selectedForTodayCount, setIsPlanningMode } = useView()
	const {
		headerTitle,
		onPointerDown,
		overlayProps,
		starfieldParallaxUnits,
		isRoleSwipeTransitionActive,
		contentOpacity,
	} = useStarRoleSwipe(starRoles)

	const [arcadePhase, setArcadePhase] =
		useState<ArcadeTransitionPhase>('inactive')
	const [arcadeTransitionProgress, setArcadeTransitionProgress] = useState(0)
	const [arcadeStageSnapshot, setArcadeStageSnapshot] =
		useState<ArcadeStageSnapshot | null>(null)
	const [arcadeLaunchVelocity, setArcadeLaunchVelocity] = useState<
		{ vx: number; vy: number } | undefined
	>(undefined)
	const [arcadeLaunchRotationDegrees, setArcadeLaunchRotationDegrees] =
		useState<number>(0)
	const arcadePhaseRef = useRef<ArcadeTransitionPhase>(arcadePhase)
	const arcadeTransitionProgressRef = useRef<number>(arcadeTransitionProgress)
	const arcadeExitStartProgressRef = useRef<number>(0)

	useEffect(() => {
		arcadePhaseRef.current = arcadePhase
	}, [arcadePhase])

	useEffect(() => {
		arcadeTransitionProgressRef.current = arcadeTransitionProgress
	}, [arcadeTransitionProgress])

	const isArcadeMode = arcadePhase !== 'inactive'

	const captureLiveArcadeViewport = useCallback(() => {
		const stageWidth =
			typeof window !== 'undefined' ? window.innerWidth : 920
		const stageHeight =
			typeof window !== 'undefined' ? window.innerHeight : 640
		const starshipElement =
			typeof document !== 'undefined'
				? document.getElementById('starship')
				: null
		const starshipRect = starshipElement?.getBoundingClientRect() ?? null
		const shipDock = resolveVisibleStarshipDock({
			starshipRect,
			stageWidth,
			stageHeight,
		})

		return {
			stageWidth,
			stageHeight,
			shipDock,
		}
	}, [])

	const handleLaunchArcade = useCallback(
		(initialVelocity?: { vx: number; vy: number }) => {
			if (arcadePhaseRef.current !== 'inactive') {
				return
			}

			const { stageWidth, stageHeight, shipDock } = captureLiveArcadeViewport()
			const launchVelocity = initialVelocity ?? { vx: 155, vy: -80 }
			const launchAngleDegrees = normalizeAngleDegrees(
				(Math.atan2(launchVelocity.vx, -launchVelocity.vy) * 180) / Math.PI,
			)

			arcadePhaseRef.current = 'entering'
			arcadeTransitionProgressRef.current = 0
			arcadeExitStartProgressRef.current = 0
			setArcadeStageSnapshot({
				stageWidth,
				stageHeight,
				shipDock,
				planetAnchors: {},
			})
			setArcadeLaunchVelocity(launchVelocity)
			setArcadeLaunchRotationDegrees(Math.round(launchAngleDegrees))
			setArcadeTransitionProgress(0)
			setArcadePhase('entering')
		},
		[captureLiveArcadeViewport],
	)

	const handleRequestExitArcade = useCallback(() => {
		if (
			arcadePhaseRef.current === 'inactive' ||
			arcadePhaseRef.current === 'exiting'
		) {
			return
		}

		// Re-measure live #starship dock so window resizes or orientation changes mid-Arcade still dock accurately.
		const { stageWidth, stageHeight, shipDock } = captureLiveArcadeViewport()
		const initialExitProgress =
			arcadePhaseRef.current === 'entering'
				? clampUnit(1 - arcadeTransitionProgressRef.current)
				: 0

		arcadePhaseRef.current = 'exiting'
		arcadeTransitionProgressRef.current = initialExitProgress
		arcadeExitStartProgressRef.current = initialExitProgress
		setArcadeStageSnapshot(previousSnapshot => ({
			stageWidth,
			stageHeight,
			shipDock,
			planetAnchors: previousSnapshot?.planetAnchors ?? {},
		}))
		setArcadeTransitionProgress(initialExitProgress)
		setArcadePhase('exiting')
	}, [captureLiveArcadeViewport])

	useEffect(() => {
		if (arcadePhase !== 'entering' && arcadePhase !== 'exiting') return

		const durationMilliseconds =
			arcadePhase === 'entering'
				? ARCADE_ENTER_DURATION_MS
				: ARCADE_EXIT_DURATION_MS
		const initialProgress =
			arcadePhase === 'exiting' ? arcadeExitStartProgressRef.current : 0
		const remainingDurationMilliseconds = Math.max(
			1,
			durationMilliseconds * (1 - initialProgress),
		)
		const startedAt = performance.now()
		let animationFrameIdentifier: number

		const stepPhase = (nowTimestamp: number) => {
			const elapsedRatio = clampUnit(
				(nowTimestamp - startedAt) / remainingDurationMilliseconds,
			)
			const ratio = initialProgress + (1 - initialProgress) * elapsedRatio
			arcadeTransitionProgressRef.current = ratio
			setArcadeTransitionProgress(ratio)

			if (ratio >= 1) {
				if (arcadePhase === 'entering') {
					arcadePhaseRef.current = 'active'
					setArcadePhase('active')
				} else {
					arcadePhaseRef.current = 'inactive'
					arcadeTransitionProgressRef.current = 0
					arcadeExitStartProgressRef.current = 0
					setArcadePhase('inactive')
					setArcadeTransitionProgress(0)
				}
				return
			}

			animationFrameIdentifier = requestAnimationFrame(stepPhase)
		}

		animationFrameIdentifier = requestAnimationFrame(stepPhase)
		return () => {
			cancelAnimationFrame(animationFrameIdentifier)
		}
	}, [arcadePhase])

	const chromeSlideRatio = computeChromeSlideRatio({
		phase: arcadePhase,
		progress: arcadeTransitionProgress,
	})

	return (
		<IonPage
			id="main-content"
			className="bg-[#09090d]"
		>
			<PixelStarfieldBackdrop
				parallaxUnits={starfieldParallaxUnits}
				isDragging={isRoleSwipeTransitionActive}
			/>
			<Header
				title={isPlanningMode ? 'Planning' : headerTitle}
				headerClassName={isArcadeMode ? 'pointer-events-none' : undefined}
				headerStyle={{
					transform:
						chromeSlideRatio > 0
							? `translateY(${-chromeSlideRatio * 100}%)`
							: undefined,
					willChange: isArcadeMode ? 'transform' : undefined,
				}}
				toolbarClassName={
					isPlanningMode
						? 'border-b border-amber-400/40 [--background:rgba(245,158,11,0.08)]'
						: undefined
				}
			>
				{isPlanningMode && (
					<PlanningHeaderControls
						onFinish={() => setIsPlanningMode(false)}
						selectedForTodayCount={selectedForTodayCount}
					/>
				)}
			</Header>
			<TodoLists
				onContentPointerDown={onPointerDown}
				openSearchRef={openSearchRef}
				starRoles={starRoles}
				contentOpacity={contentOpacity}
				isRoleSwipeTransitionActive={isRoleSwipeTransitionActive}
				arcadePhase={arcadePhase}
				arcadeTransitionProgress={arcadeTransitionProgress}
				onLaunchArcade={handleLaunchArcade}
				onRequestExitArcade={handleRequestExitArcade}
			/>
			{isArcadeMode && (
				<div
					data-testid="home-arcade-stage"
					data-arcade-phase={arcadePhase}
					className="fixed inset-0 z-30"
				>
					<ErrorBoundary
						fallback={
							<div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#09090d]/90 p-6 text-center text-sm text-neutral-300">
								<p>Arcade canvas encountered an unexpected error.</p>
								<IonButton
									size="small"
									color="danger"
									fill="outline"
									onClick={() => setArcadePhase('inactive')}
								>
									Exit Arcade Mode
								</IonButton>
							</div>
						}
					>
						<SpaceArcadeCanvas
							active={arcadePhase === 'active' || arcadePhase === 'entering'}
							transitionPhase={arcadePhase}
							transitionProgress={arcadeTransitionProgress}
							transparentBackground={true}
							showPlanets={false}
							initialBounds={
								arcadeStageSnapshot
									? {
											width: arcadeStageSnapshot.stageWidth,
											height: arcadeStageSnapshot.stageHeight,
										}
									: undefined
							}
							todos={[]}
							starRoles={starRoles ?? []}
							shipDockPosition={arcadeStageSnapshot?.shipDock}
							initialShipPosition={
								arcadeStageSnapshot
									? {
											x: arcadeStageSnapshot.shipDock.x,
											y: arcadeStageSnapshot.shipDock.y,
											rotationDegrees: arcadeLaunchRotationDegrees,
										}
									: undefined
							}
							initialVelocity={arcadeLaunchVelocity}
							onExitArcade={handleRequestExitArcade}
							className="h-full w-full"
						/>
					</ErrorBoundary>
				</div>
			)}
			<div
				className={`absolute z-10 hidden xl:block bottom-4 left-4 ${
					isArcadeMode ? 'pointer-events-none' : ''
				}`}
				style={{
					transform:
						chromeSlideRatio > 0
							? `translateY(${chromeSlideRatio * 120}px)`
							: undefined,
					willChange: isArcadeMode ? 'transform' : undefined,
				}}
			>
				<Mood />
			</div>
			<Search
				modalRef={searchModalRef}
				openRef={openSearchRef}
			/>
			<ErrorBoundary fallback={null}>
				<StarRoleSwitcherOverlay {...overlayProps} />
			</ErrorBoundary>
		</IonPage>
	)
}

export default Home

export const TodoLists = ({
	onContentPointerDown,
	openSearchRef,
	starRoles,
	contentOpacity = 1,
	isRoleSwipeTransitionActive = false,
	arcadePhase = 'inactive',
	arcadeTransitionProgress = 0,
	onLaunchArcade,
	onRequestExitArcade,
}: {
	onContentPointerDown: (event: PointerEvent) => void
	openSearchRef: RefObject<
		| ((
				focus?: boolean,
				breakpoint?: number,
				initialQuery?: string,
		  ) => Promise<void>)
		| null
	>
	starRoles: StarRole[] | undefined
	contentOpacity?: number
	isRoleSwipeTransitionActive?: boolean
	arcadePhase?: ArcadeTransitionPhase
	arcadeTransitionProgress?: number
	onLaunchArcade?: (initialVelocity?: { vx: number; vy: number }) => void
	onRequestExitArcade?: () => void
}) => {
	const posthog = usePostHog()
	// Initial loading & scrolling stuff
	const contentRef = useRef<HTMLIonContentElement>(null)

	// Scroll-aware FAB state
	const [isScrolling, setIsScrolling] = useState(false)

	// Query stuff
	const [logLimit, setLogLimit] = useState(3)
	const [databaseLimit, setDatabaseLimit] = useState(30)

	// Creating todo stuff
	const fab = useRef<HTMLIonFabElement>(null)
	const {
		focusedStarRole,
		inActiveStarRoles,
		isPlanningMode,
		isTodaySelectionLoaded,
		isTodayView,
		query,
		selectedForTodayCount,
		setIsPlanningMode,
		setQuery,
		todayDate,
	} = useView()
	const hasPlannedForToday = selectedForTodayCount > 0
	const isTodayScopedView = isTodayView && !query
	const isTodayPlanningView = isTodayScopedView && isPlanningMode
	const isPlanningActive = isPlanningMode && !query
	const showDatabaseSection = shouldShowDatabaseSection({
		isTodayView,
		isPlanningMode,
		query,
	})
	const [presentCreateTodoModal] = useCreateTodoModal()
	const [presentTodoActionSheet] = useTodoActionSheet()
	const toggleTodaySelection = useToggleTodaySelection()
	const openCreateTodoModal = useCallback(() => {
		presentCreateTodoModal({
			onWillDismiss: () => {
				if (fab.current) fab.current.activated = false
			},
			onOpenExistingTodo: (existingTodo: Todo) => {
				setQuery(existingTodo.id)
				openSearchRef.current?.(false, PEEK_BREAKPOINT, existingTodo.id)
				setTimeout(() => {
					const element =
						document.getElementById(`todo-${existingTodo.id}`) ??
						document.querySelector(`[data-todo-id="${existingTodo.id}"]`)
					element?.scrollIntoView({ behavior: 'smooth', block: 'center' })
					presentTodoActionSheet(existingTodo)
				}, 150)
			},
			todo: {
				starRole: focusedStarRole,
			},
		})
	}, [
		fab,
		focusedStarRole,
		openSearchRef,
		presentCreateTodoModal,
		presentTodoActionSheet,
		setQuery,
	])

	const wayfinderOrderMode = useSettings('#wayfinderOrderMode')

	const asteroidFieldCount = useLiveQuery(() => db.asteroidFieldOrder.count())
	useEffect(() => {
		if (asteroidFieldCount && asteroidFieldCount > 0) {
			todoRepository.migrateAsteroidFieldToWayfinder().catch(error => {
				console.error('Failed to migrate asteroid field to wayfinder:', error)
			})
		}
	}, [asteroidFieldCount])

	const data = useLiveQuery<{
		activeTodayDate: string
		log: LogTodoListItem[]
		visits: LogTodoListItem[]
		wayfinder: WayfinderTodoListItem[]
		wayfinderTodoIds: string[]
		todayPickedTodoIds: string[]
		previousDayPickGroups: PreviousDayWayfinderGroup[]
		database: Todo[]
	}>(async () => {
		const activeTodayDate = formatLocalCalendarDate()
		const logTodosPromise = db.todos
			.orderBy('completedAt')
			.reverse()
			.filter(
				todo =>
					!!todo.completedAt &&
					matchesQuery(query, todo) &&
					(Boolean(query) || inActiveStarRoles(todo)),
			)
			.limit(logLimit)
			.toArray()

		const visitsPromise = db.visits
			.orderBy('date')
			.reverse()
			.limit(logLimit)
			.toArray()
			.then(visits => {
				const todoIds = visits.map(({ todoId }) => todoId)
				return db.todos.bulkGet(todoIds).then(todosForvisits => {
					return todosForvisits
						.map((todoForvisit, index) => {
							if (!todoForvisit) return null
							return {
								...todoForvisit,
								completedAt: visits[index].date,
								visits: true as const,
							}
						})
						.filter((todo): todo is NonNullable<typeof todo> => todo !== null)
						.filter(
							todo =>
								matchesQuery(query, todo) &&
								(Boolean(query) || inActiveStarRoles(todo)),
						)
				})
			})

		const starRoleOrderMap: StarRoleOrderMap = new Map()
		if (wayfinderOrderMode === 'star') {
			const starRolesOrder = await db.starRolesOrder.toArray()
			starRolesOrder.forEach(({ starRoleId, order: roleOrder }) => {
				starRoleOrderMap.set(starRoleId, roleOrder)
			})
		}

		const [wayfinderOrder, todayOrder] = await Promise.all([
			db.wayfinderOrder.toArray(),
			db.todayOrder.toArray(),
		])
		const wayfinderTodoIds = wayfinderOrder.map(({ todoId }) => todoId)
		const todayTodoIds = todayOrder.map(({ todoId }) => todoId)
		const allOrderTodoIds = Array.from(
			new Set([...wayfinderTodoIds, ...todayTodoIds]),
		)
		const wayfinderTodosPromise = Promise.all([
			db.todos.bulkGet(allOrderTodoIds),
			db.visits.where('todoId').anyOf(allOrderTodoIds).toArray(),
		]).then(([orderTodos, visits]) => {
			const todoById = indexActiveTodosById(allOrderTodoIds, orderTodos)

			const wayfinderTodos = wayfinderTodoIds.map(id => todoById.get(id))
			const todayTodos = todayTodoIds.map(id => todoById.get(id))

			const wayfinderItems = attachWayfinderMetadata(
				wayfinderTodos,
				visits,
				wayfinderOrder,
				query,
				inActiveStarRoles,
				todayOrder,
			)
			const todayCandidateItems = attachTodayMetadata(
				todayTodos,
				visits,
				todayOrder,
				wayfinderOrder,
				query,
				inActiveStarRoles,
			)
			const allTodayItems = attachTodayMetadata(
				todayTodos,
				visits,
				todayOrder,
				wayfinderOrder,
				'',
				() => true,
			)

			const todayWayfinder = selectTodayWayfinderItems(
				todayCandidateItems,
				activeTodayDate,
			)
			const allTodayPicked = selectTodayWayfinderItems(
				allTodayItems,
				activeTodayDate,
			)
			const permanentWayfinder = selectPermanentWayfinderItems(wayfinderItems)
			const activeWayfinder = isTodayScopedView
				? todayWayfinder
				: permanentWayfinder

			const previousDayPickGroups = isTodayPlanningView
				? groupPreviousDayWayfinderItems(todayCandidateItems, activeTodayDate)
				: []

			const orderedWayfinder =
				wayfinderOrderMode === 'star'
					? starSort(activeWayfinder, starRoleOrderMap).map((todo, index) => ({
							...todo,
							...(todo.order !== undefined ? { order: index.toString() } : {}),
						}))
					: activeWayfinder

			return {
				todayPickedTodoIds: allTodayPicked.map(item => item.id),
				wayfinder: orderedWayfinder,
				previousDayPickGroups,
			}
		})

		const excludedDatabaseTodoIds = selectDatabaseExcludedTodoIds(
			wayfinderOrder,
			todayOrder,
			isTodayScopedView,
		)
		const matchingDatabaseTodosCollection = db.todos
			.where('id')
			.noneOf(excludedDatabaseTodoIds)
			.and(
				todo =>
					todo.completedAt === undefined &&
					matchesQuery(query, todo) &&
					(Boolean(query) || inActiveStarRoles(todo)),
			)

		const databaseTodosPromise = showDatabaseSection
			? matchingDatabaseTodosCollection
					.reverse()
					.toArray()
					.then(todos => sortByStarPoints(todos).slice(0, databaseLimit))
			: Promise.resolve([])

		const [log, visits, wayfinderResult, database] = await Promise.all([
			logTodosPromise,
			visitsPromise,
			wayfinderTodosPromise,
			databaseTodosPromise,
		])

		return {
			activeTodayDate,
			log: log.reverse(),
			visits: visits,
			wayfinder: wayfinderResult.wayfinder,
			wayfinderTodoIds,
			todayPickedTodoIds: wayfinderResult.todayPickedTodoIds,
			previousDayPickGroups: wayfinderResult.previousDayPickGroups,
			database: database,
		}
	}, [
		inActiveStarRoles,
		isTodayPlanningView,
		isTodayScopedView,
		showDatabaseSection,
		databaseLimit,
		logLimit,
		query,
		todayDate,
		wayfinderOrderMode,
	])

	const loading = data === undefined

	const [logGroups, todayGroup] = useCompletedTodoGroups(
		data?.log || [],
		data?.visits || [],
		logLimit,
	)

	const journeyTodos = useMemo(() => {
		if (!data) return []
		const logTodos = logGroups.flatMap(group => group.todos)
		return [...logTodos, ...todayGroup.todos, ...data.wayfinder]
	}, [data, logGroups, todayGroup.todos])
	const nextTodo = useRef<HTMLIonItemElement>(null)
	const {
		nextTodo: {
			position: [nextTodoPosition, setNextTodoPosition],
		},
	} = useTodoContext()

	// TODO: When dev tools aren't open the todo has zero height
	// useLayoutEffect doesn't work
	// setTimeout 0 doesn't work
	// callbackRef doesn't work
	// This person thinks its an Ionic bug but I'm not sure: https://stackoverflow.com/questions/60881446/receive-dimensions-of-element-via-getboundingclientrect-in-react
	useEffect(() => {
		if (nextTodo.current) {
			console.debug('Setting next todo with ID', nextTodo.current.dataset.id)
			const domRect = nextTodo.current.getBoundingClientRect()
			setNextTodoPosition({
				height: domRect.height,
				top: nextTodo.current.offsetTop,
			}) // Send this rather than the current ref as if unchanged then is will be memoised and nothing will happen.
		} else {
			console.debug('No next todo ref')
			setNextTodoPosition(null) // Send this rather than the current ref as if unchanged then is will be memoised and nothing will happen.
		}
	}, [nextTodo, setNextTodoPosition, data]) // The todos dep is used as an imperfect proxy for one the position of the next todo changes

	const arcadePhaseRef = useRef<ArcadeTransitionPhase>(arcadePhase)
	useEffect(() => {
		arcadePhaseRef.current = arcadePhase
	}, [arcadePhase])

	const isArcadeMode = arcadePhase !== 'inactive'
	const [todayIsoDate] = useState(() => new Date().toISOString().split('T')[0])

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (isEditableKeyboardTarget(event.target)) return

			if (event.key === 'g' || event.key === 'G') {
				event.preventDefault()
				if (arcadePhaseRef.current !== 'inactive') {
					onRequestExitArcade?.()
				} else {
					onLaunchArcade?.()
				}
				return
			}

			if (arcadePhaseRef.current !== 'inactive') return
			if (event.target !== document.body) return

			if (event.key === 'c') {
				event.preventDefault()
				openCreateTodoModal()
				if (fab.current) fab.current.activated = true
				posthog.capture('keyboard_shortcut_used', {
					shortcut_key: 'c',
					action: 'create_todo',
				})
			} else if (event.key === 's') {
				event.preventDefault()
				const y = nextTodoPosition ? nextTodoPosition.top + 32 : 0
				contentRef.current?.scrollToPoint(undefined, y, 500)
				posthog.capture('keyboard_shortcut_used', {
					shortcut_key: 's',
					action: 'scroll_to_next_todo',
				})
			} else if (event.key === 'i') {
				if (!showDatabaseSection) return
				event.preventDefault()
				document.getElementById('database')?.scrollIntoView({
					behavior: 'smooth',
				})
				posthog.capture('keyboard_shortcut_used', {
					shortcut_key: 'i',
					action: 'scroll_to_database',
				})
			}
		}
		document.addEventListener('keydown', handleKeyDown)
		return () => {
			document.removeEventListener('keydown', handleKeyDown)
		}
	}, [
		contentRef,
		fab,
		nextTodoPosition,
		onLaunchArcade,
		onRequestExitArcade,
		openCreateTodoModal,
		posthog,
		showDatabaseSection,
	])

	const [presentSnoozeTodoModal] = useSnoozeTodoModal()
	const [presentCompletionPopover] = useTodoPopover()
	const { helpEnabled } = useHelp()

	const starRoleById = useMemo(
		() => new Map(starRoles?.map(starRole => [starRole.id, starRole])),
		[starRoles],
	)

	const wayfinderTodoIdSet = useMemo(
		() => new Set(data?.wayfinderTodoIds || []),
		[data?.wayfinderTodoIds],
	)

	const todayPickedTodoIdSet = useMemo(
		() => new Set(data?.todayPickedTodoIds || []),
		[data?.todayPickedTodoIds],
	)

	const handleLogCompletionChange = useCallback(
		async (todo: LogTodoListItem) => {
			if (todo.visits) {
				alert('Deletion of visits not implemented yet')
				return
			}
			await markdownExportService.requestPermissionIfNeeded()
			await todoRepository.uncomplete(
				todo,
				isTodayScopedView ? formatLocalCalendarDate() : undefined,
			)
			setLogLimit(limit => limit - 1)
			posthog.capture('todo_uncompleted', {
				todo_id: todo.id,
				location: 'log',
			})
		},
		[isTodayScopedView, posthog],
	)

	const renderLogTodoItem = useCallback(
		(todo: LogTodoListItem, activeTodayDate: string) => (
			<TodoListItem
				key={todo.visits === true ? `${todo.id}-${todo.completedAt}` : todo.id}
				isPickedForToday={isPlanningActive && todayPickedTodoIdSet.has(todo.id)}
				isPlanningMode={isPlanningActive}
				onClick={async () => {
					if (isPlanningActive) {
						await toggleTodaySelection(todo.id, activeTodayDate, 'log')
						return
					}
					presentTodoActionSheet(todo)
				}}
				onCompletionChange={() => handleLogCompletionChange(todo)}
				starRole={todo.starRole ? starRoleById.get(todo.starRole) : undefined}
				todo={todo}
			>
				<VisitInfo todo={todo} />
			</TodoListItem>
		),
		[
			handleLogCompletionChange,
			isPlanningActive,
			presentTodoActionSheet,
			starRoleById,
			todayPickedTodoIdSet,
			toggleTodaySelection,
		],
	)

	const applyTodoCompletionChange = useCallback(
		async (
			checked: boolean,
			todo: WayfinderTodoListItem,
			location: 'wayfinder' | 'recent',
		) => {
			await markdownExportService.requestPermissionIfNeeded()
			if (checked) {
				await todoRepository.complete(todo)
				setLogLimit(limit => limit + 1)
				posthog.capture('todo_completed', {
					location,
					has_star_role: !!todo.starRole,
					star_points: todo.starPoints,
				})
			} else {
				await todoRepository.uncomplete(
					todo,
					isTodayScopedView ? formatLocalCalendarDate() : undefined,
				)
				setLogLimit(limit => limit - 1)
				posthog.capture('todo_uncompleted', {
					todo_id: todo.id,
					location,
				})
			}
		},
		[isTodayScopedView, posthog],
	)

	const handleWayfinderCompletionChange = useCallback(
		async (
			checkboxEvent: TodoCompletionChangeEvent,
			todo: WayfinderTodoListItem,
			location: 'wayfinder' | 'recent',
		) => {
			if (!todo.starPoints) {
				await applyTodoCompletionChange(
					checkboxEvent.detail.checked,
					todo,
					location,
				)
				return
			}

			presentCompletionPopover(checkboxEvent, todo, {
				onDidDismiss: async overlayEvent => {
					if (overlayEvent.detail.role === 'visit') {
						await db.visits.add({
							todoId: todo.id,
							date: new Date(),
						})
						posthog.capture('todo_visited', {
							todo_id: todo.id,
						})
					} else if (overlayEvent.detail.role === 'snooze') {
						await db.visits.add({
							todoId: todo.id,
							date: new Date(),
						})
						posthog.capture('todo_visited', {
							todo_id: todo.id,
						})
						presentSnoozeTodoModal(todo, ListType.wayfinder)
					} else if (overlayEvent.detail.role === 'complete') {
						await applyTodoCompletionChange(
							checkboxEvent.detail.checked,
							todo,
							location,
						)
					}
				},
			})
		},
		[
			applyTodoCompletionChange,
			posthog,
			presentCompletionPopover,
			presentSnoozeTodoModal,
		],
	)

	const openWayfinderActionSheet = useCallback(
		(todo: WayfinderTodoListItem, activeTodayDate: string) => {
			presentTodoActionSheet(todo, {
				buttons: [
					{
						icon: arrowUpSharp,
						text: 'Move to top',
						data: {
							action: 'top',
						},
						handler: async () => {
							if (isTodayScopedView) {
								await todoRepository.moveToTopOfToday(todo.id, activeTodayDate)
								return
							}

							await todoRepository.moveToTopOfWayfinder(todo.id)
						},
					},
					{
						icon: snowSharp,
						text: 'Move to database',
						data: {
							action: 'database',
						},
						handler: async () => {
							await db.transaction(
								'rw',
								db.wayfinderOrder,
								db.todayOrder,
								async () => {
									await Promise.all([
										db.wayfinderOrder.delete(todo.id),
										db.todayOrder.delete(todo.id),
									])
								},
							)
							posthog.capture('todo_moved', {
								from_list: 'wayfinder',
								to_list: 'database',
								has_star_role: !!todo.starRole,
								star_points: todo.starPoints,
							})
						},
					},
					...(wayfinderTodoIdSet.has(todo.id)
						? [
								{
									icon: timeSharp,
									text: 'Snooze',
									data: {
										action: 'snooze',
									},
									handler: () =>
										presentSnoozeTodoModal(todo, ListType.wayfinder),
								},
							]
						: []),
				],
			})
		},
		[
			isTodayScopedView,
			posthog,
			presentSnoozeTodoModal,
			presentTodoActionSheet,
			wayfinderTodoIdSet,
		],
	)

	// Ionic's React wrapper registers camelCase "pointerDown" instead of "pointerdown" on web components, so attach natively.
	useEffect(() => {
		const contentElement = contentRef.current
		if (!contentElement) {
			return
		}

		const handleGuardedPointerDown = (event: PointerEvent) => {
			if (arcadePhaseRef.current !== 'inactive') return
			const target = event.target
			if (target instanceof HTMLElement && target.closest('#starship')) {
				return
			}
			onContentPointerDown(event)
		}

		contentElement.addEventListener('pointerdown', handleGuardedPointerDown)
		return () => {
			contentElement.removeEventListener('pointerdown', handleGuardedPointerDown)
		}
	}, [onContentPointerDown])

	const fabSlideRatio = computeChromeSlideRatio({
		phase: arcadePhase,
		progress: arcadeTransitionProgress,
	})
	const productivityArcadeOpacity = computeProductivityOverlayOpacity({
		phase: arcadePhase,
		progress: arcadeTransitionProgress,
	})
	const effectiveProductivityOpacity = isArcadeMode
		? productivityArcadeOpacity
		: contentOpacity

	return (
		<IonContent
			className="relative z-[1] touch-pan-y [--background:transparent]"
			ref={contentRef}
			scrollY={!isArcadeMode}
			onIonScroll={() => setIsScrolling(true)}
			onIonScrollEnd={() => setIsScrolling(false)}
			scrollEvents={true}
		>
			<IonFab
				data-testid="home-fab-group"
				className={`left-0 lg:left-[calc((100vw/12*3)-56px)] bottom-0 ${
					isArcadeMode ? 'pointer-events-none' : ''
				}`}
				style={{
					transform:
						fabSlideRatio > 0
							? `translateY(${fabSlideRatio * 180}px)`
							: undefined,
					willChange: isArcadeMode ? 'transform' : undefined,
				}}
				slot="fixed"
				horizontal="start"
				vertical="bottom"
			>
				<div className="flex flex-col items-center">
					<IonButton
						onClick={
							isScrolling
								? () => {
										const y = nextTodoPosition ? nextTodoPosition.top + 32 : 0
										contentRef.current?.scrollToPoint(undefined, y, 500)
									}
								: () => openSearchRef.current?.(false)
						}
						shape="round"
						size="small"
					>
						<IonIcon
							slot="icon-only"
							icon={isScrolling ? rocketSharp : searchSharp}
						/>
					</IonButton>
					<IonButton
						id="view-menu-button"
						onClick={
							isScrolling && showDatabaseSection
								? () =>
										document
											.getElementById('database')
											?.scrollIntoView({ behavior: 'smooth' })
								: () => menuController.toggle('start')
						}
						shape="round"
						size="small"
						color="secondary"
					>
						<IonIcon
							slot="icon-only"
							icon={
								isScrolling && showDatabaseSection ? snowSharp : filterSharp
							}
						></IonIcon>
					</IonButton>
				</div>
				<IonFabButton
					color="success"
					onClick={openCreateTodoModal}
					size="small"
				>
					<IonIcon icon={add}></IonIcon>
				</IonFabButton>
			</IonFab>
			<div
				id="home-productivity-overlay"
				data-testid="home-productivity-overlay"
				data-arcade-mode={String(isArcadeMode)}
				data-role-swipe-active={String(isRoleSwipeTransitionActive)}
				style={{
					opacity: effectiveProductivityOpacity,
					transition:
						isRoleSwipeTransitionActive || isArcadeMode ? 'none' : undefined,
				}}
				className={
					isArcadeMode
						? 'pointer-events-none relative z-[1] h-full will-change-[opacity]'
						: isRoleSwipeTransitionActive
							? 'relative z-[1] h-full will-change-[opacity]'
							: 'relative z-[1] h-full transition-opacity duration-300'
				}
			>
			<IonGrid className="flex flex-col min-h-full ion-no-padding">
				<IonRow className="flex-1 min-h-full flex-nowrap">
					<IonCol
						className="relative min-h-full shrink-0"
						size="auto"
						sizeMd="3"
						sizeLg="3"
					>
						<ErrorBoundary fallback={null}>
							<Journey
								commonAncestor={contentRef}
								onLaunchArcade={onLaunchArcade}
								todos={journeyTodos}
								activeTodoId={data?.wayfinder?.[0]?.id}
								hideStarship={isArcadeMode}
							/>
						</ErrorBoundary>
					</IonCol>
					<IonCol
						className="min-w-0 flex-1 pb-20"
						sizeMd="6"
						sizeLg="6"
					>
						{/* TODO: Use suspense instead */}
						{loading ? (
							<div className="flex items-center justify-center h-full">
								<IonSpinner
									className="w-20 h-20"
									name="dots"
								/>
							</div>
						) : (
							<>
								{!isTodayPlanningView && (
									<IonButton
										aria-label="Load more log todos"
										color="medium"
										expand="full"
										fill="clear"
										onClick={() => {
											setLogLimit(limit => {
												const newLimit = limit + 10
												posthog.capture('load_more_log', {
													new_limit: newLimit,
												})
												return newLimit
											})
										}}
										size="small"
									>
										<IonIcon
											slot="icon-only"
											icon={chevronUpOutline}
										></IonIcon>
									</IonButton>
								)}
								<IonList
									className={cn(
										'relative mr-1 [contain:none] ion-no-padding bg-[var(--ion-item-background,#1c1c1e)]',
										isTodayPlanningView && 'mt-8',
									)}
									id="log-and-wayfinder"
								>
									{isTodayPlanningView ? (
										<>
											{(data.previousDayPickGroups.length === 0 ||
												helpEnabled) && (
												<Placeholder heading="Recently selected">
													Unfinished todos picked on previous days appear here
													chronologically. Tap any todo to add it to Today.
												</Placeholder>
											)}
											{data.previousDayPickGroups.map(group => (
												<IonItemGroup
													data-testid="previous-day-picks-group"
													key={group.date}
												>
													<JourneyLabel>
														<TimeInfo datetime={group.date}>
															<span
																className="inline lg:hidden"
																title={group.shortLabel}
															>
																{group.shortLabel}
															</span>
															<span className="hidden lg:inline">
																{group.longLabel}
															</span>
														</TimeInfo>
													</JourneyLabel>
													<div className="-mt-8">
														{group.todos.map(todo => (
															<TodoListItem
																key={todo.id}
																data-id={todo.id}
																isPickedForToday={false}
																isPlanningMode={true}
																onClick={async () => {
																	await toggleTodaySelection(
																		todo.id,
																		data.activeTodayDate,
																		'today_log',
																	)
																}}
																onCompletionChange={checkboxEvent =>
																	handleWayfinderCompletionChange(
																		checkboxEvent,
																		todo,
																		'recent',
																	)
																}
																starRole={
																	todo.starRole
																		? starRoleById.get(todo.starRole)
																		: undefined
																}
																todo={todo}
															>
																<VisitInfo todo={todo} />
															</TodoListItem>
														))}
													</div>
												</IonItemGroup>
											))}
										</>
									) : (
										<>
											{(data.log.length === 0 || helpEnabled) && (
												<Placeholder heading="Log">
													A chronological list of your completed objectives. It
													represents your journey up until today and makes it is
													easy to remind yourself what you did in the past.
												</Placeholder>
											)}
											{data.log.length > 0 &&
												logGroups.map(group => (
													<IonItemGroup key={group.shortLabel}>
														<JourneyLabel>
															<TimeInfo datetime={todayIsoDate}>
																<span
																	className="inline lg:hidden"
																	title={group.shortLabel}
																>
																	{group.shortLabel}
																</span>
																<span className="hidden lg:inline">
																	{group.longLabel}
																</span>
															</TimeInfo>
														</JourneyLabel>
														<div className="-mt-8">
															{group.todos.map(todo =>
																renderLogTodoItem(todo, data.activeTodayDate),
															)}
														</div>
													</IonItemGroup>
												))}
										</>
									)}
									<IonItemGroup>
										<JourneyLabel>
											<TimeInfo
												datetime={todayIsoDate}
												key="today"
											>
												<span
													className="inline lg:hidden"
													title={todayGroup.shortLabel}
												>
													{todayGroup.shortLabel}
												</span>
												<span className="hidden lg:inline">
													{todayGroup.longLabel}
												</span>
											</TimeInfo>
										</JourneyLabel>
										<div className="-mt-8">
											{todayGroup.todos.map(todo =>
												renderLogTodoItem(todo, data.activeTodayDate),
											)}
											<IonReorderGroup
												disabled={wayfinderOrderMode === 'star'}
												id="wayfinder"
												onIonItemReorder={async event => {
													console.debug('reorder event', { event })
													// We don't use this to reorder for us because it results in a flash of 'unordered' content.
													// Instead we re-order right away, calculate the new order ourselves, and update the DB.
													event.detail.complete()

													const fromTodo = data.wayfinder[event.detail.from]
													const toTodo = data.wayfinder[event.detail.to]
													if (!fromTodo || !toTodo) return

													if (isTodayScopedView) {
														await todoRepository.reorderTodayWayfinder(
															fromTodo.id,
															toTodo.id,
															data.activeTodayDate,
														)
														posthog.capture('todo_reordered', {
															location: 'today_wayfinder',
															from_index: event.detail.from,
															to_index: event.detail.to,
														})
														return
													}

													await todoRepository.reorderWayfinder(
														fromTodo.id,
														toTodo.id,
													)
													posthog.capture('todo_reordered', {
														location: 'wayfinder',
														from_index: event.detail.from,
														to_index: event.detail.to,
													})
												}}
											>
												{(data.wayfinder.length === 0 || helpEnabled) && (
													<Placeholder heading="Wayfinder">
														Mission-critical objectives. You should aim to do
														these next. Order them manually or use{' '}
														<em>star sort</em> to order them for you ✨
													</Placeholder>
												)}
												{data.wayfinder.length > 0 &&
													data.wayfinder.map((todo, index) => (
														<TodoListItem
															key={todo.id}
															data-id={todo.id}
															data-next-todo={index === 0}
															isPickedForToday={
																(!isTodayScopedView || isPlanningActive) &&
																isPickedForToday(todo, data.activeTodayDate)
															}
															isPlanningMode={isPlanningActive}
															onCompletionChange={checkboxEvent =>
																handleWayfinderCompletionChange(
																	checkboxEvent,
																	todo,
																	'wayfinder',
																)
															}
															onClick={async () => {
																if (isPlanningActive) {
																	await toggleTodaySelection(
																		todo.id,
																		data.activeTodayDate,
																		isTodayView ? 'today' : 'role_or_all',
																	)
																	return
																}

																openWayfinderActionSheet(
																	todo,
																	data.activeTodayDate,
																)
															}}
															ref={index === 0 ? (nextTodo as any) : undefined}
															starRole={
																todo.starRole
																	? starRoleById.get(todo.starRole)
																	: undefined
															}
															todo={todo}
														>
															<VisitInfo todo={todo} />
														</TodoListItem>
													))}
											</IonReorderGroup>
											{shouldShowWayfinderPlanButton({
												isTodayView,
												isTodaySelectionLoaded,
												hasPlannedForToday,
												isPlanningMode,
												query,
											}) && (
												<WayfinderPlanButton
													onPlan={() => setIsPlanningMode(true)}
												/>
											)}
										</div>
									</IonItemGroup>
								</IonList>
								{showDatabaseSection && (
									<>
										{(data.database.length === 0 || helpEnabled) && (
											<div className="bg-[var(--ion-item-background,#1c1c1e)]">
												<Placeholder heading="Database">
													A searchable database of future possible objectives,
													as infinite as the cosmos itself. You will never
													complete them all.
												</Placeholder>
											</div>
										)}
										{data.database.length > 0 && (
											<Database
												activeTodayDate={data.activeTodayDate}
												isPlanningMode={isPlanningActive}
												isTodayScopedView={isTodayScopedView}
												starRoleById={starRoleById}
												todayPickedTodoIdSet={todayPickedTodoIdSet}
												todos={data.database}
											/>
										)}
										<IonButton
											aria-label="Load more database todos"
											color="medium"
											expand="full"
											fill="clear"
											onClick={() => {
												setDatabaseLimit(limit => {
													const newLimit = limit + 10
													posthog.capture('load_more_database', {
														new_limit: newLimit,
													})
													return newLimit
												})
											}}
											size="small"
										>
											<IonIcon
												slot="icon-only"
												icon={chevronDownOutline}
											></IonIcon>
										</IonButton>
									</>
								)}
							</>
						)}
					</IonCol>
					<IonCol
						className="hidden md:block min-w-0"
						size="0"
						sizeMd="3"
						sizeLg="3"
					>
						{focusedStarRole && (
							<FocusedStarRolePanel
								starRole={starRoleById.get(focusedStarRole)}
							/>
						)}
					</IonCol>
				</IonRow>
			</IonGrid>
			</div>
		</IonContent>
	)
}

function WayfinderPlanButton({ onPlan }: { onPlan: () => void }) {
	return (
		<div
			className="flex justify-center px-2 py-2"
			data-no-swipe="true"
			data-testid="planning-mode-control"
		>
			<IonButton
				aria-label="Plan"
				color="warning"
				data-testid="toggle-planning-mode"
				fill="outline"
				onClick={onPlan}
				size="small"
			>
				<IonIcon
					icon={analyticsSharp}
					slot="start"
				/>
				Plan
			</IonButton>
		</div>
	)
}

function FocusedStarRolePanel({
	starRole,
}: {
	starRole: StarRole | undefined
}) {
	if (!starRole) return null
	return (
		<div className="flex flex-col items-center gap-4 p-6 pt-12 text-center">
			<StarRoleIcon
				className="text-5xl"
				starRole={starRole}
			/>
			<h2 className="text-xl font-semibold">{starRole.title}</h2>
			{starRole.description && (
				<p className="text-sm text-gray-500">{starRole.description}</p>
			)}
		</div>
	)
}

export const Database = ({
	todos,
	isPlanningMode = false,
	isTodayScopedView = false,
	activeTodayDate,
	starRoleById,
	todayPickedTodoIdSet,
}: {
	todos: Todo[]
	isPlanningMode?: boolean
	isTodayScopedView?: boolean
	activeTodayDate?: string
	starRoleById?: Map<string, StarRole>
	todayPickedTodoIdSet?: Set<string>
}) => {
	const posthog = usePostHog()
	const [present] = useTodoActionSheet()
	const toggleTodaySelection = useToggleTodaySelection()
	const onClick = useCallback(
		async (todo: Todo) => {
			if (isPlanningMode) {
				await toggleTodaySelection(todo.id, activeTodayDate, 'database')
				return
			}

			present(todo as Todo, {
				buttons: [
					{
						icon: rocketSharp,
						text: 'Move to wayfinder',
						data: {
							action: 'wayfinder',
						},
						handler: async () => {
							await todoRepository.addToTopOfWayfinder(
								todo.id,
								isTodayScopedView ? activeTodayDate : undefined,
							)
							posthog.capture('todo_moved', {
								from_list: 'database',
								to_list: 'wayfinder',
								has_star_role: !!todo.starRole,
								star_points: todo.starPoints,
							})
						},
					},
					{
						icon: checkmarkSharp,
						text: 'Complete',
						data: {
							action: 'complete',
						},
						handler: async () => {
							await markdownExportService.requestPermissionIfNeeded()
							await todoRepository.complete(todo)
						},
					},
				],
			})
		},
		[
			activeTodayDate,
			isPlanningMode,
			isTodayScopedView,
			present,
			posthog,
			toggleTodaySelection,
		],
	)

	if (todos === undefined) return null

	return (
		<DatabaseCards
			isPlanningMode={isPlanningMode}
			isTodayScopedView={isTodayScopedView}
			onTodoClick={onClick}
			starRoleById={starRoleById}
			todayPickedTodoIdSet={todayPickedTodoIdSet}
			todos={todos}
		/>
	)
}

function JourneyLabel({ children }: ComponentProps<typeof IonItemDivider>) {
	return (
		// For some reason the dividing line between items sometimes disappears without h-8
		<IonItemDivider
			// IonItemDivider has a minimum height of 30px hence the need for min-h-fit
			className="h-8 bg-transparent top-4 -translate-x-[calc(100%+(56px-100%)/2)] lg:-translate-x-[calc(100%+56px)] -translate-y-1/2 w-fit [--background:none] [--inner-padding-end:none] ion-no-padding max-w-[56px] lg:max-w-none min-h-fit [text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_8px_rgba(0,0,0,0.9)]"
			sticky
		>
			{children}
		</IonItemDivider>
	)
}

function TimeInfo({
	children,
	datetime,
}: PropsWithChildren<{ datetime: string }>) {
	return (
		<IonLabel
			className="ion-no-margin"
			color="medium"
		>
			<time dateTime={datetime}>{children}</time>
		</IonLabel>
	)
}

function useGlobalKeyboardShortcuts() {
	const posthog = usePostHog()
	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.target !== document.body) return

			if (event.key === '[') {
				event.preventDefault()
				menuController.toggle('start')
				posthog.capture('keyboard_shortcut_used', {
					shortcut_key: '[',
					action: 'toggle_start_menu',
				})
			} else if (event.key === ']') {
				event.preventDefault()
				menuController.toggle('end')
				posthog.capture('keyboard_shortcut_used', {
					shortcut_key: ']',
					action: 'toggle_end_menu',
				})
			}
		}
		document.addEventListener('keydown', handleKeyDown)
		return () => {
			document.removeEventListener('keydown', handleKeyDown)
		}
	}, [posthog])
}

/**
 * Today group needs to be separated out as unlile the others, its rendered amongst uncompleted todos as well
 */
function useCompletedTodoGroups(
	completedTodos: LogTodoListItem[],
	visits: LogTodoListItem[],
	limit: number,
): [TodoGroup[], TodoGroup] {
	return useMemo(() => {
		// Shame we can't rely on the database query order but this is necessary due to mixing in visits.
		const pastTodos = [...completedTodos, ...visits]
			.sort(
				(a, b) =>
					dayjs(a.completedAt).valueOf() - dayjs(b.completedAt).valueOf(),
			)
			.slice(-limit)
		const groups = groupByCompletedAt(pastTodos)
		const todayGroup = groups[groups.length - 1]
		const logGroups = groups.slice(0, -1)
		return [logGroups, todayGroup]
	}, [completedTodos, limit, visits])
}

type TodoCompletionChangeEvent = Parameters<
	NonNullable<ComponentProps<typeof TodoListItem>['onCompletionChange']>
>[0]

type TodoGroup = {
	longLabel: string
	shortLabel: string
	// todayDiff: number
	todos: LogTodoListItem[]
}

function VisitInfo({ todo }: { todo: TodoListItemBase }) {
	if (todo.visits === true) {
		return <IonNote>Checked in {todo.completedAt?.toDateString()}</IonNote>
	}
	if (Array.isArray(todo.visits) && todo.starPoints) {
		return (
			<PulseGraph
				visits={todo.visits}
				starPoints={todo.starPoints}
			/>
		)
	}
	return null
}
