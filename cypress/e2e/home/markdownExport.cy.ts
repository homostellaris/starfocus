beforeEach(() => {
	cy.resetDatabase()
	cy.visit('/home', {
		onBeforeLoad(win) {
			win.localStorage.setItem('help-enabled', 'true')
			Object.defineProperty(win, 'showDirectoryPicker', {
				configurable: true,
				writable: true,
				value: async () => {
					const root = await win.navigator.storage.getDirectory()
					try {
						await root.removeEntry('starfocus-export-test', { recursive: true })
					} catch {
						// Directory may not exist yet
					}
					return root.getDirectoryHandle('starfocus-export-test', {
						create: true,
					})
				},
			})
		},
	})
	cy.get('ion-fab>ion-fab-button', { timeout: 10000 }).should('be.visible')
})

it('syncs a todo with note content to markdown in the browser', () => {
	cy.db(db =>
		db.todos.add({
			id: 'tds0Q5RONA9mYlwAQhRrqeZiQJ|com',
			title: 'Revise will',
			starPoints: 3,
			noteInitialContent: 'Call solicitor on Monday',
		}),
	)

	cy.get('#settings-menu-button').should('be.visible').click()
	cy.get('#settings-menu').contains('Enable Auto-Sync').click()

	cy.contains('#settings-menu', 'Sync Directory', { timeout: 10000 }).should(
		'be.visible',
	)

	cy.window().then(async win => {
		const root = await win.navigator.storage.getDirectory()
		const exportDirectory = await root.getDirectoryHandle(
			'starfocus-export-test',
		)
		const deadline = Date.now() + 10000
		let markdownContent: string | null = null

		while (Date.now() < deadline && !markdownContent) {
			try {
				const fileHandle = await exportDirectory.getFileHandle(
					'revise-will_eziqjcom.md',
				)
				const file = await fileHandle.getFile()
				const text = await file.text()
				if (text.length > 0) {
					markdownContent = text
				} else {
					await new Promise(resolve => win.setTimeout(resolve, 100))
				}
			} catch {
				await new Promise(resolve => win.setTimeout(resolve, 100))
			}
		}

		expect(markdownContent).to.include('title: Revise will')
		expect(markdownContent).to.include('starPoints: 3')
		expect(markdownContent).to.include('Call solicitor on Monday')
	})
})
