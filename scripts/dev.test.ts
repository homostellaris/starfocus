import { expect, it } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { configureDevEnvironment, DEFAULT_DEV_DATABASE_URL } from './dev'

it('defaults PUBLIC_DATABASE_URL to the 74nz test database when unset or empty', () => {
	for (const initialValue of [undefined, '', '   ']) {
		const environment: Record<string, string | undefined> =
			initialValue === undefined ? {} : { PUBLIC_DATABASE_URL: initialValue }

		expect(configureDevEnvironment(environment)).toBe(DEFAULT_DEV_DATABASE_URL)
		expect(environment.PUBLIC_DATABASE_URL).toBe(DEFAULT_DEV_DATABASE_URL)
	}
	expect(DEFAULT_DEV_DATABASE_URL).toBe('https://z0vnq74nz.dexie.cloud')
})

it('returns and normalizes trimmed PUBLIC_DATABASE_URL when explicitly set', () => {
	const environment: Record<string, string | undefined> = {
		PUBLIC_DATABASE_URL: '  https://test.example  ',
	}

	expect(configureDevEnvironment(environment)).toBe('https://test.example')
	expect(environment.PUBLIC_DATABASE_URL).toBe('https://test.example')
})

it('configures bunfig.toml with PUBLIC_* env prefix and no public-env plugin', () => {
	const bunfigContent = readFileSync(
		path.resolve(import.meta.dir, '../bunfig.toml'),
		'utf-8',
	)
	const parsedBunfig = Bun.TOML.parse(bunfigContent) as {
		serve?: {
			static?: {
				env?: string
				plugins?: string[]
			}
		}
	}

	expect(parsedBunfig.serve?.static?.env).toBe('PUBLIC_*')
	expect(parsedBunfig.serve?.static?.plugins).not.toContain(
		'./scripts/public-env-plugin.ts',
	)
})

it('inlines PUBLIC_ variables and NODE_ENV while excluding secrets in browser bundle', async () => {
	const temporaryDirectory = mkdtempSync(
		path.join(tmpdir(), 'starfocus-dev-env-'),
	)
	const probeEntrypoint = path.join(temporaryDirectory, 'client.ts')
	const buildOutputPath = path.join(temporaryDirectory, 'bundle.js')

	const secretPassword = 'dev-secret-db-password'
	const secretToken = 'dev-secret-api-token'
	const nextPublicSecret = 'dev-secret-next-public'

	try {
		await Bun.write(
			probeEntrypoint,
			`export const devClientConfig = {
	databaseUrl: process.env.PUBLIC_DATABASE_URL,
	posthogKey: process.env.PUBLIC_POSTHOG_KEY,
	posthogHost: process.env.PUBLIC_POSTHOG_HOST,
	nodeEnvironment: process.env.NODE_ENV,
	vercelEnvironment: process.env.PUBLIC_VERCEL_ENV,
	password: process.env.DATABASE_PASSWORD,
	token: process.env.SECRET_TOKEN,
	extraPublic: process.env.NEXT_PUBLIC_SECRET,
};`,
		)

		const buildProcess = Bun.spawnSync(
			[
				'bun',
				'-e',
				`const probeBuild = await Bun.build({
	entrypoints: [${JSON.stringify(probeEntrypoint)}],
	target: 'browser',
	env: 'PUBLIC_*',
});
if (!probeBuild.success) process.exit(1);
await Bun.write(${JSON.stringify(buildOutputPath)}, await probeBuild.outputs[0].text());`,
			],
			{
				env: {
					...process.env,
					PUBLIC_DATABASE_URL: 'https://test.example',
					PUBLIC_POSTHOG_KEY: 'phc_dev_key',
					PUBLIC_POSTHOG_HOST: 'https://eu.i.posthog.com',
					NODE_ENV: 'development',
					PUBLIC_VERCEL_ENV: 'preview',
					DATABASE_PASSWORD: secretPassword,
					SECRET_TOKEN: secretToken,
					NEXT_PUBLIC_SECRET: nextPublicSecret,
				},
			},
		)

		expect(buildProcess.exitCode).toBe(0)
		const bundleOutput = await Bun.file(buildOutputPath).text()
		expect(bundleOutput).toContain('https://test.example')
		expect(bundleOutput).toContain('phc_dev_key')
		expect(bundleOutput).toContain('https://eu.i.posthog.com')
		expect(bundleOutput).toContain('development')
		expect(bundleOutput).toContain('preview')
		expect(bundleOutput).not.toContain(secretPassword)
		expect(bundleOutput).not.toContain(secretToken)
		expect(bundleOutput).not.toContain(nextPublicSecret)
	} finally {
		rmSync(temporaryDirectory, { recursive: true, force: true })
	}
})

it('throws when PUBLIC_DATABASE_URL is not a valid URL in local development', () => {
	expect(() =>
		configureDevEnvironment({
			PUBLIC_DATABASE_URL: 'not a url',
		}),
	).toThrow(/PUBLIC_DATABASE_URL/)
})
