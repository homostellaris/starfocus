import { useLayoutEffect, useRef } from 'react'
import { expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import { MoodProvider } from '../mood/MoodContext'
import { Journey } from './Journey'
import { TodoContext, type TodoPosition } from '../todos/TodoContext'

function JourneyHarness({
	nextTodoPosition = null,
}: {
	nextTodoPosition?: TodoPosition
}) {
	const ancestorRef = useRef<HTMLDivElement>(null)

	useLayoutEffect(() => {
		const imageElement = ancestorRef.current?.querySelector(
			'#starship img',
		) as HTMLImageElement | null
		if (imageElement && imageElement.offsetHeight === 0) {
			Object.defineProperty(imageElement, 'offsetHeight', {
				configurable: true,
				value: 56,
			})
		}
	}, [])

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
						<Journey commonAncestor={ancestorRef} />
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

it('resets starship position to zero when there is no next todo', () => {
	const { container } = render(<JourneyHarness nextTodoPosition={null} />)
	const starship = container.querySelector('#starship')
	expect(starship?.getAttribute('style')).toContain('translate(0px, 0px)')
})
