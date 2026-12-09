import { useLiveQuery } from 'dexie-react-hooks'
import {
	createContext,
	type Dispatch,
	type SetStateAction,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from 'react'
import { db, StarRole, Todo } from '../db'
import { matchesQuery } from '../search/matchesQuery'
import { formatLocalCalendarDate } from '../todos/wayfinder'
import { TODAY_VIEW_ID } from './starRoleSwipe'

interface View {
	activeStarRoles: string[]
	activateAllStarRoles: () => void
	activateStarRole: (id: StarRole['id']) => void
	activateTodayView: () => void
	allStarRolesActive: boolean
	deactivateStarRole: (id: StarRole['id']) => void
	focusedStarRole: null | StarRole['id']
	inActiveStarRoles: (todo: Todo) => boolean
	isPlanningMode: boolean
	isTodaySelectionLoaded: boolean
	isTodayView: boolean
	selectedForTodayCount: number
	setActiveStarRoles: (ids: string[]) => void
	setIsPlanningMode: Dispatch<SetStateAction<boolean>>
	starRolesCount: number
	todayDate: string
	query: string
	setQuery: (query: string) => void
}

export const ViewContext = createContext<View>({
	activeStarRoles: [TODAY_VIEW_ID],
	activateAllStarRoles: () => null,
	activateStarRole: () => null,
	activateTodayView: () => null,
	allStarRolesActive: false,
	deactivateStarRole: () => null,
	focusedStarRole: null,
	inActiveStarRoles: () => true,
	isPlanningMode: false,
	isTodaySelectionLoaded: true,
	isTodayView: true,
	selectedForTodayCount: 0,
	setActiveStarRoles: () => null,
	setIsPlanningMode: () => null,
	starRolesCount: 0,
	todayDate: formatLocalCalendarDate(),
	query: '',
	setQuery: () => null,
})

const noStarRole = ''

export function ViewProvider({ children }: { children: React.ReactNode }) {
	const [query, setQuery] = useState<string>('')
	const [isPlanningMode, setIsPlanningMode] = useState(false)
	const [todayDate, setTodayDate] = useState<string>(() =>
		formatLocalCalendarDate(),
	)

	const refreshTodayDate = useCallback(() => {
		setTodayDate(formatLocalCalendarDate())
	}, [])

	useEffect(() => {
		const intervalIdentifier = window.setInterval(refreshTodayDate, 60_000)
		const handleVisibilityChange = () => {
			if (document.visibilityState === 'visible') {
				refreshTodayDate()
			}
		}
		window.addEventListener('focus', refreshTodayDate)
		document.addEventListener('visibilitychange', handleVisibilityChange)
		return () => {
			window.clearInterval(intervalIdentifier)
			window.removeEventListener('focus', refreshTodayDate)
			document.removeEventListener('visibilitychange', handleVisibilityChange)
		}
	}, [refreshTodayDate])

	const starRoles = useLiveQuery(() => db.starRoles.toArray())
	const selectedForTodayCountQuery = useLiveQuery(async () => {
		const todayEntries = await db.todayOrder
			.where('pickedDate')
			.equals(todayDate)
			.toArray()
		if (todayEntries.length === 0) return 0
		const todoIds = todayEntries.map(entry => entry.todoId)
		const [todos, wayfinderEntries] = await Promise.all([
			db.todos.bulkGet(todoIds),
			db.wayfinderOrder.bulkGet(todoIds),
		])
		return todos.filter(
			(todo, index) =>
				todo !== undefined &&
				!todo.completedAt &&
				matchesQuery('', {
					...todo,
					snoozedUntil: wayfinderEntries[index]?.snoozedUntil,
				}),
		).length
	}, [todayDate])
	const starRolesIncludingNoStarRole = useMemo(
		() => [...(starRoles || []).map(({ id }) => id), noStarRole],
		[starRoles],
	)

	const [activeStarRoles, setActiveStarRoles] = useState<string[]>([
		TODAY_VIEW_ID,
	])
	const isTodayView =
		activeStarRoles.length === 1 && activeStarRoles[0] === TODAY_VIEW_ID

	const [previousStarRoles, setPreviousStarRoles] = useState(
		starRolesIncludingNoStarRole,
	)
	if (previousStarRoles !== starRolesIncludingNoStarRole) {
		setPreviousStarRoles(starRolesIncludingNoStarRole)
		const wasAllStarRolesActive =
			!isTodayView &&
			areAllRolesIncluded(activeStarRoles, previousStarRoles)
		if (wasAllStarRolesActive) {
			setActiveStarRoles(starRolesIncludingNoStarRole)
		} else if (!isTodayView && starRoles) {
			const remainingActiveStarRoles = activeStarRoles.filter(roleIdentifier =>
				starRolesIncludingNoStarRole.includes(roleIdentifier),
			)
			if (remainingActiveStarRoles.length !== activeStarRoles.length) {
				setActiveStarRoles(
					remainingActiveStarRoles.length > 0
						? remainingActiveStarRoles
						: [TODAY_VIEW_ID],
				)
			}
		}
	}

	const focusedStarRole = useMemo(
		() =>
			(!isTodayView && activeStarRoles.length === 1 && activeStarRoles[0]) ||
			null,
		[activeStarRoles, isTodayView],
	)
	const allStarRolesActive =
		!isTodayView &&
		areAllRolesIncluded(activeStarRoles, starRolesIncludingNoStarRole)

	const inActiveStarRoles = useCallback(
		(todo: Todo) => {
			if (todo.starRole === 'str0PBouoSd4NWkh6Em771Nj0Ojcom') {
				console.debug('in active star role', {
					todo,
					allStarRolesActive,
					activeStarRoles,
				})
			}
			if (isTodayView || allStarRolesActive) return true
			if (!todo.starRole && activeStarRoles.includes('')) return true
			if (!todo.starRole) return false
			return activeStarRoles.includes(todo.starRole)
		},
		[activeStarRoles, allStarRolesActive, isTodayView],
	)
	const activateAllStarRoles = useCallback(() => {
		setActiveStarRoles(starRolesIncludingNoStarRole)
	}, [starRolesIncludingNoStarRole])

	const activateTodayView = useCallback(() => {
		setActiveStarRoles([TODAY_VIEW_ID])
	}, [setActiveStarRoles])

	return (
		<ViewContext.Provider
			value={{
				activeStarRoles,
				activateAllStarRoles,
				activateStarRole: id => {
					console.debug('Activating')
					setActiveStarRoles(previousActiveStarRoles => [
						...previousActiveStarRoles.filter(
							activeId => activeId !== TODAY_VIEW_ID && activeId !== id,
						),
						id,
					])
				},
				activateTodayView,
				allStarRolesActive,
				deactivateStarRole: id => {
					console.debug('Deactivating')
					setActiveStarRoles(previousActiveStarRoles =>
						previousActiveStarRoles.filter(activeId => activeId !== id),
					)
				},
				focusedStarRole,
				inActiveStarRoles,
				isPlanningMode,
				isTodaySelectionLoaded: selectedForTodayCountQuery !== undefined,
				isTodayView,
				selectedForTodayCount: selectedForTodayCountQuery ?? 0,
				setActiveStarRoles,
				setIsPlanningMode,
				starRolesCount: starRoles?.length || 0,
				todayDate,
				query,
				setQuery,
			}}
		>
			{children}
		</ViewContext.Provider>
	)
}

export default function useView() {
	return useContext(ViewContext)
}

function areAllRolesIncluded(
	activeRoleIdentifiers: string[],
	allRoleIdentifiers: string[],
): boolean {
	return (
		allRoleIdentifiers.length > 0 &&
		activeRoleIdentifiers.length === allRoleIdentifiers.length &&
		allRoleIdentifiers.every(roleIdentifier =>
			activeRoleIdentifiers.includes(roleIdentifier),
		)
	)
}
