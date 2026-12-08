import dayjs from 'dayjs'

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

let activeDragEndPoint = { x: 0, y: 0, pointerType: 'touch' as 'touch' | 'mouse' }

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
		.then($element => {
			const element = $element[0]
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
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')
	cy.contains('#wayfinder ion-label', 'Engineer task').should('not.exist')
})

it('shows finger-driven overlay on horizontal swipe across list body and commits filter only on release', () => {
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
	cy.get('[data-testid="switcher-from-role"] [data-testid="today-icon"]').should(
		'exist',
	)
	cy.get('[data-testid="switcher-to-role"]')
		.should('contain.text', 'No star role')
		.and('contain.text', 'View')
	cy.get('[data-testid="switcher-to-role"] [data-testid="no-star-role-icon"]').should(
		'exist',
	)

	// Filter must stay unchanged until release
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('not.exist')

	releaseActiveDrag()

	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')
	cy.contains('#wayfinder ion-label', 'Engineer task').should('not.exist')
	cy.get('ion-action-sheet').should('not.exist')
})

it('navigates forward and backward across Today, No star role, individual roles, and All, skipping star role groups', () => {
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should(
		'have.text',
		'No star role',
	)
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')

	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'Father')
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('not.exist')
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')

	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'Partner')
	cy.contains('#wayfinder ion-label', 'Partner task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')

	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'Engineer')
	cy.contains('#wayfinder ion-label', 'Engineer task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')

	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'All')
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Partner task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Engineer task').should('be.visible')

	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')

	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('#main-content ion-header ion-title').should('have.text', 'All')
	cy.contains('#wayfinder ion-label', 'Engineer task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
})

it('hides Database on normal Today view, shows it ordered by star points during planning mode and on role/All views, and toggles Today selection when planning mode is ON', () => {
	const yesterdayDate = dayjs().subtract(1, 'day').format('YYYY-MM-DD')
	const twentyDaysAgoDate = dayjs().subtract(20, 'day').format('YYYY-MM-DD')
	cy.db(async database => {
		const todos = await database.todos.toArray()
		const partnerTodo = todos.find(todo => todo.title === 'Partner task')
		const unassignedTodo = todos.find(todo => todo.title === 'Unassigned task')
		const starRoles = await database.starRoles.toArray()
		const fatherRole = starRoles.find(role => role.title === 'Father')
		if (partnerTodo) {
			await database.todayOrder.put({
				todoId: partnerTodo.id,
				pickedDate: yesterdayDate,
				todayOrder: 'a',
			})
		}
		if (unassignedTodo) {
			await database.todayOrder.put({
				todoId: unassignedTodo.id,
				pickedDate: twentyDaysAgoDate,
				todayOrder: 'a',
			})
		}

		await database.todos.add({
			title: 'Completed today log item',
			completedAt: new Date(),
		})
		await database.todos.add({
			title: 'Completed past log item',
			completedAt: dayjs().subtract(2, 'day').toDate(),
			starRole: fatherRole?.id,
		})
		await database.todos.add({
			title: 'Database low',
			starPoints: 1,
		})
		await database.todos.add({
			title: 'Database high',
			starPoints: 8,
		})
		await database.todos.add({
			title: 'Role database pick',
			starPoints: 3,
			starRole: fatherRole?.id,
		})

		const completedPreviousPickIdentifier = (await database.todos.add({
			title: 'Completed previous pick',
			completedAt: dayjs().subtract(1, 'day').toDate(),
		})) as string
		await database.wayfinderOrder.add({
			todoId: completedPreviousPickIdentifier,
			order: 'e',
		})
		await database.todayOrder.add({
			todoId: completedPreviousPickIdentifier,
			pickedDate: yesterdayDate,
			todayOrder: 'b',
		})
	})

	// Planning mode OFF on Today: normal log and Today wayfinder only, Database is hidden
	cy.get('[data-testid="today-suggestions"]').should('not.exist')
	cy.get('[data-testid="previous-day-picks-group"]').should('not.exist')
	cy.contains('#log-and-wayfinder ion-label', 'Completed today log item').should(
		'be.visible',
	)
	cy.get('ion-button[aria-label="Load more log todos"]').should('be.visible')
	cy.get('#database').should('not.exist')
	cy.contains('h2', 'Database').should('not.exist')
	cy.get('ion-button[aria-label="Load more database todos"]').should(
		'not.exist',
	)

	cy.contains('#wayfinder ion-label', 'Father task').click()
	cy.get('#todo-action-sheet').should('be.visible')
	cy.get('#todo-action-sheet').then($sheet => {
		;($sheet[0] as HTMLIonActionSheetElement).dismiss()
	})
	cy.get('#todo-action-sheet').should('not.exist')

	// Something is already planned for today -> Plan button lives in ViewMenu, not in wayfinder
	cy.get('#main-content ion-header ion-toolbar').should('have.length', 1)
	cy.get('[data-testid="planning-mode-header-controls"]').should('not.exist')
	cy.get('#settings-menu-button').should('be.visible')
	cy.get('[data-testid="planning-mode-header-bar"]').should('not.exist')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)
	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get('#view-menu [data-testid="toggle-planning-mode"]')
		.should('be.visible')
		.and('contain.text', 'Plan')
		.and('not.contain.text', 'Planning mode')
	cy.get('[data-testid="toggle-planning-mode"]').should('have.length', 1)
	cy.get('#view-menu [data-testid="toggle-planning-mode"]').click()
	cy.get('#view-menu').should('not.be.visible')

	// Planning mode changes the existing single Header toolbar and updates title to Planning
	cy.get('#main-content ion-header ion-toolbar').should('have.length', 1)
	cy.get('[data-testid="planning-mode-header-controls"]').should('be.visible')
	cy.get('#settings-menu-button').should('not.exist')
	cy.get('[data-testid="planning-mode-header-bar"]').should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'1 selected',
	)
	cy.get('[data-testid="finish-planning-mode"]')
		.should('be.visible')
		.and('contain.text', 'Finish')
		.and('not.have.attr', 'shape', 'round')
	cy.get('#main-content ion-content').then($content =>
		($content[0] as HTMLIonContentElement).scrollToTop(0),
	)

	// Today planning mode: log becomes chronological recently-selected list, Database stays ordered by star points
	cy.get('[data-testid="today-suggestions"]').should('not.exist')
	cy.get('#database').should('exist')
	cy.contains('#database [data-class="title"]', 'Database high').should(
		'exist',
	)
	cy.get('#database [data-class="todo"] [data-class="title"]')
		.then($elements => $elements.toArray().map(element => element.textContent))
		.should('deep.equal', [
			'Database high',
			'Role database pick',
			'Database low',
		])
	cy.contains('#database [data-class="todo"]', 'Role database pick')
		.find('[data-class="star-role-icon"]')
		.should('have.attr', 'data-star-role', 'Father')
	cy.contains('#database [data-class="todo"]', 'Database high')
		.find('[data-class="star-role-icon"]')
		.should('not.exist')
	cy.get('[data-testid="previous-day-picks-group"]').should('have.length', 2)
	cy.contains('#log-and-wayfinder ion-label', 'Unassigned task').should(
		'be.visible',
	)
	cy.contains('#log-and-wayfinder ion-label', 'Partner task').should(
		'be.visible',
	)
	cy.contains('#log-and-wayfinder ion-label', 'Completed previous pick').should(
		'not.exist',
	)

	// Tapping a recently-selected item adds it to Today's wayfinder and increments tally
	cy.contains('#log-and-wayfinder ion-label', 'Partner task').click()
	cy.contains('#wayfinder ion-label', 'Partner task').should('be.visible')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'2 selected',
	)
	cy.get('[data-testid="previous-day-picks-group"]').should('have.length', 1)

	// Tapping a todo in Database on Today adds it to Today's wayfinder in real time without adding to wayfinderOrder
	cy.contains('#database [data-class="title"]', 'Database high').click()
	cy.contains('#wayfinder ion-label', 'Database high').should('be.visible')
	cy.contains('#database [data-class="title"]', 'Database high').should(
		'not.exist',
	)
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

	// Tapping a todo in Today's wayfinder removes it from Today in real time
	cy.contains('#wayfinder ion-label', 'Partner task').click()
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'2 selected',
	)

	// Swiping to All keeps planning mode ON in the single Header without showing a button in wayfinder
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)
	cy.get('#main-content ion-header ion-toolbar').should('have.length', 1)
	cy.get('[data-testid="planning-mode-header-controls"]').should('be.visible')
	cy.get('[data-testid="finish-planning-mode"]').should('be.visible')
	cy.get('ion-button[aria-label="Load more database todos"]').should('exist')
	cy.contains('#wayfinder [data-class="todo"]', 'Engineer task').should(
		'exist',
	)
	cy.contains('#database [data-class="title"]', 'Database high').should(
		'exist',
	)
	cy.get('#database [data-class="todo"] [data-class="title"]')
		.then($elements => $elements.toArray().map(element => element.textContent))
		.should('deep.equal', [
			'Database high',
			'Role database pick',
			'Database low',
		])
	cy.contains('#database [data-class="todo"]', 'Role database pick')
		.find('[data-class="star-role-icon"]')
		.should('have.attr', 'data-star-role', 'Father')
	cy.contains('#database [data-class="todo"]', 'Database high')
		.find('[data-class="star-role-icon"]')
		.should('not.exist')
	cy.contains('#database [data-class="todo"]', 'Database high').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.contains('#wayfinder ion-label', 'Database high').should('not.exist')

	cy.contains('#wayfinder [data-class="todo"]', 'Father task').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.contains('#wayfinder [data-class="todo"]', 'Engineer task').should(
		'have.attr',
		'data-picked-for-today',
		'false',
	)

	// While planning mode is ON, tapping on All (Wayfinder, Database, and Log) toggles Today selection
	cy.contains('#wayfinder ion-label', 'Engineer task').click()
	cy.contains('#wayfinder [data-class="todo"]', 'Engineer task').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'3 selected',
	)

	cy.contains('#database [data-class="title"]', 'Role database pick').click()
	cy.contains('#database [data-class="todo"]', 'Role database pick').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.contains('#wayfinder ion-label', 'Role database pick').should('not.exist')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'4 selected',
	)

	cy.contains('#log-and-wayfinder ion-label', 'Completed past log item').click()
	cy.contains('#database [data-class="todo"]', 'Completed past log item').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.contains('#wayfinder ion-label', 'Completed past log item').should(
		'not.exist',
	)
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'5 selected',
	)

	cy.contains('#database [data-class="title"]', 'Database high').click()
	cy.contains('#database [data-class="todo"]', 'Database high').should(
		'have.attr',
		'data-picked-for-today',
		'false',
	)
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'4 selected',
	)

	// Swiping back to Today shows Today's wayfinder has grown in real time
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.contains('#wayfinder ion-label', 'Engineer task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Role database pick').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Completed past log item').should(
		'be.visible',
	)
	cy.contains('#wayfinder ion-label', 'Database high').should('not.exist')
	cy.contains('#database [data-class="title"]', 'Database high').should(
		'be.visible',
	)
	cy.contains('#log-and-wayfinder ion-label', 'Unassigned task').click()
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.get('[data-testid="previous-day-picks-group"]').should('not.exist')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'5 selected',
	)

	// Swiping to No star role and Father keeps planning mode ON in the single Header
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)
	cy.get('#main-content ion-header ion-toolbar').should('have.length', 1)
	cy.get('[data-testid="planning-mode-header-controls"]').should('be.visible')
	cy.get('[data-testid="finish-planning-mode"]').should('be.visible')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('not.exist')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)
	cy.get('#main-content ion-header ion-toolbar').should('have.length', 1)
	cy.get('[data-testid="planning-mode-header-controls"]').should('be.visible')
	cy.get('[data-testid="finish-planning-mode"]').should('be.visible')

	// Search keeps normal action sheet even while planning mode is active
	cy.document().trigger('keydown', { key: '/', code: 'Slash', bubbles: true })
	cy.get('#search-modal ion-searchbar input').should('be.focused')
	cy.window().then(win => {
		const host = win.document.querySelector(
			'#search-modal ion-searchbar',
		) as HTMLIonSearchbarElement
		host.value = 'Father'
		host.dispatchEvent(
			new win.CustomEvent('ionInput', {
				bubbles: true,
				composed: true,
				detail: { value: 'Father', event: undefined },
			}),
		)
	})
	cy.get('#search-modal').should('have.attr', 'data-query', 'father')
	cy.get('#search-modal').then($modal => {
		;($modal[0] as HTMLIonModalElement).setCurrentBreakpoint(0.1436)
	})
	cy.contains('#wayfinder ion-label', 'Father task').click({ force: true })
	cy.get('#todo-action-sheet').should('be.visible')
	cy.get('#todo-action-sheet').then($sheet => {
		;($sheet[0] as HTMLIonActionSheetElement).dismiss()
	})
	cy.get('#todo-action-sheet').should('not.exist')

	cy.window().then(win => {
		const host = win.document.querySelector(
			'#search-modal ion-searchbar',
		) as HTMLIonSearchbarElement
		host.value = ''
		host.dispatchEvent(
			new win.CustomEvent('ionInput', {
				bubbles: true,
				composed: true,
				detail: { value: '', event: undefined },
			}),
		)
	})
	cy.get('#search-modal').should('have.attr', 'data-query', '')
	cy.get('#search-modal').then($modal => {
		return ($modal[0] as HTMLIonModalElement).dismiss()
	})
	cy.get('#search-modal').should('have.class', 'overlay-hidden')

	// Finish planning mode from the Header and confirm title restores and taps go back to the action sheet
	cy.get('[data-testid="finish-planning-mode"]').click()
	cy.get('#main-content ion-header ion-toolbar').should('have.length', 1)
	cy.get('[data-testid="planning-mode-header-controls"]').should('not.exist')
	cy.get('#settings-menu-button').should('be.visible')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Father')
	cy.get('[data-testid="planning-mode-tally"]').should('not.exist')

	cy.contains('#wayfinder ion-label', 'Father task').click()
	cy.get('#todo-action-sheet').should('be.visible')
	cy.get('#todo-action-sheet').then($sheet => {
		return ($sheet[0] as HTMLIonActionSheetElement).dismiss()
	})
	cy.get('#todo-action-sheet').should('not.exist')
	cy.contains('#wayfinder [data-class="todo"]', 'Father task').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.contains('h2', 'Database').should('exist')
	cy.get('ion-button[aria-label="Load more database todos"]').should('exist')
	cy.contains('#wayfinder ion-label', 'Role database pick').should('not.exist')
	cy.contains('#database [data-class="todo"]', 'Role database pick').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.contains('#database [data-class="todo"]', 'Role database pick')
		.find('[data-class="star-role-icon"]')
		.should('have.attr', 'data-star-role', 'Father')

	// Star role lists and All keep Database visible with planning mode OFF
	cy.wait(400)
	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get(
		'#view-menu [data-testid="view-menu-all"] ion-button[aria-label="Focus All"]',
	).click({ force: true })
	cy.wait(500)
	cy.get('#view-menu-button').click({ force: true })
	cy.get('#view-menu').should('not.be.visible')
	cy.get('#main-content ion-header ion-title').should('have.text', 'All')
	cy.get('#database').should('exist')
	cy.get('#database [data-class="todo"] [data-class="title"]')
		.then($elements => $elements.toArray().map(element => element.textContent))
		.should('deep.equal', [
			'Database high',
			'Role database pick',
			'Database low',
			'Completed past log item',
		])
	cy.contains('#database [data-class="todo"]', 'Role database pick').should(
		'have.attr',
		'data-picked-for-today',
		'true',
	)
	cy.contains('#database [data-class="todo"]', 'Role database pick')
		.find('[data-class="star-role-icon"]')
		.should('have.attr', 'data-star-role', 'Father')
	cy.contains('#database [data-class="todo"]', 'Database high').should(
		'have.attr',
		'data-picked-for-today',
		'false',
	)
	cy.contains('#database [data-class="todo"]', 'Database high')
		.find('[data-class="star-role-icon"]')
		.should('not.exist')
	cy.contains('#database [data-class="todo"]', 'Database low')
		.find('[data-class="star-role-icon"]')
		.should('not.exist')
	cy.contains('#database [data-class="title"]', 'Database low').click()
	cy.get('#todo-action-sheet').should('be.visible')
	cy.get('#todo-action-sheet').then($sheet => {
		return ($sheet[0] as HTMLIonActionSheetElement).dismiss()
	})
	cy.get('#todo-action-sheet').should('not.exist')

	// Swiping back to Today with planning mode OFF hides Database again
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.get('#database').should('not.exist')
	cy.contains('h2', 'Database').should('not.exist')
	cy.get('ion-button[aria-label="Load more database todos"]').should(
		'not.exist',
	)
})

it('shows Plan in the wayfinder only on Today when nothing is planned for today and moves it to ViewMenu once planned', () => {
	cy.db(async database => {
		await database.todayOrder.clear()
	})

	cy.get('#wayfinder [data-class="todo"]').should('not.exist')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]')
		.should('be.visible')
		.and('contain.text', 'Plan')
		.and('not.contain.text', 'Planning mode')
		.and('not.have.attr', 'shape', 'round')

	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get('#view-menu [data-testid="toggle-planning-mode"]').should('not.exist')
	cy.wait(500)
	cy.get('#view-menu-button').click({ force: true })
	cy.get('#view-menu').should('not.be.visible')
	cy.wait(500)

	// No star role, Star role lists, and All must never show the Plan button even when nothing is planned
	dragOnElement('#main-content ion-content', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should(
		'have.text',
		'No star role',
	)
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)

	dragOnElement('#main-content ion-content', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Father')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)

	dragOnElement('#main-content ion-content', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should(
		'have.text',
		'No star role',
	)

	dragOnElement('#main-content ion-content', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')

	dragOnElement('#main-content ion-content', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'All')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)

	dragOnElement('#main-content ion-content', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]')
		.should('be.visible')
		.and('contain.text', 'Plan')

	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').click()
	cy.get('#main-content ion-header ion-toolbar').should('have.length', 1)
	cy.get('[data-testid="planning-mode-header-controls"]').should('be.visible')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'0 selected',
	)
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)

	// Switch to All, pick a todo for Today, and finish planning mode
	dragOnElement('#main-content ion-content', {
		deltaX: 140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Planning')
	cy.contains('#wayfinder ion-label', 'Father task').click()
	cy.get('[data-testid="planning-mode-tally"]').should(
		'contain.text',
		'1 selected',
	)
	cy.get('[data-testid="finish-planning-mode"]').click()
	cy.get('#main-content ion-header ion-title').should('have.text', 'All')

	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)

	// Returning to Today with something planned keeps Plan in ViewMenu only, not duplicated in wayfinder
	dragOnElement('#main-content ion-content', {
		deltaX: -140,
		pointerType: 'mouse',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.get('#log-and-wayfinder [data-testid="toggle-planning-mode"]').should(
		'not.exist',
	)

	cy.wait(300)
	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get('#view-menu [data-testid="toggle-planning-mode"]')
		.should('be.visible')
		.and('contain.text', 'Plan')
})

it('picks newly created todos for Today only when created from the Today view', () => {
	// Navigate from Today -> No star role -> Father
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

	// Create a todo from Father view: joins Father wayfinder, NOT picked for Today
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

	// Switch back to Today via ViewMenu and verify it was not added to Today
	cy.get('#view-menu-button').click()
	cy.get(
		'#view-menu [data-testid="view-menu-today"] ion-button[aria-label="Focus Today"]',
	).click({ force: true })
	cy.wait(500)
	cy.get('#view-menu-button').click({ force: true })
	cy.get('#main-content ion-header ion-title').should('have.text', 'Today')
	cy.contains('#wayfinder ion-label', 'Father backlog item').should('not.exist')

	// Create a todo from Today view: picked for Today immediately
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

it('accepts rapid consecutive swipes immediately during commit transition without dropping input', () => {
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'touch',
	})

	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.attr', 'data-phase', 'committing')
		.and('have.attr', 'data-to-role', 'No star role')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'touch',
		release: false,
	})

	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.attr', 'data-phase', 'swiping')
		.and('have.attr', 'data-from-role', 'No star role')
		.and('have.attr', 'data-to-role', 'Father')

	releaseActiveDrag()

	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Unassigned task').should('not.exist')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'touch',
	})

	cy.contains('#wayfinder ion-label', 'Partner task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')
})

it('accepts a new swipe immediately during cancel animation', () => {
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -25,
		steps: 4,
		pointerType: 'touch',
	})

	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.attr', 'data-phase', 'cancelling')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -140,
		pointerType: 'touch',
	})

	cy.contains('#wayfinder ion-label', 'Unassigned task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Father task').should('not.exist')
})

it('cancels short horizontal swipe below threshold without changing active filter', () => {
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -25,
		steps: 5,
		pointerType: 'touch',
		release: false,
	})

	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.css', 'opacity', '1')
		.and('have.attr', 'data-phase', 'swiping')

	releaseActiveDrag()

	cy.get('[data-testid="star-role-switcher-overlay"]', {
		timeout: 5000,
	}).should('not.exist')
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')
})

it('does not trigger switcher overlay on vertical scroll gesture', () => {
	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: 8,
		deltaY: 90,
		pointerType: 'touch',
	})

	cy.get('[data-testid="star-role-switcher-overlay"]').should('not.exist')
	cy.contains('#wayfinder ion-label', 'Father task').should('be.visible')
	cy.contains('#wayfinder ion-label', 'Partner task').should('not.exist')
})

it('ignores swipe gestures started on reorder handles or checkboxes', () => {
	dragOnElement('#wayfinder ion-reorder', {
		deltaX: -140,
		pointerType: 'touch',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]').should('not.exist')

	dragOnElement('#wayfinder ion-checkbox', {
		deltaX: -140,
		pointerType: 'touch',
	})
	cy.get('[data-testid="star-role-switcher-overlay"]').should('not.exist')
})

it('places mood control in ViewMenu below xl and drives overlay mood colours', () => {
	cy.viewport(412, 915)

	cy.get('#main-content [data-testid="mood-control"]').should('not.be.visible')

	cy.get('#view-menu-button').click()
	cy.get('#view-menu [data-testid="mood-control"]').should('be.visible')
	cy.get('#view-menu [data-testid="mood-control"] ion-segment-button[value="hype"]').click({
		force: true,
	})
	cy.get('#view-menu [data-testid="mood-control"]').should(
		'have.attr',
		'data-mood',
		'hype',
	)

	cy.wait(500)
	cy.get('#view-menu-button').click({ force: true })
	cy.get('#view-menu').should('not.be.visible')

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -120,
		pointerType: 'touch',
		release: false,
	})

	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.attr', 'data-mood', 'hype')

	releaseActiveDrag()
})

it('keeps floating mood control on desktop at xl and above while hiding ViewMenu mood footer', () => {
	cy.viewport(1280, 800)

	cy.get('#main-content [data-testid="mood-control"]').should('be.visible')
	cy.get('#main-content [data-testid="mood-control"] ion-segment-button[value="hype"]').click({
		force: true,
	})
	cy.get('#main-content [data-testid="mood-control"]').should(
		'have.attr',
		'data-mood',
		'hype',
	)

	cy.get('#view-menu-button').click()
	cy.get('#view-menu').should('be.visible')
	cy.get('#view-menu [data-testid="mood-control"]').should('not.be.visible')

	cy.wait(500)
	cy.get('#view-menu-button').click({ force: true })

	dragOnElement('#wayfinder [data-class="title"]', {
		deltaX: -120,
		pointerType: 'mouse',
		release: false,
	})

	cy.get('[data-testid="star-role-switcher-overlay"]')
		.should('exist')
		.and('have.attr', 'data-mood', 'hype')

	releaseActiveDrag()
})
