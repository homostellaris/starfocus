it('can navigate from landing page to app', () => {
	cy.visit('/')
	cy.contains('Try it').click()
	cy.url({ timeout: 30000 }).should('include', '/home')
	cy.get('ion-content', { timeout: 15000 }).should('exist')
})

it('renders pre-rendered docs, privacy, and account deletion routes', () => {
	cy.visit('/docs/get-started/quickstart')
	cy.contains('h1', 'Getting started').should('be.visible')

	cy.visit('/privacy')
	cy.contains(/privacy/i).should('be.visible')

	cy.visit('/account/delete')
	cy.contains(/delete/i).should('be.visible')
})
