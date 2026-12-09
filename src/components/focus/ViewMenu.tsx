import { menuController } from '@ionic/core/components'
import {
	IonButton,
	IonContent,
	IonFooter,
	IonHeader,
	IonIcon,
	IonItem,
	IonItemDivider,
	IonItemGroup,
	IonLabel,
	IonList,
	IonMenu,
	IonSegment,
	IonSegmentButton,
	IonSpinner,
	IonToggle,
	IonToolbar,
	isPlatform,
} from '@ionic/react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
	analyticsSharp,
	checkmarkSharp,
	layersSharp,
	locateOutline,
	reorderThreeSharp,
	rocketSharp,
	sparklesSharp,
	sunnySharp,
} from 'ionicons/icons'
import { StarRoleIcon } from '../common/StarRoleIcon'
import Title from '../common/Title'
import { db, StarRole, StarRoleGroup } from '../db'
import useGroupedStarRoles from '../starRoleGroups/useStarRoleGroups'
import { TODAY_VIEW_ID } from './starRoleSwipe'
import useView from './view'
import useSettings from '../settings/useSettings'
import useKeyboardShortcuts from '../common/useKeyboardShortcut'
import { cn } from '../common/cn'
import { usePostHog } from 'posthog-js/react'
import { StarRoleOrderMap } from '../todos/starSort'
import { formatLocalCalendarDate } from '../todos/wayfinder'
import {
	computeVisibleTodayStarSortUpdates,
	computeVisibleWayfinderStarSortUpdates,
} from './starSortToManualOrder'
import Mood from '../mood'

export const ViewMenu = () => {
	const posthog = usePostHog()
	const queryResult = useLiveQuery(() =>
		Promise.all([db.starRoles.toArray(), db.starRoleGroups.toArray()]),
	)
	const isLoading = queryResult === undefined
	const {
		inActiveStarRoles,
		isPlanningMode,
		isTodayView,
		query,
		selectedForTodayCount,
		setIsPlanningMode,
	} = useView()
	const hasPlannedForToday = selectedForTodayCount > 0

	const wayfinderOrderMode = useSettings('#wayfinderOrderMode')

	useKeyboardShortcuts(event => {
		if (event.key === 'm') {
			const newMode = wayfinderOrderMode === 'manual' ? 'star' : 'manual'
			db.settings.put({
				key: '#wayfinderOrderMode',
				value: newMode,
			})
			posthog.capture('wayfinder_order_mode_changed', {
				new_mode: newMode,
			})
		}
	}, [])

	async function copyStarSortToManualOrder() {
		await db.transaction(
			'rw',
			[
				db.starRolesOrder,
				db.wayfinderOrder,
				db.todayOrder,
				db.todos,
				db.settings,
			],
			async () => {
				const starRolesOrder = await db.starRolesOrder.toArray()
				const starRoleOrderMap: StarRoleOrderMap = new Map(
					starRolesOrder.map(({ starRoleId, order: roleOrder }) => [
						starRoleId,
						roleOrder,
					]),
				)

				if (isTodayView && !query) {
					const activeTodayDate = formatLocalCalendarDate()
					const todayEntries = await db.todayOrder
						.where('pickedDate')
						.equals(activeTodayDate)
						.toArray()
					const todoIds = todayEntries.map(entry => entry.todoId)
					const [todos, wayfinderEntries] = await Promise.all([
						db.todos.bulkGet(todoIds),
						db.wayfinderOrder.bulkGet(todoIds),
					])
					const todayUpdates = computeVisibleTodayStarSortUpdates(
						todayEntries,
						wayfinderEntries,
						todos,
						starRoleOrderMap,
						activeTodayDate,
					)
					if (todayUpdates.length > 0) {
						await db.todayOrder.bulkPut(todayUpdates)
					}
				} else {
					const entries = await db.wayfinderOrder.toArray()
					const todos = await db.todos.bulkGet(
						entries.map(entry => entry.todoId),
					)
					const updates = computeVisibleWayfinderStarSortUpdates(
						entries,
						todos,
						starRoleOrderMap,
						query,
						inActiveStarRoles,
					)
					if (updates.length > 0) {
						await db.wayfinderOrder.bulkPut(updates)
					}
				}

				await db.settings.put({ key: '#wayfinderOrderMode', value: 'manual' })
			},
		)
	}

	return (
		<IonMenu
			contentId="main-content"
			id="view-menu"
			side="start"
			swipeGesture={false}
			type="push"
		>
			<IonHeader>
				<IonToolbar>
					<Title>Views</Title>
				</IonToolbar>
			</IonHeader>
			<IonContent className="space-y-4 ion-padding">
				<IonSegment
					onIonChange={event => {
						db.settings.put({
							key: '#wayfinderOrderMode',
							value: event.detail.value,
						})
						posthog.capture('wayfinder_order_mode_changed', {
							new_mode: event.detail.value,
						})
					}}
					scrollable={true}
					value={wayfinderOrderMode || 'manual'}
				>
					<IonSegmentButton value="manual">
						<IonLabel color="secondary">Manual</IonLabel>
						<IonIcon
							color="secondary"
							icon={reorderThreeSharp}
						></IonIcon>
					</IonSegmentButton>
					<IonSegmentButton value="star">
						<IonLabel color="tertiary">Star sort</IonLabel>
						<IonIcon
							color="tertiary"
							icon={sparklesSharp}
						></IonIcon>
					</IonSegmentButton>
				</IonSegment>
				{wayfinderOrderMode === 'star' && (
					<IonButton
						color="tertiary"
						expand="block"
						onClick={copyStarSortToManualOrder}
					>
						Copy to manual order
						<IonIcon
							slot="end"
							icon={reorderThreeSharp}
						></IonIcon>
					</IonButton>
				)}
				<IonButton
					expand="block"
					routerLink="/constellation"
				>
					Edit roles
					<IonIcon
						slot="end"
						icon={rocketSharp}
					></IonIcon>
				</IonButton>
				{hasPlannedForToday && (
					<IonButton
						color="warning"
						data-testid="toggle-planning-mode"
						expand="block"
						fill={isPlanningMode ? 'solid' : 'outline'}
						onClick={async () => {
							setIsPlanningMode(previous => !previous)
							await menuController.close('start')
						}}
					>
						{isPlanningMode ? 'Finish planning' : 'Plan'}
						<IonIcon
							slot="end"
							icon={isPlanningMode ? checkmarkSharp : analyticsSharp}
						></IonIcon>
					</IonButton>
				)}
				{isLoading ? (
					<IonSpinner
						className="w-20 h-20"
						name="dots"
					/>
				) : (
					<div className="space-y-2">
						<StarRolesList
							starRoles={queryResult[0]}
							starRoleGroups={queryResult[1]}
						/>
					</div>
				)}
			</IonContent>
			<IonFooter className="xl:hidden!">
				<IonToolbar>
					<div className="flex justify-center py-1">
						<Mood />
					</div>
				</IonToolbar>
			</IonFooter>
		</IonMenu>
	)
}

function StarRolesList({
	starRoles,
	starRoleGroups,
}: {
	starRoles: StarRole[]
	starRoleGroups: StarRoleGroup[]
}) {
	const starRolesByGroup = useGroupedStarRoles(starRoles, starRoleGroups)
	const {
		activateAllStarRoles,
		activateStarRole,
		activateTodayView,
		activeStarRoles,
		allStarRolesActive,
		deactivateStarRole,
		isTodayView,
		setActiveStarRoles,
	} = useView()

	return (
		<IonList>
			<IonItem
				data-testid="view-menu-today"
				lines="none"
			>
				<IonIcon
					color="warning"
					icon={sunnySharp}
					slot="end"
				/>
				<IonLabel>Today</IonLabel>
				<IonButton
					aria-label="Focus Today"
					fill="clear"
					onClick={() => {
						activateTodayView()
					}}
					shape="round"
					size="small"
					slot="end"
				>
					<IonIcon
						icon={locateOutline}
						slot="icon-only"
					></IonIcon>
				</IonButton>
				<IonToggle
					checked={isTodayView}
					color="secondary"
					className="font-bold"
					onIonChange={event => {
						if (event.detail.checked) {
							activateTodayView()
						} else if (isTodayView) {
							setActiveStarRoles([])
						}
					}}
					slot="end"
				></IonToggle>
			</IonItem>
			{starRolesByGroup.map(starRoleGroup => (
				<IonItemGroup key={starRoleGroup.id}>
					<IonItemDivider
						className={cn(
							'[--background:transparent]',
							isPlatform('ios') && '[--inner-padding-end:1rem]',
						)}
					>
						<IonIcon
							color="light"
							icon={layersSharp}
							slot="end"
						/>
						<IonLabel>{starRoleGroup.title}</IonLabel>
						{/* Wrapping div necessary to align items with ion items */}
						<div
							className="flex items-center"
							slot="end"
						>
							<IonButton
								fill="clear"
								onClick={() => {
									setActiveStarRoles(
										starRoleGroup.starRoles.map(({ id }) => id),
									)
								}}
								shape="round"
								size="small"
							>
								<IonIcon
									icon={locateOutline}
									slot="icon-only"
								></IonIcon>
							</IonButton>
							<IonToggle
								checked={
									!isTodayView &&
									starRoleGroup.starRoles.length !== 0 &&
									starRoleGroup.starRoles.every(starRole =>
										activeStarRoles.includes(starRole.id),
									)
								}
								disabled={starRoleGroup.starRoles.length === 0}
								color="secondary"
								className="font-bold"
								onIonChange={event => {
									if (event.detail.checked) {
										const groupRoleIds = starRoleGroup.starRoles.map(
											({ id }) => id,
										)
										setActiveStarRoles(
											Array.from(
												new Set([
													...activeStarRoles.filter(
														id => id !== TODAY_VIEW_ID,
													),
													...groupRoleIds,
												]),
											),
										)
									} else if (!isTodayView) {
										setActiveStarRoles(
											activeStarRoles.filter(
												id =>
													!starRoleGroup.starRoles.some(role => role.id === id),
											),
										)
									}
								}}
							></IonToggle>
						</div>
					</IonItemDivider>
					{starRoleGroup.starRoles.map(starRole => (
						<IonItem
							className="ml-2"
							key={starRole.id}
							lines="none"
						>
							<StarRoleIcon
								slot="end"
								starRole={starRole}
							/>
							<IonLabel>{starRole?.title}</IonLabel>
							<IonButton
								fill="clear"
								onClick={() => {
									setActiveStarRoles([starRole.id])
								}}
								shape="round"
								slot="end"
								size="small"
							>
								<IonIcon
									icon={locateOutline}
									slot="icon-only"
								></IonIcon>
							</IonButton>
							<IonToggle
								checked={
									!isTodayView && activeStarRoles.includes(starRole.id)
								}
								color="secondary"
								onIonChange={event => {
									event.detail.checked
										? activateStarRole(starRole.id)
										: deactivateStarRole(starRole.id)
								}}
								slot="end"
							></IonToggle>
						</IonItem>
					))}
				</IonItemGroup>
			))}
			<IonItem
				data-testid="view-menu-all"
				lines="none"
			>
				<IonIcon
					color="primary"
					icon={sparklesSharp}
					slot="end"
				/>
				<IonLabel>All</IonLabel>
				<IonButton
					aria-label="Focus All"
					fill="clear"
					onClick={() => {
						activateAllStarRoles()
					}}
					shape="round"
					size="small"
					slot="end"
				>
					<IonIcon
						icon={locateOutline}
						slot="icon-only"
					></IonIcon>
				</IonButton>
				<IonToggle
					checked={allStarRolesActive}
					color="secondary"
					className="font-bold"
					onIonChange={event => {
						if (event.detail.checked) {
							activateAllStarRoles()
						} else if (allStarRolesActive) {
							setActiveStarRoles([])
						}
					}}
					slot="end"
				></IonToggle>
			</IonItem>
		</IonList>
	)
}
