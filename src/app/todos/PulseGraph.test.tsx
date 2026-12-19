import { expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import dayjs from 'dayjs'
import PulseGraph from './PulseGraph'

it('renders 14 daily bars scaled by visit count with the star point color', () => {
	const today = dayjs().toDate()
	const yesterday = dayjs().subtract(1, 'day').toDate()
	const { container } = render(
		<PulseGraph
			starPoints={5}
			visits={[
				{ todoId: 'todo-1', date: today },
				{ todoId: 'todo-1', date: today },
				{ todoId: 'todo-1', date: today },
				{ todoId: 'todo-1', date: yesterday },
			]}
		/>,
	)

	const bars = Array.from(container.firstElementChild?.children ?? [])
	expect(bars).toHaveLength(14)
	expect(bars[0]?.className).toContain('bg-[color:var(--star-5)]')
	expect(bars[0]?.className).toContain('h-4')
	expect(bars[1]?.className).toContain('h-2')
	expect(bars[2]?.className).toContain('h-[2px]')
})

it('renders all 14 bars at minimum magnitude when there are no visits', () => {
	const { container } = render(
		<PulseGraph
			starPoints={0}
			visits={[]}
		/>,
	)

	const bars = Array.from(container.firstElementChild?.children ?? [])
	expect(bars).toHaveLength(14)
	for (const bar of bars) {
		expect(bar.className).toContain('bg-white')
		expect(bar.className).toContain('h-[2px]')
	}
})
