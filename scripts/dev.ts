import path from 'node:path'
import { generateDocsRegistry } from './generate-docs-registry'

await generateDocsRegistry()

const { default: indexHtml } = await import('../src/index.html')
const port = Number(process.env.PORT || 6600)
const staticAssetsDirectory = path.resolve(import.meta.dir, '../src/static')

const server = Bun.serve({
	hostname: process.env.HOSTNAME || '127.0.0.1',
	port,
	development: {
		hmr: true,
		console: true,
	},
	routes: {
		'/': indexHtml,
		'/home': indexHtml,
		'/constellation': indexHtml,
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

console.log(`Bun dev server listening on ${server.url}`)
