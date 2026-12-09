import { cp, rm } from 'node:fs/promises'
import path from 'node:path'
import mdx from '@mdx-js/esbuild'
import tailwind from 'bun-plugin-tailwind'
import { assertValidDatabaseUrl } from '../src/databaseUrl'
import { generateDocsRegistry } from './generate-docs-registry'
import { prerenderStaticRoutes } from './prerender'

const rootDirectory = path.resolve(import.meta.dir, '..')
const outputDirectory = path.join(rootDirectory, 'public')
const staticAssetsDirectory = path.join(rootDirectory, 'src/static')
const htmlEntrypoint = path.join(rootDirectory, 'src/index.html')

export function validateBuildEnvironment(
	environment: Record<string, string | undefined> = process.env,
): string {
	const vercelEnvironment =
		environment.VERCEL_ENV || environment.PUBLIC_VERCEL_ENV || ''
	return assertValidDatabaseUrl(
		environment.PUBLIC_DATABASE_URL,
		`PUBLIC_DATABASE_URL must be a valid http(s) URL (VERCEL_ENV=${vercelEnvironment || 'unset'}); the app cannot start without it`,
	)
}

// Vercel only provides VERCEL_ENV, but Bun only inlines PUBLIC_* variables
// into the client bundle, so the client reads PUBLIC_VERCEL_ENV instead.
export function exposeVercelEnvironment(
	environment: Record<string, string | undefined>,
) {
	if (environment.PUBLIC_VERCEL_ENV || !environment.VERCEL_ENV) return
	// Assigning undefined to process.env stores the string "undefined".
	environment.PUBLIC_VERCEL_ENV = environment.VERCEL_ENV
}

async function runBuild() {
	const startTime = performance.now()

	validateBuildEnvironment(process.env)
	exposeVercelEnvironment(process.env)
	await generateDocsRegistry()
	await rm(outputDirectory, { recursive: true, force: true })

	const buildResult = await Bun.build({
		entrypoints: [htmlEntrypoint],
		outdir: outputDirectory,
		publicPath: '/',
		minify: true,
		sourcemap: 'linked',
		target: 'browser',
		env: 'PUBLIC_*',
		external: ['/*.svg', '/*.png', '/*.jpg', '/*.json'],
		plugins: [
			tailwind,
			mdx({
				providerImportSource: '@mdx-js/react',
			}) as unknown as Bun.BunPlugin,
		],
	})

	if (!buildResult.success) {
		console.error('Bun build failed:')
		for (const log of buildResult.logs) {
			console.error(log)
		}
		process.exit(1)
	}

	await cp(staticAssetsDirectory, outputDirectory, { recursive: true })
	const prerenderedCount = await prerenderStaticRoutes(outputDirectory)

	const elapsedMilliseconds = Math.round(performance.now() - startTime)
	console.log(
		`Built ${buildResult.outputs.length} assets and prerendered ${prerenderedCount} routes into public/ in ${elapsedMilliseconds}ms`,
	)
}

if (import.meta.main) {
	await runBuild()
}
