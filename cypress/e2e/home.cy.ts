import dayjs from 'dayjs'
import { Potodo } from '../../src/components/db'

beforeEach(() => {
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
	cy.visit('/home', {
		onBeforeLoad(win) {
			win.localStorage.setItem('help-enabled', 'true')
		},
	})
	cy.get('ion-fab>ion-fab-button', { timeout: 10000 }).should('be.visible')
})

describe('star sort', () => {
	it('sorts lists by star points desc with role-order tie-break and disables wayfinder reordering', () => {
		openViewMenu()
		cy.get('#view-menu ion-segment').should('be.visible')
		cy.get('#view-menu ion-segment-button[value="star"]').click({ force: true })
		cy.get(
			'#view-menu [data-testid="view-menu-all"] ion-button[aria-label="Focus All"]',
		).click({ force: true })
		closeViewMenu()

		cy.get('#wayfinder').invoke('prop', 'disabled').should('eq', true)

		cy.db(async db => {
			const fatherId = await db.starRoles.add({
				title: 'Father',
				icon: { type: 'ionicon', name: 'maleSharp' },
			})
			const partnerId = await db.starRoles.add({
				title: 'Partner',
				icon: { type: 'ionicon', name: 'heartSharp' },
			})
			await db.starRolesOrder.bulkAdd([
				{ starRoleId: fatherId as string, order: 1 },
				{ starRoleId: partnerId as string, order: 2 },
			])
		})

		createTodo({ title: 'partner chore', starRole: 'Partner' })
		createTodo({ title: 'father chore', starRole: 'Father' })
		createTodo({ title: 'low points', starPoints: 1 })
		createTodo({ title: 'partner tied', starPoints: 5, starRole: 'Partner' })
		createTodo({ title: 'high points', starPoints: 8 })
		createTodo({ title: 'no role tied', starPoints: 5 })
		createTodo({ title: 'father tied', starPoints: 5, starRole: 'Father' })

		cy.db(db =>
			db.todos.bulkAdd([
				{ title: 'db low', starPoints: 1 },
				{ title: 'db high', starPoints: 8 },
				{ title: 'db mid', starPoints: 3 },
			]),
		)

		assertList('wayfinder', [
			'high points',
			'father tied',
			'partner tied',
			'no role tied',
			'low points',
			'father chore',
			'partner chore',
		])
		assertList('database', ['db high', 'db mid', 'db low'])
	})
})

describe('wayfinder', () => {
	it('stores todos with star points and star role', () => {
		cy.db(db =>
			db.starRoles.add({
				title: 'Father',
				icon: { type: 'ionicon', name: 'maleSharp' },
			}),
		)
		createTodo({
			title: 'be silly together',
			starRole: 'Father',
			starPoints: 1,
		})
		assertList('wayfinder', [
			{ title: 'be silly together', starPoints: 1, starRole: 'Father' },
		])
	})

	it('can move a todo to the database via edit modal', () => {
		createTodo({ title: 'take the bins out' })
		assertList('wayfinder', ['take the bins out'])

		cy.get('[data-class="todo"]').click()
		cy.get('#todo-action-sheet').contains('Edit').click()

		cy.get('#edit-todo-modal ion-footer ion-select').click()
		cy.get('ion-alert').within(() => {
			cy.contains('Database').click()
			cy.contains('OK').click()
		})
		cy.get('#edit-todo-modal').contains('Confirm').click()
		cy.get('#edit-todo-modal').should('not.exist')

		cy.get('#wayfinder [data-class="todo"]').should('not.exist')
		cy.get('#database').should('not.exist')

		focusAllView()
		cy.get('#database').contains('take the bins out')
	})

	it('preserves todo position in wayfinder when edited', () => {
		createTodo({ title: 'todo first' })
		createTodo({ title: 'todo second' })
		assertList('wayfinder', ['todo second', 'todo first'])

		cy.get('#wayfinder [data-class="todo"]').last().click()
		cy.get('#todo-action-sheet').contains('Edit').click()

		cy.get('#edit-todo-modal')
			.should('be.visible')
			.within(() => {
				cy.contains('label', 'Title')
					.find('input')
					.should('be.visible')
					.clear()
					.type('todo first updated')
			})
		cy.get('#edit-todo-modal').contains('Confirm').click()
		cy.get('#edit-todo-modal').should('not.exist')

		assertList('wayfinder', ['todo second', 'todo first updated'])
	})

	it('can reorder todos in wayfinder and triggers rebalancing when needed', () => {
		createTodo({ title: 'todo A' })
		createTodo({ title: 'todo B' })
		createTodo({ title: 'todo C' })

		cy.db(async db => {
			const todos = await db.todos.toArray()
			const idA = todos.find(todo => todo.title === 'todo A')?.id
			const idB = todos.find(todo => todo.title === 'todo B')?.id
			const idC = todos.find(todo => todo.title === 'todo C')?.id

			if (idA) {
				await db.wayfinderOrder.update(idA, { order: 'baaaaaaaaa' })
				await db.todayOrder.update(idA, { todayOrder: 'baaaaaaaaa' })
			}
			if (idB) {
				await db.wayfinderOrder.update(idB, { order: 'baaaaaaaab' })
				await db.todayOrder.update(idB, { todayOrder: 'baaaaaaaab' })
			}
			if (idC) {
				await db.wayfinderOrder.update(idC, { order: 'z' })
				await db.todayOrder.update(idC, { todayOrder: 'z' })
			}
		})

		cy.reload()

		assertList('wayfinder', ['todo A', 'todo B', 'todo C'])

		cy.window().then(win => {
			const reorderGroup = win.document.getElementById('wayfinder')
			if (!reorderGroup) throw new Error('Reorder group not found')
			const event = new win.CustomEvent('ionItemReorder', {
				detail: { from: 2, to: 1, complete: () => {} },
				bubbles: true,
				composed: true,
			})
			reorderGroup.dispatchEvent(event)
		})

		cy.get('#wayfinder [data-class="todo"]')
			.eq(0)
			.find('[data-class="title"]')
			.should('have.text', 'todo A')
		cy.get('#wayfinder [data-class="todo"]')
			.eq(1)
			.find('[data-class="title"]')
			.should('have.text', 'todo C')
		cy.get('#wayfinder [data-class="todo"]')
			.eq(2)
			.find('[data-class="title"]')
			.should('have.text', 'todo B')

		cy.db(async db => {
			const todayItems = await db.todayOrder.toArray()
			expect(todayItems).to.have.length(3)
			todayItems.forEach(item => {
				expect(item.todayOrder.length).to.eq(1)
			})
			const wayfinderItems = await db.wayfinderOrder.toArray()
			const orderByTodoId = new Map(
				wayfinderItems.map(item => [item.todoId, item.order]),
			)
			const todos = await db.todos.toArray()
			const idC = todos.find(todo => todo.title === 'todo C')?.id
			expect(orderByTodoId.get(idC!)).to.eq('z')
		})
	})

	it('logs a check-in visit via completion popover and moves a database todo to wayfinder', () => {
		cy.db(async db => {
			const todoId = (await db.todos.add({
				title: 'Fuel starship',
				starPoints: 3,
			})) as string
			await db.wayfinderOrder.add({ todoId, order: 'a0' })
			await db.todayOrder.add({
				todoId,
				pickedDate: dayjs().format('YYYY-MM-DD'),
				todayOrder: 'a0',
			})
			await db.todos.add({ title: 'Backlog task' })
		})

		cy.contains('#wayfinder [data-class="todo"]', 'Fuel starship')
			.find('ion-checkbox')
			.click()
		cy.contains('ion-popover', 'Check-in')
			.should('be.visible')
			.contains('Check-in')
			.click()
		cy.contains('ion-popover', 'Check-in').should('not.exist')

		cy.db(async db => {
			const visits = await db.visits.toArray()
			expect(visits).to.have.length(1)
		})

		focusAllView()
		cy.contains('#database [data-class="todo"]', 'Backlog task').click()
		cy.get('#todo-action-sheet')
			.should('be.visible')
			.contains('Move to wayfinder')
			.click()
		cy.get('#todo-action-sheet').should('not.exist')
		cy.contains('#wayfinder [data-class="todo"]', 'Backlog task').should(
			'be.visible',
		)
	})

	it('deletes a todo via action sheet and cleans up orders and visits', () => {
		cy.db(async db => {
			const todoId = (await db.todos.add({
				title: 'Obsolete task',
				starPoints: 1,
			})) as string
			await db.wayfinderOrder.add({ todoId, order: 'a0' })
			await db.todayOrder.add({
				todoId,
				pickedDate: dayjs().format('YYYY-MM-DD'),
				todayOrder: 'a0',
			})
			await db.visits.add({ todoId, date: new Date() })
		})

		cy.contains('#wayfinder [data-class="todo"]', 'Obsolete task')
			.should('be.visible')
			.click()
		cy.get('#todo-action-sheet').should('be.visible').contains('Delete').click()
		cy.get('#todo-action-sheet').should('not.exist')
		cy.contains('#wayfinder [data-class="todo"]', 'Obsolete task').should(
			'not.exist',
		)

		cy.db(async db => {
			expect(await db.todos.toArray()).to.have.length(0)
			expect(await db.wayfinderOrder.toArray()).to.have.length(0)
			expect(await db.todayOrder.toArray()).to.have.length(0)
			expect(await db.visits.toArray()).to.have.length(0)
		})
	})
})

describe('snooze', () => {
	it('removes todo from view until the snoozed date', () => {
		cy.clock(dayjs('2025-01-01').valueOf(), ['Date'])
		createTodo({ title: 'take the bins out' })
		cy.get('[data-class="todo"]').click()
		cy.get('#todo-action-sheet').should('be.visible')
		cy.get('#todo-action-sheet').contains('Snooze').click()
		cy.get('[data-day="3"][data-month="1"][data-year="2025"]')
			.should('be.visible')
			.click()
		cy.contains('Confirm').click()
		cy.get('[data-class="todo"]').should('not.exist')
		cy.db(db => db.wayfinderOrder.toArray())
			.its('0.snoozedUntil')
			.invoke('toISOString')
			.should('eq', '2025-01-03T00:00:00.000Z')
	})
})

describe('search', () => {
	it('can search for a todo by title', () => {
		cy.db(db =>
			db.todos.bulkAdd([
				{ title: 'take the bins out' },
				{ title: 'walk the dog' },
				{ title: 'eat a bin' },
			]),
		)

		assertLists([], [])
		cy.document().trigger('keydown', { key: '/', code: 'Slash', bubbles: true })
		cy.get('#search-modal ion-searchbar input').should('be.focused')
		cy.window().then(win => {
			const host = win.document.querySelector(
				'#search-modal ion-searchbar',
			) as HTMLIonSearchbarElement
			host.value = 'dog'
			host.dispatchEvent(
				new win.CustomEvent('ionInput', {
					bubbles: true,
					composed: true,
					detail: { value: 'dog', event: undefined },
				}),
			)
		})
		cy.get('#search-modal').should('have.attr', 'data-query', 'dog')
		assertLists([], ['walk the dog'])
	})
})

describe('header controls', () => {
	it('opens and closes settings menu and help popover with icon animations', () => {
		cy.get('#settings-menu-button [data-testid="settings-icon"]')
			.should('exist')
			.and('have.attr', 'data-spinning', 'false')

		cy.get('#settings-menu-button').should('be.visible').click()
		cy.contains('ion-title', 'Settings').should('be.visible')
		cy.get('#settings-menu-button [data-testid="settings-icon"]').should(
			'have.attr',
			'data-spinning',
			'true',
		)

		cy.get('ion-menu[side="end"]').then(elements =>
			(elements[0] as HTMLIonMenuElement).close(),
		)
		cy.contains('ion-title', 'Settings').should('not.be.visible')
		cy.get('#settings-menu-button [data-testid="settings-icon"]').should(
			'have.attr',
			'data-spinning',
			'false',
		)

		cy.get('#help-popover [data-testid="help-icon"]')
			.should('exist')
			.and('have.attr', 'data-active', 'false')
		cy.get('#help-popover').should('be.visible').click()
		cy.contains('Help hints').should('be.visible')
		cy.get('#help-popover [data-testid="help-icon"]')
			.should('have.attr', 'data-active', 'true')
			.and('have.class', 'animate-curious-beacon')

		cy.get('ion-popover[trigger="help-popover"]').then(elements =>
			(elements[0] as HTMLIonPopoverElement).dismiss(),
		)
		cy.get('#help-popover [data-testid="help-icon"]')
			.should('have.attr', 'data-active', 'false')
			.and('not.have.class', 'animate-curious-beacon')
	})
})

it('creates, moves to database, views in All, and completes todos', () => {
	createTodo({ title: 'take the bins out' })
	assertLists(['take the bins out'], [])

	cy.db(db =>
		db.starRoles.bulkAdd([
			{ title: 'Father', icon: { type: 'ionicon', name: 'maleSharp' } },
			{ title: 'Partner', icon: { type: 'ionicon', name: 'heartSharp' } },
		]),
	)

	createTodo({ title: 'be silly together', starRole: 'Father' })
	createTodo({ title: 'plan birthday day out', starRole: 'Partner' })

	assertLists(
		['plan birthday day out', 'be silly together', 'take the bins out'],
		[],
	)

	cy.get('#log-and-wayfinder').contains('be silly together').click()
	cy.get('#todo-action-sheet').should('be.visible')
	cy.get('#todo-action-sheet').contains('Move to database').click()
	cy.get('#todo-action-sheet').should('not.exist')

	cy.get('#log-and-wayfinder').contains('plan birthday day out').click()
	cy.get('#todo-action-sheet').should('be.visible')
	cy.get('#todo-action-sheet').contains('Move to database').click()
	cy.get('#todo-action-sheet').should('not.exist')

	cy.get('#database').should('not.exist')
	assertLists(['take the bins out'], [])

	focusAllView()
	assertLists(
		['take the bins out'],
		['plan birthday day out', 'be silly together'],
	)

	cy.get('#log-and-wayfinder')
		.contains('[data-class="todo"]', 'take the bins out')
		.find('ion-checkbox')
		.click()

	assertLists(
		['take the bins out'],
		['plan birthday day out', 'be silly together'],
	)
})

describe('duplicate todo detector', () => {
	it('shows ambient duplicate chips without blocking creation and opens existing todo on chip click', () => {
		createTodo({ title: 'Plan starship expedition' })
		cy.contains('[data-class="todo"]', 'Plan starship expedition').should(
			'be.visible',
		)

		cy.get('ion-fab>ion-fab-button').click()
		cy.get('#create-todo-modal')
			.should('be.visible')
			.within(() => {
				cy.contains('label', 'Title')
					.find('input')
					.should('be.visible')
					.type('Plan starship expedition!')
			})

		cy.get('[data-testid="duplicate-chips-bar"]')
			.contains('Duplicates')
			.should('be.visible')
		cy.contains('[data-testid="todo-chip"]', 'Plan starship expedition').should(
			'be.visible',
		)

		cy.get('#create-todo-modal').contains('Confirm').click()
		cy.get('#create-todo-modal').should('not.exist')
		cy.contains('[data-class="todo"]', 'Plan starship expedition!').should(
			'be.visible',
		)

		cy.get('ion-fab>ion-fab-button').click()
		cy.get('#create-todo-modal')
			.should('be.visible')
			.within(() => {
				cy.contains('label', 'Title')
					.find('input')
					.should('be.visible')
					.type('Plan starship expeditions')
			})

		cy.contains('[data-testid="todo-chip"]', 'Plan starship expedition').click()
		cy.get('#create-todo-modal').should('not.exist')
		cy.get('ion-action-sheet').should('be.visible')
	})
})

describe('mobile visual gutter layout', () => {
	it('keeps the 56px visual gutter beside the list on Pixel 10 portrait even with wide todos and visits', () => {
		cy.viewport(412, 915)

		cy.db(async db => {
			const roleId = (await db.starRoles.add({
				title: 'Engineering',
				icon: { type: 'ionicon', name: 'rocketSharp' },
			})) as string

			const wayfinderId = (await db.todos.add({
				title: 'ContractSendingAutomationWithVeryLongUnbrokenSegmentAndPulseGraph',
				starPoints: 5,
				starRole: roleId,
			})) as string

			const completedId = (await db.todos.add({
				title: 'ADR 32',
				starPoints: 1,
				starRole: roleId,
				completedAt: new Date(),
			})) as string

			await db.wayfinderOrder.add({
				todoId: wayfinderId,
				order: 'a0',
				snoozedUntil: new Date(),
			})
			await db.todayOrder.add({
				todoId: wayfinderId,
				pickedDate: dayjs().format('YYYY-MM-DD'),
				todayOrder: 'a0',
			})

			await db.visits.bulkAdd([
				{ todoId: wayfinderId, date: new Date() },
				{ todoId: completedId, date: new Date() },
			])
		})

		cy.contains('[data-class="todo"]', 'ContractSendingAutomation').should(
			'be.visible',
		)
		cy.get('#starship').should('be.visible')

		cy.get('#main-content ion-grid > ion-row > ion-col').then(columns => {
			const gutterRect = columns[0].getBoundingClientRect()
			const listRect = columns[1].getBoundingClientRect()

			expect(gutterRect.left).to.equal(0)
			expect(gutterRect.width).to.be.at.least(56)
			expect(gutterRect.height).to.be.greaterThan(100)

			expect(listRect.top).to.equal(gutterRect.top)
			const rowRect = columns[0].parentElement!.getBoundingClientRect()
			expect(listRect.left).to.equal(gutterRect.right)
			expect(listRect.width).to.be.closeTo(rowRect.width - gutterRect.width, 1)
		})
	})
})

describe('starship trajectory layout', () => {
	function getInnerContentMetrics(contentElement: HTMLElement) {
		const scrollElement = contentElement.shadowRoot?.querySelector(
			'.inner-scroll',
		) as HTMLElement
		const scrollStyle = getComputedStyle(scrollElement)
		return {
			scrollElement,
			paddingBottom: parseFloat(scrollStyle.paddingBottom),
			viewportHeight: scrollElement.clientHeight,
			totalHeight: scrollElement.scrollHeight,
		}
	}

	function assertTrajectorySpansContentHeight() {
		cy.get('#main-content ion-content').then(contentElements => {
			const contentElement = contentElements[0] as HTMLElement
			const { scrollElement, paddingBottom, viewportHeight, totalHeight } =
				getInnerContentMetrics(contentElement)

			expect(paddingBottom).to.equal(0)

			cy.get('#main-content ion-grid > ion-row > ion-col').then(columns => {
				const journeyColumn = columns[0]
				const listColumn = columns[1]
				const journeyColumnBoundingRect = journeyColumn.getBoundingClientRect()
				const listColumnBoundingRect = listColumn.getBoundingClientRect()
				const journeyWrapper = journeyColumn.firstElementChild as HTMLElement
				const journeyWrapperBoundingRect =
					journeyWrapper.getBoundingClientRect()
				const trajectoryElements = Array.from(journeyWrapper.children).slice(
					0,
					2,
				) as HTMLElement[]

				const expectedHeight = Math.max(
					viewportHeight,
					totalHeight,
					listColumnBoundingRect.height,
				)

				expect(journeyColumnBoundingRect.height).to.be.closeTo(expectedHeight, 4)
				expect(journeyWrapperBoundingRect.height).to.be.closeTo(
					journeyColumnBoundingRect.height,
					2,
				)

				expect(trajectoryElements).to.have.length(2)
				const [futureTrajectoryElement, activeTrailElement] = trajectoryElements
				const futureTrajectoryBoundingRect =
					futureTrajectoryElement.getBoundingClientRect()
				const activeTrailBoundingRect =
					activeTrailElement.getBoundingClientRect()

				expect(futureTrajectoryBoundingRect.top).to.be.closeTo(
					journeyColumnBoundingRect.top,
					2,
				)
				expect(futureTrajectoryBoundingRect.bottom).to.be.closeTo(
					journeyColumnBoundingRect.bottom,
					2,
				)
				expect(futureTrajectoryBoundingRect.height).to.be.closeTo(
					journeyColumnBoundingRect.height,
					2,
				)
				expect(activeTrailBoundingRect.height).to.be.closeTo(
					journeyColumnBoundingRect.height,
					2,
				)

				const scrollBoundingRect = scrollElement.getBoundingClientRect()
				expect(
					futureTrajectoryBoundingRect.bottom -
						scrollBoundingRect.top +
						scrollElement.scrollTop,
				).to.be.closeTo(totalHeight, 2)
			})
		})
	}

	function assertTrajectoryExtendsBehindFab() {
		cy.get('#main-content ion-content > ion-fab').then(fabElements => {
			const fabBoundingRect = fabElements[0].getBoundingClientRect()
			cy.get('#main-content ion-grid > ion-row > ion-col')
				.first()
				.then(journeyColumns => {
					const futureTrajectoryElement = journeyColumns[0].firstElementChild
						?.firstElementChild as HTMLElement
					const futureTrajectoryBoundingRect =
						futureTrajectoryElement.getBoundingClientRect()
					expect(futureTrajectoryBoundingRect.bottom).to.be.at.least(
						fabBoundingRect.bottom - 2,
					)
				})
		})
	}

	it('fills the screen height behind the bottom FAB when the todo list is short', () => {
		cy.viewport(412, 915)

		cy.db(async db => {
			const todoId = (await db.todos.add({
				title: 'Short list todo',
			})) as string
			await db.wayfinderOrder.add({ todoId, order: 'a0' })
			await db.todayOrder.add({
				todoId,
				pickedDate: dayjs().format('YYYY-MM-DD'),
				todayOrder: 'a0',
			})
		})

		cy.contains('[data-class="todo"]', 'Short list todo').should('be.visible')
		cy.get('#starship').should('be.visible')

		cy.get('#main-content ion-content').then(contentElements => {
			const contentElement = contentElements[0] as HTMLElement
			const scrollElement = contentElement.shadowRoot?.querySelector(
				'.inner-scroll',
			) as HTMLElement
			expect(scrollElement.scrollHeight).to.be.at.most(
				scrollElement.clientHeight + 2,
			)
		})

		assertTrajectorySpansContentHeight()
		assertTrajectoryExtendsBehindFab()
	})

	it('extends the trajectory to the bottom of a long scrolling todo list including behind the FAB', () => {
		cy.viewport(412, 915)

		cy.db(async db => {
			const todoIds = (await db.todos.bulkAdd(
				Array.from({ length: 28 }, (_, index) => ({
					title: `Long list todo ${index + 1}`,
				})),
				{ allKeys: true },
			)) as string[]

			const todayDate = dayjs().format('YYYY-MM-DD')
			await db.wayfinderOrder.bulkAdd(
				todoIds.map((todoId, index) => ({
					todoId,
					order: `a${String(index).padStart(3, '0')}`,
				})),
			)
			await db.todayOrder.bulkAdd(
				todoIds.map((todoId, index) => ({
					todoId,
					pickedDate: todayDate,
					todayOrder: `a${String(index).padStart(3, '0')}`,
				})),
			)
		})

		cy.contains('[data-class="todo"]', 'Long list todo 1').should('be.visible')
		cy.contains('[data-class="todo"]', 'Long list todo 28').should('exist')
		cy.get('#starship').should('be.visible')

		cy.get('#main-content ion-content').then(async contentElements => {
			const contentElement = contentElements[0] as HTMLIonContentElement
			const scrollElement = contentElement.shadowRoot?.querySelector(
				'.inner-scroll',
			) as HTMLElement
			expect(scrollElement.scrollHeight).to.be.greaterThan(
				scrollElement.clientHeight + 200,
			)
			scrollElement.style.scrollBehavior = 'auto'
			await contentElement.scrollToBottom(0)
			expect(scrollElement.scrollTop + scrollElement.clientHeight).to.be.closeTo(
				scrollElement.scrollHeight,
				2,
			)
		})

		assertTrajectorySpansContentHeight()
		assertTrajectoryExtendsBehindFab()
	})
})

function assertLists(wayfinder: string[], database: string[]) {
	if (wayfinder.length > 0) {
		cy.get('#log-and-wayfinder [data-class="todo"] [data-class="title"]')
			.should('have.length', wayfinder.length)
			.then(elements => elements.toArray().map(element => element.textContent))
			.should('deep.equal', wayfinder)
	} else {
		cy.get('#log-and-wayfinder [data-class="todo"]').should('not.exist')
	}

	if (database.length > 0) {
		cy.get('#database [data-class="todo"] [data-class="title"]')
			.should('have.length', database.length)
			.then(elements => elements.toArray().map(element => element.textContent))
			.should('deep.equal', database)
	} else {
		cy.get('#database [data-class="todo"]').should('not.exist')
	}
}

function assertList(id: string, todos: Array<string | Potodo>) {
	cy.get(`#${id} [data-class="todo"]`)
		.should('have.length', todos.length)
		.then(elements => {
			elements.toArray().forEach((item, index) => {
				const todo: any = todos[index]
				if (typeof todo === 'string') {
					expect(item.querySelector('[data-class="title"]')!.textContent).to.eq(
						todo,
					)
				} else {
					expect(item.querySelector('[data-class="title"]')!.textContent).to.eq(
						todo.title,
					)
					expect(
						(item.querySelector('[data-class="star-role-icon"]') as HTMLElement)
							?.dataset.starRole,
					).to.eq(todo.starRole ?? null)
					expect(item.querySelector('[data-star-points]')?.textContent).to.eq(
						todo.starPoints?.toString() ?? undefined,
					)
				}
			})
		})
}

function createTodo({
	title,
	starPoints,
	starRole,
}: {
	title: string
	starPoints?: number
	starRole?: string
}) {
	cy.get('ion-fab>ion-fab-button').click()
	cy.get('#create-todo-modal')
		.should('be.visible')
		.within(() => {
			cy.contains('label', 'Title')
				.find('input')
				.should('be.visible')
				.type(title)
		})

	if (starRole) {
		cy.get('ion-select[label="Star role"]').click()
		cy.get('ion-alert')
			.should('be.visible')
			.within(() => {
				cy.contains(starRole).click()
				cy.contains('OK').click()
			})
	}

	if (starPoints) {
		cy.get('ion-select[label="Star points"]').click()
		cy.get('ion-select-popover')
			.should('be.visible')
			.within(() => {
				cy.contains(starPoints.toString()).click()
			})
	}

	cy.get('#create-todo-modal').contains('Confirm').click()
	cy.get('#create-todo-modal').should('not.exist')
}

function openViewMenu() {
	cy.get('#view-menu-button').should('be.visible').click()
	cy.get('#view-menu').should('be.visible')
}

function closeViewMenu() {
	cy.get('#view-menu').then(elements =>
		(elements[0] as HTMLIonMenuElement).close(),
	)
	cy.get('#view-menu').should('not.be.visible')
	cy.get('ion-fab>ion-fab-button').should('be.visible')
}

function focusAllView() {
	cy.get('#log-and-wayfinder').should('be.visible')
	openViewMenu()
	cy.get(
		'#view-menu [data-testid="view-menu-all"] ion-button[aria-label="Focus All"]',
	).click({ force: true })
	closeViewMenu()
}
