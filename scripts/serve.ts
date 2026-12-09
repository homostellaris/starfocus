import { stat } from 'node:fs/promises'
import path from 'node:path'

const port = Number(process.env.PORT || 6600)
const hostname = process.env.HOSTNAME || '127.0.0.1'
const publicDirectory = path.resolve(import.meta.dir, '../public')
const fallbackHtml = path.join(publicDirectory, 'app.html')

async function resolveStaticFile(pathname: string): Promise<string | null> {
	const normalizedPath = pathname === '/' ? '/index.html' : pathname
	const candidatePath = path.join(publicDirectory, normalizedPath)
	if (!candidatePath.startsWith(publicDirectory)) {
		return null
	}

	try {
		const info = await stat(candidatePath)
		if (info.isFile()) {
			return candidatePath
		}
		if (info.isDirectory()) {
			const indexFile = path.join(candidatePath, 'index.html')
			if (await Bun.file(indexFile).exists()) {
				return indexFile
			}
		}
	} catch {
		const nestedIndex = path.join(candidatePath, 'index.html')
		if (await Bun.file(nestedIndex).exists()) {
			return nestedIndex
		}
	}

	return null
}

const server = Bun.serve({
	hostname,
	port,
	async fetch(request) {
		const url = new URL(request.url)
		const decodedPathname = decodeURIComponent(url.pathname)

		const matchedFile = await resolveStaticFile(decodedPathname)
		if (matchedFile) {
			return new Response(Bun.file(matchedFile))
		}

		if (
			path.extname(decodedPathname) ||
			decodedPathname.startsWith('/_vercel/')
		) {
			return new Response('Not Found', { status: 404 })
		}

		return new Response(Bun.file(fallbackHtml))
	},
})

console.log(`Serving public/ on ${server.url}`)
