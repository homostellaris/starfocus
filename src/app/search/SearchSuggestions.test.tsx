import { expect, it, mock } from 'bun:test'
import { fireEvent, render } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import { SearchSuggestions } from './SearchSuggestions'

const SUGGESTION_COUNT = 6
const FIRST_SUGGESTION_VALUE = 'is:snoozed'
const LAST_SUGGESTION_INDEX = SUGGESTION_COUNT - 1

function renderSuggestions({
	onClick = mock(() => {}),
	onFocusChange = mock(() => {}),
	focusedIndex = -1,
}: {
	onClick?: (value: string) => void
	onFocusChange?: (index: number) => void
	focusedIndex?: number
} = {}) {
	const result = render(
		<IonApp>
			<SearchSuggestions
				onClick={onClick}
				onFocusChange={onFocusChange}
				focusedIndex={focusedIndex}
			/>
		</IonApp>,
	)
	const items = Array.from(
		result.container.querySelectorAll('ion-list ion-item'),
	)
	return { ...result, items, onClick, onFocusChange }
}

it(`renders ${SUGGESTION_COUNT} suggestions with is:snoozed first`, () => {
	const { items } = renderSuggestions()
	expect(items.length).toBe(SUGGESTION_COUNT)
	expect(items[0]?.textContent).toContain(FIRST_SUGGESTION_VALUE)
})

it('calls onClick with the suggestion value when clicked', () => {
	const handleClick = mock(() => {})
	const { items } = renderSuggestions({ onClick: handleClick })
	fireEvent.click(items[0])
	expect(handleClick).toHaveBeenCalledTimes(1)
	expect(handleClick).toHaveBeenCalledWith(FIRST_SUGGESTION_VALUE)
})

it('calls onClick with the suggestion value when Enter is pressed', () => {
	const handleClick = mock(() => {})
	const { items } = renderSuggestions({ onClick: handleClick, focusedIndex: 0 })
	fireEvent.keyDown(items[0], { key: 'Enter', bubbles: true })
	expect(handleClick).toHaveBeenCalledTimes(1)
	expect(handleClick).toHaveBeenCalledWith(FIRST_SUGGESTION_VALUE)
})

it('calls onFocusChange with the next index when ArrowDown is pressed', () => {
	const handleFocusChange = mock(() => {})
	const { items } = renderSuggestions({
		onFocusChange: handleFocusChange,
		focusedIndex: 0,
	})
	fireEvent.keyDown(items[0], { key: 'ArrowDown', bubbles: true })
	expect(handleFocusChange).toHaveBeenCalledTimes(1)
	expect(handleFocusChange).toHaveBeenCalledWith(1)
})

it('navigates from second to first suggestion on ArrowUp', () => {
	const handleFocusChange = mock(() => {})
	const { items } = renderSuggestions({
		onFocusChange: handleFocusChange,
		focusedIndex: 1,
	})
	fireEvent.keyDown(items[1], { key: 'ArrowUp', bubbles: true })
	expect(handleFocusChange).toHaveBeenCalledTimes(1)
	expect(handleFocusChange).toHaveBeenCalledWith(0)
})

it('focuses the element when focusedIndex prop points to it', () => {
	const { items } = renderSuggestions({ focusedIndex: 0 })
	expect(document.activeElement).toBe(items[0])
})

it('does not advance past the last suggestion on ArrowDown', () => {
	const handleFocusChange = mock(() => {})
	const { items } = renderSuggestions({
		onFocusChange: handleFocusChange,
		focusedIndex: LAST_SUGGESTION_INDEX,
	})
	fireEvent.keyDown(items[LAST_SUGGESTION_INDEX], {
		key: 'ArrowDown',
		bubbles: true,
	})
	expect(handleFocusChange).toHaveBeenCalledTimes(1)
	expect(handleFocusChange).toHaveBeenCalledWith(LAST_SUGGESTION_INDEX)
})

it('calls onFocusChange(-1) when ArrowUp is pressed on the first suggestion', () => {
	const handleFocusChange = mock(() => {})
	const { items } = renderSuggestions({
		onFocusChange: handleFocusChange,
		focusedIndex: 0,
	})
	fireEvent.keyDown(items[0], { key: 'ArrowUp', bubbles: true })
	expect(handleFocusChange).toHaveBeenCalledTimes(1)
	expect(handleFocusChange).toHaveBeenCalledWith(-1)
})
