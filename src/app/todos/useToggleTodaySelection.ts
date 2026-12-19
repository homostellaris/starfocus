import { usePostHog } from 'posthog-js/react'
import { useCallback } from 'react'
import todoRepository from './repository'

export function useToggleTodaySelection() {
	const posthog = usePostHog()

	return useCallback(
		async (todoId: string, todayDate: string | undefined, view: string) => {
			try {
				const picked = await todoRepository.toggleTodaySelection(
					todoId,
					todayDate,
				)
				posthog.capture('todo_today_toggled', {
					todo_id: todoId,
					picked,
					view,
				})
			} catch (error) {
				console.error('Failed to toggle Today selection:', error)
				posthog.captureException(error)
			}
		},
		[posthog],
	)
}
