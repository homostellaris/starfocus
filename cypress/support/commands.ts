/// <reference types="cypress" />
/// <reference types="cypress-real-events" />

import '@4tw/cypress-drag-drop'
import { db, DexieStarfocus } from '../../src/components/db'

Cypress.Commands.add(
	'db',
	<T>(operation: (db: DexieStarfocus) => Promise<T>) => {
		return cy.wrap(
			new Cypress.Promise<T>((resolve, reject) => {
				operation(db).then(resolve).catch(reject)
			}),
			{ log: false },
		)
	},
)

Cypress.Commands.add('resetDatabase', () => {
	cy.db(database => {
		database.close()
		return Promise.resolve(database.name)
	}).then(databaseName => {
		cy.window().then(
			windowReference =>
				new Cypress.Promise(resolve => {
					windowReference.db?.close()
					const request = windowReference.indexedDB.deleteDatabase(databaseName)
					request.onsuccess = () => resolve(null)
					request.onerror = () => resolve(null)
					request.onblocked = () => resolve(null)
				}),
		)
	})
	cy.db(async database => {
		await database.open()
		await database.table('$syncState').put(
			{
				initiallySynced: true,
				realms: [],
				inviteRealms: [],
				clientIdentity: 'cypress-test',
				remoteDbId: 'test',
				serverRevision: '0',
				timestamp: new Date(),
			},
			'syncState',
		)
		database.close()
		await database.open()
	})
})

declare global {
	// eslint-disable-next-line @typescript-eslint/no-namespace
	namespace Cypress {
		interface Chainable {
			db<T>(operation: (db: DexieStarfocus) => Promise<T>): Chainable<T>
			resetDatabase(): Chainable<void>
		}
	}
}
