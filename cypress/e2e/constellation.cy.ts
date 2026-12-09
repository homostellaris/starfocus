export {}

function resetDatabase() {
	cy.db(db => {
		db.close()
		return Promise.resolve()
	})
	cy.window().then(win => {
		if (win.db) win.db.close()
		return new Cypress.Promise(resolve => {
			const request = win.indexedDB.deleteDatabase('starfocus-z0vnq74nz')
			request.onsuccess = () => resolve(null)
			request.onerror = () => resolve(null)
			request.onblocked = () => resolve(null)
		})
	})
	cy.db(db => db.open())
}

beforeEach(() => {
	resetDatabase()
})

it('navigates to constellation page via edit roles button', () => {
	cy.visit('/home', {
		onBeforeLoad(win) {
			win.localStorage.setItem('help-enabled', 'true')
		},
	})
	cy.get('ion-fab>ion-fab-button').should('be.visible')
	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get('#view-menu').contains('Edit roles').click()
	cy.url().should('include', '/constellation')
	cy.contains('Create some roles to focus on what matters').should('be.visible')
	cy.get('ion-fab>ion-fab-button').should('exist')
})

it('displays star roles sorted by their order', () => {
	cy.db(async db => {
		await db.transaction('rw', db.starRoles, db.starRolesOrder, async () => {
			const alphaId = await db.starRoles.add({
				title: 'Alpha',
				icon: { type: 'ionicon', name: 'starSharp' },
			})
			const betaId = await db.starRoles.add({
				title: 'Beta',
				icon: { type: 'ionicon', name: 'starSharp' },
			})
			await db.starRolesOrder.bulkAdd([
				{ starRoleId: betaId as string, order: 0 },
				{ starRoleId: alphaId as string, order: 1 },
			])
		})
	})
	cy.visit('/constellation')

	cy.get('ion-item ion-label').should($labels => {
		const titles = $labels.toArray().map(element => element.textContent)
		expect(titles).to.include('Beta').and.include('Alpha')
		expect(titles.indexOf('Beta')).to.be.lessThan(titles.indexOf('Alpha'))
	})
})

it('persists description when creating a star role', () => {
	cy.visit('/constellation')
	cy.get('ion-fab>ion-fab-button').filter(':visible').click()
	cy.get('#create-star-role').click()

	cy.get('ion-input[label="Title"]').find('input').type('Developer')
	cy.get('ion-textarea[label="Description"]')
		.find('textarea')
		.type('Software development and code review tasks')

	cy.get('ion-input[label="Icon"]').find('input').type('code')
	cy.get('#icons ion-icon').first().click()

	cy.contains('ion-button', 'Confirm').click()
	cy.get('#create-star-role-modal').should('not.exist')
	cy.contains('ion-item ion-label', 'Developer').should('be.visible')

	cy.db(async db => {
		const starRoles = await db.starRoles.toArray()
		const developer = starRoles.find(starRole => starRole.title === 'Developer')
		expect(developer?.description).to.equal(
			'Software development and code review tasks',
		)
	})
})

it('edits and deletes a star role while clearing its reference from todos', () => {
	cy.db(async db => {
		const roleId = (await db.starRoles.add({
			title: 'Pilot',
			icon: { type: 'ionicon', name: 'rocketSharp' },
		})) as string
		await db.starRolesOrder.add({ starRoleId: roleId, order: 0 })
		await db.todos.add({ title: 'Check thrusters', starRole: roleId })
	})

	cy.visit('/constellation')
	cy.contains('ion-item ion-label', 'Pilot').should('be.visible').click()
	cy.get('ion-action-sheet').should('be.visible').contains('Edit').click()

	cy.get('ion-input[label="Title"]')
		.find('input')
		.should('be.visible')
		.clear()
		.type('Commander')
	cy.contains('ion-button', 'Confirm').click()
	cy.contains('ion-item ion-label', 'Commander').should('be.visible')

	cy.contains('ion-item ion-label', 'Commander').click()
	cy.get('ion-action-sheet').should('be.visible').contains('Delete').click()
	cy.contains('ion-item ion-label', 'Commander').should('not.exist')

	cy.db(async db => {
		const todos = await db.todos.toArray()
		expect(todos[0]?.starRole).to.equal(undefined)
	})
})

it('creates a star role group via the FAB modal', () => {
	cy.visit('/constellation')
	cy.get('ion-fab>ion-fab-button').filter(':visible').click()
	cy.get('#create-star-role-group ion-icon').click({ force: true })

	cy.get('ion-input[label="Title"]')
		.find('input')
		.should('be.visible')
		.type('Mission')
	cy.contains('ion-button', 'Confirm').click()

	cy.db(async db => {
		const groups = await db.starRoleGroups.toArray()
		expect(groups.map(group => group.title)).to.include('Mission')
	})
})
