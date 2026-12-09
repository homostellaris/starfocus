import { expect, it, mock } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import { TodoChip } from './TodoChip'
import { DuplicateChips } from './duplicate/DuplicateAlert'
import type { DuplicateMatch } from './duplicate/detector'
import type { StarRole, Todo } from '../db'

const starRole: StarRole = {
	id: 'role-1',
	title: 'Captain',
	icon: { type: 'ionicon', name: 'planetOutline' },
}

const sampleTodo: Todo = {
	id: 'todo-1',
	title: 'Launch Starship',
	starPoints: 3,
	createdAt: new Date(),
}

it('renders star points, title, and star role icon with balanced spacing', () => {
	const { container } = render(
		<IonApp>
			<TodoChip
				todo={sampleTodo}
				starRole={starRole}
			/>
		</IonApp>,
	)

	expect(screen.getByTestId('todo-chip')).toBeTruthy()
	expect(screen.getByTestId('todo-chip-star-points').textContent).toBe('3')
	expect(screen.getByText('Launch Starship')).toBeTruthy()
	const roleIcon = container.querySelector('[data-class="star-role-icon"]')
	expect(roleIcon).toBeTruthy()
	expect(roleIcon?.getAttribute('data-star-role')).toBe('Captain')
})

it('fires onClick callback when clicked', () => {
	const handleClick = mock(() => {})

	render(
		<IonApp>
			<TodoChip
				todo={sampleTodo}
				starRole={starRole}
				onClick={handleClick}
			/>
		</IonApp>,
	)

	fireEvent.click(screen.getByTestId('todo-chip'))
	expect(handleClick).toHaveBeenCalledTimes(1)
})

it('invokes onSelectExisting with the exact todo when clicking a chip in DuplicateChips', () => {
	const handleSelectExisting = mock(() => {})
	const matches: DuplicateMatch[] = [
		{
			todo: sampleTodo,
			similarityScore: 0.95,
			matchType: 'exact',
			location: 'wayfinder',
		},
	]

	render(
		<IonApp>
			<DuplicateChips
				matches={matches}
				onSelectExisting={handleSelectExisting}
				starRoles={[starRole]}
			/>
		</IonApp>,
	)

	fireEvent.click(screen.getByTestId('todo-chip'))
	expect(handleSelectExisting).toHaveBeenCalledWith(sampleTodo)
})

it('renders default 0 points when star points are missing', () => {
	const todoWithoutPoints: Todo = {
		id: 'todo-2',
		title: 'Calibrate Sensors',
		createdAt: new Date(),
	}

	render(
		<IonApp>
			<TodoChip todo={todoWithoutPoints} />
		</IonApp>,
	)

	expect(screen.getByTestId('todo-chip-star-points').textContent).toBe('0')
})

it('renders muted placeholder role icon when star role is undefined', () => {
	const { container } = render(
		<IonApp>
			<TodoChip todo={sampleTodo} />
		</IonApp>,
	)

	expect(screen.getByTestId('todo-chip')).toBeTruthy()
	const roleIcon = container.querySelector('[data-class="star-role-icon"]')
	expect(roleIcon?.getAttribute('data-star-role')).toBeNull()
	expect(roleIcon?.className).toContain('text-neutral-500')
	expect(roleIcon?.getAttribute('color')).toBeNull()
})
