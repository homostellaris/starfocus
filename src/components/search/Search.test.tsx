import { expect, it, mock as createSpy } from 'bun:test'
import { act, fireEvent, render } from '@testing-library/react'
import { IonApp } from '@ionic/react'
import { useEffect, useRef, useState } from 'react'
import { ViewContext } from '../focus/view'
import { TODAY_VIEW_ID } from '../focus/starRoleSwipe'
import { PEEK_BREAKPOINT, Search } from './index'

function SearchHarness({
	initialQuery = '',
	onModalReady,
}: {
	initialQuery?: string
	onModalReady: (modalElement: HTMLIonModalElement) => void
}) {
	const [query, setQuery] = useState(initialQuery)
	const modalRef = useRef<HTMLIonModalElement | null>(null)
	const openRef = useRef<
		| ((
				focus?: boolean,
				breakpoint?: number,
				initialQuery?: string,
		  ) => Promise<void>)
		| null
	>(null)

	useEffect(() => {
		if (modalRef.current) onModalReady(modalRef.current)
	}, [onModalReady])

	return (
		<IonApp>
			<ViewContext.Provider
				value={{
					activeStarRoles: [TODAY_VIEW_ID],
					activateAllStarRoles: () => null,
					activateStarRole: () => null,
					activateTodayView: () => null,
					allStarRolesActive: false,
					deactivateStarRole: () => null,
					focusedStarRole: null,
					inActiveStarRoles: () => true,
					isPlanningMode: false,
					isTodaySelectionLoaded: true,
					isTodayView: true,
					selectedForTodayCount: 0,
					setActiveStarRoles: () => null,
					setIsPlanningMode: () => null,
					starRolesCount: 0,
					todayDate: '2026-01-01',
					query,
					setQuery,
				}}
			>
				<Search
					modalRef={modalRef}
					openRef={openRef}
				/>
			</ViewContext.Provider>
		</IonApp>
	)
}

function renderOpenSearch(initialQuery = '') {
	const dismissSpy = createSpy(async () => true)
	const presentSpy = createSpy(async () => {})
	const setCurrentBreakpointSpy = createSpy(async (breakpoint: number) => {
		if (modalElement) {
			modalElement.dataset.breakpoint = String(breakpoint)
		}
	})

	let modalElement: HTMLIonModalElement | null = null

	const result = render(
		<SearchHarness
			initialQuery={initialQuery}
			onModalReady={element => {
				modalElement = element
				element.classList.remove('overlay-hidden')
				element.dataset.breakpoint = '1'
				element.dismiss = dismissSpy
				element.present = presentSpy
				element.setCurrentBreakpoint = setCurrentBreakpointSpy
			}}
		/>,
	)

	if (modalElement) {
		result.container.appendChild(modalElement)
	}

	act(() => {
		modalElement?.dispatchEvent(new CustomEvent('willPresent'))
	})

	return {
		...result,
		getModal: () => modalElement!,
		dismissSpy,
		presentSpy,
		setCurrentBreakpointSpy,
	}
}

it('dismisses the modal on Escape when there is no active query', async () => {
	const { dismissSpy } = renderOpenSearch('')

	await act(async () => {
		document.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
		)
	})

	expect(dismissSpy).toHaveBeenCalledTimes(1)
})

it('snaps to peek and preserves the query on Escape when a query is active', async () => {
	const { getModal, dismissSpy, setCurrentBreakpointSpy } =
		renderOpenSearch('test')

	await act(async () => {
		document.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
		)
	})

	expect(dismissSpy).not.toHaveBeenCalled()
	expect(setCurrentBreakpointSpy).toHaveBeenCalledWith(PEEK_BREAKPOINT)
	expect(getModal().getAttribute('data-query')).toBe('test')
})

it('snaps to peek and preserves the query on Enter when a query is active', async () => {
	const { getModal, setCurrentBreakpointSpy } = renderOpenSearch('test')

	await act(async () => {
		document.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
		)
	})

	expect(setCurrentBreakpointSpy).toHaveBeenCalledWith(PEEK_BREAKPOINT)
	expect(getModal().getAttribute('data-query')).toBe('test')
})

it('snaps to peek and applies the suggestion query when a suggestion is clicked', async () => {
	const { getModal, setCurrentBreakpointSpy } = renderOpenSearch('')
	const firstSuggestion = getModal().querySelector('ion-list ion-item')!

	await act(async () => {
		fireEvent.click(firstSuggestion)
	})

	expect(setCurrentBreakpointSpy).toHaveBeenCalledWith(PEEK_BREAKPOINT)
	expect(getModal().getAttribute('data-query')).toBe('is:snoozed')
})

it('focuses the first suggestion and expands to breakpoint 1 on ArrowDown', async () => {
	const { getModal, setCurrentBreakpointSpy } = renderOpenSearch('')
	const firstSuggestion = getModal().querySelector('ion-list ion-item')

	await act(async () => {
		document.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
		)
	})

	expect(setCurrentBreakpointSpy).toHaveBeenCalledWith(1)
	expect(document.activeElement === firstSuggestion).toBe(true)
})

it('clears the query and dismisses when ionCancel is dispatched', async () => {
	const { getModal, dismissSpy } = renderOpenSearch('test')
	const searchbar = getModal().querySelector('ion-searchbar')!

	await act(async () => {
		searchbar.dispatchEvent(
			new CustomEvent('ionCancel', { bubbles: true, composed: true }),
		)
	})

	expect(getModal().getAttribute('data-query')).toBe('')
	expect(dismissSpy).toHaveBeenCalledTimes(1)
})

it('does nothing on Enter when there is no active query', async () => {
	const { dismissSpy, setCurrentBreakpointSpy } = renderOpenSearch('')

	await act(async () => {
		document.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
		)
	})

	expect(dismissSpy).not.toHaveBeenCalled()
	expect(setCurrentBreakpointSpy).not.toHaveBeenCalled()
})

it('stays at peek and refuses to dismiss on Escape while already peeking with a query', async () => {
	const { getModal, dismissSpy, setCurrentBreakpointSpy } =
		renderOpenSearch('test')
	getModal().dataset.breakpoint = String(PEEK_BREAKPOINT)

	await act(async () => {
		document.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
		)
	})

	expect(dismissSpy).not.toHaveBeenCalled()
	expect(setCurrentBreakpointSpy).toHaveBeenCalledWith(PEEK_BREAKPOINT)
	expect(getModal().getAttribute('data-query')).toBe('test')
})
