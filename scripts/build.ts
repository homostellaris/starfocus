import { cp, rm } from 'node:fs/promises'
import path from 'node:path'
import mdx from '@mdx-js/esbuild'
import tailwind from 'bun-plugin-tailwind'
import { generateDocsRegistry } from './generate-docs-registry'
import { prerenderStaticRoutes } from './prerender'

const rootDirectory = path.resolve(import.meta.dir, '..')
const outputDirectory = path.join(rootDirectory, 'public')
const staticAssetsDirectory = path.join(rootDirectory, 'src/static')
const htmlEntrypoint = path.join(rootDirectory, 'src/index.html')

const startTime = performance.now()

await generateDocsRegistry()
await rm(outputDirectory, { recursive: true, force: true })

const buildResult = await Bun.build({
	entrypoints: [htmlEntrypoint],
	outdir: outputDirectory,
	publicPath: '/',
	minify: true,
	sourcemap: 'linked',
	target: 'browser',
	external: ['/*.svg', '/*.png', '/*.jpg', '/*.json'],
	define: {
		'process.env.NODE_ENV': JSON.stringify(
			process.env.NODE_ENV || 'production',
		),
		'process.env.VERCEL_ENV': JSON.stringify(process.env.VERCEL_ENV || ''),
		'process.env.NEXT_PUBLIC_DATABASE_URL': JSON.stringify(
			process.env.NEXT_PUBLIC_DATABASE_URL || '',
		),
		'process.env.NEXT_PUBLIC_POSTHOG_KEY': JSON.stringify(
			process.env.NEXT_PUBLIC_POSTHOG_KEY || '',
		),
		'process.env.NEXT_PUBLIC_POSTHOG_HOST': JSON.stringify(
			process.env.NEXT_PUBLIC_POSTHOG_HOST || '',
		),
	},
	plugins: [
		tailwind,
		mdx({ providerImportSource: '@mdx-js/react' }) as unknown as Bun.BunPlugin,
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
