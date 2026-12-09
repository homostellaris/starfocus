beforeEach(() => {
	cy.window().then(win => {
		if (win.db) win.db.close()
		return new Cypress.Promise(resolve => {
			const request = win.indexedDB.deleteDatabase('starfocus-z0vnq74nz')
			request.onsuccess = () => resolve(null)
			request.onerror = () => resolve(null)
			request.onblocked = () => resolve(null)
		})
	})
	cy.visit('/home')
	cy.get('ion-fab>ion-fab-button', { timeout: 10000 }).should('be.visible')
})

it('opens unfocused from FAB, focuses and selects text on /, and dismisses on cancel', () => {
	searchFab().click()
	shouldHaveBreakpoint(1)
	searchInput().should('not.be.focused')

	typeQuery('test')
	pressKey('Enter')
	shouldHaveBreakpoint(PEEK_BREAKPOINT)
	searchModal().should('have.attr', 'data-query', 'test')

	openSearch()
	shouldHaveBreakpoint(1)
	searchInput().should('be.focused')
	searchInput().should(($input: JQuery<HTMLElement>) => {
		const input = $input[0] as HTMLInputElement
		expect(input.selectionStart).to.equal(0)
		expect(input.selectionEnd).to.equal('test'.length)
	})

	cy.window().then(win => {
		const host = win.document.querySelector(
			'#search-modal ion-searchbar',
		) as HTMLIonSearchbarElement
		host?.dispatchEvent(
			new win.CustomEvent('ionCancel', { bubbles: true, composed: true }),
		)
	})
	shouldHaveBreakpoint(0)
	searchModal().should('have.attr', 'data-query', '')
})

it('selects a suggestion via ArrowDown and Enter, snaps to peek, and re-opens unfocused from FAB', () => {
	openSearch()
	shouldHaveBreakpoint(1)
	searchInput().should('be.focused')

	pressKey('ArrowDown')
	cy.focused().should('have.prop', 'tagName', 'ION-ITEM')
	shouldHaveBreakpoint(1)

	suggestions().first().trigger('keydown', { key: 'Enter', bubbles: true })
	shouldHaveBreakpoint(PEEK_BREAKPOINT)
	searchModal().should('have.attr', 'data-query', 'is:snoozed')

	searchFab().click()
	shouldHaveBreakpoint(1)
	searchInput().should('not.be.focused')
})

it('dismisses on Escape when query is empty and snaps to peek on Escape when query is active', () => {
	openSearch()
	pressKey('Escape')
	shouldHaveBreakpoint(0)

	openSearch()
	typeQuery('test')
	pressKey('Escape')
	shouldHaveBreakpoint(PEEK_BREAKPOINT)
	searchModal().should('have.attr', 'data-query', 'test')
})

const MODAL_HEIGHT = 362
const PEEK_HEIGHT = 52
const PEEK_BREAKPOINT = parseFloat((PEEK_HEIGHT / MODAL_HEIGHT).toFixed(4))

const searchModal = () => cy.get('#search-modal')
const searchInput = () => cy.get('#search-modal ion-searchbar input')
const suggestions = () => cy.get('#search-modal ion-list ion-item')
const searchFab = () => cy.get('ion-fab ion-button').first()

const typeQuery = (value: string) => {
	cy.get('#search-modal ion-searchbar').should('exist')
	cy.window().then(win => {
		const host = win.document.querySelector(
			'#search-modal ion-searchbar',
		) as HTMLIonSearchbarElement
		if (!host) throw new Error('Search host not found')
		host.value = value
		host.dispatchEvent(
			new win.CustomEvent('ionInput', {
				bubbles: true,
				composed: true,
				detail: { value, event: undefined },
			}),
		)
	})
	searchModal().should('have.attr', 'data-query', value)
}

const shouldHaveBreakpoint = (expected: number) => {
	if (expected === 0) {
		searchModal().should('have.class', 'overlay-hidden')
	} else {
		searchModal().should('have.attr', 'data-breakpoint', String(expected))
	}
}

const openSearch = () => {
	cy.document().trigger('keydown', { key: '/', code: 'Slash', bubbles: true })
	searchModal()
		.should('not.have.class', 'overlay-hidden')
		.and('have.attr', 'data-presented')
	cy.get('#search-modal ion-searchbar').should('exist')
}

const pressKey = (key: Parameters<(typeof cy)['realPress']>[0]) =>
	cy.realPress(key)
