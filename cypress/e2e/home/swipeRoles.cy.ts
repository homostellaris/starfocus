import dayjs from 'dayjs'

beforeEach(() => {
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
	cy.visit('/home')
	cy.get('ion-fab>ion-fab-button', { timeout: 10000 }).should('be.visible')
	seedThreeStarRolesAndTodos()
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.contains('#wayfinder ion-label', 'Father task', { timeout: 10000 }).should(
		'be.visible',
	)
})

it('switches star role on real Chromium touch swipe across main list body', () => {
	cy.get('#wayfinder [data-class="title"]')
		.first()
		.realSwipe('toLeft', { length: 180, step: 15, touchPosition: 'center' })

	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')
})

it('shows finger-driven overlay on horizontal swipe and commits filter only on release', () => {
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -120,
		pointerType: 'touch',
		release: false,
	})

	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.css', 'opacity', '1')
		.and('have.css', 'z-index', '50')
		.and('have.attr', 'data-phase', 'swiping')
		.and('have.attr', 'data-from-role', 'Today')
		.and('have.attr', 'data-to-role', 'No star role')
	cy.get('[data-testid="switcher-from-role"]')
		.should('contain.text', 'Today')
		.and('contain.text', 'View')
	cy.get('[data-testid="switcher-to-role"]')
		.should('contain.text', 'No star role')
		.and('contain.text', 'View')

	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('not.exist')

	releaseActiveDrag()

	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')
	cy.get('ion-action-sheet').should('not.exist')
})

it('navigates forward and backward across Today, No star role, individual roles, and All, skipping groups', () => {
	const expectedSequence = [
		{ title: 'No star role', visibleTask: 'Unassigned task' },
		{ title: 'Father', visibleTask: 'Father task' },
		{ title: 'Partner', visibleTask: 'Partner task' },
		{ title: 'Engineer', visibleTask: 'Engineer task' },
		{ title: 'All', visibleTask: 'Engineer task' },
		{ title: 'Today', visibleTask: 'Father task' },
	]

	for (const step of expectedSequence) {
		dragOnElement('#wayfinder [data-class="title"]', {
			deltaX: -140,
			pointerType: 'mouse',
		})
		cy.get('#main-content ion-header ion-title').should('have.text', step.title)
		cy.contains('#wayfinder ion-label', step.visibleTask).should('be.visible')
		cy.get('[data-testid="star-role-switcher-overlay"]', {
			timeout: 5000,
		}).should('not.exist')
	}

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'All')
	cy.contains('#wayfinder ion-label', 'Engineer task').should('be.visible')
})

it('toggles Today selection across views in planning mode and restores normal Today view on finish', () => {
	const yesterdayDate = dayjs().subtract(1, 'day').format('YYYY-MM-DD')
	cy.db(async database => {
		const todos = await database.todos.toArray()
		const partnerTodo = todos.find(todo => todo.title === 'Partner task')
		const starRoles = await database.starRoles.toArray()
		const fatherRole = starRoles.find(role => role.title === 'Father')

		if (partnerTodo) {
			await database.todayOrder.put({
				todoId: partnerTodo.id,
				pickedDate: yesterdayDate,
				todayOrder: 'a',
			})
		}

		await database.todos.bulkAdd([
			{ title: 'Database low', starPoints: 1 },
			{ title: 'Database high', starPoints: 8 },
			{ title: 'Role database pick', starPoints: 3, starRole: fatherRole?.id },
		])
	})

	cy.get('#database').should('not.exist')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)

	cy.get('#view-menu-button').click()
	cy.get('#view-menu [data-testid="toggle-planning-mode"]')
		.should('be.visible')
		.click()
	cy.get('#view-menu').should('not.be.visible')

	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'1 selected',
	)
	cy.get('#database [data-class="todo"] [data-class="title"]')
		.then(elements => elements.toArray().map(element => element.textContent))
		.should('deep.equal', [
			'Database high',
			'Role database pick',
			'Database low',
		])

	cy.contains('#log-and-wayfinder ion-label', 'Partner task').click()
	cy.contains('#wayfinder ion-label', 'Partner task').should('be.visible')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'2 selected',
	)

	cy.contains('#database [data-class="title"]', 'Database high').click()
	cy.contains('#wayfinder ion-label', 'Database high').should('be.visible')
	cy.db(async database => {
		const todos = await database.todos.toArray()
		const databaseHigh = todos.find(todo => todo.title === 'Database high')!
		expect(await database.todayOrder.get(databaseHigh.id)).to.not.be.undefined
		expect(await database.wayfinderOrder.get(databaseHigh.id)).to.be.undefined
	})
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'3 selected',
	)

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.contains('#wayfinder ion-label', 'Engineer task').click()
	cy.contains('#wayfinder [data-class="todo"]', 'Engineer task').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'4 selected',
	)

	cy.get('[data-testid="finish-planning-mode"]').click()
	cy.get('#main-content ion-header ion-title').should('have.text', 'All')
	cy.get('[data-testid="planning-mode-header-controls"]').should('not.exist')
	cy.get('#database').should('exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.get('#database').should('not.exist')
})

it('picks newly created todos for Today only when created from the Today view', () => {
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should(
		'have.text',
		'No star role',
	)
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'Father')
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	cy.get('ion-fab>ion-fab-button').click()
	cy.get('#create-todo-modal')
		.should('be.visible')
		.within(() => {
			cy.contains('label', 'Title')
				.find('input')
				.should('be.visible')
				.type('Father backlog item')
		})
	cy.get('#create-todo-modal').contains('Confirm').click()
	cy.get('#create-todo-modal').should('not.exist')

	cy.contains('#wayfinder [data-class="todo"]', 'Father backlog item')
		.should('be.visible')
		.and('have.attr', 'data-picked-for-today', 'false')

	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get(
		'#view-menu [data-testid="view-menu-today"] ion-button[aria-label="Focus Today"]',
	).click({ force: true })
	closeViewMenu()

	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.contains('#wayfinder ion-label', 'Father backlog item').should('not.exist')

	cy.get('ion-fab>ion-fab-button').click()
	cy.get('#create-todo-modal')
		.should('be.visible')
		.within(() => {
			cy.contains('label', 'Title')
				.find('input')
				.should('be.visible')
				.type('Today urgent item')
		})
	cy.get('#create-todo-modal').contains('Confirm').click()
	cy.get('#create-todo-modal').should('not.exist')

	cy.contains('#wayfinder ion-label', 'Today urgent item').should('be.visible')
})

it('places mood control in ViewMenu below xl and floating on desktop at xl, driving overlay mood', () => {
	cy.viewport(412, 915)
	cy.get('#main-content [data-testid="mood-control"]').should('not.be.visible')

	cy.get('#view-menu-button').click()
	cy.get('#view-menu [data-testid="mood-control"]').should('be.visible')
	cy.get(
		'#view-menu [data-testid="mood-control"] ion-segment-button[value="hype"]',
	).click({ force: true })
	cy.get('#view-menu [data-testid="mood-control"]').should(
		'have.attr',
		'data-mood',
		'hype',
	)
	closeViewMenu()

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -120,
		pointerType: 'touch',
		release: false,
	})
	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.attr', 'data-mood', 'hype')
	releaseActiveDrag()
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	cy.viewport(1280, 800)
	cy.get('#main-content [data-testid="mood-control"]').should('be.visible')
	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get('#view-menu [data-testid="mood-control"]').should('not.be.visible')
	closeViewMenu()
})

let activeDragEndPoint = {
	x: 0,
	y: 0,
	pointerType: 'touch' as 'touch' | 'mouse',
}

function closeViewMenu() {
	cy.get('#view-menu').then(elements =>
		(elements[0] as HTMLIonMenuElement).close(),
	)
	cy.get('#view-menu').should('not.be.visible')
}

function seedThreeStarRolesAndTodos(todayDate = dayjs().format('YYYY-MM-DD')) {
	cy.db(async database => {
		const familyGroupIdentifier = (await database.starRoleGroups.add({
			title: 'Family',
		})) as string
		const craftGroupIdentifier = (await database.starRoleGroups.add({
			title: 'Craft',
		})) as string

		const fatherIdentifier = (await database.starRoles.add({
			title: 'Father',
			description: 'Present and playful',
			starRoleGroupId: familyGroupIdentifier,
			icon: { type: 'ionicon', name: 'maleSharp' },
		})) as string
		const partnerIdentifier = (await database.starRoles.add({
			title: 'Partner',
			description: 'Shared adventures',
			starRoleGroupId: familyGroupIdentifier,
			icon: { type: 'ionicon', name: 'heartSharp' },
		})) as string
		const engineerIdentifier = (await database.starRoles.add({
			title: 'Engineer',
			description: 'Build starships',
			starRoleGroupId: craftGroupIdentifier,
			icon: { type: 'ionicon', name: 'rocketSharp' },
		})) as string

		await database.starRolesOrder.bulkAdd([
			{ starRoleId: fatherIdentifier, order: 0 },
			{ starRoleId: partnerIdentifier, order: 1 },
			{ starRoleId: engineerIdentifier, order: 2 },
		])

		const unassignedTodoIdentifier = (await database.todos.add({
			title: 'Unassigned task',
		})) as string
		const fatherTodoIdentifier = (await database.todos.add({
			title: 'Father task',
			starRole: fatherIdentifier,
		})) as string
		const partnerTodoIdentifier = (await database.todos.add({
			title: 'Partner task',
			starRole: partnerIdentifier,
		})) as string
		const engineerTodoIdentifier = (await database.todos.add({
			title: 'Engineer task',
			starRole: engineerIdentifier,
		})) as string

		await database.wayfinderOrder.bulkAdd([
			{ todoId: fatherTodoIdentifier, order: 'a' },
			{ todoId: partnerTodoIdentifier, order: 'b' },
			{ todoId: engineerTodoIdentifier, order: 'c' },
			{ todoId: unassignedTodoIdentifier, order: 'd' },
		])
		await database.todayOrder.add({
			todoId: fatherTodoIdentifier,
			pickedDate: todayDate,
			todayOrder: 'a',
		})
	})
}

function dragOnElement(
	selector: string,
	{
		deltaX,
		deltaY = 0,
		steps = 6,
		pointerType = 'touch',
		release = true,
	}: {
		deltaX: number
		deltaY?: number
		steps?: number
		pointerType?: 'touch' | 'mouse'
		release?: boolean
	},
) {
	cy.get(selector)
		.first()
		.then(elements => {
			const element = elements[0]
			const rect = element.getBoundingClientRect()
			const startX = rect.left + rect.width / 2
			const startY = rect.top + rect.height / 2
			const windowReference = element.ownerDocument.defaultView!

			activeDragEndPoint = {
				x: startX + deltaX,
				y: startY + deltaY,
				pointerType,
			}

			element.dispatchEvent(
				new windowReference.PointerEvent('pointerdown', {
					bubbles: true,
					composed: true,
					cancelable: true,
					isPrimary: true,
					pointerId: 1,
					pointerType,
					button: 0,
					buttons: 1,
					clientX: startX,
					clientY: startY,
				}),
			)

			for (let step = 1; step <= steps; step += 1) {
				const fraction = step / steps
				windowReference.dispatchEvent(
					new windowReference.PointerEvent('pointermove', {
						bubbles: true,
						cancelable: true,
						isPrimary: true,
						pointerId: 1,
						pointerType,
						buttons: 1,
						clientX: startX + deltaX * fraction,
						clientY: startY + deltaY * fraction,
					}),
				)
			}

			if (release) {
				windowReference.dispatchEvent(
					new windowReference.PointerEvent('pointerup', {
						bubbles: true,
						cancelable: true,
						isPrimary: true,
						pointerId: 1,
						pointerType,
						button: 0,
						buttons: 0,
						clientX: startX + deltaX,
						clientY: startY + deltaY,
					}),
				)
			}
		})
}

function releaseActiveDrag() {
	cy.window().then(windowReference => {
		windowReference.dispatchEvent(
			new windowReference.PointerEvent('pointerup', {
				bubbles: true,
				cancelable: true,
				isPrimary: true,
				pointerId: 1,
				pointerType: activeDragEndPoint.pointerType,
				button: 0,
				buttons: 0,
				clientX: activeDragEndPoint.x,
				clientY: activeDragEndPoint.y,
			}),
		)
	})
}
