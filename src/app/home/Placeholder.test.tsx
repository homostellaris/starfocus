import { expect, it } from 'bun:test'
import { render, screen } from '@testing-library/react'
import Placeholder from './Placeholder'

it('renders the heading', () => {
	render(<Placeholder heading="No todos yet" />)
	expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
		'No todos yet',
	)
})

it('renders children', () => {
	render(
		<Placeholder heading="Empty">Add some todos to get started</Placeholder>,
	)
	expect(screen.getByText('Add some todos to get started')).toBeTruthy()
})

it('applies text-center layout', () => {
	const { container } = render(<Placeholder heading="Test" />)
	expect(container.firstElementChild?.className).toContain('text-center')
})
