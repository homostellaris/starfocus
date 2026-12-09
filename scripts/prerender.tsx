import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import mdx from '@mdx-js/esbuild'
import { renderToString } from 'react-dom/server'
import { Route, StaticRouter, Switch } from 'react-router-dom'
import type { DocPage } from '../src/docs/getDocPages'

Bun.plugin(
	mdx({ providerImportSource: '@mdx-js/react' }) as unknown as Bun.BunPlugin,
)

function buildTitleMap(pages: DocPage[], map = new Map<string, string>()) {
	for (const page of pages) {
		if (page.href) {
			map.set(page.href, page.title)
		}
		if (page.children) {
			buildTitleMap(page.children, map)
		}
	}
	return map
}

function injectPrerenderedHtml(
	template: string,
	bodyHtml: string,
	pageTitle?: string,
) {
	let output = template.replace(
		'<div id="root"></div>',
		`<div id="root">${bodyHtml}</div>`,
	)
	if (pageTitle) {
		output = output.replace(
			/<title>[^<]*<\/title>/,
			`<title>${pageTitle}</title>`,
		)
	}
	return output
}

export async function prerenderStaticRoutes(outputDirectory: string) {
	const [
		{ default: Landing },
		{ default: Privacy },
		{ default: AccountDelete },
		{ default: DocsRouter },
		{ docPages, docRouteComponents },
	] = await Promise.all([
		import('../src/pages/Landing'),
		import('../src/pages/Privacy'),
		import('../src/pages/AccountDelete'),
		import('../src/docs/DocsRouter'),
		import('../src/docs/registry.generated'),
	])

	const templatePath = path.join(outputDirectory, 'index.html')
	const template = await Bun.file(templatePath).text()

	// Preserve an empty SPA shell for client-only Ionic routes (/home, /constellation, /dev/*)
	await Bun.write(path.join(outputDirectory, 'app.html'), template)

	const titleMap = buildTitleMap(docPages)
	const routesToPrerender: Array<{ routePath: string; title?: string }> = [
		{ routePath: '/' },
		{ routePath: '/privacy', title: 'Privacy – Starfocus' },
		{ routePath: '/account/delete', title: 'Account Deletion – Starfocus' },
		...Object.keys(docRouteComponents).map(routePath => ({
			routePath,
			title: titleMap.has(routePath)
				? `${titleMap.get(routePath)} – Starfocus Docs`
				: 'Documentation – Starfocus',
		})),
	]

	for (const { routePath, title } of routesToPrerender) {
		const renderedHtml = renderToString(
			<StaticRouter location={routePath}>
				<Switch>
					<Route
						exact
						path="/"
						component={Landing}
					/>
					<Route
						path="/docs"
						component={DocsRouter}
					/>
					<Route
						exact
						path="/privacy"
						component={Privacy}
					/>
					<Route
						exact
						path="/account/delete"
						component={AccountDelete}
					/>
				</Switch>
			</StaticRouter>,
		)

		const htmlDocument = injectPrerenderedHtml(template, renderedHtml, title)
		const targetFile =
			routePath === '/'
				? path.join(outputDirectory, 'index.html')
				: path.join(outputDirectory, routePath.slice(1), 'index.html')

		await mkdir(path.dirname(targetFile), { recursive: true })
		await Bun.write(targetFile, htmlDocument)
	}

	return routesToPrerender.length
}
