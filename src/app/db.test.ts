import { expect, it } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DexieStarfocus, resolveDatabaseUrl } from './db'

const TEST_DATABASE_URL = 'https://test.example'

function withDatabaseUrl(value: string | undefined, run: () => void) {
	const previousDatabaseUrl = process.env.PUBLIC_DATABASE_URL
	if (value === undefined) {
		delete process.env.PUBLIC_DATABASE_URL
	} else {
		process.env.PUBLIC_DATABASE_URL = value
	}

	try {
		run()
	} finally {
		if (previousDatabaseUrl === undefined) {
			delete process.env.PUBLIC_DATABASE_URL
		} else {
			process.env.PUBLIC_DATABASE_URL = previousDatabaseUrl
		}
	}
}

it('returns the configured database URL from the environment', () => {
	withDatabaseUrl(TEST_DATABASE_URL, () => {
		expect(resolveDatabaseUrl()).toBe(TEST_DATABASE_URL)
	})
})

it('trims surrounding whitespace from the configured database URL', () => {
	withDatabaseUrl(`  ${TEST_DATABASE_URL}  `, () => {
		expect(resolveDatabaseUrl()).toBe(TEST_DATABASE_URL)
	})
})

it('configures DexieStarfocus cloud options with resolved database URL', () => {
	withDatabaseUrl(TEST_DATABASE_URL, () => {
		const database = new DexieStarfocus()
		expect(database.cloud.options?.databaseUrl).toBe(TEST_DATABASE_URL)
		expect(database.cloud.options?.customLoginGui).toBe(true)
		expect(database.cloud.options?.requireAuth).toBe(false)
	})
})

it('resolves the inlined PUBLIC_DATABASE_URL in a browser bundle where process is undefined', async () => {
	const temporaryDirectory = mkdtempSync(
		path.join(tmpdir(), 'starfocus-db-bundle-'),
	)
	const databaseFile = path.resolve(import.meta.dir, 'db.ts')
	const probeEntrypoint = path.join(temporaryDirectory, 'probe.ts')
	const buildOutputPath = path.join(temporaryDirectory, 'bundle.js')

	try {
		await Bun.write(
			probeEntrypoint,
			`import { resolveDatabaseUrl } from ${JSON.stringify(databaseFile)};
globalThis.__resolvedDatabaseUrl = resolveDatabaseUrl();`,
		)

		const buildProcess = Bun.spawnSync(
			[
				'bun',
				'-e',
				`const result = await Bun.build({
	entrypoints: [${JSON.stringify(probeEntrypoint)}],
	minify: true,
	target: 'browser',
	env: 'PUBLIC_*',
});
if (!result.success) process.exit(1);
await Bun.write(${JSON.stringify(buildOutputPath)}, await result.outputs[0].text());`,
			],
			{
				env: {
					...process.env,
					NODE_ENV: 'production',
					PUBLIC_DATABASE_URL: TEST_DATABASE_URL,
				},
			},
		)

		expect(buildProcess.exitCode).toBe(0)
		const probeCode = await Bun.file(buildOutputPath).text()
		expect(probeCode).toContain(TEST_DATABASE_URL)
		expect(probeCode).not.toMatch(/typeof process[^?]*\?[^:]*test\.example/)

		const runInBrowserContext = new Function(
			'process',
			`${probeCode}; return globalThis.__resolvedDatabaseUrl;`,
		)
		const resolvedInBrowser = runInBrowserContext(undefined)
		expect(resolvedInBrowser).toBe(TEST_DATABASE_URL)
	} finally {
		delete (globalThis as { __resolvedDatabaseUrl?: string })
			.__resolvedDatabaseUrl
		rmSync(temporaryDirectory, { recursive: true, force: true })
	}
})

it('throws when the configured database URL is missing, empty, or whitespace-only', () => {
	for (const value of [undefined, '', '   \t\n  ']) {
		withDatabaseUrl(value, () => {
			expect(() => resolveDatabaseUrl()).toThrow(/PUBLIC_DATABASE_URL/)
		})
	}
})

it('throws configuration error instead of ReferenceError when browser dev bundle leaves process.env unreplaced', async () => {
	const temporaryDirectory = mkdtempSync(
		path.join(tmpdir(), 'starfocus-db-dev-'),
	)
	const databaseFile = path.resolve(import.meta.dir, 'db.ts')
	const probeEntrypoint = path.join(temporaryDirectory, 'probe.ts')

	try {
		await Bun.write(
			probeEntrypoint,
			`import { resolveDatabaseUrl } from ${JSON.stringify(databaseFile)};
resolveDatabaseUrl();`,
		)

		const probeBuild = await Bun.build({
			entrypoints: [probeEntrypoint],
			minify: false,
			target: 'browser',
			env: 'disable',
		})

		expect(probeBuild.success).toBe(true)
		const probeCode = await probeBuild.outputs[0].text()
		const runInBrowserContext = new Function('process', probeCode)

		expect(() => runInBrowserContext(undefined)).toThrow(/PUBLIC_DATABASE_URL/)
	} finally {
		rmSync(temporaryDirectory, { recursive: true, force: true })
	}
})

it('throws when the configured database URL is not a valid URL', () => {
	withDatabaseUrl('not a url', () => {
		expect(() => resolveDatabaseUrl()).toThrow(/PUBLIC_DATABASE_URL/)
	})
})
