const configuredTestDatabaseUrl =
	Cypress.env('PUBLIC_DATABASE_URL') || 'https://test.example'

if (typeof process !== 'undefined' && process.env) {
	process.env.PUBLIC_DATABASE_URL ??= configuredTestDatabaseUrl
} else {
	const globalEnvironment = globalThis as unknown as {
		process?: { env?: Record<string, string | undefined> }
	}
	globalEnvironment.process = {
		env: { PUBLIC_DATABASE_URL: configuredTestDatabaseUrl },
	}
}
