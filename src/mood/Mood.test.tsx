import { expect, it } from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import Mood from './Mood'
import { MoodProvider, useMood } from './context'

function MoodConsumerBadge() {
	const { mode } = useMood()
	return <span data-testid="mood-consumer">{mode}</span>
}

it('switches shared mood state and renders only one audio element when two Mood controls share a provider', () => {
	const { container } = render(
		<IonApp>
			<MoodProvider>
				<div data-testid="sidebar-slot">
					<Mood />
				</div>
				<div data-testid="floating-slot">
					<Mood />
				</div>
				<MoodConsumerBadge />
			</MoodProvider>
		</IonApp>,
	)

	expect(screen.getByTestId('mood-consumer').textContent).toBe('chill')
	expect(container.querySelectorAll('audio').length).toBe(1)

	const sidebarSegment = container.querySelector(
		'[data-testid="sidebar-slot"] ion-segment',
	)
	expect(sidebarSegment).toBeTruthy()
	fireEvent(
		sidebarSegment!,
		new CustomEvent('ionChange', { detail: { value: 'hype' }, bubbles: true }),
	)

	expect(screen.getByTestId('mood-consumer').textContent).toBe('hype')
	expect(
		container
			.querySelector(
				'[data-testid="sidebar-slot"] [data-testid="mood-control"]',
			)
			?.getAttribute('data-mood'),
	).toBe('hype')
	expect(
		container
			.querySelector(
				'[data-testid="floating-slot"] [data-testid="mood-control"]',
			)
			?.getAttribute('data-mood'),
	).toBe('hype')
})
