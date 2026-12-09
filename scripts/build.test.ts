import { expect, it } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { exposeVercelEnvironment, validateBuildEnvironment } from './build'

it('returns trimmed PUBLIC_DATABASE_URL when valid', () => {
	expect(
		validateBuildEnvironment({
			PUBLIC_DATABASE_URL: '  https://test.example  ',
			VERCEL_ENV: 'production',
		}),
	).toBe('https://test.example')
})

it('configures scripts/build.ts with env "PUBLIC_*" and no define map', () => {
	const buildScriptSource = readFileSync(
		path.resolve(import.meta.dir, 'build.ts'),
		'utf-8',
	)

	expect(buildScriptSource).toMatch(/env:\s*['"]PUBLIC_\*['"]/)
	expect(buildScriptSource).not.toMatch(/\bdefine\s*:/)
})

it('inlines PUBLIC_ variables and NODE_ENV while excluding secrets such as DATABASE_PASSWORD from the browser bundle', async () => {
	const temporaryDirectory = mkdtempSync(
		path.join(tmpdir(), 'starfocus-build-secret-'),
	)
	const probeEntrypoint = path.join(temporaryDirectory, 'client.ts')
	const buildOutputPath = path.join(temporaryDirectory, 'bundle.js')

	const databasePasswordValue = 'secret-db-password-must-not-leak'
	const secretTokenValue = 'secret-api-token-must-not-leak'
	const nextPublicSecretValue = 'secret-extra-next-public-must-not-leak'

	try {
		await Bun.write(
			probeEntrypoint,
			`export const clientConfig = {
	databaseUrl: process.env.PUBLIC_DATABASE_URL,
	posthogKey: process.env.PUBLIC_POSTHOG_KEY,
	posthogHost: process.env.PUBLIC_POSTHOG_HOST,
	vercelEnvironment: process.env.PUBLIC_VERCEL_ENV,
	nodeEnvironment: process.env.NODE_ENV,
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
	minify: true,
	env: 'PUBLIC_*',
});
if (!probeBuild.success) process.exit(1);
await Bun.write(${JSON.stringify(buildOutputPath)}, await probeBuild.outputs[0].text());`,
			],
			{
				env: {
					...process.env,
					NODE_ENV: 'production',
					PUBLIC_DATABASE_URL: 'https://test.example',
					PUBLIC_POSTHOG_KEY: 'phc_test_key',
					PUBLIC_POSTHOG_HOST: 'https://eu.i.posthog.com',
					PUBLIC_VERCEL_ENV: 'production',
					DATABASE_PASSWORD: databasePasswordValue,
					SECRET_TOKEN: secretTokenValue,
					NEXT_PUBLIC_SECRET: nextPublicSecretValue,
				},
			},
		)

		expect(buildProcess.exitCode).toBe(0)
		const bundleOutput = await Bun.file(buildOutputPath).text()
		expect(bundleOutput).toContain('https://test.example')
		expect(bundleOutput).toContain('phc_test_key')
		expect(bundleOutput).toContain('https://eu.i.posthog.com')
		expect(bundleOutput).toContain('production')
		expect(bundleOutput).not.toContain(databasePasswordValue)
		expect(bundleOutput).not.toContain(secretTokenValue)
		expect(bundleOutput).not.toContain(nextPublicSecretValue)
	} finally {
		rmSync(temporaryDirectory, { recursive: true, force: true })
	}
})

for (const vercelEnvironment of ['production', 'preview', undefined]) {
	it(`throws when PUBLIC_DATABASE_URL is missing and VERCEL_ENV is ${vercelEnvironment}`, () => {
		expect(() =>
			validateBuildEnvironment({ VERCEL_ENV: vercelEnvironment }),
		).toThrow(/PUBLIC_DATABASE_URL/)
	})
}

it('fails production build process when VERCEL_ENV=production and PUBLIC_DATABASE_URL is missing', () => {
	const cleanEnvironment = { ...process.env }
	delete cleanEnvironment.PUBLIC_DATABASE_URL
	cleanEnvironment.VERCEL_ENV = 'production'

	const buildProcess = Bun.spawnSync(
		['bun', 'run', path.resolve(import.meta.dir, 'build.ts')],
		{
			env: cleanEnvironment,
			stderr: 'pipe',
			stdout: 'pipe',
		},
	)

	expect(buildProcess.exitCode).not.toBe(0)
	expect(buildProcess.stderr.toString()).toContain('PUBLIC_DATABASE_URL')
})

it('throws when PUBLIC_DATABASE_URL is empty or whitespace', () => {
	expect(() =>
		validateBuildEnvironment({
			VERCEL_ENV: 'production',
			PUBLIC_DATABASE_URL: '',
		}),
	).toThrow(/PUBLIC_DATABASE_URL/)

	expect(() =>
		validateBuildEnvironment({
			VERCEL_ENV: 'production',
			PUBLIC_DATABASE_URL: '   ',
		}),
	).toThrow(/PUBLIC_DATABASE_URL/)
})

it('throws when PUBLIC_DATABASE_URL is not a valid URL', () => {
	expect(() =>
		validateBuildEnvironment({
			VERCEL_ENV: 'production',
			PUBLIC_DATABASE_URL: 'not a url',
		}),
	).toThrow(/PUBLIC_DATABASE_URL/)
})

it('exposes VERCEL_ENV as PUBLIC_VERCEL_ENV for the client bundle', () => {
	const environment: Record<string, string | undefined> = {
		VERCEL_ENV: 'preview',
	}
	exposeVercelEnvironment(environment)
	expect(environment.PUBLIC_VERCEL_ENV).toBe('preview')
})

it('keeps an explicitly configured PUBLIC_VERCEL_ENV', () => {
	const environment: Record<string, string | undefined> = {
		VERCEL_ENV: 'preview',
		PUBLIC_VERCEL_ENV: 'production',
	}
	exposeVercelEnvironment(environment)
	expect(environment.PUBLIC_VERCEL_ENV).toBe('production')
})

it('leaves PUBLIC_VERCEL_ENV unset on process.env when VERCEL_ENV is absent', () => {
	const originalVercelEnvironment = process.env.VERCEL_ENV
	const originalPublicVercelEnvironment = process.env.PUBLIC_VERCEL_ENV
	delete process.env.VERCEL_ENV
	delete process.env.PUBLIC_VERCEL_ENV

	try {
		exposeVercelEnvironment(process.env)
		expect(process.env.PUBLIC_VERCEL_ENV).toBeUndefined()
	} finally {
		if (originalVercelEnvironment !== undefined) {
			process.env.VERCEL_ENV = originalVercelEnvironment
		}
		if (originalPublicVercelEnvironment !== undefined) {
			process.env.PUBLIC_VERCEL_ENV = originalPublicVercelEnvironment
		}
	}
})
