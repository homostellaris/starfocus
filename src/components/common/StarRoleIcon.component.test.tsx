import { expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import { StarRoleIcon } from './StarRoleIcon'
import type { StarRole } from '../db'

const fatherRole: StarRole = {
	id: '1',
	title: 'Father',
	icon: { type: 'ionicon', name: 'maleSharp' },
}

it('renders with role metadata when a star role is provided', () => {
	const { container } = render(
		<IonApp>
			<StarRoleIcon starRole={fatherRole} />
		</IonApp>,
	)
	const icon = container.querySelector('[data-class="star-role-icon"]')
	expect(icon?.getAttribute('data-star-role')).toBe('Father')
	expect(icon?.getAttribute('color')).toBeNull()
})

it('allows explicit color prop overrides', () => {
	const { container } = render(
		<IonApp>
			<StarRoleIcon
				color="primary"
				starRole={fatherRole}
			/>
		</IonApp>,
	)
	const icon = container.querySelector('[data-class="star-role-icon"]')
	expect(icon?.getAttribute('color')).toBe('primary')
})

it('renders with light placeholder color and no data-star-role when no star role is provided', () => {
	const { container } = render(
		<IonApp>
			<StarRoleIcon />
		</IonApp>,
	)
	const icon = container.querySelector('[data-class="star-role-icon"]')
	expect(icon?.getAttribute('data-star-role')).toBeNull()
	expect(icon?.getAttribute('color')).toBe('light')
})

it('allows explicit color override when no star role is provided', () => {
	const { container } = render(
		<IonApp>
			<StarRoleIcon color="medium" />
		</IonApp>,
	)
	const icon = container.querySelector('[data-class="star-role-icon"]')
	expect(icon?.getAttribute('color')).toBe('medium')
})
