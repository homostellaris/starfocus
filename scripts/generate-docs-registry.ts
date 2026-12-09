import { Glob } from 'bun'
import path from 'node:path'
import { getDocPages } from '../src/docs/getDocPages'

const rootDirectory = path.resolve(import.meta.dir, '..')
const docsDirectory = path.join(rootDirectory, 'src/docs')
const outputPath = path.join(docsDirectory, 'registry.generated.ts')

export async function generateDocsRegistry() {
	const docPages = getDocPages()
	const glob = new Glob('**/page.mdx')
	const relativeFiles: string[] = []

	for await (const relativeFile of glob.scan({ cwd: docsDirectory })) {
		relativeFiles.push(relativeFile.replace(/\\/g, '/'))
	}
	relativeFiles.sort()

	const imports: string[] = []
	const routeEntries: string[] = []

	relativeFiles.forEach((relativeFile, index) => {
		const slug = relativeFile.replace(/\/page\.mdx$/, '')
		const routePath = `/docs/${slug}`
		const identifier = `DocPage${index}`
		imports.push(
			`import ${identifier} from ${JSON.stringify(`./${relativeFile}`)}`,
		)
		routeEntries.push(`\t${JSON.stringify(routePath)}: ${identifier},`)
	})

	const fileContent = [
		"import type { ComponentType } from 'react'",
		"import type { DocPage } from './getDocPages'",
		...imports,
		'',
		`export const docPages: DocPage[] = ${JSON.stringify(docPages, null, '\t')}`,
		'',
		'export const docRouteComponents: Record<string, ComponentType> = {',
		...routeEntries,
		'}',
		'',
	].join('\n')

	await Bun.write(outputPath, fileContent)
}

if (import.meta.main) {
	await generateDocsRegistry()
}
