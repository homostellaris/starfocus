import dayjs from 'dayjs'

beforeEach(() => {
	cy.resetDatabase()
	cy.visit('/home')
	cy.get('ion-fab>ion-fab-button', { timeout: 15000 }).should('be.visible')
})

it('renders deterministic procedural planet badges for todos on /home, opens the starship action sheet, and transitions seamlessly into and out of Arcade Mode', () => {
	const todayDate = dayjs().format('YYYY-MM-DD')
	let asteroidTodoId = ''
	let emissiveTodoId = ''

	cy.db(async db => {
		asteroidTodoId = (await db.todos.add({
			title: 'Quick telemetry check',
			starPoints: 1,
		})) as string
		emissiveTodoId = (await db.todos.add({
			title: 'Deep cryo reactor calibration',
			starPoints: 8,
		})) as string
		await db.wayfinderOrder.bulkAdd([
			{ todoId: emissiveTodoId, order: 'a' },
			{ todoId: asteroidTodoId, order: 'b' },
		])
		await db.todayOrder.bulkAdd([
			{ todoId: emissiveTodoId, pickedDate: todayDate, todayOrder: 'a' },
			{ todoId: asteroidTodoId, pickedDate: todayDate, todayOrder: 'b' },
		])
	}).then(() => {
		cy.get(
			`[data-testid="planet-asset"][data-todo-id="${emissiveTodoId}"]`,
			{ timeout: 10000 },
		).should('have.attr', 'data-celestial-class', 'star')

		cy.get(
			`[data-testid="planet-asset"][data-todo-id="${asteroidTodoId}"]`,
		).should('have.attr', 'data-celestial-class', 'asteroid')
	})

	cy.get('#starship').click({ force: true })
	cy.get('[data-testid="starship-action-sheet-header"]', {
		timeout: 10000,
	}).should('be.visible')
	cy.contains('button', 'Launch arcade mode').click({ force: true })

	cy.get('[data-testid="home-productivity-overlay"]').should(
		'have.attr',
		'data-arcade-mode',
		'true',
	)
	cy.get('[data-testid="space-arcade-canvas"]')
		.should('have.attr', 'data-arcade-active', 'true')
		.and('have.attr', 'data-planet-count', '0')

	cy.window().trigger('keydown', { key: ' ' })
	cy.get('[data-testid="space-arcade-canvas"]').should(
		'have.attr',
		'data-shots-fired',
		'1',
	)

	cy.get('[data-testid="arcade-exit-button"]').click()
	cy.get('[data-testid="home-productivity-overlay"]').should(
		'have.attr',
		'data-arcade-mode',
		'false',
	)
	cy.contains('Deep cryo reactor calibration').should('be.visible')
})
