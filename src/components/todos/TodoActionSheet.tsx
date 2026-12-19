import {
	ActionSheetOptions,
	useIonActionSheet,
	useIonToast,
} from '@ionic/react'
import { HookOverlayOptions } from '@ionic/react/dist/types/hooks/HookOverlayOptions'
import { useEffect, useRef } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { StarRole, Todo, db } from '../db'
import { markdownExportService } from '../export/markdownExportService'
import { useEditTodoModal } from './edit/useEditTodoModal'
import {
	clipboardSharp,
	createSharp,
	openSharp,
	trashSharp,
} from 'ionicons/icons'
import { usePostHog } from 'posthog-js/react'
import { generateFilename } from '../export/markdown'
import { useObsidian } from '../obsidian/useObsidian'
import ErrorBoundary from '../ErrorBoundary'
import { TodoActionSheetHeader } from './TodoActionSheetHeader'

// TODO: Make this so that todo is never null, action sheet doesn't make sense to be open if its null
export function useTodoActionSheet() {
	const posthog = usePostHog()
	const { isConfigured: isObsidianConfigured, openNote: openObsidianNote } =
		useObsidian()
	const [presentActionSheet, dismissActionSheet] = useIonActionSheet()
	const [presentToast] = useIonToast()
	const [presentEditTodoModal] = useEditTodoModal()
	const activeHeaderRootRef = useRef<Root | null>(null)
	const presentSequenceRef = useRef(0)

	useEffect(() => {
		return () => {
			presentSequenceRef.current += 1
			const rootToUnmount = activeHeaderRootRef.current
			activeHeaderRootRef.current = null
			if (rootToUnmount) {
				// Defer unmount so React does not warn about synchronously unmounting a nested root during commit.
				queueMicrotask(() => rootToUnmount.unmount())
			}
		}
	}, [])

	return [
		async (todo: Todo, options?: ActionSheetOptions & HookOverlayOptions) => {
			const presentSequence = ++presentSequenceRef.current
			let starRole: StarRole | undefined
			if (todo.starRole) {
				try {
					starRole = await db.starRoles.get(todo.starRole)
				} catch {
					starRole = undefined
				}
			}

			if (presentSequence !== presentSequenceRef.current) {
				return
			}

			if (activeHeaderRootRef.current) {
				activeHeaderRootRef.current.unmount()
				activeHeaderRootRef.current = null
			}

			let headerRoot: Root | null = null

			const mountRichHeader = (actionSheetElement: Element | null) => {
				if (!actionSheetElement || headerRoot) return
				const titleElement =
					actionSheetElement.querySelector('.action-sheet-title')
				if (!titleElement) return
				titleElement.textContent = ''
				headerRoot = createRoot(titleElement)
				activeHeaderRootRef.current = headerRoot
				headerRoot.render(
					<ErrorBoundary fallback={<span>{todo.title}</span>}>
						<TodoActionSheetHeader todo={todo} starRole={starRole} />
					</ErrorBoundary>,
				)
			}

			presentActionSheet({
				...options,
				buttons: [
					...(isObsidianConfigured
						? [
								{
									icon: openSharp,
									text: 'Open note in Obsidian',
									data: {
										action: 'open-note',
									},
									handler: () => {
										openObsidianNote(todo)
									},
								},
							]
						: []),
					{
						icon: clipboardSharp,
						text: 'Copy filename',
						data: {
							action: 'copy-filename',
						},
						handler: async () => {
							const filename = generateFilename(todo).replace(/\.md$/, '')
							try {
								if (
									typeof navigator === 'undefined' ||
									!navigator.clipboard?.writeText
								) {
									throw new Error('Clipboard unavailable')
								}
								await navigator.clipboard.writeText(filename)
								presentToast({
									message: `Copied "${filename}" to clipboard`,
									duration: 2000,
									position: 'bottom',
								})
							} catch {
								presentToast({
									message: 'Unable to copy filename to clipboard',
									duration: 2000,
									position: 'bottom',
									color: 'warning',
								})
							}
						},
					},
					{
						icon: createSharp,
						text: 'Edit',
						data: {
							action: 'edit',
						},
						handler: () => {
							presentEditTodoModal(todo)
						},
					},
					{
						icon: trashSharp,
						text: 'Delete',
						role: 'destructive',
						data: {
							action: 'delete',
						},
						handler: async () => {
							await markdownExportService.requestPermissionIfNeeded()
							try {
								await db.transaction(
									'rw',
									[
										db.visits,
										db.asteroidFieldOrder,
										db.wayfinderOrder,
										db.todayOrder,
										db.todos,
									],
									async () => {
										await Promise.all([
											db.todos.delete(todo.id),
											db.asteroidFieldOrder.delete(todo.id),
											db.wayfinderOrder.delete(todo.id),
											db.todayOrder.delete(todo.id),
											db.visits.where('todoId').equals(todo.id).delete(),
										])
									},
								)
								posthog.capture('todo_deleted', {
									has_star_role: !!todo.starRole,
									star_points: todo.starPoints,
								})
							} catch (error) {
								console.error('Failed to delete todo:', error)
								presentToast({
									message: 'Failed to delete todo',
									duration: 2000,
									position: 'bottom',
									color: 'danger',
								})
							}
						},
					},
					...(options?.buttons || []),
				],
				header: todo.title,
				cssClass: `todo-rich-action-sheet ${options?.cssClass || ''}`.trim(),
				id: 'todo-action-sheet',
				onWillPresent: event => {
					mountRichHeader(
						event.target instanceof Element ? event.target : null,
					)
					options?.onWillPresent?.(event)
				},
				onDidPresent: event => {
					mountRichHeader(
						event.target instanceof Element ? event.target : null,
					)
					options?.onDidPresent?.(event)
				},
				onDidDismiss: event => {
					if (headerRoot) {
						headerRoot.unmount()
						if (activeHeaderRootRef.current === headerRoot) {
							activeHeaderRootRef.current = null
						}
						headerRoot = null
					}
					options?.onDidDismiss?.(event)
				},
			})
		},
		dismissActionSheet,
	] as const
}
