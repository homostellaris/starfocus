it('navigates from developer hub to theme showcase and component catalog', () => {
	cy.visit('/dev')
	cy.get('ion-toolbar', { timeout: 15000 }).should('be.visible')
	cy.contains('Developer Hub').should('be.visible')
	cy.get('#help-popover').should('not.exist')

	cy.contains('Explore Theme Showcase').click()
	cy.url().should('include', '/dev/theme')
	cy.contains('StarFocus Theme & Palettes', { timeout: 15000 }).should(
		'be.visible',
	)
	cy.contains('1 Star Point').should('exist')

	cy.get('ion-header ion-back-button').click()
	cy.url().should('match', /\/dev$/)

	cy.contains('View All Components').click()
	cy.url().should('include', '/dev/components')
	cy.contains('Component Catalog', { timeout: 15000 }).should('be.visible')
	cy.get('a[href="/dev/components/sync-status"]').should('exist')

	cy.visit('/dev')
	cy.contains('Open Procedural Assets Lab').click()
	cy.url().should('include', '/dev/assets')
	cy.contains('Procedural Game-Friendly Visual Assets Laboratory', {
		timeout: 15000,
	}).should('be.visible')
})

it('opens a component workbench with presets, expandable sheet controls, popover, and back navigation', () => {
	cy.viewport(1280, 800)
	cy.visit('/dev/components/sync-status')

	cy.get('#workbench-main h1', { timeout: 15000 })
		.contains('Unified Sync Status Popover')
		.should('be.visible')
	cy.get('[data-testid="workbench-canvas"]').should('be.visible')
	cy.get('[data-testid="workbench-presets-bar"]').should('be.visible')

	cy.get('[data-testid="workbench-presets-bar"]')
		.contains('ion-chip', 'Cloud Uploading')
		.click()
	cy.get('#workbench-sync-status-btn [data-testid="sync-icon"]').should(
		'have.attr',
		'data-spinning',
		'true',
	)

	cy.get('[data-testid="workbench-controls-sheet"]').then(elements =>
		(elements[0] as HTMLIonModalElement).setCurrentBreakpoint(0.65),
	)
	cy.get('[data-testid="workbench-controls-sheet"]')
		.contains('Presentation Mode')
		.should('exist')
	cy.get('#cloud-phase-select').should('have.value', 'pushing')

	cy.get('[data-testid="workbench-controls-sheet"]').then(elements =>
		(elements[0] as HTMLIonModalElement).setCurrentBreakpoint(0.08),
	)

	cy.get('#workbench-sync-status-btn').click({ force: true })
	cy.get('[data-testid="sync-status-popover"]')
		.should('be.visible')
		.and('contain.text', 'Cloud database sync')
		.and('contain.text', 'Local markdown sync')
	cy.get('[data-testid="sync-status-popover"]').then(elements =>
		(elements[0] as HTMLIonPopoverElement).dismiss(),
	)
	cy.get('[data-testid="sync-status-popover"]').should('not.be.visible')

	cy.get('ion-header ion-back-button').click()
	cy.url().should('include', '/dev/components')
	cy.contains('Component Catalog', { timeout: 15000 }).should('be.visible')
})
