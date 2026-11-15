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
import { Header } from '../common/Header'
import Placeholder from '../common/Placeholder'
import { StarRoleIcon } from '../common/StarRoleIcon'
import order, { calculateReorderIndices, MAX_ORDER_KEY_LENGTH } from '../common/order'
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
import { ViewMenu } from '../focus/ViewMenu'
import StarRoleSwitcherOverlay from '../focus/StarRoleSwitcherOverlay'
import { useStarRoleSwipe } from '../focus/useStarRoleSwipe'
import useView, { ViewProvider } from '../focus/view'
import Mood from '../mood'
import { MoodProvider } from '../mood/MoodContext'
import { matchesQuery } from '../search/matchesQuery'
import { TodoCard, TodoListItem } from '../todos'
import PulseGraph from '../todos/PulseGraph'
import { useTodoActionSheet } from '../todos/TodoActionSheet'
import useTodoContext, { TodoContextProvider } from '../todos/TodoContext'
import { useCreateTodoModal } from '../todos/create/useCreateTodoModal'
import { groupByCompletedAt } from '../todos/groupTodosByCompletedAt'
import todoRepository from '../todos/repository'
import { starSort, StarRoleOrderMap } from '../todos/starSort'
import { attachWayfinderMetadata } from '../todos/wayfinder'
import { useSnoozeTodoModal } from '../todos/snooze/useSnoozeTodoModal'
import { useTodoPopover } from '../todos/useTodoPopover'
import { SettingsMenu } from '../settings/SettingsMenu'
import useSettings from '../settings/useSettings'
import { PEEK_BREAKPOINT, Search } from '../search'
import { Journey } from '../starship/Journey'
import { useHelp } from '../common/HelpContext'
import SpaceArcadeCanvas from '../arcade/SpaceArcadeCanvas'

const Home = () => {
	const searchModalRef = useRef<HTMLIonModalElement>(null)
	const openSearchRef = useRef<
		((focus?: boolean, breakpoint?: number, initialQuery?: string) => Promise<void>) | null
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
		((focus?: boolean, breakpoint?: number, initialQuery?: string) => Promise<void>) | null
	>
	searchModalRef: RefObject<HTMLIonModalElement | null>
}) {
	const starRoles = useLiveQuery(() => db.starRoles.toArray())
	const { headerTitle, onPointerDown, overlayProps } =
		useStarRoleSwipe(starRoles)

	return (
		<IonPage id="main-content">
			<Header title={headerTitle}></Header>
			<TodoLists
				onContentPointerDown={onPointerDown}
				openSearchRef={openSearchRef}
				starRoles={starRoles}
			/>
			<div className="absolute hidden xl:block bottom-4 left-4">
				<Mood />
			</div>
			<Search modalRef={searchModalRef} openRef={openSearchRef} />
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
}: {
	onContentPointerDown: (event: PointerEvent) => void
	openSearchRef: RefObject<
		((focus?: boolean, breakpoint?: number, initialQuery?: string) => Promise<void>) | null
	>
	starRoles: StarRole[] | undefined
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
	const { focusedStarRole, inActiveStarRoles, query, setQuery } = useView()
	const [presentCreateTodoModal] = useCreateTodoModal()
	const [presentTodoActionSheet] = useTodoActionSheet()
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
			todoRepository.migrateAsteroidFieldToWayfinder()
		}
	}, [asteroidFieldCount])

	useEffect(() => {
		todoRepository.pruneOrphanedWayfinderEntries()
	}, [])

	const data = useLiveQuery<{
		log: LogTodoListItem[]
		visits: LogTodoListItem[]
		wayfinder: WayfinderTodoListItem[]
		database: Todo[]
	}>(async () => {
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
						.filter(
							(todo): todo is NonNullable<typeof todo> => todo !== null,
						)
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
			starRolesOrder.forEach(({ starRoleId, order: o }) => {
				starRoleOrderMap.set(starRoleId, o)
			})
		}

		const wayfinderOrder = await db.wayfinderOrder.orderBy('order').toArray()
		const wayfinderTodoIds = wayfinderOrder.map(({ todoId }) => todoId)
		const wayfinderTodosPromise = Promise.all([
			db.todos.bulkGet(wayfinderTodoIds),
			db.visits.where('todoId').anyOf(wayfinderTodoIds).toArray(),
		]).then(([wayfinderTodos, visits]) => {
			const hasOrphanedWayfinderEntries = wayfinderTodos.some(
				todo => todo === undefined || Boolean(todo.completedAt),
			)
			if (hasOrphanedWayfinderEntries) {
				setTimeout(() => {
					todoRepository.pruneOrphanedWayfinderEntries()
				}, 0)
			}

			const filtered = attachWayfinderMetadata(
				wayfinderTodos,
				visits,
				wayfinderOrder,
				query,
				inActiveStarRoles,
			)

			if (wayfinderOrderMode === 'star') {
				return starSort(filtered, starRoleOrderMap).map((todo, index) => ({
					...todo,
					order: index.toString(),
				}))
			}

			return filtered
		})

		const databaseTodosPromise =
			wayfinderOrderMode === 'star'
				? db.todos
						.where('id')
						.noneOf(wayfinderTodoIds)
						.and(
							todo =>
								todo.completedAt === undefined &&
								matchesQuery(query, todo) &&
								(Boolean(query) || inActiveStarRoles(todo)),
						)
						.toArray()
						.then(todos =>
							starSort(todos, starRoleOrderMap).slice(0, databaseLimit),
						)
				: db.todos
						.where('id')
						.noneOf(wayfinderTodoIds)
						.and(
							todo =>
								todo.completedAt === undefined &&
								matchesQuery(query, todo) &&
								(Boolean(query) || inActiveStarRoles(todo)),
						)
						.reverse()
						.limit(databaseLimit)
						.toArray()

		const [log, visits, wayfinder, database] = await Promise.all([
			logTodosPromise,
			visitsPromise,
			wayfinderTodosPromise,
			databaseTodosPromise,
		])
		return {
			log: log.reverse(),
			visits: visits,
			wayfinder,
			database: database,
		}
	}, [inActiveStarRoles, databaseLimit, logLimit, query, wayfinderOrderMode])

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

	// Keyboard shortcut stuff
	const [isArcadeMode, setIsArcadeMode] = useState(false)
	const [arcadeLaunchVelocity, setArcadeLaunchVelocity] = useState<
		{ vx: number; vy: number } | undefined
	>(undefined)
	const [anchoredPlanetPositions, setAnchoredPlanetPositions] = useState<
		Record<string, { x: number; y: number }>
	>({})

	const handleLaunchArcade = useCallback(
		(initialVelocity?: { vx: number; vy: number }) => {
			if (typeof document !== 'undefined') {
				const captured: Record<string, { x: number; y: number }> = {}
				const elements = document.querySelectorAll('[data-todo-id]')
				elements.forEach(element => {
					const todoId = element.getAttribute('data-todo-id')
					if (!todoId) return
					const rect = element.getBoundingClientRect()
					if (rect.width > 0 && rect.height > 0) {
						captured[todoId] = {
							x: Math.max(80, Math.min(840, rect.left + rect.width * 0.35)),
							y: Math.max(70, Math.min(480, rect.top + rect.height / 2)),
						}
					}
				})
				setAnchoredPlanetPositions(captured)
			}
			setArcadeLaunchVelocity(initialVelocity)
			setIsArcadeMode(true)
		},
		[],
	)

	const arcadeSectorTodos = useMemo(() => {
		const combined = [...(data?.wayfinder ?? []), ...(data?.database ?? [])]
		if (combined.length > 0) {
			return combined
		}
		return [
			{
				id: 'sector-beacon-alpha',
				title: 'Create your first Wayfinder objective',
				starPoints: 5,
			},
			{
				id: 'sector-beacon-beta',
				title: 'Explore deep work planets in StarFocus',
				starPoints: 13,
			},
		]
	}, [data?.database, data?.wayfinder])

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.target !== document.body) return

			if (event.key === 'g' || event.key === 'G') {
				event.preventDefault()
				setIsArcadeMode(previous => {
					if (!previous) {
						handleLaunchArcade()
					}
					return !previous
				})
			} else if (event.key === 'c') {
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
		handleLaunchArcade,
		nextTodoPosition,
		openCreateTodoModal,
		posthog,
	])

	const [presentSnoozeTodoModal] = useSnoozeTodoModal()
	const [presentCompletionPopover] = useTodoPopover()
	const { helpEnabled } = useHelp()

	// Ionic's React wrapper registers camelCase "pointerDown" instead of "pointerdown" on web components, so attach natively.
	useEffect(() => {
		const contentElement = contentRef.current
		if (!contentElement) {
			return
		}

		contentElement.addEventListener('pointerdown', onContentPointerDown)
		return () => {
			contentElement.removeEventListener('pointerdown', onContentPointerDown)
		}
	}, [onContentPointerDown])

	return (
		<IonContent
			className="relative touch-pan-y"
			ref={contentRef}
			onIonScroll={() => setIsScrolling(true)}
			onIonScrollEnd={() => setIsScrolling(false)}
			scrollEvents={true}
		>
			<IonFab
				className="left-0 lg:left-[calc((100vw/12*3)-56px)] bottom-0"
				slot="fixed"
				horizontal="start"
				vertical="bottom"
			>
				<div className="flex flex-col lg:flex-row items-center lg:items-end gap-1 lg:-translate-x-[calc(100%-56px)]">
					<div className="flex flex-col lg:flex-row items-center gap-1">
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
							<IonIcon slot="icon-only" icon={isScrolling ? rocketSharp : searchSharp} />
						</IonButton>
						<IonButton
							id="view-menu-button"
							onClick={
								isScrolling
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
								icon={isScrolling ? snowSharp : filterSharp}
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
				</div>
			</IonFab>
			{isArcadeMode && (
				<div
					data-testid="home-arcade-stage"
					className="fixed inset-x-0 top-14 bottom-0 z-30 p-3 sm:p-6"
				>
					<SpaceArcadeCanvas
						active={isArcadeMode}
						todos={arcadeSectorTodos}
						starRoles={starRoles ?? []}
						anchoredPositions={anchoredPlanetPositions}
						initialVelocity={arcadeLaunchVelocity}
						onExitArcade={() => setIsArcadeMode(false)}
						onSelectTodoPlanet={todoId => {
							const matched = arcadeSectorTodos.find(
								candidate => candidate.id === todoId,
							)
							if (matched && (data?.wayfinder?.length || data?.database?.length)) {
								setIsArcadeMode(false)
								presentTodoActionSheet(matched)
							}
						}}
						className="h-full w-full shadow-2xl"
					/>
				</div>
			)}
			<div
				id="home-productivity-overlay"
				data-testid="home-productivity-overlay"
				data-arcade-mode={String(isArcadeMode)}
				style={{ opacity: isArcadeMode ? 0 : 1 }}
				className={
					isArcadeMode
						? 'pointer-events-none h-full opacity-0 transition-opacity duration-300'
						: 'h-full opacity-100 transition-opacity duration-300'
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
						<Journey
							commonAncestor={contentRef}
							onLaunchArcade={handleLaunchArcade}
							todos={journeyTodos}
							activeTodoId={data?.wayfinder?.[0]?.id}
						/>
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
								<IonButton
									aria-label="Load more log todos"
									color="medium"
									expand="full"
									fill="clear"
									onClick={() => {
										setLogLimit(limit => {
											const newLimit = limit + 10
											posthog.capture('load_more_log', { new_limit: newLimit })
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
								<IonList
									className="relative mr-1 [contain:none] ion-no-padding"
									id="log-and-wayfinder"
								>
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
													<TimeInfo
														datetime={new Date().toISOString().split('T')[0]}
													>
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
															key={
																todo.visits === true
																	? `${todo.id}-${todo.completedAt}`
																	: todo.id
															}
															onClick={_event => {
																presentTodoActionSheet(todo)
															}}
															onCompletionChange={async _event => {
																if (todo.visits) {
																	alert(
																		'Deletion of visits not implemented yet',
																	)
																} else {
																	await markdownExportService.requestPermissionIfNeeded()
																	await todoRepository.uncomplete(todo)
																	setLogLimit(limit => limit - 1)
																	posthog.capture('todo_uncompleted', {
																		todo_id: todo.id,
																		location: 'log',
																	})
																}
															}}
															starRole={starRoles?.find(
																starRole => todo.starRole === starRole.id,
															)}
															todo={todo}
														>
															<VisitInfo todo={todo} />
														</TodoListItem>
													))}
												</div>
											</IonItemGroup>
										))}
									<IonItemGroup>
										<JourneyLabel>
											<TimeInfo
												datetime={new Date().toISOString().split('T')[0]}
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
											{todayGroup.todos.map(todo => (
												<TodoListItem
													key={
														todo.visits === true
															? `${todo.id}-${todo.completedAt}`
															: todo.id
													}
													onClick={() => {
														presentTodoActionSheet(todo)
													}}
													onCompletionChange={async _event => {
														if (todo.visits) {
															alert('Deletion of visits not implemented yet')
														} else {
															await markdownExportService.requestPermissionIfNeeded()
															await todoRepository.uncomplete(todo)
															setLogLimit(limit => limit - 1)
															posthog.capture('todo_uncompleted', {
																todo_id: todo.id,
																location: 'log',
															})
														}
													}}
													starRole={starRoles?.find(
														starRole => todo.starRole === starRole.id,
													)}
													todo={todo}
												>
													<VisitInfo todo={todo} />
												</TodoListItem>
											))}
											<IonReorderGroup
												disabled={wayfinderOrderMode === 'star'}
												id="wayfinder"
												onIonItemReorder={async event => {
													console.debug('reorder event', { event })
													// We don't use this to reorder for us because it results in a flash of 'unordered' content.
													// Instead we re-order right away, calculate the new order ourselves, and update the DB.
													event.detail.complete()

													/* If the todo moves down then all the todos after its target location must be nudged up
													 * If the todo moves up then all the todos
													 */
													// TODO: Could make this easier with IDs in the DOM
													const fromTodo = data.wayfinder[event.detail.from]
													const toTodo = data.wayfinder[event.detail.to]

													const wayfinderTodos = await db.wayfinderOrder
														.orderBy('order')
														.toArray()
													const unfilteredFromIndex = wayfinderTodos.findIndex(
														({ todoId }) => todoId === fromTodo.id,
													)
													const unfilteredToIndex = wayfinderTodos.findIndex(
														({ todoId }) => todoId === toTodo.id,
													)

													const [startIndex, endIndex] =
														calculateReorderIndices(
															unfilteredFromIndex,
															unfilteredToIndex,
														)
													const start = wayfinderTodos[startIndex]?.order
													const end = wayfinderTodos[endIndex]?.order
													const newOrder = order(start, end)

													console.debug('Re-ordering', {
														originalFromIndex: event.detail.from,
														orignialToIndex: event.detail.to,
														unfilteredFromIndex,
														unfilteredToIndex,
														start,
														end,
														newOrder,
													})

													await db.wayfinderOrder.update(fromTodo.id, {
														order: newOrder,
													})
													if (newOrder.length > MAX_ORDER_KEY_LENGTH) {
														await todoRepository.rebalanceWayfinderOrder(newOrder, 'drag_and_drop')
													}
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
															onCompletionChange={async checkboxEvent => {
																if (todo.starPoints) {
																	presentCompletionPopover(checkboxEvent, todo, {
																		onDidDismiss: async overlayEvent => {
																			console.debug(
																				'popover did dismiss',
																				overlayEvent,
																			)
																			if (overlayEvent.detail.role === 'visit') {
																				await db.visits.add({
																					todoId: todo.id,
																					date: new Date(),
																				})
																				posthog.capture('todo_visited', {
																					todo_id: todo.id,
																				})
																			} else if (
																				overlayEvent.detail.role === 'snooze'
																			) {
																				await db.visits.add({
																					todoId: todo.id,
																					date: new Date(),
																				})
																				posthog.capture('todo_visited', {
																					todo_id: todo.id,
																				})
																				presentSnoozeTodoModal(
																					todo,
																					ListType.wayfinder,
																				)
																			} else if (
																				overlayEvent.detail.role === 'complete'
																			) {
																				if (checkboxEvent.detail.checked) {
																					await markdownExportService.requestPermissionIfNeeded()
																					await todoRepository.complete(todo)
																					setLogLimit(limit => limit + 1)
																					posthog.capture('todo_completed', {
																						location: 'wayfinder',
																						has_star_role: !!todo.starRole,
																						star_points: todo.starPoints,
																					})
																				} else {
																					await markdownExportService.requestPermissionIfNeeded()
																					await todoRepository.uncomplete(todo)
																					setLogLimit(limit => limit - 1)
																					posthog.capture('todo_uncompleted', {
																						todo_id: todo.id,
																						location: 'wayfinder',
																					})
																				}
																			}
																		},
																	})
																} else {
																	if (checkboxEvent.detail.checked) {
																		await markdownExportService.requestPermissionIfNeeded()
																		await todoRepository.complete(todo)
																		setLogLimit(limit => limit + 1)
																		posthog.capture('todo_completed', {
																			location: 'wayfinder',
																			has_star_role: !!todo.starRole,
																			star_points: todo.starPoints,
																		})
																	} else {
																		await markdownExportService.requestPermissionIfNeeded()
																		await todoRepository.uncomplete(todo)
																		setLogLimit(limit => limit - 1)
																		posthog.capture('todo_uncompleted', {
																			todo_id: todo.id,
																			location: 'wayfinder',
																		})
																	}
																}
															}}
															onClick={() => {
																presentTodoActionSheet(todo, {
																	buttons: [
																		{
																			icon: arrowUpSharp,
																			text: 'Move to top',
																			data: {
																				action: 'top',
																			},
																			handler: async () => {
																				const wayfinderTodos =
																					await db.wayfinderOrder
																						.orderBy('order')
																						.toArray()
																				const newOrder = order(
																					undefined,
																					wayfinderTodos[0]?.order,
																				)

																				await db.wayfinderOrder.update(
																					todo.id,
																					{
																						order: newOrder,
																					},
																				)
																			},
																		},
																		{
																			icon: snowSharp,
																			text: 'Move to database',
																			data: {
																				action: 'database',
																			},
																			handler: async () => {
																				db.transaction(
																					'rw',
																					db.wayfinderOrder,
																					async () => {
																						await db.wayfinderOrder.delete(
																							todo.id,
																						)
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
																		{
																			icon: timeSharp,
																			text: 'Snooze',
																			data: {
																				action: 'snooze',
																			},
																			handler: () =>
																				presentSnoozeTodoModal(
																					todo,
																					ListType.wayfinder,
																				),
																		},
																	],
																})
															}}
															ref={
																index === 0
																	? (nextTodo as any)
																	: undefined
															}
															starRole={starRoles?.find(
																starRole => todo.starRole === starRole.id,
															)}
															todo={{ ...todo }}
														>
															<VisitInfo todo={todo} />
														</TodoListItem>
													))}
											</IonReorderGroup>
										</div>
									</IonItemGroup>
								</IonList>
								{(data.database.length === 0 || helpEnabled) && (
									<div className="bg-[--ion-item-background]">
										<Placeholder heading="Database">
											A searchable database of future possible objectives, as
											infinite as the cosmos itself. You will never complete
											them all.
										</Placeholder>
									</div>
								)}
								{data.database.length > 0 && <Database todos={data.database} />}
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
					</IonCol>
					<IonCol
						className="hidden md:block min-w-0"
						size="0"
						sizeMd="3"
						sizeLg="3"
					>
						{focusedStarRole && (
							<FocusedStarRolePanel
								starRole={starRoles?.find(sr => sr.id === focusedStarRole)}
							/>
						)}
					</IonCol>
				</IonRow>
			</IonGrid>
			</div>
		</IonContent>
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

export const Database = ({ todos }: { todos: Todo[] }) => {
	const posthog = usePostHog()
	const [present] = useTodoActionSheet()
	const onClick = useCallback(
		todo => {
			present(todo as Todo, {
				buttons: [
					{
						icon: rocketSharp,
						text: 'Move to wayfinder',
						data: {
							action: 'wayfinder',
						},
						handler: async () => {
							db.transaction('rw', db.wayfinderOrder, async () => {
								const wayfinderOrder = await db.wayfinderOrder
									.orderBy('order')
									.limit(1)
									.keys()
								await db.wayfinderOrder.add({
									todoId: todo.id,
									order: order(undefined, wayfinderOrder[0]?.toString()),
								})
							})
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
		[present, posthog],
	)

	if (todos === undefined) return null

	return (
		<section id="database">
			<IonGrid className="ion-no-padding ion-margin-vertical">
				<IonRow className="gap-2">
					{todos.map(todo => (
						<TodoCard
							key={todo.id}
							onClick={_event => {
								onClick(todo)
							}}
							todo={todo}
						/>
					))}
				</IonRow>
			</IonGrid>
		</section>
	)
}

function JourneyLabel({ children }: ComponentProps<typeof IonItemDivider>) {
	return (
		// For some reason the dividing line between items sometimes disappears without h-8
		<IonItemDivider
			// IonItemDivider has a minimum height of 30px hence the need for min-h-fit
			className="h-8 bg-transparent top-4 -translate-x-[calc(100%+(56px-100%)/2)] lg:-translate-x-[calc(100%+56px)] -translate-y-1/2 w-fit [--background:none] [--inner-padding-end:none] ion-no-padding max-w-[56px] lg:max-w-none min-h-fit"
			sticky
		>
			<span className="inline-flex items-center rounded-full border border-white/10 bg-neutral-950/50 px-2 py-0.5 text-xs backdrop-blur-md">
				{children}
			</span>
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
