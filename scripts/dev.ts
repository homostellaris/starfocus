import path from 'node:path'
import { generateDocsRegistry } from './generate-docs-registry'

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
			body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
			redirect: 'manual',
		})
	},
})

console.log(`Bun dev server listening on ${server.url} (app ${app.url})`)
