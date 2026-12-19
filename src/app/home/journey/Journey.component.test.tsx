import { useLayoutEffect, useRef } from 'react'
import { expect, it } from 'bun:test'
import { act, render } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import type { Todo } from '../../db'
import { MoodProvider } from '../../../mood/context'
import { Journey } from './Journey'
import { TodoContext, type TodoPosition } from '../../todos/context'

function JourneyHarness({
	nextTodoPosition = null,
	todos = [],
	activeTodoId,
	todoTopOffsets = {},
}: {
	nextTodoPosition?: TodoPosition
	todos?: Array<Pick<Todo, 'id' | 'title' | 'starPoints' | 'starRole'>>
	activeTodoId?: string
	todoTopOffsets?: Record<string, number>
}) {
	const ancestorRef = useRef<HTMLDivElement>(null)

	useLayoutEffect(() => {
		const containerElement = ancestorRef.current?.querySelector(
			'[data-testid="journey-ancestor"] > div',
		) as HTMLElement | null
		if (containerElement) {
			containerElement.getBoundingClientRect = () =>
				({
					top: 0,
					left: 0,
					right: 56,
					bottom: 600,
					width: 56,
					height: 600,
					x: 0,
					y: 0,
					toJSON: () => ({}),
				}) as DOMRect
		}

		for (const todo of todos) {
			const todoElement = document.getElementById(`todo-${todo.id}`)
			const topOffset = todoTopOffsets[todo.id]
			if (todoElement && topOffset !== undefined) {
				todoElement.getBoundingClientRect = () =>
					({
						top: topOffset,
						left: 56,
						right: 360,
						bottom: topOffset + 56,
						width: 304,
						height: 56,
						x: 56,
						y: topOffset,
						toJSON: () => ({}),
					}) as DOMRect
			}
		}

		const starshipElement = ancestorRef.current?.querySelector(
			'#starship [role="img"], #starship img',
		) as HTMLElement | null
		if (starshipElement && starshipElement.offsetHeight === 0) {
			Object.defineProperty(starshipElement, 'offsetHeight', {
				configurable: true,
				value: 56,
			})
		}
	}, [todos, todoTopOffsets])

	return (
		<IonApp>
			<MoodProvider>
				<TodoContext.Provider
					value={{
						nextTodo: {
							position: [nextTodoPosition, () => null],
						},
						selectedTodo: [null, () => null],
					}}
				>
					<div
						ref={ancestorRef}
						data-testid="journey-ancestor"
						style={{ height: '600px', position: 'relative' }}
					>
						<Journey
							commonAncestor={ancestorRef}
							todos={todos}
							activeTodoId={activeTodoId}
						/>
						{todos.map(todo => (
							<div
								key={todo.id}
								id={`todo-${todo.id}`}
							/>
						))}
					</div>
				</TodoContext.Provider>
			</MoodProvider>
		</IonApp>
	)
}

it('renders the trajectory line with full-height positioning classes and starship', () => {
	const { container } = render(
		<JourneyHarness nextTodoPosition={{ top: 100, height: 56 }} />,
	)

	expect(container.querySelector('#starship')).toBeTruthy()
	const wrapper = container.querySelector(
		'[data-testid="journey-ancestor"] > div',
	)
	expect(wrapper?.className).toContain('relative')
	expect(wrapper?.className).toContain('min-h-full')
	expect(wrapper?.className).toContain('min-w-[56px]')

	const trajectory = container.querySelector(
		'[data-testid="journey-ancestor"] > div > div',
	)
	expect(trajectory?.className).toContain('top-0')
	expect(trajectory?.className).toContain('bottom-0')
	expect(trajectory?.className).toContain('min-h-full')
})

it('positions the starship at the next todo offset', () => {
	const { container } = render(
		<JourneyHarness nextTodoPosition={{ top: 200, height: 56 }} />,
	)
	const starship = container.querySelector('#starship')
	expect(starship?.getAttribute('style')).toContain('translate(0px, 232px)')
})

it('triggers micro-warp when advancing to a newly measured todo and cancels cleanly when switching to an unrelated role', async () => {
	const initialTodos = [
		{ id: 'todo-a', title: 'First mission', starPoints: 3 },
		{ id: 'todo-b', title: 'Second mission', starPoints: 5 },
	]
	const offsets = { 'todo-a': 40, 'todo-b': 180, 'todo-c': 60 }

	const { container, rerender } = render(
		<JourneyHarness
			todos={initialTodos}
			activeTodoId="todo-a"
			todoTopOffsets={offsets}
		/>,
	)

	await act(async () => {
		await new Promise(resolve => setTimeout(resolve, 25))
	})

	rerender(
		<JourneyHarness
			todos={initialTodos}
			activeTodoId="todo-b"
			todoTopOffsets={offsets}
		/>,
	)

	await act(async () => {
		await new Promise(resolve => setTimeout(resolve, 25))
	})

	const starshipDuringWarp = container.querySelector('#starship')
	expect(starshipDuringWarp).toBeTruthy()

	rerender(
		<JourneyHarness
			todos={[{ id: 'todo-c', title: 'Different role task', starPoints: 2 }]}
			activeTodoId="todo-c"
			todoTopOffsets={offsets}
		/>,
	)

	await act(async () => {
		await new Promise(resolve => setTimeout(resolve, 25))
	})

	expect(container.querySelector('[data-testid="journey-warp-beam"]')).toBeNull()
	expect(container.querySelector('[data-testid="gutter-celestial-body-todo-c"]')).toBeTruthy()
})

it('resets starship position to zero when there is no next todo', () => {
	const { container } = render(<JourneyHarness nextTodoPosition={null} />)
	const starship = container.querySelector('#starship')
	expect(starship?.getAttribute('style')).toContain('translate(0px, 0px)')
})
