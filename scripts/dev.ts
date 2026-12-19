import path from 'node:path'
import { assertValidDatabaseUrl } from '../src/databaseUrl'
import { generateDocsRegistry } from './generate-docs-registry'

export const DEFAULT_DEV_DATABASE_URL = 'https://z0vnq74nz.dexie.cloud'

export function configureDevEnvironment(
	environment: Record<string, string | undefined> = process.env,
): string {
	const rawDatabaseUrl = environment.PUBLIC_DATABASE_URL
	const candidateDatabaseUrl =
		rawDatabaseUrl === undefined || rawDatabaseUrl.trim() === ''
			? DEFAULT_DEV_DATABASE_URL
			: rawDatabaseUrl
	const validatedDatabaseUrl = assertValidDatabaseUrl(
		candidateDatabaseUrl,
		'PUBLIC_DATABASE_URL must be a valid URL for local development',
	)
	environment.PUBLIC_DATABASE_URL = validatedDatabaseUrl
	return validatedDatabaseUrl
}

async function startDevServer() {
	const initialDatabaseUrl = process.env.PUBLIC_DATABASE_URL
	const databaseUrl = configureDevEnvironment(process.env)

	// Bun snapshots the OS environment at process startup for `serve.static`
	// `env = "PUBLIC_*"` inlining, so setting `process.env.PUBLIC_DATABASE_URL`
	// in-process is not seen by the bundler. Re-exec with the resolved URL in
	// the child environment so local dev works without exporting it first.
	if (initialDatabaseUrl !== databaseUrl) {
		const child = Bun.spawn([process.execPath, 'run', import.meta.path], {
			env: {
				...process.env,
				PUBLIC_DATABASE_URL: databaseUrl,
			},
			stdin: 'inherit',
			stdout: 'inherit',
			stderr: 'inherit',
		})

		const forwardSignal = (signal: NodeJS.Signals) => {
			child.kill(signal)
		}
		process.on('SIGINT', forwardSignal)
		process.on('SIGTERM', forwardSignal)

		const exitCode = await child.exited
		process.exit(exitCode)
	}
	await generateDocsRegistry()

	const { default: indexHtml } = await import('../src/index.html')
	const port = Number(process.env.PORT || 6600)
	const hostname = process.env.HOSTNAME || '127.0.0.1'
	const staticAssetsDirectory = path.resolve(import.meta.dir, '../src/static')
	// Bun 1.4 rejects any Host other than the bind address while HMR is on.
	// Tailscale sends its own hostname, so the app listens internally and a
	// plain server on the public port rewrites Host before forwarding.
	const internalPort = port + 10000

	const app = Bun.serve({
		hostname: '127.0.0.1',
		port: internalPort,
		development: {
			hmr: true,
			console: true,
		},
		routes: {
			'/': indexHtml,
			'/home': indexHtml,
			'/constellation': indexHtml,
			'/loadout': indexHtml,
			'/shipyard': indexHtml,
			'/duplicates': indexHtml,
			'/settings': indexHtml,
			'/test': indexHtml,
			'/workbench': indexHtml,
			'/dev': indexHtml,
			'/dev/*': indexHtml,
			'/docs': indexHtml,
			'/docs/*': indexHtml,
			'/privacy': indexHtml,
			'/account/delete': indexHtml,
			'/open-graph': indexHtml,
		},
		async fetch(request) {
			const url = new URL(request.url)
			const candidatePath = path.join(staticAssetsDirectory, url.pathname)
			const staticFile = Bun.file(candidatePath)
			if (await staticFile.exists()) {
				return new Response(staticFile)
			}
			return new Response('Not Found', { status: 404 })
		},
	})

	const server = Bun.serve({
		hostname,
		port,
		async fetch(request) {
			const target = new URL(request.url)
			target.hostname = '127.0.0.1'
			target.port = String(internalPort)
			const headers = new Headers(request.headers)
			headers.set('host', `127.0.0.1:${internalPort}`)
			return fetch(target, {
				method: request.method,
				headers,
				body:
					request.method === 'GET' || request.method === 'HEAD'
						? undefined
						: request.body,
				redirect: 'manual',
			})
		},
	})

	console.log(`Bun dev server listening on ${server.url} (app ${app.url})`)
}

if (import.meta.main) {
	await startDevServer()
}
