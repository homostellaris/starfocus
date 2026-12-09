import {
	IonCard,
	IonCardHeader,
	IonCardTitle,
	IonCheckbox,
	IonGrid,
	IonIcon,
	IonItem,
	IonLabel,
	IonReorder,
	IonRow,
	IonText,
	isPlatform,
} from '@ionic/react'
import dayjs from 'dayjs'
import {
	calendarSharp,
	sunnyOutline,
	sunnySharp,
	timeSharp,
} from 'ionicons/icons'
import {
	type ComponentProps,
	forwardRef,
	type JSX,
	type MouseEventHandler,
	type PropsWithChildren,
} from 'react'
import { cn } from '../common/cn'
import { StarRoleIcon } from '../common/StarRoleIcon'
import starScale from '../common/starScale'
import type { StarRole, Todo as TodoType, WayfinderMeta } from '../db'
import { useDebug } from '../useDebug'

function isIosPlatform(): boolean {
	return typeof window !== 'undefined' && isPlatform('ios')
}

export const TodoListItem = forwardRef<
	HTMLDivElement,
	PropsWithChildren<
		{
			starRole?: StarRole
			todo: TodoType & Partial<WayfinderMeta>
			isPickedForToday?: boolean
			isPlanningMode?: boolean
			onCompletionChange: ComponentProps<typeof IonCheckbox>['onIonChange']
			onClick: MouseEventHandler<HTMLElement>
		} & JSX.IntrinsicElements['div']
	>
>(function TodoListItem(
	{
		children,
		starRole,
		todo: { starPoints = 0, ...todo },
		isPickedForToday = false,
		isPlanningMode = false,
		onCompletionChange,
		onClick,
		...props
	},
	ref,
) {
	const [debug] = useDebug()
	const isIos = isIosPlatform()

	return (
		<div
			key={todo.id}
			ref={ref}
			id={`todo-${todo.id}`}
			data-todo-id={todo.id}
			{...props}
		>
			<IonItem
				button
				className={cn(
					'[--inner-padding-top:0.5rem] [--inner-padding-bottom:0.5rem]',
					isPickedForToday &&
						'border-l-2 border-amber-400 [--background:rgba(245,158,11,0.08)]',
				)}
				detail={false}
				data-class="todo"
				data-picked-for-today={isPickedForToday ? 'true' : 'false'}
			>
				<IonCheckbox
					aria-label="Complete todo"
					checked={!!todo.completedAt}
					slot="start"
					onClick={event => {
						// Prevents the IonItem onClick from firing when completing a todo
						event.stopPropagation()
					}}
					onIonChange={onCompletionChange}
				/>
				{starPoints ? (
					<span
						className={cn(
							'!font-mono grow-0 min-w-[2ch] text-base',
							starScale[starPoints]?.textColor,
						)}
						data-star-points={starPoints}
						slot="start"
					>
						{starPoints}
					</span>
				) : (
					<IonText
						className={cn('!font-mono grow-0 min-w-[2ch] text-base')}
						color="light"
						slot="start"
					>
						0
					</IonText>
				)}
				<div
					className="grow min-w-0"
					onClick={onClick}
				>
					<IonLabel data-class="title">{todo?.title}</IonLabel>
					{debug && (
						<span className="space-x-2">
							<data className="text-xs text-gray-500">{todo.id}</data>
							{todo.order ? (
								<data className="text-xs text-gray-500">{todo.order}</data>
							) : null}
							{todo.completedAt ? (
								<data className="text-xs text-gray-500">
									{todo.completedAt?.toISOString()}
								</data>
							) : null}
						</span>
					)}
					{children}
				</div>
				{(isPickedForToday || isPlanningMode) && (
					<IonIcon
						aria-label={
							isPickedForToday ? 'Picked for Today' : 'Tap to pick for Today'
						}
						className={cn(isIos && 'ml-4')}
						color={isPickedForToday ? 'warning' : 'medium'}
						data-testid={
							isPickedForToday
								? 'today-picked-indicator'
								: 'today-unpicked-indicator'
						}
						icon={isPickedForToday ? sunnySharp : sunnyOutline}
						onClick={onClick}
						slot="end"
						title={
							isPickedForToday ? 'Picked for Today' : 'Tap to pick for Today'
						}
					/>
				)}
				<SnoozeIcon
					className={cn('ion-hide-sm-down', isIos && 'ml-4')}
					slot="end"
					todo={todo}
				/>
				<StarRoleIcon
					className={cn(isIos && 'ml-4')}
					slot="end"
					starRole={starRole}
				/>
				{todo.completedAt ? (
					<IonIcon
						className={cn(isIos && 'ml-4')}
						color="medium"
						icon={calendarSharp}
						slot="end"
						title={`Completed on ${todo.completedAt?.toDateString()}`}
					></IonIcon>
				) : (
					<IonReorder
						// -mr-1 is a hack to negate the padding built into the SVG in order to align it with the log todo icons
						className={cn('-mr-1', isIos && 'ml-4')}
						slot="end"
					></IonReorder>
				)}
			</IonItem>
		</div>
	)
})

export function TodoCard({
	todo,
	starRole,
	isPickedForToday = false,
	isPlanningMode = false,
	className,
	...props
}: {
	todo: TodoType
	starRole?: StarRole
	isPickedForToday?: boolean
	isPlanningMode?: boolean
} & ComponentProps<typeof IonCard>) {
	const starPoints =
		typeof todo.starPoints === 'number' &&
		Number.isFinite(todo.starPoints) &&
		todo.starPoints > 0
			? todo.starPoints
			: undefined
	const showTodayIndicator = isPickedForToday || isPlanningMode

	return (
		<IonCard
			className={cn(
				'w-fit max-w-full cursor-pointer ion-no-margin',
				isPickedForToday &&
					'border-l-2 border-amber-400 [--background:rgba(245,158,11,0.08)]',
				className,
			)}
			data-class="todo"
			data-picked-for-today={isPickedForToday ? 'true' : 'false'}
			{...props}
		>
			<IonCardHeader className="min-w-0 px-3 py-2">
				<IonCardTitle className="flex h-5 min-w-0 items-center gap-2 text-sm leading-5">
					{starPoints !== undefined && (
						<span
							className={cn(
								'inline-flex h-5 shrink-0 items-center !font-mono text-base leading-none',
								starScale[starPoints]?.textColor,
							)}
							data-star-points={starPoints}
						>
							{starPoints}
						</span>
					)}
					<span
						className="min-w-0 truncate leading-5"
						data-class="title"
					>
						{todo.title}
					</span>
					{showTodayIndicator && (
						<IonIcon
							aria-label={
								isPickedForToday
									? 'Picked for Today'
									: 'Tap to pick for Today'
							}
							className="h-5 w-5 shrink-0"
							color={isPickedForToday ? 'warning' : 'medium'}
							data-testid={
								isPickedForToday
									? 'today-picked-indicator'
									: 'today-unpicked-indicator'
							}
							icon={isPickedForToday ? sunnySharp : sunnyOutline}
							title={
								isPickedForToday
									? 'Picked for Today'
									: 'Tap to pick for Today'
							}
						/>
					)}
					{starRole && (
						<StarRoleIcon
							className="h-5 w-5 shrink-0"
							starRole={starRole}
						/>
					)}
				</IonCardTitle>
			</IonCardHeader>
		</IonCard>
	)
}

export function DatabaseCards({
	todos,
	isPlanningMode = false,
	isTodayScopedView = false,
	starRoleById,
	todayPickedTodoIdSet,
	onTodoClick,
}: {
	todos: TodoType[]
	isPlanningMode?: boolean
	isTodayScopedView?: boolean
	starRoleById?: Map<string, StarRole>
	todayPickedTodoIdSet?: Set<string>
	onTodoClick: (todo: TodoType) => void
}) {
	return (
		<section id="database">
			<IonGrid className="ion-no-padding ion-margin-vertical">
				<IonRow className="flex flex-wrap items-start gap-2">
					{todos.map(todo => (
						<TodoCard
							key={todo.id}
							isPickedForToday={
								!isTodayScopedView &&
								(todayPickedTodoIdSet?.has(todo.id) ?? false)
							}
							isPlanningMode={isPlanningMode}
							onClick={_event => {
								onTodoClick(todo)
							}}
							starRole={
								todo.starRole ? starRoleById?.get(todo.starRole) : undefined
							}
							todo={todo}
						/>
					))}
				</IonRow>
			</IonGrid>
		</section>
	)
}

export function SnoozeIcon({
	className,
	todo,
	...props
}: {
	todo: TodoType & Partial<WayfinderMeta>
} & ComponentProps<typeof IonIcon>) {
	let color = 'light'
	let title = 'Not snoozed'

	if (todo.snoozedUntil) {
		title = `Snoozed until ${todo.snoozedUntil.toDateString()}`

		const today = dayjs()
		const snoozedUntil = dayjs(todo.snoozedUntil)

		if (snoozedUntil.isBefore(today, 'day')) {
			color = 'light'
		} else if (snoozedUntil.isSame(today, 'day')) {
			color = 'primary'
		} else if (snoozedUntil.isAfter(today, 'day')) {
			color = 'warning'
		}
	}

	return (
		<IonIcon
			className={className}
			color={color}
			icon={timeSharp}
			title={title}
			{...props}
		/>
	)
}
