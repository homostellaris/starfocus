export {}

function resetDatabase() {
	cy.db(database => {
		database.close()
		return Promise.resolve()
	})
	cy.window().then(windowReference => {
		if (windowReference.db) windowReference.db.close()
		return new Cypress.Promise(resolve => {
			const request = windowReference.indexedDB.deleteDatabase(
				'starfocus-z0vnq74nz',
			)
			request.onsuccess = () => resolve(null)
			request.onerror = () => resolve(null)
			request.onblocked = () => resolve(null)
		})
	})
	cy.db(database => database.open())
}

beforeEach(() => {
	resetDatabase()
})

it('shows Orbit Clear when there are no duplicate tasks', () => {
	cy.visit('/duplicates')
	cy.get('[data-testid="no-duplicates-placeholder"]', { timeout: 10000 })
		.should('be.visible')
		.and('contain.text', 'Orbit Clear')
})

it('merges a detected duplicate cluster, transferring visits and removing the duplicate', () => {
	cy.db(async database => {
		const primaryId = (await database.todos.add({
			title: 'Launch orbital telescope',
			starPoints: 2,
			noteInitialContent: 'Primary note',
		})) as string
		const duplicateId = (await database.todos.add({
			title: 'Launch orbital telescope!',
			starPoints: 8,
			noteInitialContent: 'Secondary note',
		})) as string

		await database.wayfinderOrder.add({ todoId: primaryId, order: 'a0' })
		await database.visits.add({ todoId: duplicateId, date: new Date() })
	})

	cy.visit('/duplicates')
	cy.get('[data-testid="duplicate-cluster-card"]', { timeout: 10000 })
		.should('have.length', 1)
		.and('contain.text', 'Launch orbital telescope')
	cy.get('[data-testid="todo-chip"]').should(
		'contain.text',
		'Launch orbital telescope!',
	)

	cy.get('[data-testid="merge-cluster-btn"]').click()

	cy.get('[data-testid="no-duplicates-placeholder"]').should('be.visible')

	cy.db(async database => {
		const todos = await database.todos.toArray()
		expect(todos).to.have.length(1)
		expect(todos[0].title).to.equal('Launch orbital telescope')
		expect(todos[0].starPoints).to.equal(8)
		expect(todos[0].noteInitialContent).to.equal(
			'Primary note\n\n---\n\nSecondary note',
		)
		const visits = await database.visits.toArray()
		expect(visits).to.have.length(1)
		expect(visits[0].todoId).to.equal(todos[0].id)
	})
})
